// Xarth on the real engine over an open 64x64 square at region 16726 (docs/bosses/xarth.md): each number of data.ts
// pinned (S = replays/bosses/tfa/OSRS-TFA-Played-Xarth-Practice.bin, R = the team raids, transcript ticks), the
// manifest against every id the fight emits, a kill with each preset and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, InputPacket, Loadout, TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  ABSORB_AFTER, AFTER_BLAST, AFTER_LAST_PILLAR, AFTER_P2_BLAST, ATTACK_SPEED, BIND_DAMAGE, BIND_LAND, BIND_TO_BLAST, BLAST_DAMAGE, BLAST_HIT, BOSS_COMBAT, BURN_FIRST, CORPSE_FADE_IN,
  CORPSE_RISE, DEATH_TICKS, FIRST_ATTACK, HEAL_PER_HP, MAGIC_DELAY, MAGIC_PRAYED_MAX, NPC, PILLARS, PLAYER_START, RANGED_DELAY, START_FIRES,
  FIRE_LAYOUTS, SOUND, SPOT, THROW_ORDERS, THROW_TO_RANGED, tile,
} from './data';
import { PHASE2_OPTION, THROW_TILES, corpseStep, createFight, inArena, isExposed, type XarthInstance } from './fight';
import { xarthEncounter } from '.';

interface Emitted { seqs: Set<number>; spots: Set<number>; sounds: Set<number>; locs: Set<number>; npcs: Set<number> }

/** Wraps the context to record every id the fight sends to the engine. */
function spy(c: EncounterContext, out: Emitted): EncounterContext {
  const hooks: Partial<EncounterContext> = {
    playSeq: (a, id, d) => (out.seqs.add(id), c.playSeq(a, id, d)),
    spotAnim: (a, id, h, d) => (out.spots.add(id), c.spotAnim(a, id, h, d)),
    mapAnim: (t, id, h, d) => (out.spots.add(id), c.mapAnim(t, id, h, d)),
    projectile: (p) => (out.spots.add(p.spotAnimId), c.projectile(p)),
    projectileToTile: (p) => (out.spots.add(p.spotAnimId), c.projectileToTile(p)),
    sound: (id, d) => (out.sounds.add(id), c.sound(id, d)),
    soundAt: (t, id, r, d) => (out.sounds.add(id), c.soundAt(t, id, r, d)),
    addLoc: (l) => (out.locs.add(l.id), c.addLoc(l)),
    spawnNpc: (sp) => (out.npcs.add(sp.npcId), sp.standSeq >= 0 && out.seqs.add(sp.standSeq), out.seqs.add(sp.walkSeq), c.spawnNpc(sp)),
  };
  return new Proxy(c, { get: (t, k) => (k in hooks ? hooks[k as keyof EncounterContext] : Reflect.get(t, k)) });
}

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: XarthInstance;
  let ctx!: EncounterContext;
  const emitted: Emitted = { seqs: new Set(), spots: new Set(), sounds: new Set(), locs: new Set(), npcs: new Set() };
  const enc: Encounter = { ...xarthEncounter, create: (c) => ((ctx = c), (inst = createFight(spy(c, emitted)))) };
  const engine = createEngine();
  const collision = createCollisionMap(65 * 64, 86 * 64, 64, 64);
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision, items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.boss)!;
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, heal, boss, emitted };
}
type Run = ReturnType<typeof start>;

const tick = (r: Run, packets: InputPacket[] = [], heal = true): TickReport => {
  if (heal) r.heal();
  return r.engine.runTick(packets);
};
function runTo(r: Run, t: number, each?: () => InputPacket[]): TickReport[] {
  const out: TickReport[] = [];
  while (r.engine.world.tick < t) out.push(tick(r, each?.()));
  return out;
}
const hitsBy = (rs: readonly TickReport[], label: string) =>
  rs.flatMap((x) => x.events.map((e) => ({ tick: x.tick, e }))).filter((h): h is { tick: number; e: Extract<CombatEvent, { kind: 'hit' }> } => h.e.kind === 'hit' && h.e.target.kind === 'player' && h.e.label === label);
