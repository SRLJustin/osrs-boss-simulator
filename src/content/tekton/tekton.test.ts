// Tekton on the real engine over his room (docs/bosses/tekton.md): each recorded timing of data.ts pinned, the struck
// area and the flinch, the anvil (heals, sparks, enrage), damage taken, a full kill per preset and a death.

import { describe, expect, it } from 'vitest';
import {
  Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type NpcController, type Prayer, type Tile, type TickReport,
} from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ANVIL, ANVIL_TILE, ATTACK_SEQ, CRYSTAL_TILE, DEATH, FIRE_TILE, HIT_DELAY, LOC, MAX_HIT, NPC, PLANE, PLAYER_START, PRAYER_BLOCKS, SEQ, SPARK, SPARK_SOURCES,
  RETURN_STEP, SPARKS_PER_VOLLEY, SPECIAL, STANCE, STOMP, WAIT_TILE, WAKE_DELAY, WAKE_DISTANCE, WALK_AFTER_WAKE,
} from './data';
import { RECORDED_843 } from './recorded';
import { createFight, inStruckArea, sideOf, type TektonInstance } from './fight';
import { tektonEncounter } from '.';

/** Walk mask of region 13394 plane 1 (a SIM_NET dump of buildCollision, cache DEFAULT_CACHE_ID), y 5311 down to 5276, x from 3328. */
const MASK = [
  '################################', // 5311
  '################################', // 5310
  '################################', // 5309
  '################################', // 5308
  '################################', // 5307
  '################################', // 5306
  '################################', // 5305
  '################################', // 5304
  '################################', // 5303
  '################################', // 5302
  '#########.............##########', // 5301
  '########..............##########', // 5300
  '########..............##########', // 5299
  '########..............##########', // 5298
  '#######...................###.##', // 5297
  '#######...................###...', // 5296
  '#######...............########..', // 5295
  '#######...............##########', // 5294
  '#######...............##########', // 5293
  '#######...............##########', // 5292
  '#######...............##########', // 5291
  '#######..............###########', // 5290
  '#########............###########', // 5289
  '###########..........###########', // 5288
  '###########.........############', // 5287
  '############.......#############', // 5286
  '###############....#############', // 5285
  '###############....#############', // 5284
  '###############....#############', // 5283
  '###############..###############', // 5282
  '###############..###############', // 5281
  '###############..###############', // 5280
  '################################', // 5279
  '################################', // 5278
  '################################', // 5277
  '################################', // 5276
];

function room() {
  const m = createCollisionMap(3328, 5276, 32, MASK.length);
  MASK.forEach((row, i) => {
    for (let j = 0; j < row.length; j++) if (row[j] === '#') m.add(3328 + j, 5311 - i, PLANE, Collision.Object | Collision.LosFull);
  });
  return m;
}

const PLAYER = { kind: 'player', pid: 0 } as const;
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
/** South of his waiting footprint, 4 tiles off (843's tile), close enough to wake him: he walks down to touch it. */
const NEAR = T(3343, 5294);

