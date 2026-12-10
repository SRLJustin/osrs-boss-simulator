// The Kalphite Queen on the real engine over her chamber's walk mask (docs/bosses/kalphite-queen.md): each number of
// data.ts pinned, the form change, two recorded kills replayed tick by tick, a full kill with each preset and a death
// with Invincible off.

import { describe, expect, it } from 'vitest';
import type {
  CombatEvent, CombatStyle, Encounter, EncounterContext, InputPacket, Loadout, NpcController, Prayer, Tile, TickReport,
} from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  AIR_DEATH_SEQ_DELAY, AIR_DESPAWN, AIR_FIRST_ATTACK, AIR_SEQ, ATTACK_RANGE, ATTACK_SPEED, CHANGE_DELAY, CRAWL_DEATH_SEQ_DELAY,
  CRAWL_DEATH_SEQ_DELAY_MELEE, CRAWL_SEQ, LEGS, MAGIC_AIR, MAGIC_CRAWL, MAX_HIT, NPC, PLANE, QUEEN_TILE, RANGED_AIR, RANGED_CRAWL,
  RETALIATION_DELAY, REVERT_TICKS, SIZE, SOUND, SPOT, STARTS, flightEnd, magicAirDelay, magicCrawlDelay, rangedDelay,
} from './data';
import { createFight, type QueenInstance } from './fight';
import { kalphiteQueenEncounter } from '.';

/** Walk mask of the chamber, region 13972 plane 0 (a SIM_NET dump of buildCollision), y 9517 down to 9482, x from 3456. */
const MASK = [
  '##############################....##############################', // 9517
  '########################.#...........###########################', // 9516
  '########################..............##########################', // 9515
  '#######################.................########################', // 9514
  '######################..................########################', // 9513
  '######################..................########################', // 9512
  '#####################....................#######################', // 9511
  '###################.......................######################', // 9510
  '##################........................######################', // 9509
  '##################..........................####################', // 9508
  '##################............##.............###################', // 9507
  '#################............####............###################', // 9506
  '################............#.##.#............##################', // 9505
  '################...........#.####.#...........##################', // 9504
  '################..........##########..........##################', // 9503
  '##############............##########..........##################', // 9502
  '#############..............#.####.#...........##################', // 9501
  '#############...............#.##.#............##################', // 9500
  '#############................####..............#################', // 9499
  '###########...................##...............#################', // 9498
  '###########....................................#################', // 9497
  '##########.......................................###############', // 9496
  '##########.........................................#############', // 9495
  '##########...........................................###########', // 9494
  '###########..........................................###########', // 9493
  '############.......................................#.###########', // 9492
  '############....................................################', // 9491
  '#############................................###################', // 9490
  '#############...............................####################', // 9489
  '###############............................#####################', // 9488
  '################..........................#.####################', // 9487
  '################..........................######################', // 9486
  '##################..................#..#.#######################', // 9485
  '###################................#############################', // 9484
  '####################...........#################################', // 9483
  '##########################..#..#################################', // 9482
];