const logTicks = (r: Run, what: string): number[] => r.s().log.filter((l) => l.what === what).map((l) => l.tick);
const live = (r: Run) => r.engine.world.npc(r.boss.index)!;
/** Behind the north pillar from all of him (R: the team's first spot, 4193,5542). */
const NORTH_SHELTER = tile(4193, 5542);
/** Abyssal bludgeon (both presets carry it). */
const BLUDGEON = 13263;
const corpses = (r: Run) => r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.corpse && !n.dead);
/** The phase 2 option's first ranged: 7 ticks after the collapse, as after the last real one (blast + 10). */
const P2_FIRST = AFTER_LAST_PILLAR - BLAST_HIT;

describe('Xarth: spawn and data (data.ts)', () => {
  it('3x3 Xarth with 2,450 hp, wiki levels and the Defence floor; the player walks in on (4184,5535)', () => {
    const r = start();
    expect(r.boss.spawn.size).toBe(3);
    expect(r.boss.maxHp).toBe(2450);
    expect(r.boss.tile).toEqual(tile(4190, 5534));
    expect(BOSS_COMBAT).toMatchObject({ attack: 250, strength: 225, defence: 170, magic: 350, ranged: 220, attackSpeed: 4, defenceFloor: 102 });
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(xarthEncounter.regions({})).toEqual([(65 << 8) | 86]);
  });

  it('presets carry 28 slots; the throw ring is the arena edge without its corners (60 tiles)', () => {
    for (const p of xarthEncounter.info.presets) expect(p.inventory).toHaveLength(28);
    expect(THROW_TILES).toHaveLength(60);
    for (const t of THROW_TILES) expect(inArena(t)).toBe(true);
    expect(THROW_TILES.some((t) => t.x === 4183 && t.y === 5527)).toBe(false);
  });
});

