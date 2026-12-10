// The Kalphite Queen on the real engine over her chamber's walk mask (docs/bosses/kalphite-queen.md): each number of
// data.ts pinned, the form change, a full kill with each preset and a death with Invincible off.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, InputPacket, Loadout, NpcController, Prayer, Tile, TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  AIR_DEATH_SEQ_DELAY, AIR_DESPAWN, AIR_FIRST_ATTACK, AIR_SEQ, ATTACK_RANGE, ATTACK_SPEED, CHANGE_DELAY, CRAWL_DEATH_SEQ_DELAY, CRAWL_SEQ,
  MAGIC_AIR, MAGIC_CRAWL, MAX_HIT, NPC, PLANE, QUEEN_TILE, RANGED_AIR, RANGED_CRAWL, RETALIATION_DELAY, SIZE, SPOT, STARTS, flightEnd,
  magicAirDelay, magicCrawlDelay, rangedDelay,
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

/** Every id the fight hands the engine, to check against the manifest. */
interface Emitted { npcs: Set<number>; seqs: Set<number>; spots: Set<number>; sounds: Set<number> }

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout(), heal = true) {
  let inst!: QueenInstance;
  let ctx!: EncounterContext;
  const emitted: Emitted = { npcs: new Set(), seqs: new Set(), spots: new Set(), sounds: new Set() };
  const spy = (c: EncounterContext): EncounterContext => new Proxy(c, {
    get(target, key, recv) {
      const v = Reflect.get(target, key, recv) as unknown;
      if (typeof v !== 'function') return v;
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        if (key === 'spawnNpc') emitted.npcs.add((a[0] as { npcId: number }).npcId);
        if (key === 'playSeq') emitted.seqs.add(a[1] as number);
        if (key === 'spotAnim') emitted.spots.add(a[1] as number);
        if (key === 'projectile') emitted.spots.add((a[0] as { spotAnimId: number }).spotAnimId);
        if (key === 'sound') emitted.sounds.add(a[0] as number);
        if (key === 'soundAt') emitted.sounds.add(a[1] as number);
        return f.apply(target, a);
      };
    },
  });
  // The controllers get the engine's context each tick: hand them the spy too.
  const wrap = (k: NpcController): NpcController => ({
    tick: (n, c) => k.tick(n, spy(c)),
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
type Hit = Extract<CombatEvent, { kind: 'hit' }>;
const hitsOnPlayer = (rs: readonly TickReport[]): (Hit & { at: number })[] =>
  rs.flatMap((x) => x.events.filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'player').map((e) => ({ ...e, at: x.tick })));
const withPrayers = (prayers: Prayer[]): Loadout => loadout({ quickPrayers: prayers });

describe('Kalphite Queen: spawn (data.ts)', () => {
  it('the player at the rope, the grounded Queen 5x5 with 255 hp at her spawn', () => {
    const r = start();
    const q = r.s().boss;
    expect(r.engine.world.player.tile).toEqual(STARTS.Rope);
    expect([q.tile, q.spawn.size, q.maxHp, q.spawn.npcId, q.spawn.standSeq, q.spawn.walkSeq]).toEqual([QUEEN_TILE, SIZE, 255, NPC.crawling, 6239, 6238]);
    expect(r.s().form).toBe('crawling');
  });

  it('In range puts the player 10 tiles from her', () => {
    const r = start({ start: 'In range' });
    const q = r.s().boss;
    expect(r.engine.world.distance({ ...q.tile, size: SIZE }, { ...r.engine.world.player.tile, size: 1 })).toBe(ATTACK_RANGE);
  });

  it('from the rope she walks toward the player until he is in range', () => {
    const r = start();
    runN(r, 30);
    const q = r.s().boss;
    expect(q.tile).not.toEqual(QUEEN_TILE);
    expect(r.s().attacks.length).toBeGreaterThan(0);
    expect(r.s().attacks.every((a) => a.distance <= ATTACK_RANGE)).toBe(true);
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
    for (const a of atks.slice(0, -2)) {
      expect(a.distance).toBe(10);
      expect(a.lands - a.tick).toBe(a.kind === 'ranged' ? 3 : 5);
      expect(hits.some((h) => h.at === a.lands && h.label === `Kalphite Queen ${a.kind}`)).toBe(true);
    }
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT);
  });

  it('in melee reach she also uses melee, which lands on the attack tick', () => {
    const r = start();
    r.ctx().placePlayer(T(QUEEN_TILE.x + 2, QUEEN_TILE.y - 1));
    const rs = runN(r, 200);
    const atks = r.s().attacks;
    expect(new Set(atks.map((a) => a.kind))).toEqual(new Set(['melee', 'ranged', 'magic']));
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
    expect([magicCrawlDelay(1), magicCrawlDelay(10)]).toEqual([2, 5]);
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
  it('the grounded form dies, 6242 3 ticks later, the airborne form 4 after that, its first attack 13 after', () => {
    const r = start({ start: 'In range' });
    runN(r, 5);
    const first = r.s().boss;
    r.ctx().damageNpc(first, 999, PLAYER);
    const died = r.s().crawlDied!;
    expect(died).toBe(r.engine.world.tick);
    runN(r, CRAWL_DEATH_SEQ_DELAY + CHANGE_DELAY + AIR_FIRST_ATTACK + 1);
    expect(r.s().changeTick).toBe(died + CRAWL_DEATH_SEQ_DELAY + CHANGE_DELAY);
    expect(r.engine.world.npcs.map((n) => n.spawn.npcId)).toEqual([NPC.airborne]);
    const q = r.s().boss;
    expect([q.tile, q.hp, q.spawn.standSeq]).toEqual([first.tile, 255, AIR_SEQ.stand]);
    const air = r.s().attacks.filter((a) => a.form === 'airborne');
    expect(air[0]!.tick).toBe(r.s().changeTick! + AIR_FIRST_ATTACK);
    expect(r.s().changeTick! - died).toBe(7);
    // Kill to the first airborne attack: the wiki's 20 ticks.
    expect(air[0]!.tick - died).toBe(20);
    expect(r.emitted.seqs.has(CRAWL_SEQ.death) && r.emitted.seqs.has(AIR_SEQ.emerge) && r.emitted.spots.has(SPOT.shed)).toBe(true);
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
});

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
  it('holds every npc, seq, spotanim and sound the fight emits', () => {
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
    expect(a.npcs).toContain(kalphiteQueenEncounter.info.lobbyNpcId);
    expect(a.regions).toEqual([13972]);
    for (const s of kalphiteQueenEncounter.info.showcase!.seqs) expect(Object.values(CRAWL_SEQ)).toContain(s);
  });
});