const PLAYER = { kind: 'player', pid: 0 } as const;
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** Every id the fight hands the engine, to check against the manifest, and a per-tick log for the replay checks. */
interface Emitted {
  npcs: Set<number>; seqs: Set<number>; spots: Set<number>; sounds: Set<number>; locs: Set<number>; overheads: (string | null)[];
  log: { tick: number; what: string }[];
}

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout(), heal = true) {
  let inst!: QueenInstance;
  let ctx!: EncounterContext;
  const emitted: Emitted = { npcs: new Set(), seqs: new Set(), spots: new Set(), sounds: new Set(), locs: new Set(), overheads: [], log: [] };
  /** Scripted rng answers for the controllers' draws (attack style, melee seq, spine roll): [bound, value]. */
  const script: [number, number][] = [];
  let scripting = false;
  const spy = (c: EncounterContext): EncounterContext => new Proxy(c, {
    get(target, key, recv) {
      const v = Reflect.get(target, key, recv) as unknown;
      if (typeof v !== 'function') return v;
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        const at = target.now;
        if (key === 'spawnNpc') emitted.npcs.add((a[0] as { npcId: number }).npcId);
        if (key === 'playSeq') {
          emitted.seqs.add(a[1] as number);
          if ((a[0] as { kind: string }).kind === 'npc') emitted.log.push({ tick: at, what: `seq ${a[1] as number}` });
        }
        if (key === 'spotAnim') {
          emitted.spots.add(a[1] as number);
          emitted.log.push({ tick: at, what: `spot ${(a[0] as { kind: string }).kind} ${a[1] as number}` });
        }
        if (key === 'projectile') {
          const p = a[0] as { spotAnimId: number; endCycle: number };
          emitted.spots.add(p.spotAnimId);
          emitted.log.push({ tick: at, what: `proj ${p.spotAnimId} ${p.endCycle}` });
        }
        if (key === 'sound') emitted.sounds.add(a[0] as number);
        if (key === 'soundAt') emitted.sounds.add(a[1] as number);
        if (key === 'addLoc') {
          emitted.locs.add((a[0] as { id: number }).id);
          emitted.log.push({ tick: at, what: `loc ${(a[0] as { id: number }).id}` });
        }
        if (key === 'removeLoc') emitted.log.push({ tick: at, what: 'loc del' });
        if (key === 'transformNpc') emitted.log.push({ tick: at, what: `form ${(a[1] as { npcId: number }).npcId}` });
        if (key === 'setNpcOverhead') emitted.overheads.push(a[1] as string | null);
        if (key === 'despawnNpc') emitted.log.push({ tick: at, what: 'despawn' });
        return f.apply(target, a);
      };
    },
  });
  // The controllers get the engine's context each tick: hand them the spy too.
  const wrap = (k: NpcController): NpcController => ({
    tick: (n, c) => {
      scripting = true;
      try { k.tick(n, spy(c)); } finally { scripting = false; }
    },
    modifyIncoming: (n, h, c) => k.modifyIncoming!(n, h, spy(c)),
    onHit: (n, d, b, c, src) => k.onHit?.(n, d, b, spy(c), src),
    onDeath: (n, c) => k.onDeath?.(n, spy(c)),
  });
  const enc: Encounter = {
    ...kalphiteQueenEncounter,
    create: (c) => {
      ctx = spy(c);
      inst = createFight(ctx);
      const own = inst.controller.bind(inst);
      return { ...inst, controller: (n) => { const k = own(n); return k && wrap(k); } };
    },
  };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: collisionFromMask(MASK, 3456, 9482),
    items: createItemTables(), assets: NO_ASSETS, seed,
  });
  const rng = engine.world.rng as { int: (n: number) => number };
  const int = rng.int.bind(rng);
  rng.int = (n: number) => {
    if (!scripting || script.length === 0) return int(n);
    const [bound, value] = script.shift()!;
    if (bound !== n) throw new Error(`scripted draw for bound ${bound}, fight asked ${n}`);
    return value;
  };
  const top = () => {
    if (heal) (engine.world.player.skills.hitpoints as { current: number }).current = 99;
  };
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, top, emitted, script };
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
type Hit = Extract<CombatEvent, { kind: 'hit' }>;
const hitsOnPlayer = (rs: readonly TickReport[]): (Hit & { at: number })[] =>
  rs.flatMap((x) => x.events.filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'player').map((e) => ({ ...e, at: x.tick })));
const withPrayers = (prayers: Prayer[]): Loadout => loadout({ quickPrayers: prayers });

/** A hit by the player on her of a given style, landing now (the style reaches modifyIncoming as a real hit's does). */
function land(r: Run, style: CombatStyle, damage: number): void {
  const q = r.s().boss;
  r.inst().controller(q)!.modifyIncoming!(q, { source: PLAYER, style, damage }, r.ctx());
  r.ctx().damageNpc(q, damage, PLAYER);
}