describe('Xarth: phase 1 (R 6 raids, S: magic x5 4 apart, bind +4, blast +3, magic +8)', () => {
  it('first magic 6 ticks in, five 4 apart, the bind 4 after the fifth, the blast 3 after, magic again 8 later', () => {
    const r = start();
    r.ctx().placePlayer(NORTH_SHELTER);
    runTo(r, 60);
    const t0 = r.s().startTick;
    const m = logTicks(r, 'magic');
    expect(m.slice(0, 6)).toEqual([0, 4, 8, 12, 16, 16 + 4 + BIND_TO_BLAST + AFTER_BLAST].map((d) => t0 + FIRST_ATTACK + d));
    expect(logTicks(r, 'bind')[0]).toBe(t0 + FIRST_ATTACK + 16 + ATTACK_SPEED);
    expect(logTicks(r, 'blast')[0]).toBe(t0 + FIRST_ATTACK + 16 + ATTACK_SPEED + BIND_TO_BLAST);
  });

  it('a fireball lands 3 ticks on; through Protect from Magic it never passes 8 times the burn amp', () => {
    const r = start();
    r.ctx().placePlayer(NORTH_SHELTER);
    tick(r, [pk.pray('protect_from_magic')]);
    const rs = runTo(r, 30);
    const hits = hitsBy(rs, 'Xarth magic');
    const magic = logTicks(r, 'magic');
    expect(hits.map((h) => h.tick)).toEqual(magic.filter((t) => t + MAGIC_DELAY <= 30).map((t) => t + MAGIC_DELAY));
    for (const h of hits) expect(h.e.damage).toBeLessThanOrEqual(Math.floor(MAGIC_PRAYED_MAX * 1.4));
  });

  it('melee does nothing in phase 1 (W: his fire shield)', () => {
    const r = start();
    const c = r.inst().controller(live(r))!;
    expect(c.modifyIncoming!(live(r), { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 30 }, r.ctx())).toBe(0);
    expect(c.modifyIncoming!(live(r), { source: { kind: 'player', pid: 0 }, style: 'ranged', damage: 30 }, r.ctx())).toBe(30);
  });

  it('the bind roots the player 3 ticks and its projectiles land 4 ticks on, on the player tile and one in the 3x3', () => {
    const r = start();
    r.ctx().placePlayer(NORTH_SHELTER);
    runTo(r, 20);
    r.inst().practice!('bind', r.ctx());
    const rs: TickReport[] = [];
    while (!r.s().bind) rs.push(tick(r));
    const b = r.s().bind!;
    const bindTick = r.engine.world.tick;
    expect(b.lands).toBe(bindTick + BIND_LAND);
    expect(b.tiles[0]).toEqual(NORTH_SHELTER);
    // R + S: the first step on bind + 3 (87 of 99 binds; this one clicks every tick from bind + 1).
    const away = tile(4187, 5542);
    let moved = -1;
    for (let i = 0; i < 5 && moved < 0; i++) {
      tick(r, [pk.walk(away.x, away.y)]);
      if (r.engine.world.player.tile.x !== NORTH_SHELTER.x) moved = r.engine.world.tick;
    }
    expect(moved).toBe(bindTick + 3);
  });

  it('the second bind tile is any of the 3x3 with his own: sometimes one projectile only (S: 1 of 3 binds)', () => {
    const counts = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const r = start({}, seed);
      r.ctx().placePlayer(NORTH_SHELTER);
      runTo(r, 3);
      r.inst().practice!('bind', r.ctx());
      while (!r.s().bind) tick(r);
      const b = r.s().bind!;
      counts.add(b.tiles.length);
      expect(b.tiles[0]).toEqual(NORTH_SHELTER);
      for (const t of b.tiles.slice(1)) expect(Math.max(Math.abs(t.x - NORTH_SHELTER.x), Math.abs(t.y - NORTH_SHELTER.y))).toBe(1);
    }
    expect([...counts].sort()).toEqual([1, 2]);
  });

  it('a bind hit through Protect from Magic is 14 to 19 and the burn does not raise it (R + S: 21 hits)', () => {
    const hits: number[] = [];
    let burning = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const r = start({}, seed);
      r.ctx().placePlayer(NORTH_SHELTER);
      tick(r, [pk.pray('protect_from_magic')]);
      // The five fireballs before the first bind set the player alight (prayed hits of 1 to 8).
      const rs = runTo(r, 40);
      hits.push(...hitsBy(rs, 'Xarth bind').map((h) => h.e.damage));
      if (hitsBy(rs, 'Burn').length > 0) burning++;
    }
    expect(hits.length).toBeGreaterThan(0);
    expect(burning).toBeGreaterThan(0);
    for (const d of hits) expect(d).toBeGreaterThanOrEqual(BIND_DAMAGE.min);
    for (const d of hits) expect(d).toBeLessThanOrEqual(19);
  });
});

describe('Xarth: the blast and the pillars (R + S: exposed hit every time, 113 of 113 sheltered missed)', () => {
  const standing = PILLARS.map((p) => p.tile);
  it('shelter: the recorded hiding tiles are covered, open floor is not', () => {
    for (const t of [tile(4193, 5542), tile(4194, 5542), tile(4198, 5537), tile(4199, 5536), tile(4194, 5529), tile(4195, 5529)]) expect(isExposed(t, standing)).toBe(false);
    for (const t of [tile(4192, 5541), tile(4188, 5528), tile(4188, 5538), tile(4184, 5533), tile(4192, 5530)]) expect(isExposed(t, standing)).toBe(true);
    expect(isExposed(tile(4193, 5542), standing.filter((_, i) => PILLARS[i]!.name !== 'north'))).toBe(true);
  });

  it('a sheltered player takes nothing; the pillar he hid behind collapses as the blast hits, 3 after its animation', () => {
    const r = start();
    r.ctx().placePlayer(NORTH_SHELTER);
    const rs = runTo(r, 40);
    const blast = logTicks(r, 'blast')[0]!;
    expect(hitsBy(rs, 'Xarth blast')).toHaveLength(0);
    expect(logTicks(r, 'collapse north')).toEqual([blast + BLAST_HIT]);
    expect(r.s().standing.map((i) => PILLARS[i]!.name)).toEqual(['east', 'south']);
  });

  it('an exposed player takes the blast (42 to 50 before burn) 3 ticks after its animation', () => {
    const r = start();
    r.ctx().placePlayer(tile(4185, 5535));
    const rs = runTo(r, 40);
    const blast = logTicks(r, 'blast')[0]!;
    const hits = hitsBy(rs, 'Xarth blast');
    expect(hits.map((h) => h.tick)).toEqual([blast + BLAST_HIT]);
    expect(hits[0]!.e.damage).toBeGreaterThanOrEqual(BLAST_DAMAGE.min);
  });

  it('three blasts take the three pillars; ranged 10 after the last, fires lit and phase 2 begun', () => {
    const r = start();
    r.ctx().placePlayer(NORTH_SHELTER);
    runTo(r, 140);
    const blasts = logTicks(r, 'blast');
    expect(blasts.slice(0, 3).map((b, i) => b - (blasts[i - 1] ?? b))).toEqual([0, 31, 31]);
    expect(r.s().standing).toEqual([]);
    expect(r.s().phase).toBe('p2');
    expect(logTicks(r, 'ranged')[0]).toBe(blasts[2]! + AFTER_LAST_PILLAR);
    expect(r.s().fires.size).toBeGreaterThanOrEqual(START_FIRES);
  });
});