interface Emitted { npcs: Set<number>; seqs: Set<number>; spots: Set<number>; sounds: Set<number>; locs: Set<number> }

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout(), heal = true) {
  let inst!: TektonInstance;
  let ctx!: EncounterContext;
  const emitted: Emitted = { npcs: new Set(), seqs: new Set(), spots: new Set(), sounds: new Set(), locs: new Set() };
  const spy = (c: EncounterContext): EncounterContext => new Proxy(c, {
    get(target, key, recv) {
      const v = Reflect.get(target, key, recv) as unknown;
      if (typeof v !== 'function') return v;
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        if (key === 'spawnNpc') emitted.npcs.add((a[0] as { npcId: number }).npcId);
        if (key === 'transformNpc') { const id = (a[1] as { npcId?: number }).npcId; if (id !== undefined) emitted.npcs.add(id); }
        if (key === 'playSeq') emitted.seqs.add(a[1] as number);
        if (key === 'locAnim') emitted.seqs.add(a[1] as number);
        if (key === 'spotAnim') emitted.spots.add(a[1] as number);
        if (key === 'mapAnim') emitted.spots.add(a[1] as number);
        if (key === 'projectile' || key === 'projectileToTile') emitted.spots.add((a[0] as { spotAnimId: number }).spotAnimId);
        if (key === 'sound') emitted.sounds.add(a[0] as number);
        if (key === 'soundAt') emitted.sounds.add(a[1] as number);
        if (key === 'addLoc') emitted.locs.add((a[0] as { id: number }).id);
        return f.apply(target, a);
      };
    },
  });
  // The controllers get the engine's context each tick: hand them the spy too.
  const wrap = (k: NpcController): NpcController => ({
    tick: (n, c) => k.tick(n, spy(c)),
    onHit: (n, d, b, c, src) => k.onHit?.(n, d, b, spy(c), src),
    modifyIncoming: (n, h, c) => k.modifyIncoming?.(n, h, spy(c)) ?? h.damage,
    modifyPlayerAttack: (n, a, c) => k.modifyPlayerAttack?.(n, a, spy(c)) ?? null,
    onDeath: (n, c) => k.onDeath?.(n, spy(c)),
  });
  const enc: Encounter = {
    ...tektonEncounter,
    create: (c) => {
      ctx = spy(c);
      inst = createFight(ctx);
      const own = inst.controller.bind(inst);
      return { ...inst, onTickStart: (c2) => inst.onTickStart?.(spy(c2)), controller: (n) => { const k = own(n); return k && wrap(k); } };
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const top = () => {
    if (heal) (engine.world.player.skills.hitpoints as { current: number }).current = 99;
  };
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, top, emitted };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[]): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    r.top();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
    if (out.at(-1)!.status !== 'running') break;
  }
  return out;
}
/** Runs until pred holds (checked after each tick); fails after max ticks. */
function until(r: Run, pred: () => boolean, max = 400): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < max && !pred(); i++) {
    r.top();
    out.push(r.engine.runTick([]));
  }
  expect(pred()).toBe(true);
  return out;
}
type Hit = Extract<CombatEvent, { kind: 'hit' }>;
const hitsOnPlayer = (rs: readonly TickReport[], label?: string): (Hit & { at: number })[] =>
  rs.flatMap((x) => x.events.filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'player' && (label === undefined || e.label.startsWith(label))).map((e) => ({ ...e, at: x.tick })));

/** Starts next to him: woken, walked down and in his stance. */
function engaged(options: Record<string, boolean | string> = {}, seed = 1, lo?: Loadout) {
  const r = start(options, seed, lo);
  r.ctx().placePlayer(NEAR);
  until(r, () => r.s().phase === 'stance');
  return r;
}

describe('Tekton: spawn (data.ts)', () => {
  it('waits at the anvil facing north, 4x4 with 300 hp; Challenge Mode has 450; the exit crystal is up', () => {
    const r = start();
    const b = r.s().boss!;
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect([b.tile, b.spawn.size, b.maxHp, b.spawn.npcId, b.spawn.standSeq]).toEqual([WAIT_TILE, 4, 300, NPC.waiting, 7473]);
    expect(r.emitted.locs.has(LOC.crystal)).toBe(true);
    expect(start({ mode: 'Challenge Mode' }).s().boss!.maxHp).toBe(450);
  });

  it('stays at the anvil while the player is far; wakes when the player comes near and walks 2 ticks later, lighting the fire', () => {
    const r = start();
    runN(r, 20);
    expect(r.s().phase).toBe('waiting');
    // 5 tiles off does not wake him.
    r.ctx().placePlayer(T(3343, 5293));
    runN(r, 10);
    expect(r.s().phase).toBe('waiting');
    r.ctx().placePlayer(NEAR);
    const placed = r.engine.world.tick;
    until(r, () => r.s().wakeTick !== null);
    const w = r.s().wakeTick!;
    // Recorded: wake seq 2 ticks after the first tick the player stood 4 off (843, 3285); the sim reads it on placed + 1.
    expect(WAKE_DISTANCE).toBe(4);
    expect(w).toBe(placed + 1 + WAKE_DELAY);
    until(r, () => r.s().phase === 'chase');
    expect(r.engine.world.tick).toBe(w + WALK_AFTER_WAKE);
    expect(r.s().boss!.spawn.npcId).toBe(NPC.walking);
    expect(r.emitted.seqs.has(SEQ.wake)).toBe(true);
    expect(r.emitted.locs.has(LOC.fire)).toBe(true);
    expect(FIRE_TILE).toEqual(T(3343, 5281));
  });
});