describe('Kalphite Queen: spawn (data.ts)', () => {
  it('the player at the rope, the grounded Queen 5x5 with 255 hp at her spawn, Protect from Magic and Missiles shown', () => {
    const r = start();
    const q = r.s().boss;
    expect(r.engine.world.player.tile).toEqual(STARTS.Rope);
    expect([q.tile, q.spawn.size, q.maxHp, q.spawn.npcId, q.spawn.standSeq, q.spawn.walkSeq]).toEqual([QUEEN_TILE, SIZE, 255, NPC.crawling, 6239, 6238]);
    expect(r.s().form).toBe('crawling');
    expect(r.emitted.overheads).toEqual(['ranged_magic']);
  });

  it('In range puts the player 10 tiles from her', () => {
    const r = start({ start: 'In range' });
    const q = r.s().boss;
    expect(r.engine.world.distance({ ...q.tile, size: SIZE }, { ...r.engine.world.player.tile, size: 1 })).toBe(ATTACK_RANGE);
  });

  it('aggressive: she stands while the player is out of range and attacks on the first tick he is within 10', () => {
    const r = start();
    runN(r, 30);
    expect(r.s().boss.tile).toEqual(QUEEN_TILE);
    expect(r.s().attacks).toEqual([]);
    r.ctx().placePlayer(T(3489, 9493));
    runN(r, 3);
    expect(r.s().attacks).toEqual([]);
    r.ctx().placePlayer(T(3488, 9493));
    runN(r, 1);
    expect(r.s().attacks.map((a) => [a.tick, a.distance])).toEqual([[r.engine.world.tick, 10]]);
  });

  it('once engaged she walks toward a player who steps out of range', () => {
    const r = start({ start: 'In range' });
    runN(r, 2);
    r.ctx().placePlayer(T(3505, 9493));
    runN(r, 30);
    expect(r.s().boss.tile).not.toEqual(QUEEN_TILE);
    expect(r.s().attacks.every((a) => a.distance <= ATTACK_RANGE)).toBe(true);
  });

  it('a step that brings her in range attacks on that same tick (R545 t2606, t2691)', () => {
    const r = start({ start: 'In range' });
    runN(r, 1);
    const first = r.s().attacks[0]!.tick;
    runN(r, ATTACK_SPEED - 1);
    r.ctx().placePlayer(T(3489, 9493));
    runN(r, 1);
    const q = r.s().boss;
    expect(q.tile.x).toBe(QUEEN_TILE.x + 1);
    expect(r.s().attacks.map((a) => [a.tick, a.distance])).toEqual([[first, 10], [first + ATTACK_SPEED, 10]]);
  });

  it('a hit from out of range engages her', () => {
    const r = start();
    runN(r, 2);
    land(r, 'magic', 5);
    runN(r, 10);
    expect(r.s().boss.tile).not.toEqual(QUEEN_TILE);
  });
});