describe('Xarth: phase 2 (S: one throw a cycle solo, 4 ranged, a blast after every second absorption)', () => {
  it('two ranged open it, then a throw, ranged 3 after it and every 4, four a cycle; a corpse rises 3 after its throw', () => {
    const r = start({ [PHASE2_OPTION]: true });
    r.ctx().placePlayer(tile(4185, 5540));
    runTo(r, 60);
    const ranged = logTicks(r, 'ranged');
    const throws = logTicks(r, 'throw');
    const t0 = r.s().startTick + P2_FIRST;
    expect(ranged.slice(0, 2)).toEqual([t0, t0 + 4]);
    expect(throws[0]).toBe(t0 + 8);
    expect(ranged.slice(2, 6)).toEqual([0, 4, 8, 12].map((d) => throws[0]! + THROW_TO_RANGED + d));
    expect(throws[1]).toBe(ranged[5]! + 4);
    expect(logTicks(r, 'corpse')[0]).toBe(throws[0]! + CORPSE_RISE);
  });

  it('a ranged shot lands 4 ticks on and Protect from Missiles blocks it', () => {
    const r = start({ [PHASE2_OPTION]: true });
    r.ctx().placePlayer(tile(4185, 5540));
    tick(r, [pk.pray('protect_from_missiles')]);
    const rs = runTo(r, 40);
    const hits = hitsBy(rs, 'Xarth ranged');
    expect(hits.map((h) => h.tick)).toEqual(logTicks(r, 'ranged').filter((t) => t + RANGED_DELAY <= 40).map((t) => t + RANGED_DELAY));
    for (const h of hits) expect(h.e.damage).toBe(0);
  });

  it('a corpse walks to him, is absorbed 2 ticks after it stands beside him and heals him twice its hitpoints', () => {
    const r = start({ [PHASE2_OPTION]: true });
    r.ctx().placePlayer(tile(4185, 5540));
    r.ctx().setNpcHp(live(r), 1000);
    tick(r);
    r.inst().practice!('corpse', r.ctx());
    const k = r.s().corpses[0]!;
    let arrived = -1;
    for (let i = 0; i < 30 && k.absorbedAt === null; i++) {
      tick(r);
      if (arrived < 0 && k.arrivedAt !== null) arrived = k.arrivedAt;
    }
    expect(k.absorbedAt).toBe(arrived + ABSORB_AFTER);
    expect(live(r).hp).toBe(1000 + 62 * HEAL_PER_HP);
    expect(r.s().absorbsSinceBlast).toBe(1);
    // S, R: it rose 6 tiles out (Chebyshev 8 from his middle) and walked one a tick; its ops go as it is absorbed.
    expect(arrived - k.rose).toBe(6);
    expect(r.engine.world.npc(k.npc.index)!.spawn.attackable).toBe(false);
  });

  it('a corpse fades in as it rises and walks through other corpses (R: two on one tile on 209 of 5713 corpse ticks)', () => {
    const r = start({ [PHASE2_OPTION]: true });
    tick(r);
    r.inst().practice!('corpse', r.ctx());
    const n = r.engine.world.npc(r.s().corpses[0]!.npc.index)! as unknown as { transparency?: { from: number; to: number; endCycle: number; startCycle: number } };
    expect(n.transparency).toMatchObject({ from: 255, to: 0 });
    expect(n.transparency!.endCycle - n.transparency!.startCycle).toBe(CORPSE_FADE_IN);
    expect(r.s().corpses[0]!.npc.spawn.blocksNpcs).toBe(false);
  });

  it('the 7 opening fires are one of the three recorded sets (46 of 46 kills)', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = start({ [PHASE2_OPTION]: true }, seed);
      tick(r);
      const lit = [...r.s().fires.values()].map((t) => `${t.x},${t.y}`).sort();
      expect(FIRE_LAYOUTS.map((l) => l.map((t) => `${t.x},${t.y}`).sort())).toContainEqual(lit);
    }
  });

  it('corpses are thrown in one of the recorded orders (S: 4199,5534 then 4199,5529 then 4190,5527)', () => {
    const r = start({ [PHASE2_OPTION]: true });
    r.ctx().placePlayer(tile(4185, 5540));
    r.s().throwOrder = 1;
    r.s().thrown = 0;
    const rose = new Map<number, unknown>();
    while (r.engine.world.tick < 90) {
      tick(r);
      for (const k of r.s().corpses) if (!rose.has(k.rose)) rose.set(k.rose, k.npc.spawn.tile);
    }
    expect([...rose.values()].slice(0, 3)).toEqual([tile(4199, 5534), tile(4199, 5529), tile(4190, 5527)]);
    for (const o of THROW_ORDERS) for (const t of o) expect(THROW_TILES).toContainEqual(t);
    expect(THROW_ORDERS[0]!).toHaveLength(60);
  });

  it('a corpse walks straight along the longer gap, then diagonally (S: 4199,5529 W, then NW x5 to 4193,5534)', () => {
    const path = [tile(4199, 5529)];
    for (let next = corpseStep(path[0]!); next; next = corpseStep(path[path.length - 1]!)) path.push(next);
    expect(path).toEqual([
      tile(4199, 5529), tile(4198, 5529), tile(4197, 5530), tile(4196, 5531), tile(4195, 5532), tile(4194, 5533), tile(4193, 5534),
    ]);
    // S: from 4188,5543 straight south 4 tiles, then diagonal to 4190,5537.
    const north = [tile(4188, 5543)];
    for (let next = corpseStep(north[0]!); next; next = corpseStep(north[north.length - 1]!)) north.push(next);
    expect(north[4]).toEqual(tile(4188, 5539));
    expect(north[north.length - 1]).toEqual(tile(4190, 5537));
  });

  it('a corpse bound beside him is absorbed only 2 ticks after its last bound tick (W: freeze them next to him)', () => {
    const r = start({ [PHASE2_OPTION]: true });
    tick(r);
    r.inst().practice!('corpse', r.ctx());
    const k = r.s().corpses[0]!;
    for (let i = 0; i < 20 && k.arrivedAt === null; i++) tick(r);
    k.frozenUntil = r.engine.world.tick + 10;
    runTo(r, k.frozenUntil);
    expect(k.absorbedAt).toBeNull();
    runTo(r, k.frozenUntil + ABSORB_AFTER);
    expect(k.absorbedAt).toBe(k.frozenUntil + ABSORB_AFTER);
  });

  it('after a second absorption his next attack is the blast; it hits 3 ticks on through any prayer and the next attack is 10 after it', () => {
    const r = start({ [PHASE2_OPTION]: true });
    r.ctx().placePlayer(tile(4185, 5540));
    runTo(r, 3);
    r.inst().practice!('blast', r.ctx());
    tick(r, [pk.pray('protect_from_missiles')]);
    const rs = runTo(r, 40);
    const blast = logTicks(r, 'blast')[0]!;
    expect(blast).toBe(r.s().startTick + P2_FIRST);
    expect(hitsBy(rs, 'Xarth blast').map((h) => h.tick)).toEqual([blast + BLAST_HIT]);
    expect(Math.min(...logTicks(r, 'ranged').filter((t) => t > blast))).toBe(blast + AFTER_P2_BLAST);
  });

  it('a ranged slot becomes his melee when the player stands beside him; melee hurts him in phase 2', () => {
    const r = start({ [PHASE2_OPTION]: true });
    r.ctx().placePlayer(tile(4189, 5535));
    runTo(r, 20);
    expect(logTicks(r, 'melee').length).toBeGreaterThan(0);
    expect(logTicks(r, 'ranged')).toHaveLength(0);
    const c = r.inst().controller(live(r))!;
    expect(c.modifyIncoming!(live(r), { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 30 }, r.ctx())).toBe(30);
  });
});