describe('Tekton: stance and attacks (recorded)', () => {
  it('stands on contact, first swing 3 ticks later, one every 3 ticks; the first stance is 9 swings, then he walks to the anvil', () => {
    const r = engaged();
    const s0 = r.s().stanceTick!;
    expect(r.s().boss!.spawn.npcId).toBe(NPC.fighting);
    expect(sideOf(r.s().boss!.tile, NEAR)).toBe('S');
    until(r, () => r.s().phase !== 'stance');
    const a = r.s().attacks.map((x) => x.tick);
    expect(a.length).toBe(STANCE.firstStance);
    expect(a[0]).toBe(s0 + STANCE.firstAttack);
    for (let i = 1; i < a.length; i++) expect(a[i]! - a[i - 1]!).toBe(STANCE.speed);
    expect(r.s().phase).toBe('return');
    expect(r.s().leftTick).toBe(a.at(-1));
    expect(r.s().boss!.spawn.npcId).toBe(NPC.walking);
  });

  it('stab and crush land 1 tick after the swing, slash 2; each style 52 max, seqs 7482 / 7483 / 7484', () => {
    const r = engaged({}, 3);
    const rs = [...until(r, () => r.s().phase !== 'stance'), ...runN(r, 2)];
    const hits = hitsOnPlayer(rs, 'Tekton');
    for (const at of r.s().attacks) {
      expect(at.lands - at.tick).toBe(HIT_DELAY[at.type]);
      expect(hits.filter((h) => h.at === at.lands && h.label === `Tekton ${at.type}`).length).toBe(1);
    }
    expect(new Set(r.s().attacks.map((x) => x.type)).size).toBeGreaterThan(1);
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT.Normal.normal);
    for (const t of ['stab', 'slash', 'crush'] as const) expect(r.emitted.seqs.has(ATTACK_SEQ[t].normal) || !r.s().attacks.some((x) => x.type === t)).toBe(true);
  });

  it('Protect from Melee does not stop his swings', () => {
    expect(PRAYER_BLOCKS).toBe(false);
    const r = engaged({}, 3);
    (r.engine.world.player.prayers as Set<Prayer>).add('protect_from_melee');
    const rs = until(r, () => r.s().phase !== 'stance');
    expect(r.engine.world.player.prayers.has('protect_from_melee')).toBe(true);
    expect(hitsOnPlayer(rs, 'Tekton').some((h) => h.damage > MAX_HIT.Normal.normal / 2)).toBe(true);
  });

  it('swings at the side the player is on and his right-hand side only', () => {
    const n = T(3341, 5294);
    expect(inStruckArea(n, 'S', T(3342, 5293))).toBe(true);
    expect(inStruckArea(n, 'S', T(3340, 5295))).toBe(true); // west = his right when facing south
    expect(inStruckArea(n, 'S', T(3345, 5295))).toBe(false); // east = his left
    expect(inStruckArea(n, 'S', T(3340, 5293))).toBe(false); // diagonal corner
    expect(inStruckArea(n, 'N', T(3345, 5296))).toBe(true);
    expect(inStruckArea(n, 'W', T(3342, 5298))).toBe(true);
    expect(inStruckArea(n, 'E', T(3343, 5293))).toBe(true);
  });

  it('a player who steps out of the struck area before the hit lands takes nothing (the flinch)', () => {
    const r = engaged({}, 5);
    until(r, () => r.s().attacks.length === 1);
    const a = r.s().attacks[0]!;
    // His left-hand side (east when facing south) is outside the area.
    const b = r.s().boss!.tile;
    r.ctx().placePlayer(T(b.x + 4, b.y + 1));
    const rs = runN(r, HIT_DELAY[a.type]);
    expect(hitsOnPlayer(rs, 'Tekton')).toEqual([]);
  });

  it('the walk back starts 1 or 2 ticks after the last swing', () => {
    expect(RETURN_STEP).toEqual({ min: 1, max: 2 });
    const seen = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      const r = engaged({}, seed);
      until(r, () => r.s().phase === 'return');
      const at = { ...r.s().boss!.tile };
      for (let i = 0; i < 3; i++) {
        runN(r, 1);
        const b = r.s().boss!.tile;
        if (b.x !== at.x || b.y !== at.y) { seen.add(r.engine.world.tick - r.s().leftTick!); break; }
      }
    }
    expect([...seen].sort()).toEqual([1, 2]);
  });

  it('a player under him while he walks takes a stomp of 1-3 each tick', () => {
    const r = engaged();
    until(r, () => r.s().phase === 'return');
    // Far from the anvil, so he walks for several ticks.
    r.ctx().moveNpc(r.s().boss!, T(3341, 5288), 'teleport');
    runN(r, RETURN_STEP.max);
    const out: TickReport[] = [];
    for (let i = 0; i < 3 && r.s().phase === 'return'; i++) {
      const b = r.s().boss!.tile;
      r.ctx().placePlayer(T(b.x + 1, b.y + 1));
      out.push(...runN(r, 1));
    }
    const hits = hitsOnPlayer(out, 'Tekton stomp');
    expect(hits.length).toBe(out.length);
    for (const h of hits) {
      expect(h.damage).toBeGreaterThanOrEqual(STOMP.minHit);
      expect(h.damage).toBeLessThanOrEqual(STOMP.maxHit);
    }
    // Beside him, not under: no stomp.
    const r2 = engaged();
    until(r2, () => r2.s().phase === 'return');
    expect(hitsOnPlayer(runN(r2, 4), 'Tekton stomp')).toEqual([]);
  });

  it('with nobody in reach when he scans, he leaves for the anvil without a swing', () => {
    const r = engaged();
    r.ctx().placePlayer(T(3337, 5288));
    until(r, () => r.s().phase === 'return', 10);
    expect(r.s().attacks).toEqual([]);
  });
});