describe('Kalphite Queen: attacks (recordings, wiki Kalphite_Queen 15430025)', () => {
  it('every 4 ticks from range, only ranged and magic, each landing after its delay', () => {
    const r = start({ start: 'In range' });
    const rs = runN(r, 200);
    const atks = r.s().attacks;
    expect(atks.length).toBeGreaterThan(40);
    for (let i = 1; i < atks.length; i++) expect(atks[i]!.tick - atks[i - 1]!.tick).toBe(ATTACK_SPEED);
    expect(new Set(atks.map((a) => a.kind))).toEqual(new Set(['ranged', 'magic']));
    const hits = hitsOnPlayer(rs);
    for (const a of atks.slice(0, -3)) {
      expect(a.distance).toBe(10);
      expect(a.lands - a.tick).toBe(a.kind === 'ranged' ? 3 : 9);
      expect(hits.some((h) => h.at === a.lands && h.label === `Kalphite Queen ${a.kind}`)).toBe(true);
    }
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT);
  });

  it('in melee reach she also uses melee (jaws 6241 or claws 1185), which lands on the attack tick', () => {
    const r = start();
    r.ctx().placePlayer(T(QUEEN_TILE.x + 2, QUEEN_TILE.y - 1));
    const rs = runN(r, 200);
    const atks = r.s().attacks;
    expect(new Set(atks.map((a) => a.kind))).toEqual(new Set(['melee', 'ranged', 'magic']));
    expect(new Set(atks.filter((a) => a.kind === 'melee').map((a) => a.seq))).toEqual(new Set([CRAWL_SEQ.melee, CRAWL_SEQ.claws]));
    // Jaws 6241 play synth 563, claws 1185 synth 574 (R1511 + R1864, 37 of 37).
    expect([SOUND.meleeCrawl, SOUND.meleeClaws].every((id) => r.emitted.sounds.has(id))).toBe(true);
    const hits = hitsOnPlayer(rs);
    for (const a of atks.filter((x) => x.kind === 'melee')) {
      expect(a.lands).toBe(a.tick);
      expect(hits.some((h) => h.at === a.tick && h.label === 'Kalphite Queen melee')).toBe(true);
    }
    // Distance 1: ranged 1 tick, grounded magic 2 ticks.
    expect(atks.filter((a) => a.kind === 'ranged').every((a) => a.lands - a.tick === 1)).toBe(true);
    expect(atks.filter((a) => a.kind === 'magic').every((a) => a.lands - a.tick === 2)).toBe(true);
  });

  it('never attacks from under her', () => {
    const r = start();
    r.ctx().placePlayer(T(QUEEN_TILE.x + 2, QUEEN_TILE.y + 2));
    runN(r, 30);
    expect(r.s().attacks).toEqual([]);
  });

  it('flight times and hit delays per distance', () => {
    expect([flightEnd(RANGED_CRAWL, 1), flightEnd(RANGED_CRAWL, 10), flightEnd(RANGED_AIR, 2), flightEnd(RANGED_AIR, 9)]).toEqual([34, 106, 42, 98]);
    expect([flightEnd(MAGIC_CRAWL, 1), flightEnd(MAGIC_CRAWL, 9), flightEnd(MAGIC_CRAWL, 10)]).toEqual([55, 175, 190]);
    expect([flightEnd(MAGIC_AIR, 1), flightEnd(MAGIC_AIR, 2), flightEnd(MAGIC_AIR, 10)]).toEqual([19, 22, 46]);
    expect([1, 2, 4, 5, 9, 10].map(rangedDelay)).toEqual([1, 1, 1, 2, 3, 3]);
    // Grounded orbs, prayer-matched splats (data.ts): R1864 d 2, R545 d 3 / 8 / 9 / 10, R1511 d 4 / 5.
    expect([1, 2, 3, 4, 5, 8, 9, 10].map(magicCrawlDelay)).toEqual([2, 3, 4, 5, 5, 8, 8, 9]);
    expect([1, 2, 5, 9, 10].map(magicAirDelay)).toEqual([0, 1, 1, 2, 2]);
  });

  it('Protect from Magic blocks her magic, Protect from Missiles her spines', () => {
    const m = start({ start: 'In range', quickPrayersOn: true }, 3, withPrayers(['protect_from_magic']));
    const mh = hitsOnPlayer(runN(m, 120));
    expect(mh.filter((h) => h.label === 'Kalphite Queen magic').every((h) => h.damage === 0)).toBe(true);
    expect(mh.filter((h) => h.label === 'Kalphite Queen ranged').some((h) => h.damage > 0)).toBe(true);
    const g = start({ start: 'In range', quickPrayersOn: true }, 3, withPrayers(['protect_from_missiles']));
    const gh = hitsOnPlayer(runN(g, 120));
    expect(gh.filter((h) => h.label === 'Kalphite Queen ranged').every((h) => h.damage === 0)).toBe(true);
  });

  it('ranged and magic always hit: unprayed, nearly every one deals damage', () => {
    const r = start({ start: 'In range' }, 5);
    const hs = hitsOnPlayer(runN(r, 400)).filter((h) => h.label !== 'Kalphite Queen melee');
    expect(hs.length).toBeGreaterThan(80);
    expect(hs.filter((h) => h.damage === 0).length / hs.length).toBeLessThan(0.1);
  });

  it('a spine that rolls above 0 drains a prayer point, prayed or not', () => {
    const r = start({ start: 'In range' }, 9);
    const before = r.engine.world.player.prayerPoints;
    runN(r, 120);
    expect(r.s().drains).toBeGreaterThan(5);
    expect(before - r.engine.world.player.prayerPoints).toBe(r.s().drains);
  });

  it('a hit while out of combat holds her attack 2 ticks (flinching)', () => {
    expect(RETALIATION_DELAY).toBe(2);
    const r = start();
    runN(r, 1);
    const t0 = r.engine.world.tick;
    r.ctx().damageNpc(r.s().boss, 5, PLAYER);
    expect(r.s().nextAttack).toBe(t0 + 2);
  });
});