describe('Xarth: burn (W: 8% a stack, at most 8; S: damage = stacks, every 4 ticks)', () => {
  it('a fireball that hurts sets the player alight: a burn of 1 a tick on, then every 4', () => {
    const r = start();
    r.ctx().placePlayer(tile(4185, 5535));
    const rs = runTo(r, 26);
    const fb = hitsBy(rs, 'Xarth magic').find((h) => h.e.damage > 0);
    expect(fb).toBeDefined();
    const burns = hitsBy(rs, 'Burn');
    expect(burns[0]!.tick).toBe(fb!.tick + 1);
    expect(burns[0]!.e.damage).toBe(1);
    expect(burns[1]!.tick - burns[0]!.tick).toBe(4);
  });

  it('a damaging fireball restarts the burn clock: the next burn 1 tick after it, also with a burn running (S, R: 81 of 81)', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const r = start({}, seed);
      r.ctx().placePlayer(tile(4185, 5535));
      const rs = runTo(r, 26);
      const burns = hitsBy(rs, 'Burn').map((h) => h.tick);
      for (const fb of hitsBy(rs, 'Xarth magic').filter((h) => h.e.damage > 0 && h.tick < 25)) expect(burns).toContain(fb.tick + 1);
    }
    // Off the beat (S 185 -> 186, 220 -> 221): a second one 2 ticks after the first burn moves the clock.
    const r = start({ [PHASE2_OPTION]: true });
    r.ctx().placePlayer(tile(4185, 5540));
    runTo(r, 2, () => (r.s().fires.clear(), []));
    r.inst().onPlayerHit!(5, 'Xarth magic', r.ctx());
    const first = tick(r);
    tick(r);
    r.inst().onPlayerHit!(5, 'Xarth magic', r.ctx());
    const rs = [first, ...runTo(r, first.tick + 8, () => (r.s().fires.clear(), []))];
    expect(hitsBy(rs, 'Burn').map((h) => h.tick)).toEqual([first.tick, first.tick + 2, first.tick + 6]);
  });

  it('a blast restarts it too: the next burn 4 ticks after the blast lands (R 20 of 20)', () => {
    const r = start({ [PHASE2_OPTION]: true });
    r.ctx().placePlayer(tile(4185, 5540));
    runTo(r, 2);
    r.s().fires.clear();
    r.inst().onPlayerHit!(5, 'Xarth magic', r.ctx());
    tick(r);
    r.inst().practice!('blast', r.ctx());
    const rs = runTo(r, 30, () => (r.s().fires.clear(), []));
    const hit = hitsBy(rs, 'Xarth blast')[0]!.tick;
    const after = hitsBy(rs, 'Burn').filter((h) => h.tick > hit).map((h) => h.tick);
    expect(after[0]).toBe(hit + BURN_FIRST.blast);
  });

  it('standing on a fire adds a stack and burns every tick on it', () => {
    const r = start({ [PHASE2_OPTION]: true });
    runTo(r, 2);
    const fire = [...r.s().fires.values()][0]!;
    r.ctx().placePlayer(fire);
    const rs = runTo(r, 5);
    const burns = hitsBy(rs, 'Burn').map((h) => h.e.damage);
    expect(burns).toEqual([1, 2, 3]);
    expect(r.inst().stacks(r.engine.world.tick)).toBe(3);
  });
});