describe('Tekton: the anvil (recorded)', () => {
  it('stands on the anvil tile, is snapped there 1 tick later and hammers the tick after; 3-6 heals 3 ticks apart; rises 3 ticks after the last; walks enraged 2 later', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = engaged({}, seed);
      r.ctx().damageNpc(r.s().boss!, 100, PLAYER);
      until(r, () => r.s().phase === 'anvil', 200);
      const s = r.s();
      expect(s.boss!.tile).toEqual(ANVIL_TILE);
      expect(s.hammerTick).toBe(s.arrivedTick! + ANVIL.hammerAfter);
      expect(s.boss!.spawn.npcId).toBe(NPC.hammering);
      until(r, () => r.s().phase === 'chase', 40);
      const heals = s.heals.map((t) => t - s.hammerTick!);
      expect(heals.length).toBeGreaterThanOrEqual(ANVIL.minHeals);
      expect(heals.length).toBeLessThanOrEqual(ANVIL.maxHeals);
      heals.forEach((h, i) => expect(h).toBe(3 * (i + 1)));
      expect(s.riseTick).toBe(s.hammerTick! + 3 * (heals.length + 1));
      expect(r.engine.world.tick).toBe(s.riseTick! + ANVIL.walkAfterRise);
      expect(s.boss!.spawn.npcId).toBe(NPC.walkingEnraged);
      expect(s.boss!.hp).toBe(200 + 3 * heals.length);
    }
  });

  it('back from the anvil: 6 enraged swings from 2 ticks after the stance, the 6th turning him back, then 10 normal ones', () => {
    const r = engaged();
    until(r, () => r.s().stances === 2, 300);
    const s2 = r.s().stanceTick!;
    expect(r.s().boss!.spawn.npcId).toBe(NPC.fightingEnraged);
    until(r, () => r.s().phase === 'return', 200);
    const a = r.s().attacks.filter((x) => x.tick > s2);
    expect(a[0]!.tick).toBe(s2 + STANCE.firstAttackEnraged);
    expect(a.map((x) => x.enraged)).toEqual([...Array<boolean>(STANCE.enraged).fill(true), ...Array<boolean>(STANCE.afterEnrage).fill(false)]);
    for (let i = 1; i < a.length; i++) expect(a[i]!.tick - a[i - 1]!.tick).toBe(STANCE.speed);
    expect(r.emitted.seqs.has(SEQ.readyEnraged)).toBe(true);
  });

  it('sparks: two at the player every 4 ticks on the room clock, from the hammer tick through the tick after he rises', () => {
    const r = engaged({}, 2);
    until(r, () => r.s().phase === 'chase' && r.s().riseTick !== null, 300);
    const s = r.s();
    const ticks = [...new Set(s.sparks.map((x) => x.tick))];
    expect(ticks.length).toBeGreaterThan(2);
    for (const t of ticks) {
      expect((t - s.wakeTick!) % SPARK.clock).toBe(0);
      expect(t).toBeGreaterThanOrEqual(s.hammerTick!);
      expect(t).toBeLessThanOrEqual(s.riseTick! + 1);
      expect(s.sparks.filter((x) => x.tick === t).map((x) => x.source)).toEqual(SPARK_SOURCES.slice(0, SPARKS_PER_VOLLEY));
      expect(SPARKS_PER_VOLLEY).toBe(2);
    }
    for (const x of s.sparks) expect(x.lands - x.tick).toBeGreaterThanOrEqual(3);
    for (const x of s.sparks) expect(x.lands - x.tick).toBeLessThanOrEqual(5);
  });

  it('a spark hits 10-20 within one tile of its blast and misses a player who moved two tiles', () => {
    const r = engaged({}, 2);
    until(r, () => r.s().sparks.length > 0, 300);
    const volley = r.s().sparks.slice(0, SPARKS_PER_VOLLEY);
    const rs = until(r, () => r.engine.world.tick >= Math.max(...volley.map((x) => x.lands)));
    const hits = hitsOnPlayer(rs, 'Tekton spark');
    expect(hits.length).toBe(SPARKS_PER_VOLLEY);
    for (const h of hits) expect(h.damage).toBeGreaterThanOrEqual(SPARK.minHit);
    for (const h of hits) expect(h.damage).toBeLessThanOrEqual(SPARK.maxHit);
    until(r, () => r.s().sparks.length > SPARKS_PER_VOLLEY && r.s().sparks.at(-1)!.tick === r.engine.world.tick, 20);
    const next = r.s().sparks.at(-1)!;
    r.ctx().placePlayer(T(next.target.x + 2, next.target.y));
    const rs2 = until(r, () => r.engine.world.tick >= next.lands);
    expect(hitsOnPlayer(rs2.filter((x) => x.tick === next.lands), 'Tekton spark')).toEqual([]);
  });

  it('the Sparks option off fires none', () => {
    const r = engaged({ sparks: false });
    until(r, () => r.s().phase === 'chase' && r.s().riseTick !== null, 300);
    expect(r.s().sparks).toEqual([]);
  });
});