describe('Kalphite Queen: the form change (recordings, 52 kills)', () => {
  it('one npc: the grounded form dies, 6242 3 ticks after a ranged kill, transformed 4 after that, first attack 13 after', () => {
    const r = start({ start: 'In range' });
    runN(r, 5);
    const first = r.s().boss;
    (first as { defence: number }).defence = 200;
    land(r, 'ranged', 999);
    const died = r.s().crawlDied!;
    expect(died).toBe(r.engine.world.tick);
    runN(r, CRAWL_DEATH_SEQ_DELAY + CHANGE_DELAY + AIR_FIRST_ATTACK + 1);
    expect(r.s().changeTick).toBe(died + CRAWL_DEATH_SEQ_DELAY + CHANGE_DELAY);
    // The game's transformation: same npc (index), full hp, the Defence drain kept [W].
    expect(r.engine.world.npcs.map((n) => [n.index, n.spawn.npcId])).toEqual([[first.index, NPC.airborne]]);
    const q = r.s().boss;
    expect(q).toBe(first);
    expect([q.tile, q.hp, q.dead, q.defence, q.spawn.standSeq, q.spawn.combat.defenceBonus.magic]).toEqual([QUEEN_TILE, 255, false, 200, AIR_SEQ.stand, 10]);
    expect(r.emitted.overheads).toEqual(['ranged_magic', 'melee']);
    const air = r.s().attacks.filter((a) => a.form === 'airborne');
    expect(air[0]!.tick).toBe(r.s().changeTick! + AIR_FIRST_ATTACK);
    expect(r.s().changeTick! - died).toBe(7);
    // Kill to the first airborne attack: the wiki's 20 ticks.
    expect(air[0]!.tick - died).toBe(20);
    expect(r.emitted.seqs.has(CRAWL_SEQ.death) && r.emitted.seqs.has(AIR_SEQ.emerge) && r.emitted.spots.has(SPOT.shed)).toBe(true);
    expect(r.emitted.locs).toEqual(new Set([LEGS.id]));
    // The legs go 9 ticks after the change (52 of 52 kills).
    expect(r.emitted.log.filter((e) => e.what === 'loc del').map((e) => e.tick)).toEqual([r.s().changeTick! + LEGS.ticks]);
  });

  it('a melee kill holds the grounded death seq one tick more', () => {
    const r = start();
    r.ctx().placePlayer(T(QUEEN_TILE.x + 2, QUEEN_TILE.y - 1));
    runN(r, 3);
    land(r, 'melee', 999);
    const died = r.s().crawlDied!;
    runN(r, CRAWL_DEATH_SEQ_DELAY_MELEE + CHANGE_DELAY);
    expect(r.emitted.log.filter((e) => e.what === `seq ${CRAWL_SEQ.death}`).map((e) => e.tick)).toEqual([died + CRAWL_DEATH_SEQ_DELAY_MELEE]);
    expect(r.s().changeTick).toBe(died + CRAWL_DEATH_SEQ_DELAY_MELEE + CHANGE_DELAY);
  });

  it('while dead the player cannot attack her and hits in flight are lost; he attacks the new form again', () => {
    const r = start({ start: 'In range' });
    runN(r, 2);
    const q = r.s().boss;
    land(r, 'ranged', 999);
    const rs = runN(r, 3, () => [{ t: 0, frameId: 0, kind: 'opnpc', index: q.index, op: 2 }]);
    expect(rs.every((x) => x.refused.length === 1)).toBe(true);
    runN(r, CHANGE_DELAY + 1);
    expect(r.s().form).toBe('airborne');
    const ok = runN(r, 1, () => [{ t: 0, frameId: 0, kind: 'opnpc', index: q.index, op: 2 }]);
    expect(ok[0]!.refused).toEqual([]);
  });

  it('the airborne form uses its own seqs, spines and orb timings', () => {
    const r = start();
    r.inst().practice!('airborne', r.ctx());
    r.ctx().placePlayer(T(QUEEN_TILE.x + 2, QUEEN_TILE.y - 1));
    runN(r, 120);
    const air = r.s().attacks.filter((a) => a.form === 'airborne');
    expect(new Set(air.map((a) => a.kind))).toEqual(new Set(['melee', 'ranged', 'magic']));
    expect(air.filter((a) => a.kind === 'magic').every((a) => a.lands === a.tick)).toBe(true);
    for (const id of [AIR_SEQ.melee, AIR_SEQ.ranged, AIR_SEQ.magic]) expect(r.emitted.seqs.has(id)).toBe(true);
    expect(r.emitted.spots.has(SPOT.spinesAir) && r.emitted.spots.has(SPOT.castAir)).toBe(true);
  });

  it('the airborne form dies: 6233 a tick later, gone 6 after, the fight is won', () => {
    const r = start();
    r.inst().practice!('airborne', r.ctx());
    runN(r, 2);
    r.ctx().damageNpc(r.s().boss, 999, PLAYER);
    const died = r.s().airDied!;
    const rs = runN(r, AIR_DEATH_SEQ_DELAY + AIR_DESPAWN + 2);
    expect(rs.find((x) => x.tick === died + AIR_DEATH_SEQ_DELAY + AIR_DESPAWN)!.status).toBe('won');
    expect(rs.filter((x) => x.tick < died + AIR_DEATH_SEQ_DELAY + AIR_DESPAWN).every((x) => x.status === 'running')).toBe(true);
    expect(r.emitted.seqs.has(AIR_SEQ.death)).toBe(true);
  });

  it('alive 2000 ticks the airborne form reverts with its hp; killed again, a full-health airborne form emerges', () => {
    const r = start();
    r.inst().practice!('airborne', r.ctx());
    const q = r.s().boss;
    r.ctx().setNpcHp(q, 100);
    runN(r, REVERT_TICKS + 1);
    expect([r.s().form, q.spawn.npcId, q.hp]).toEqual(['crawling', NPC.crawling, 100]);
    expect(r.emitted.overheads.at(-1)).toBe('ranged_magic');
    land(r, 'ranged', 999);
    runN(r, CRAWL_DEATH_SEQ_DELAY + CHANGE_DELAY + 1);
    expect([r.s().form, q.hp]).toEqual(['airborne', 255]);
  });
});

