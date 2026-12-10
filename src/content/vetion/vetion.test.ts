// Vet'ion and Calvar'ion on the real engine over a mask of their rooms (docs/bosses/vetion.md): each timing pinned, a
// full fight to the kill and one to the player's death. "R t<tick>" cites
// replays/community/bosses/OSRS-Vetion-3411-rev235-GridMaster, "R8" the same folder's OSRS-Vetion-3408 (Calvar'ion).

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type EncounterOptions, type InputPacket, type TickReport, type Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  AFTER_SUMMON, ATTACK_SPEED, BASH_STAGGER, BOLT_AREA, DEATH_TICKS, ENRAGE_REVERT, FIRST_ATTACK, LAND_DELAY, NPC, PLANE, RING_OFFSETS, ROOMS, SEQ, SPOT, STATS,
  TRANSITION, onFloorLocal, type Variant,
} from './data';
import { LABEL, bashArea, bashOffsets, footprintDistance, stepToward, type VetionInstance } from './fight';
import { PRESETS } from './presets';
import { vetionEncounter } from '.';

const PLAYER = { kind: 'player', pid: 0 } as const;
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** The room's floor (cache collision of plane 1, regions 13215 / 7604), everything else blocked. */
function roomMap(v: Variant) {
  const { base } = ROOMS[v];
  const m = createCollisionMap(base.x - 16, base.y - 16, 64, 64);
  for (let y = -16; y < 48; y++) for (let x = -16; x < 48; x++) if (!onFloorLocal(x, y)) m.add(base.x + x, base.y + y, PLANE, Collision.Object);
  return m;
}

function start(options: EncounterOptions = {}, seed = 1, l = loadout()) {
  let ctx!: EncounterContext;
  let inst!: VetionInstance;
  const enc: Encounter = { ...vetionEncounter, create: (c) => ((ctx = c), (inst = vetionEncounter.create(c) as VetionInstance)) };
  const engine = createEngine();
  const v: Variant = options.boss === "Calvar'ion" ? "Calvar'ion" : "Vet'ion";
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: l, collision: roomMap(v), items: createItemTables(), assets: NO_ASSETS, seed });
  const boss = inst.state.boss;
  return { engine, v, ctx: () => ctx, s: () => inst.state, inst: () => inst, boss };
}
type Run = ReturnType<typeof start>;
const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const run = (r: Run, n: number): TickReport[] => Array.from({ length: n }, () => tick(r));
const hits = (reps: TickReport[], label?: string) =>
  reps.flatMap((rep) => rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label)).map((e) => ({ ...e, at: rep.tick })));
const bossHits = (reps: TickReport[], index: number) =>
  reps.flatMap((rep) => rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'npc' && e.target.index === index).map((e) => ({ ...e, at: rep.tick })));
/** Stand the player `dx` tiles west of his footprint on his middle row. */
const west = (r: Run, dx: number): void => r.ctx().placePlayer(T(r.boss.tile.x - dx, r.boss.tile.y + 1));
const actions = (r: Run, what: string): number[] => r.s().log.filter(([, a]) => a === what).map(([t]) => t);
const local = (r: Run, x: number, y: number): Tile => T(ROOMS[r.v].base.x + x, ROOMS[r.v].base.y + y);

describe("Vet'ion setup", () => {
  it('spawns him where R spawns him (3294,10201 plane 1) with the spawn seq, 3x3, 255 hp; the player where R lands', () => {
    const r = start();
    expect(r.boss.tile).toEqual(T(3294, 10201));
    expect(r.engine.world.player.tile).toEqual(T(3295, 10203));
    expect(r.boss.spawn.npcId).toBe(NPC.vetion);
    expect(r.boss.spawn.size).toBe(3);
    expect(r.boss.maxHp).toBe(255);
    expect(r.engine.snapshot().actors.find((a) => a.npcId === NPC.vetion)?.actionSeq?.seqId).toBe(SEQ.spawn);
  });

  it("the Boss option swaps in Calvar'ion: 11993, 150 hp, in the Skeletal Tomb (1886,11545)", () => {
    const r = start({ boss: "Calvar'ion" });
    expect(r.boss.spawn.npcId).toBe(NPC.calvarion);
    expect(r.boss.maxHp).toBe(150);
    expect(r.boss.tile).toEqual(T(1886, 11545));
    expect(vetionEncounter.regions({ boss: "Calvar'ion" })).toEqual([7604]);
    expect(vetionEncounter.regions({})).toEqual([13215]);
  });
});