describe('Tekton: damage taken', () => {
  it('ranged does nothing, magic a fifth, melee in full; nothing while he hammers ("anvil protects him")', () => {
    const r = engaged();
    const b = r.s().boss!;
    const k = r.inst().controller(b)!;
    const hit = (style: 'melee' | 'ranged' | 'magic', damage: number) => k.modifyIncoming!(b, { source: PLAYER, style, damage }, r.ctx());
    expect([hit('melee', 40), hit('ranged', 40), hit('magic', 40)]).toEqual([40, 0, 8]);
    until(r, () => r.s().phase === 'anvil', 200);
    expect(hit('melee', 40)).toBe(0);
  });

  it('a drained Defence climbs back one level per 15 ticks', () => {
    const r = start();
    const b = r.s().boss!;
    Object.assign(b, { defence: 150 });
    runN(r, 30);
    expect(b.defence).toBe(152);
  });

  it('the first dragon warhammer / elder maul special always hits, later ones roll; a missed one still drains 5%', () => {
    const r = engaged();
    const b = r.s().boss!;
    const k = r.inst().controller(b)!;
    const spec = (weapon: number, special = true) => k.modifyPlayerAttack!(b, { style: 'melee', meleeType: 'crush', weapon, category: 'blunt', special }, r.ctx());
    expect(SPECIAL.hammers).toEqual([13576, 26710, 21003, 27100]);
    expect(spec(13576, false)).toBeNull();
    expect(spec(4151)).toBeNull();
    expect(spec(21003)).toEqual({ alwaysHit: true });
    expect(r.s().firstSpecUsed).toBe(true);
    expect(spec(13576)).toBeNull();
    // That second special missed: 5% of 205 (10) off after it lands.
    const now = r.engine.world.tick;
    r.inst().onPlayerAttack!(b, r.ctx(), undefined, { style: 'melee', maxHit: 60, damage: 0, accuracy: 'miss', applyTick: now });
    r.inst().afterPlayer!(r.ctx());
    expect(b.defence).toBe(195);
    // A hit leaves the drain to the weapon (the engine's 30%).
    spec(13576);
    r.inst().onPlayerAttack!(b, r.ctx(), undefined, { style: 'melee', maxHit: 60, damage: 30, accuracy: 'hit', applyTick: now });
    r.inst().afterPlayer!(r.ctx());
    expect(b.defence).toBe(195);
  });

  it('the Bandos godsword special drains at least 10 Defence, hit or miss', () => {
    const r = engaged();
    const b = r.s().boss!;
    const k = r.inst().controller(b)!;
    const now = r.engine.world.tick;
    const gs = (damage: number) => {
      expect(k.modifyPlayerAttack!(b, { style: 'melee', meleeType: 'slash', weapon: 11804, category: '2h', special: true }, r.ctx())).toBeNull();
      r.inst().onPlayerAttack!(b, r.ctx(), undefined, { style: 'melee', maxHit: 70, damage, accuracy: damage > 0 ? 'hit' : 'miss', applyTick: now });
      r.inst().afterPlayer!(r.ctx());
    };
    gs(0);
    expect(b.defence).toBe(195);
    gs(4);
    expect(b.defence).toBe(185);
    // A bigger hit's own drain (by damage, done by the engine) is kept.
    r.ctx().setNpcDefence(b, 150);
    k.modifyPlayerAttack!(b, { style: 'melee', meleeType: 'slash', weapon: 11804, category: '2h', special: true }, r.ctx());
    r.inst().onPlayerAttack!(b, r.ctx(), undefined, { style: 'melee', maxHit: 70, damage: 35, accuracy: 'hit', applyTick: now });
    r.ctx().setNpcDefence(b, 115);
    r.inst().afterPlayer!(r.ctx());
    expect(b.defence).toBe(115);
  });
});