/**
 * Two recorded kills replayed with the recorded player tiles, his hits on her and her style picks and spine rolls
 * scripted into the rng (the engine still rolls her melee). Recorded ticks map to sim ticks by a fixed base. Her
 * events per tick (seqs, projectiles with end cycle, spotanims, the form change, the legs loc) and her hit ticks on
 * the player must match the transcript.
 */
interface Kill {
  base: number;
  queen?: Tile;
  /** Player tiles from a recorded tick. */
  tiles: [number, Tile][];
  /** Her attacks: recorded tick, style index drawn, then the grounded melee seq draw (0 jaws, 1 claws) or the spine roll. */
  draws: [number, number, number][];
  /** His hits on her: recorded tick, style, damage. */
  hits: [number, CombatStyle, number][];
  /** Her emitted events by recorded tick (transcript lines). */
  expect: [number, string][];
  /** Her hits on the player: recorded tick, damage (-1 = any: the engine's melee roll). */
  playerHits: [number, number][];
  won: number;
}

/** bound = the style draw's bound: 1 out of melee reach (ranged / magic), 2 in it (melee / ranged / magic). */
function replayKill(k: Kill, bound: number) {
  const r = start({ start: 'In range', quickPrayersOn: true }, 11, withPrayers(['protect_from_magic']));
  if (k.queen) r.ctx().moveNpc(r.s().boss, k.queen, 'teleport');
  const sim = (rec: number) => rec - k.base;
  const tiles = new Map(k.tiles.map(([t, tile]) => [sim(t), tile]));
  if (tiles.has(0)) r.ctx().placePlayer(tiles.get(0)!);
  const draws = new Map(k.draws.map(([t, ...d]) => [sim(t), d]));
  const reports: TickReport[] = [];
  const end = sim(k.won);
  for (let t = 1; t <= end; t++) {
    const tile = tiles.get(t);
    if (tile) r.ctx().placePlayer(tile);
    const d = draws.get(t);
    if (d) {
      const [style, extra] = d as [number, number];
      r.script.push([bound, style]);
      const kind = (bound === 2 ? ['melee', 'ranged', 'magic'] : ['ranged', 'magic'])[style];
      if (kind === 'melee' && r.s().form === 'crawling') r.script.push([1, extra]);
      if (kind === 'ranged') r.script.push([MAX_HIT, extra]);
    }
    r.top();
    reports.push(r.engine.runTick([]));
    expect(r.script).toEqual([]);
    for (const [ht, style, dmg] of k.hits) if (sim(ht) === t) land(r, style, dmg);
  }
  return { r, reports, sim };
}