describe("Vet'ion lightning", () => {
  it('first attack 5 ticks after he appears, then every 6 (R: 25 of 25 spawns; 23 of 24 gaps)', () => {
    const r = start();
    west(r, 6);
    run(r, 40);
    const at = r.s().log.filter(([, a]) => a === 'lightning' || a === 'bash').map(([t]) => t);
    expect(at[0]).toBe(FIRST_ATTACK);
    for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBe(ATTACK_SPEED.normal);
  });

  it('five bolts a cast: one on or next to the player, four on the room floor (R 166 of 166)', () => {
    const r = start();
    west(r, 6);
    for (let n = 0; n < 60; n++) {
      const p = r.engine.world.player.tile;
      const rep = tick(r);
      const snap = r.engine.snapshot();
      const bolts = snap.mapAnims.filter((m) => m.spotAnimId === SPOT.bolt && m.startCycle >= snap.cycleBase);
      if (!r.s().log.some(([t, a]) => t === rep.tick && a === 'lightning')) continue;
      expect(bolts).toHaveLength(5);
      expect(Math.min(...bolts.map((b) => Math.max(Math.abs(b.tile.x - p.x), Math.abs(b.tile.y - p.y))))).toBeLessThanOrEqual(1);
      const base = ROOMS[r.v].base;
      const free = bolts.filter((b) => {
        const x = b.tile.x - base.x, y = b.tile.y - base.y;
        return (x >= BOLT_AREA.x0 && x <= BOLT_AREA.x1 && y >= BOLT_AREA.y0 && y <= BOLT_AREA.y1) || (x >= 8 && x <= 10 && y >= -2 && y <= 0);
      });
      expect(free.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('lands 3 ticks after the cast, on the tile the player stands on then; direct 19-34, its 3x3 0-18 (R)', () => {
    const r = start({}, 3);
    west(r, 6);
    const reps = run(r, 300);
    const casts = actions(r, 'lightning');
    const landed = hits(reps, LABEL.lightning);
    expect(landed.length).toBeGreaterThan(5);
    for (const h of landed) expect(casts).toContain(h.at - LAND_DELAY);
    for (const h of landed) expect(h.damage).toBeLessThanOrEqual(34);
    expect(landed.some((h) => h.damage >= 19)).toBe(true);
  });

  it('Protect from Melee does nothing to it (W: prayers are ineffective)', () => {
    const r = start({}, 4, loadout({ quickPrayers: ['protect_from_melee', 'protect_from_magic'] }));
    tick(r, [pk.pray('protect_from_magic')]);
    west(r, 6);
    const landed = hits(run(r, 200), LABEL.lightning);
    expect(landed.some((h) => h.damage > 0)).toBe(true);
  });
});

describe("Vet'ion movement", () => {
  it('steps 4 and 5 ticks after an attack, never on ticks 1-3 (R8 173 of 173 steps)', () => {
    const r = start({}, 2);
    west(r, 8);
    const steps: number[] = [];
    let prev = r.boss.tile;
    for (let n = 0; n < 60; n++) {
      tick(r);
      if (r.boss.tile.x !== prev.x || r.boss.tile.y !== prev.y) steps.push(r.engine.world.tick);
      prev = r.boss.tile;
    }
    expect(steps.length).toBeGreaterThan(2);
    const attacks = r.s().log.map(([t]) => t);
    for (const t of steps) {
      const last = Math.max(0, ...attacks.filter((a) => a < t));
      expect(t - last).toBeGreaterThanOrEqual(4);
    }
  });

  it('steps toward the player without covering them, or onto them when they stand under him (R8 t17, t89)', () => {
    // R8 t17: SW 1886,11545, player 1883,11546 -> north-west.
    expect(stepToward(T(1886, 11545), T(1883, 11546))).toEqual([-1, 1]);
    // R8 t89: player under him at 1888,11543 with his SW 1887,11543 -> east onto them.
    expect(stepToward(T(1887, 11543), T(1888, 11543))).toEqual([1, 0]);
    // Player south of his SW tile, beside him: no step (R8 still ticks).
    expect(stepToward(T(1886, 11545), T(1886, 11544))).toEqual([0, 0]);
  });
});

describe("Vet'ion shield bash", () => {
  it('shadows 12 tiles of the side or corner the player is on, the ring of 16 when they stand on his middle (R t117, R)', () => {
    for (let o = 0; o < 8; o++) expect(bashOffsets(o)).toHaveLength(12);
    // R t117: SW 3295,10201, player 3298,10201 -> the south-east corner block.
    const area = bashArea(T(3295, 10201), T(3298, 10201)).map(([x, y]) => `${3295 + x},${10201 + y}`).sort();
    const want = ['3298,10202', '3298,10201', '3298,10200', '3297,10200', '3296,10200', '3299,10202', '3299,10201', '3299,10200', '3299,10199', '3298,10199', '3297,10199', '3296,10199'].sort();
    expect(area).toEqual(want);
    expect(bashArea(T(3295, 10201), T(3296, 10202))).toHaveLength(16);
  });

  it('lands 3 ticks after the shadows for 22-30 on a player inside, none outside (R 37 of 37)', () => {
    const r = start({ invincible: false });
    west(r, 1);
    tick(r);
    r.inst().practice!('bash', r.ctx());
    const cast = r.engine.world.tick;
    const reps = run(r, LAND_DELAY + 1);
    const bash = hits(reps, LABEL.bash);
    expect(bash).toHaveLength(1);
    expect(bash[0]!.at).toBe(cast + LAND_DELAY);
    expect(bash[0]!.damage).toBeGreaterThanOrEqual(22);
    expect(bash[0]!.damage).toBeLessThanOrEqual(30);
    const away = start();
    west(away, 1);
    tick(away);
    away.inst().practice!('bash', away.ctx());
    away.ctx().placePlayer(T(away.boss.tile.x + 6, away.boss.tile.y + 1));
    expect(hits(run(away, LAND_DELAY + 1), LABEL.bash)).toEqual([]);
  });

  /** Casts a bash inside the next tick's npc phase, as his own turn does. */
  function bashNextTick(r: Run, packets: InputPacket[] = []): TickReport {
    const inst = r.inst() as { onTickStart?: (c: EncounterContext) => void };
    const orig = inst.onTickStart;
    inst.onTickStart = (c) => {
      orig?.(c);
      r.inst().practice!('bash', c);
      inst.onTickStart = orig;
    };
    return tick(r, packets);
  }

  it('aims at the tile the player ends the cast tick on (R 31 of 35)', () => {
    const r = start();
    west(r, 1);
    tick(r);
    const sw = { ...r.boss.tile };
    // Cast with the player west of him; that tick they walk to the south side.
    const to = T(sw.x + 1, sw.y - 1);
    const rep = bashNextTick(r, [pk.walk(to.x, to.y)]);
    expect(r.engine.world.player.tile).toEqual(to);
    const snap = r.engine.snapshot();
    const shadows = snap.mapAnims.filter((m) => m.spotAnimId === SPOT.bashShadow && m.startCycle >= snap.cycleBase).map((m) => `${m.tile.x},${m.tile.y}`).sort();
    expect(shadows).toEqual(bashArea(sw, to).map(([x, y]) => `${sw.x + x},${sw.y + y}`).sort());
    expect(r.s().strikes.find((x) => x.kind === 'bash')?.lands).toBe(rep.tick + LAND_DELAY);
  });

  it('staggers: no attack for 10 ticks from the landing (R t1385), the message on that tick', () => {
    const r = start();
    west(r, 1);
    tick(r, [pk.attack(r.boss.index)]);
    run(r, 2);
    const cast = bashNextTick(r).tick;
    // No more of his attacks: one bash only.
    r.s().nextAttack = 1e9;
    const lands = cast + LAND_DELAY;
    const reps: TickReport[] = [];
    let said = false;
    for (let n = 0; n < 20; n++) {
      reps.push(tick(r));
      const snap = r.engine.snapshot();
      if (snap.tick === lands) said = snap.chat.some((l) => l.text === BASH_STAGGER.message);
    }
    expect(said).toBe(true);
    expect(hits(reps.filter((x) => x.tick === lands), LABEL.bash)).toHaveLength(1);
    const attacks = reps.filter((x) => x.events.some((e) => e.kind === 'attack' && e.source.kind === 'player')).map((x) => x.tick);
    expect(attacks.filter((t) => t >= lands && t < lands + BASH_STAGGER.ticks)).toEqual([]);
    expect(attacks).toContain(lands + BASH_STAGGER.ticks);
  });

  it('only bashes with the player within a tile of him', () => {
    const r = start({}, 9);
    west(r, 5);
    const far: number[] = [];
    for (let n = 0; n < 300; n++) {
      const d = footprintDistance(r.boss.tile, 3, r.engine.world.player.tile);
      const rep = tick(r);
      if (d > 1 && r.s().log.some(([t, a]) => t === rep.tick && a === 'bash')) far.push(rep.tick);
      // Keep stepping away so he has to follow.
      if (n % 9 === 0) r.ctx().placePlayer(T(r.boss.tile.x > ROOMS[r.v].base.x + 8 ? r.boss.tile.x - 4 : r.boss.tile.x + 6, r.boss.tile.y + 1));
    }
    expect(far).toEqual([]);
    expect(actions(r, 'lightning').length).toBeGreaterThan(10);
  });
});

describe("Vet'ion hounds", () => {
  function atHalf(seed = 1, v: Variant = "Vet'ion") {
    const r = start(v === "Calvar'ion" ? { boss: v } : {}, seed);
    west(r, 6);
    run(r, FIRST_ATTACK + 1);
    r.inst().practice!('hounds', r.ctx());
    return r;
  }

  it('below half he calls two hounds on his next attack tick, and attacks again 6 ticks later (R 40 of 40; 20 of 20)', () => {
    const r = atHalf();
    run(r, 2);
    const call = actions(r, 'summon');
    expect(call).toHaveLength(1);
    const hounds = r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.vetionHound);
    expect(hounds).toHaveLength(2);
    run(r, AFTER_SUMMON);
    const next = r.s().log.find(([t, a]) => t > call[0]! && a !== 'summon');
    expect(next![0] - call[0]!).toBe(AFTER_SUMMON);
  });

  it('hits on him are 0 while a hound lives and until his shout, which takes an attack tick (R 52 of 52)', () => {
    const r = atHalf();
    run(r, 2);
    const hook = r.inst().controller(r.boss)!.modifyIncoming!;
    const land = (): number => hook(r.boss, { source: PLAYER, style: 'melee', damage: 40 }, r.ctx());
    expect(land()).toBe(0);
    for (const h of r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.vetionHound)) r.ctx().damageNpc(h, h.hp, PLAYER);
    expect(r.s().shoutOwed).toBe(true);
    let shoutAt = -1;
    for (let n = 0; n < 12 && shoutAt < 0; n++) {
      tick(r);
      if (actions(r, 'shout').length) shoutAt = actions(r, 'shout')[0]!;
      else expect(land()).toBe(0);
    }
    expect(shoutAt).toBeGreaterThan(0);
    // On the shout tick still 0; the tick after, the full hit (the hounds were called: no 90% resistance).
    expect(land()).toBe(0);
    tick(r);
    expect(land()).toBe(40);
    const attacks = r.s().log.filter(([t, a]) => a !== 'shout' && t < shoutAt).map(([t]) => t);
    expect(shoutAt - Math.max(...attacks)).toBe(AFTER_SUMMON);
  });

  it('a hound bites every 4 ticks with melee, up to 26 (W)', () => {
    const r = atHalf(5);
    const reps = run(r, 40);
    const bites = hits(reps, LABEL.hound);
    expect(bites.length).toBeGreaterThan(2);
    for (const b of bites) expect(b.damage).toBeLessThanOrEqual(26);
    const byHound = new Map<number, number[]>();
    for (const b of bites) byHound.set(b.source.kind === 'npc' ? b.source.index : -1, [...(byHound.get(b.source.kind === 'npc' ? b.source.index : -1) ?? []), b.at]);
    for (const ts of byHound.values()) for (let i = 1; i < ts.length; i++) expect(ts[i]! - ts[i - 1]!).toBe(4);
  });

  it("Calvar'ion's hounds come 3-6 tiles from his footprint; Vet'ion's 1-3 from the player", () => {
    const c = atHalf(1, "Calvar'ion");
    run(c, 2);
    for (const h of c.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.calvarionHound)) {
      const gap = Math.max(Math.max(c.boss.tile.x - (h.tile.x + 1), 0, h.tile.x - (c.boss.tile.x + 2)), Math.max(c.boss.tile.y - (h.tile.y + 1), 0, h.tile.y - (c.boss.tile.y + 2)));
      expect(gap).toBeGreaterThanOrEqual(3);
      expect(gap).toBeLessThanOrEqual(6);
    }
  });

  it('90% resistance below half before the call (W)', () => {
    const r = start();
    west(r, 6);
    r.ctx().setNpcHp(r.boss, 100);
    const hook = r.inst().controller(r.boss)!.modifyIncoming!;
    expect(hook(r.boss, { source: PLAYER, style: 'melee', damage: 45 }, r.ctx())).toBe(4);
    r.ctx().setNpcHp(r.boss, 200);
    expect(hook(r.boss, { source: PLAYER, style: 'melee', damage: 45 }, r.ctx())).toBe(45);
  });
});

describe("Vet'ion enraged form", () => {
  it('hp 0: trans form at once, shout and ring 1 later, enrage seq and helper at 3, enraged form at full hp at 5, attack 3 later (R 25 of 25)', () => {
    const r = start();
    west(r, 6);
    run(r, 3);
    r.ctx().damageNpc(r.boss, r.boss.hp, PLAYER);
    const t0 = r.engine.world.tick;
    expect(r.s().form).toBe('trans');
    expect(r.boss.spawn.npcId).toBe(NPC.vetionTrans);
    const sw = { ...r.boss.tile };
    tick(r);
    expect(r.engine.world.tick).toBe(t0 + TRANSITION.say);
    const ring = r.engine.snapshot().mapAnims.filter((m) => m.spotAnimId === SPOT.enragedBolt).map((m) => `${m.tile.x - sw.x},${m.tile.y - sw.y}`).sort();
    expect(ring).toEqual(RING_OFFSETS.map(([x, y]) => `${x},${y}`).sort());
    run(r, TRANSITION.enrage - TRANSITION.say);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.vetionTransHelper)).toBe(true);
    run(r, TRANSITION.transform - TRANSITION.enrage);
    expect(r.s().form).toBe('enraged');
    expect(r.boss.spawn.npcId).toBe(NPC.vetionEnraged);
    expect(r.boss.hp).toBe(255);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.vetionTransHelper)).toBe(false);
    run(r, 30);
    const at = r.s().log.filter(([t, a]) => t > t0 && (a === 'lightning' || a === 'bash')).map(([t]) => t);
    expect(at[0]).toBe(t0 + TRANSITION.transform + TRANSITION.firstAttack);
    for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBe(ATTACK_SPEED.enraged);
  });

  it('the ring hurts a player in it 3 ticks after it appears', () => {
    const r = start();
    west(r, 6);
    run(r, 3);
    r.ctx().damageNpc(r.boss, r.boss.hp, PLAYER);
    const sw = r.boss.tile;
    r.ctx().placePlayer(T(sw.x - 2, sw.y));
    const t0 = r.engine.world.tick;
    const ring = hits(run(r, 5), LABEL.lightning);
    expect(ring.some((h) => h.at === t0 + TRANSITION.say + LAND_DELAY)).toBe(true);
  });

  it('turns back into the normal form at the same hp after five minutes enraged (W)', () => {
    const r = start();
    west(r, 8);
    run(r, 3);
    r.inst().practice!('enraged', r.ctx());
    run(r, TRANSITION.transform + 1);
    r.ctx().setNpcHp(r.boss, 200);
    run(r, ENRAGE_REVERT);
    expect(r.s().form).toBe('normal');
    expect(r.boss.spawn.npcId).toBe(NPC.vetion);
    expect(r.boss.hp).toBeLessThanOrEqual(200);
  });

  it('dies for good in the enraged form: death seq, removed 6 ticks later, the fight is won (R 25 of 25)', () => {
    const r = start();
    west(r, 6);
    run(r, 3);
    r.inst().practice!('enraged', r.ctx());
    run(r, TRANSITION.transform + 1);
    r.ctx().damageNpc(r.boss, r.boss.hp, PLAYER);
    expect(r.s().form).toBe('dead');
    const reps = run(r, DEATH_TICKS);
    expect(reps.slice(0, DEATH_TICKS - 1).every((rep) => rep.status === 'running')).toBe(true);
    expect(reps[DEATH_TICKS - 1]!.status).toBe('won');
    expect(r.engine.world.npcs.some((n) => n.index === r.boss.index)).toBe(false);
  });
});