describe('Xarth: the manifest and the end', () => {
  it('assets() hold every npc, seq, spotanim, sound and loc the fight emits', () => {
    const r = start();
    r.ctx().placePlayer(tile(4185, 5535));
    runTo(r, 400, () => [pk.attack(r.boss.index)]);
    const a = xarthEncounter.assets({});
    const e = r.emitted;
    for (const id of e.npcs) expect(a.npcs).toContain(id);
    for (const id of e.seqs) expect(a.seqs).toContain(id);
    for (const id of e.spots) expect(a.spotAnims).toContain(id);
    for (const id of e.sounds) expect(a.sounds).toContain(id);
    for (const id of e.locs) expect(a.locs).toContain(id);
    expect(a.npcs).toContain(xarthEncounter.info.lobbyNpcId);
    for (const id of xarthEncounter.info.showcase!.seqs) expect(a.seqs).toContain(id);
  });

  it('the bind sends synth 7099 and 154 on its tick and 154 on the next two (S t171-173)', () => {
    const r = start();
    r.ctx().placePlayer(NORTH_SHELTER);
    const heard: [number, number][] = [];
    while (r.engine.world.tick < 40) {
      tick(r);
      for (const x of r.engine.snapshot().sounds) if (x.tile === null) heard.push([r.engine.world.tick, x.soundId]);
    }
    const bind = logTicks(r, 'bind')[0]!;
    const synths = (id: number) => heard.filter((h) => h[1] === id).map((h) => h[0]);
    expect(synths(SOUND.bindSynth)).toEqual([bind]);
    expect(synths(SOUND.bound)).toEqual([bind, bind + 1, bind + 2]);
  });

  it('his death: spot 4381 with the death seq, the run is won 6 ticks after', () => {
    const r = start({ [PHASE2_OPTION]: true });
    runTo(r, 3);
    r.ctx().damageNpc(live(r), 5000, { kind: 'player', pid: 0 });
    tick(r);
    const died = r.s().deathTick;
    expect(died).toBeGreaterThanOrEqual(0);
    expect(r.emitted.spots.has(SPOT.death)).toBe(true);
    const rs = runTo(r, died + DEATH_TICKS);
    expect(rs.at(-2)!.status).toBe('running');
    expect(rs.at(-1)!.status).toBe('won');
    expect(r.engine.world.tick).toBe(died + DEATH_TICKS);
  });
});