describe('Tekton: the recorded solo kill (843)', () => {
  it('wakes, walks, stands, swings and dies on the recorded ticks with the recorded tiles and damage', () => {
    const rec = RECORDED_843;
    const r = start({}, 1);
    const off = rec.firstTick - 1;
    const inst = r.inst();
    const own = inst.onTickStart?.bind(inst);
    // Recorded damage on him, landed inside the tick it shows on.
    Object.assign(inst, {
      onTickStart: (c: EncounterContext) => {
        own?.(c);
        const d = rec.damage[c.now + off];
        if (d !== undefined && !r.s().boss!.dead) c.damageNpc(r.s().boss!, d, PLAYER);
      },
    });
    const got: { tick: number; tile: Tile; npc: number }[] = [];
    for (let t = rec.firstTick; t <= rec.lastTick; t++) {
      const p = rec.player[t - 1];
      if (p) r.ctx().placePlayer(T(p[0], p[1]));
      r.engine.runTick([]);
      const b = r.engine.world.npcs.find((n) => n.index === r.s().boss!.index);
      if (b) got.push({ tick: t, tile: { ...b.tile }, npc: b.spawn.npcId });
    }
    const s = r.s();
    expect(s.wakeTick! + off).toBe(rec.wake);
    for (const [t, x, y, npc] of rec.boss) {
      const g = got.find((e) => e.tick === t)!;
      expect([t, g.tile.x, g.tile.y, g.npc]).toEqual([t, x, y, npc]);
    }
    expect(s.stanceTick! + off).toBe(rec.stance);
    expect(s.attacks.map((a) => a.tick + off)).toEqual(rec.attacks);
    expect(s.deathTick! + off).toBe(rec.death);
    expect(r.engine.world.npcs.length).toBe(0);
  });
});