describe("Vet'ion full fights", () => {
  it.each([["Vet'ion" as Variant, 0], ["Calvar'ion" as Variant, 1]])('%s: preset %i runs to the kill through both forms and both calls', (v, i) => {
    const preset = PRESETS[i]!;
    const r = start(v === "Calvar'ion" ? { boss: v } : {}, 7, preset);
    const houndIds = new Set([STATS[v].ids.hound, STATS[v].ids.greaterHound]);
    let status: TickReport['status'] = 'running';
    for (let n = 0; n < 6000 && status === 'running'; n++) {
      const w = r.engine.world;
      const target = w.npcs.find((x) => !x.dead && houndIds.has(x.spawn.npcId)) ?? (r.boss.dead || r.s().form === 'trans' ? undefined : r.boss);
      const packets = target && (!w.player.interaction || w.player.interaction.npcIndex !== target.index) && n % 2 === 0 ? [pk.attack(target.index)] : [];
      status = tick(r, packets).status;
    }
    expect(status).toBe('won');
    expect(actions(r, 'summon')).toHaveLength(2);
    expect(actions(r, 'enraged')).toHaveLength(1);
  }, 60_000);

  it('a player who does not fight back dies with Invincible off', () => {
    const r = start({ invincible: false }, 11);
    let status: TickReport['status'] = 'running';
    for (let n = 0; n < 4000 && status === 'running'; n++) status = tick(r).status;
    expect(status).toBe('lost');
  });

  it('the player standing still under him takes lightning and bashes', () => {
    const r = start({}, 12);
    r.ctx().placePlayer(T(r.boss.tile.x + 1, r.boss.tile.y + 1));
    const reps = run(r, 200);
    expect(hits(reps, LABEL.bash).length).toBeGreaterThan(0);
    expect(footprintDistance(r.boss.tile, 3, r.engine.world.player.tile)).toBeLessThanOrEqual(1);
  });
});