describe('Kalphite Queen: recorded kills replayed', () => {
  it('replays/community/bosses/OSRS-KalphiteQueen-545-rev227-LeaguesV kill 1 (t2427..2485, twisted bow at distance 10 then 2)', () => {
    const P = T(3484, 9493), Q = T(3470, 9498);
    const k: Kill = {
      base: 2427, queen: Q,
      tiles: [[2427, P], [2450, T(3474, 9496)]],
      // At distance 10 the draw is [ranged, magic]; at distance 2 too.
      draws: [[2428, 1, 0], [2432, 1, 0], [2436, 1, 0], [2440, 0, 0], [2444, 0, 0], [2465, 0, 2], [2469, 1, 0], [2473, 1, 0], [2477, 1, 0]],
      hits: [
        [2431, 'ranged', 24], [2433, 'ranged', 57], [2435, 'ranged', 27], [2437, 'ranged', 23], [2439, 'ranged', 24], [2441, 'ranged', 57],
        [2443, 'ranged', 29], [2445, 'ranged', 14],
        [2466, 'ranged', 30], [2468, 'ranged', 38], [2470, 'ranged', 49], [2472, 'ranged', 27], [2474, 'ranged', 76], [2476, 'ranged', 24],
        [2478, 'ranged', 11],
      ],
      expect: [
        [2428, 'seq 1172'], [2428, 'spot npc 278'], [2428, 'proj 280 190'], [2428, 'spot player 281'],
        [2432, 'seq 1172'], [2432, 'spot npc 278'], [2432, 'proj 280 190'], [2432, 'spot player 281'],
        [2436, 'seq 1172'], [2436, 'spot npc 278'], [2436, 'proj 280 190'], [2436, 'spot player 281'],
        [2440, 'seq 6240'], [2440, 'proj 288 106'], [2444, 'seq 6240'], [2444, 'proj 288 106'],
        [2448, 'seq 6242'],
        [2452, 'form 965'], [2452, 'spot npc 1055'], [2452, 'seq 6270'], [2452, 'loc 23591'], [2461, 'loc del'],
        [2465, 'seq 6234'], [2465, 'proj 289 42'],
        [2469, 'seq 1170'], [2469, 'spot npc 279'], [2469, 'proj 280 22'], [2469, 'spot player 281'],
        [2473, 'seq 1170'], [2473, 'spot npc 279'], [2473, 'proj 280 22'], [2473, 'spot player 281'],
        [2477, 'seq 1170'], [2477, 'spot npc 279'], [2477, 'proj 280 22'], [2477, 'spot player 281'],
        [2479, 'seq 6233'], [2485, 'despawn'],
      ],
      // Orbs land 9 ticks after the cast at distance 10, spines 3; the recording's other splats are the guardians'.
      playerHits: [[2437, 0], [2441, 0], [2443, 0], [2445, 0], [2447, 0], [2466, 2], [2470, 0], [2474, 0], [2478, 0]],
      won: 2485,
    };
    check(k, 1);
  });

  it('replays/community/bosses/OSRS-KalphiteQueen-1864-rev227-LeaguesV kill at t2126..2237 (melee from her south side)', () => {
    const k: Kill = {
      base: 2126,
      tiles: [[2126, T(3475, 9495)]],
      // In melee reach the draw is [melee, ranged, magic]; the grounded melee seq [6241, 1185].
      draws: [
        [2127, 1, 10], [2131, 2, 0], [2135, 0, 0], [2139, 1, 13], [2143, 2, 0], [2147, 0, 0], [2151, 0, 1], [2155, 1, 13], [2159, 0, 0],
        [2163, 0, 0], [2167, 2, 0], [2171, 0, 0],
        [2192, 1, 16], [2196, 2, 0], [2200, 0, 0], [2204, 2, 0], [2208, 0, 0], [2212, 2, 0], [2216, 0, 0], [2220, 0, 0], [2224, 2, 0],
        [2228, 1, 16],
      ],
      hits: [
        [2129, 'melee', 0], [2132, 'melee', 6], [2135, 'melee', 5], [2138, 'melee', 58], [2141, 'melee', 48], [2144, 'melee', 40],
        [2147, 'melee', 28], [2150, 'melee', 12], [2153, 'melee', 3], [2162, 'melee', 0], [2165, 'melee', 10], [2168, 'melee', 26],
        [2171, 'melee', 19],
        [2194, 'melee', 0], [2197, 'melee', 12], [2200, 'melee', 44], [2200, 'melee', 7], [2203, 'melee', 0], [2206, 'melee', 0],
        [2209, 'melee', 7], [2212, 'melee', 0], [2215, 'melee', 48], [2218, 'melee', 14], [2221, 'melee', 59], [2224, 'melee', 9],
        [2227, 'melee', 6], [2230, 'melee', 49],
      ],
      expect: [
        [2127, 'seq 6240'], [2127, 'proj 288 34'], [2131, 'seq 1172'], [2131, 'spot npc 278'], [2131, 'proj 280 55'], [2131, 'spot player 281'],
        [2135, 'seq 6241'], [2139, 'seq 6240'], [2139, 'proj 288 34'], [2143, 'seq 1172'], [2143, 'spot npc 278'], [2143, 'proj 280 55'],
        [2143, 'spot player 281'], [2147, 'seq 6241'], [2151, 'seq 1185'], [2155, 'seq 6240'], [2155, 'proj 288 34'], [2159, 'seq 6241'],
        [2163, 'seq 6241'], [2167, 'seq 1172'], [2167, 'spot npc 278'], [2167, 'proj 280 55'], [2167, 'spot player 281'], [2171, 'seq 6241'],
        [2175, 'seq 6242'], [2179, 'form 965'], [2179, 'spot npc 1055'], [2179, 'seq 6270'], [2179, 'loc 23591'], [2188, 'loc del'],
        [2192, 'seq 6234'], [2192, 'proj 289 34'], [2196, 'seq 1170'], [2196, 'spot npc 279'], [2196, 'proj 280 19'], [2196, 'spot player 281'],
        [2200, 'seq 6235'], [2204, 'seq 1170'], [2204, 'spot npc 279'], [2204, 'proj 280 19'], [2204, 'spot player 281'], [2208, 'seq 6235'],
        [2212, 'seq 1170'], [2212, 'spot npc 279'], [2212, 'proj 280 19'], [2212, 'spot player 281'], [2216, 'seq 6235'], [2220, 'seq 6235'],
        [2224, 'seq 1170'], [2224, 'spot npc 279'], [2224, 'proj 280 19'], [2224, 'spot player 281'], [2228, 'seq 6234'], [2228, 'proj 289 34'],
        [2231, 'seq 6233'], [2237, 'despawn'],
      ],
      // Her melee on t2171, the tick she dies, never lands in the recording; the sim's harness lands his hit after
      // her turn, so that tick is left out.
      playerHits: [
        [2128, 10], [2133, 0], [2135, -1], [2140, 13], [2145, 0], [2147, -1], [2151, -1], [2156, 13], [2159, -1], [2163, -1], [2169, 0],
        [2193, 16], [2196, 0], [2200, -1], [2204, 0], [2208, -1], [2212, 0], [2216, -1], [2220, -1], [2224, 0], [2229, 16],
      ],
      won: 2237,
    };
    check(k, 2);
  });
});