describe('Tekton: death', () => {
  it('plays 7495, leaves the journal on D+3, puts the fire out and smashes the crystal on D+4: won', () => {
    const r = engaged();
    r.ctx().damageNpc(r.s().boss!, 999, PLAYER);
    const rs = runN(r, DEATH.smash + 2);
    const d = r.s().deathTick!;
    expect(r.emitted.seqs.has(SEQ.death)).toBe(true);
    expect(r.engine.world.npcs.length).toBe(0);
    expect(r.emitted.locs.has(LOC.book)).toBe(true);
    expect(rs.find((x) => x.tick === d + DEATH.smash)!.status).toBe('won');
    expect(rs.find((x) => x.tick === d + DEATH.despawn)!.status).toBe('running');
    expect(CRYSTAL_TILE).toEqual(T(3350, 5296));
  });
});

describe('Tekton: full fights', () => {
  for (const preset of tektonEncounter.info.presets) {
    it(`${preset.name}: the player attacks until he dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows; a weapon without one is swapped for the scythe.
      const w = preset.equipment.weapon!.id;
      const lo = createItemTables().combat(w) !== undefined ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 22325, qty: 1 } } };
      const r = start({}, 7, lo);
      let pt = 0;
      const rs = runN(r, 3000, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: r.s().boss!.index, op: 2 }]);
      expect(r.s().deathTick).not.toBeNull();
      expect(rs.at(-1)!.status).toBe('won');
    });
  }

  it('Challenge Mode is won too', () => {
    const r = start({ mode: 'Challenge Mode' }, 9, tektonEncounter.info.presets[1]);
    let pt = 0;
    const rs = runN(r, 4000, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: r.s().boss!.index, op: 2 }]);
    expect(rs.at(-1)!.status).toBe('won');
  });

  it('with Invincible off and no prayers the player dies', () => {
    const r = start({ invincible: false }, 2, loadout(), false);
    r.ctx().placePlayer(NEAR);
    const rs = runN(r, 600);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});

describe('Tekton: manifest', () => {
  it('holds every npc, seq, spotanim, sound and loc the fight emits', () => {
    const a = tektonEncounter.assets({});
    const r = engaged({}, 4);
    until(r, () => r.s().stances === 2, 300);
    runN(r, 10);
    r.ctx().damageNpc(r.s().boss!, 999, PLAYER);
    runN(r, DEATH.smash + 1);
    expect(r.emitted.sounds.size).toBeGreaterThan(3);
    for (const id of r.emitted.npcs) expect(a.npcs).toContain(id);
    for (const id of r.emitted.seqs) expect(a.seqs).toContain(id);
    for (const id of r.emitted.spots) expect(a.spotAnims).toContain(id);
    for (const id of r.emitted.sounds) expect(a.sounds).toContain(id);
    for (const id of r.emitted.locs) expect(a.locs).toContain(id);
    expect(a.npcs).toContain(tektonEncounter.info.lobbyNpcId);
    expect(a.regions).toEqual([13394]);
    expect(tektonEncounter.info.tags).not.toContain('Unfinished');
    for (const s of tektonEncounter.info.showcase!.seqs) expect([7482, 7483, 7484]).toContain(s);
  });
});