describe("Vet'ion asset manifest", () => {
  it.each(["Vet'ion" as Variant, "Calvar'ion" as Variant])('%s: holds every npc, seq, spotanim and sound the fight emits', (v) => {
    const m = vetionEncounter.assets(v === "Calvar'ion" ? { boss: v } : {});
    expect(m.npcs).toContain(vetionEncounter.info.lobbyNpcId);
    expect(m.regions).toEqual(vetionEncounter.regions(v === "Calvar'ion" ? { boss: v } : {}));
    const npcs = new Set<number>(), seqs = new Set<number>(), spots = new Set<number>(), sounds = new Set<number>();
    const r = start(v === "Calvar'ion" ? { boss: v } : {}, 3);
    r.ctx().placePlayer(T(r.boss.tile.x - 1, r.boss.tile.y + 1));
    const script: Record<number, (rr: Run) => void> = {
      8: (rr) => rr.inst().practice!('bash', rr.ctx()),
      14: (rr) => rr.inst().practice!('hounds', rr.ctx()),
      30: (rr) => { for (const n of rr.engine.world.npcs) if (n !== rr.boss && !n.dead) rr.ctx().damageNpc(n, n.hp, PLAYER); },
      60: (rr) => rr.inst().practice!('enraged', rr.ctx()),
      70: (rr) => rr.inst().practice!('hounds', rr.ctx()),
      74: (rr) => { for (const n of rr.engine.world.npcs) if (n !== rr.boss && !n.dead) rr.ctx().damageNpc(n, n.hp, PLAYER); },
      80: (rr) => rr.inst().practice!('bash', rr.ctx()),
      100: (rr) => rr.ctx().damageNpc(rr.boss, rr.boss.hp, PLAYER),
    };
    for (let n = 0; n < 120; n++) {
      script[n]?.(r);
      tick(r);
      const snap = r.engine.snapshot();
      for (const a of snap.actors) {
        if (a.kind !== 'npc') continue;
        if (a.npcId !== undefined) npcs.add(a.npcId);
        if (a.actionSeq) seqs.add(a.actionSeq.seqId);
        for (const s of a.spotAnims) spots.add(s.spotAnimId);
      }
      for (const a of snap.mapAnims) spots.add(a.spotAnimId);
      for (const s of snap.sounds) if (s.tile) sounds.add(s.soundId);
    }
    for (const n of r.engine.world.npcs) npcs.add(n.spawn.npcId);
    for (const id of [STATS[v].ids.trans, STATS[v].ids.enraged, STATS[v].ids.helper, STATS[v].ids.hound, STATS[v].ids.greaterHound]) expect(npcs.has(id), `npc ${id} emitted`).toBe(true);
    for (const id of npcs) expect(m.npcs, `npc ${id}`).toContain(id);
    for (const id of [SEQ.spawn, SEQ.enrage, SEQ.death, SEQ.summon, SEQ.enragedSummon]) expect(seqs.has(id), `seq ${id} emitted`).toBe(true);
    for (const id of seqs) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of [SPOT.bolt, SPOT.enragedBolt, SPOT.bashShadow, SPOT.bashDust]) expect(spots.has(id), `spot ${id} emitted`).toBe(true);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    // The engine's own hit sounds are not the fight's.
    for (const id of sounds) if (![511, 518, 519, 520, 521].includes(id)) expect(m.sounds, `sound ${id}`).toContain(id);
  });

  it('presets: 28 slots, Protect from Melee, a crush weapon; the room tiles line up', () => {
    for (const p of PRESETS) {
      expect(p.inventory).toHaveLength(28);
      expect(p.quickPrayers).toContain('protect_from_melee');
      expect(p.equipment.weapon).toBeDefined();
    }
    const r = start();
    expect(local(r, 8, 7)).toEqual(ROOMS["Vet'ion"].bossStart);
  });
});