function check(k: Kill, bound: number): void {
  const { r, reports, sim } = replayKill(k, bound);
  // Block seqs (6232 / 6237) follow the player's hits, left out; the rest must match exactly.
  const got = r.emitted.log.filter((e) => e.tick >= 1 && !/^seq (6232|6237)$/.test(e.what)).map((e) => [e.tick + k.base, e.what]);
  expect(got).toEqual(k.expect);
  const hits = hitsOnPlayer(reports).filter((h) => h.label.startsWith('Kalphite Queen') && !(h.at + k.base === 2171 && k.base === 2126));
  expect(hits.map((h) => h.at + k.base)).toEqual(k.playerHits.map(([t]) => t));
  for (const [t, dmg] of k.playerHits) if (dmg >= 0) expect(hits.find((h) => h.at === sim(t))!.damage, `hit t${t}`).toBe(dmg);
  expect(reports.at(-1)!.status).toBe('won');
}

describe('Kalphite Queen: full fights', () => {
  for (const preset of kalphiteQueenEncounter.info.presets) {
    it(`${preset.name}: the player attacks through both forms and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows; the cache rows of the other weapons are checked with SIM_NET (items.test.ts).
      const w = preset.equipment.weapon!.id;
      const covered = createItemTables().combat(w) !== undefined;
      const lo = covered ? preset : { ...preset, equipment: { ...preset.equipment, weapon: { id: 22325, qty: 1 }, ammo: undefined } };
      const r = start({ start: 'In range' }, 7, lo);
      let pt = 0;
      const rs = runN(r, 3000, () => [{ t: pt++, frameId: 0, kind: 'opnpc', index: r.s().boss.index, op: 2 }]);
      expect(r.s().changeTick).not.toBeNull();
      expect(rs.at(-1)!.status).toBe('won');
    });
  }

  it('with Invincible off and no prayers the player dies', () => {
    const r = start({ start: 'In range', invincible: false }, 2, loadout(), false);
    const rs = runN(r, 400);
    expect(rs.at(-1)!.status).toBe('lost');
    expect(r.engine.world.player.dead).toBe(true);
  });
});

describe('Kalphite Queen: manifest', () => {
  it('holds every npc, seq, spotanim, loc and sound the fight emits', () => {
    const a = kalphiteQueenEncounter.assets({});
    const r = start({ start: 'In range' }, 4);
    r.ctx().placePlayer(T(QUEEN_TILE.x + 2, QUEEN_TILE.y - 1));
    runN(r, 120);
    r.ctx().damageNpc(r.s().boss, 999, PLAYER);
    runN(r, 100);
    r.ctx().damageNpc(r.s().boss, 999, PLAYER);
    runN(r, 12);
    expect(r.emitted.sounds.size).toBeGreaterThan(5);
    for (const id of r.emitted.npcs) expect(a.npcs).toContain(id);
    for (const id of r.emitted.seqs) expect(a.seqs).toContain(id);
    for (const id of r.emitted.spots) expect(a.spotAnims).toContain(id);
    for (const id of r.emitted.sounds) expect(a.sounds).toContain(id);
    for (const id of r.emitted.locs) expect(a.locs).toContain(id);
    expect(a.npcs).toEqual([NPC.crawling, NPC.airborne]);
    expect(a.seqs).toContain(LEGS.seq);
    expect(a.npcs).toContain(kalphiteQueenEncounter.info.lobbyNpcId);
    expect(a.regions).toEqual([13972]);
    for (const s of kalphiteQueenEncounter.info.showcase!.seqs) expect(Object.values(CRAWL_SEQ)).toContain(s);
  });
});