describe('Xarth: whole fights', () => {
  for (const preset of xarthEncounter.info.presets) {
    it(`${preset.name}: the whole of phase 1, then the bludgeon beside him in phase 2, he dies and the run is won`, () => {
      const r = start({}, 3, preset);
      let rep: TickReport | undefined;
      let swapped = false;
      for (let i = 0; i < 6000 && rep?.status !== 'won'; i++) {
        const p: InputPacket[] = [];
        if (r.s().phase === 'p2' && !swapped) {
          // W Strategies: crush in phase 2 (his crush defence +20); W: melee hurts him only once the pillars are down.
          swapped = true;
          const slot = r.engine.world.player.inventory.findIndex((s) => s?.id === BLUDGEON);
          p.push(pk.inv(slot, BLUDGEON, 1), pk.style(2));
          // A lone scripted bot cannot out-damage one absorbed corpse a cycle (124; S: the solo practice run failed with
          // him back at 97%): phase 2 is entered for real, then he is put at 400 hitpoints for the finish.
          r.ctx().setNpcHp(live(r), 400);
        }
        // Each corpse dies as it rises: stands in for the freeze-and-kill a player does (the bot attacks only him).
        for (const k of corpses(r)) r.ctx().damageNpc(k, 62, { kind: 'player', pid: 0 });
        if (!r.engine.world.player.interaction || p.length > 0) p.push(pk.attack(r.boss.index));
        rep = tick(r, p);
      }
      expect(logTicks(r, 'collapse north').length + logTicks(r, 'collapse east').length + logTicks(r, 'collapse south').length).toBe(3);
      expect(logTicks(r, 'phase 2')).toHaveLength(1);
      expect(r.s().deathTick).toBeGreaterThan(0);
      expect(rep!.status).toBe('won');
    });
  }

  it('with Invincible off and no prayer, standing in the open, the player dies and the run is lost', () => {
    const r = start({ invincible: false });
    r.ctx().placePlayer(tile(4185, 5535));
    let rep: TickReport | undefined;
    for (let i = 0; i < 2000 && rep?.status !== 'lost'; i++) rep = tick(r, [], false);
    expect(rep!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});
