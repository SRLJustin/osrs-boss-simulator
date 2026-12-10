// Thermonuclear smoke devil on the real engine (docs/bosses/smoke-devil.md). [W] = wiki, [K] = the 49 recorded kills
// (replays/_transcripts/poh/community_bosses_OSRS-Gauntlet-1158-rev237-LeaguesVI.txt), the rest the UNVERIFIED values the doc lists.

import { describe, expect, it } from 'vitest';
import type {
  CombatEvent, Encounter, EncounterContext, EncounterInstance, EncounterOptions, HitSpec, InputPacket, ItemStack, Loadout, NpcController,
  PlayerLaunch, Prayer, TickReport, Tile,
} from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  ATTACK_RANGE, ATTACK_SPEED, BOSS_TILE, DEATH_TICKS, MAX_HIT, NPC_ID, PLAYER_START, REGION, SEQ, SMOKE_DAMAGE, SMOKE_EVERY, SOUND, SPOT,
  UNMASKED_HIT, WANDER_RANGE, landTicks, smokeEnd,
} from './data';
import { LABEL, masked, type SmokeDevilInstance } from './fight';
import { smokeDevilEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const one = (id: number): ItemStack => ({ id, qty: 1 });

/** Walk mask of the lair, map squares 9363 + 9619 plane 0 (a SIM_NET dump of buildCollision), y 9463 down to 9435, x from 2346. */
const MASK = [
  '##############################......', // 9463
  '##############################......', // 9462
  '###############################.....', // 9461
  '############....##.........#####....', // 9460
  '#######.......................###...', // 9459
  '######........................####..', // 9458
  '#####.........................#####.', // 9457
  '#####..........................####.', // 9456
  '#####..........................###..', // 9455
  '####...........................##...', // 9454
  '####...........................##...', // 9453
  '####...........................##...', // 9452
  '####...........................##...', // 9451
  '####...........................##...', // 9450
  '####...........................###..', // 9449
  '####............................###.', // 9448
  '####............................####', // 9447
  '####............................####', // 9446
  '####............................####', // 9445
  '####...........................####.', // 9444
  '####...........................###..', // 9443
  '#####..........................###..', // 9442
  '######.........................###..', // 9441
  '#######.......................####..', // 9440
  '########......................#####.', // 9439
  '#########..###.....#.#.....########.', // 9438
  '#####################.############..', // 9437
  '#################################...', // 9436
  '################################....', // 9435
];

interface Emitted { seqs: Set<number>; spots: Set<number>; sounds: Set<number>; npcs: Set<number>; hits: HitSpec[] }

function wrapCtx(c: EncounterContext, e: Emitted): EncounterContext {
  return new Proxy(c, {
    get(target, key, recv) {
      const v = Reflect.get(target, key, recv) as unknown;
      if (typeof v !== 'function') return v;
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        if (key === 'playSeq') e.seqs.add(a[1] as number);
        if (key === 'spotAnim' || key === 'mapAnim') e.spots.add(a[1] as number);
        if (key === 'projectile' || key === 'projectileToTile') e.spots.add((a[0] as { spotAnimId: number }).spotAnimId);
        if (key === 'sound' || key === 'soundAt') e.sounds.add(a[key === 'sound' ? 0 : 1] as number);
        if (key === 'spawnNpc') e.npcs.add((a[0] as { npcId: number }).npcId);
        if (key === 'queueHit') e.hits.push(a[0] as HitSpec);
        return f.apply(target, a);
      };
    },
  });
}

function wrapController(ctl: NpcController, e: Emitted): NpcController {
  return {
    tick: (n, c) => ctl.tick(n, wrapCtx(c, e)),
    ...(ctl.onHit ? { onHit: (n, d, b, c, s) => ctl.onHit!(n, d, b, wrapCtx(c, e), s) } : {}),
    ...(ctl.onDeath ? { onDeath: (n, c) => ctl.onDeath!(n, wrapCtx(c, e)) } : {}),
  };
}

const MASKED = loadout({ equipment: { head: one(11865) } });

function start(options: EncounterOptions = {}, seed = 1, l: Loadout = MASKED) {
  let ctx!: EncounterContext;
  let inst!: SmokeDevilInstance;
  const emitted: Emitted = { seqs: new Set(), spots: new Set(), sounds: new Set(), npcs: new Set(), hits: [] };
  /** Runs before the fight's own onTickStart (replay drives). */
  const hooks: { tickStart?: (c: EncounterContext) => void } = {};
  const enc: Encounter = {
    ...smokeDevilEncounter,
    create: (c) => {
      ctx = c;
      inst = smokeDevilEncounter.create(wrapCtx(c, emitted)) as SmokeDevilInstance;
      const wrapped: EncounterInstance = {
        ...inst,
        controller: (n) => {
          const ctl = inst.controller(n);
          return ctl ? wrapController(ctl, emitted) : undefined;
        },
        onTickStart: (c2) => {
          hooks.tickStart?.(c2);
          inst.onTickStart!(wrapCtx(c2, emitted));
        },
        onPlayerAttack: (t, c2, spell, launch) => inst.onPlayerAttack!(t, wrapCtx(c2, emitted), spell, launch),
        onPlayerHit: (d, label, c2, hit) => inst.onPlayerHit!(d, label, wrapCtx(c2, emitted), hit),
        practice: (id, c2) => inst.practice!(id, wrapCtx(c2, emitted)),
      };
      return wrapped;
    },
  };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: true, ...options }, loadout: l,
    collision: collisionFromMask(MASK, 2346, 9435), items: createItemTables(), assets: NO_ASSETS, seed,
  });
  const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC_ID)!;
  return { engine, ctx: () => ctx, s: () => inst.state, inst: () => inst, boss, emitted, hooks };
}
type Run = ReturnType<typeof start>;

function tick(r: Run, packets: InputPacket[] = [], topUp = true): TickReport {
  if (topUp) r.ctx().healPlayer(99, false);
  return r.engine.runTick(packets);
}
const launch = (applyTick: number): PlayerLaunch => ({ style: 'melee', maxHit: 40, damage: 0, accuracy: 'miss', applyTick });
/** Engage it as a player hit landing now would, without the player walking anywhere: it attacks on the next tick. */
const engage = (r: Run): void => r.inst().onPlayerAttack!(r.boss, r.ctx(), undefined, launch(r.ctx().now));
const playerHits = (rep: TickReport) =>
  rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player');
const dist = (r: Run): number => r.engine.world.distance({ ...r.boss.tile, size: 4 }, { ...r.engine.world.player.tile, size: 1 });

describe('Thermonuclear smoke devil', () => {
  it('spawns on (2360, 9452), the player at the crevice, and it wanders by its spawn until attacked [K, W not aggressive]', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(BOSS_TILE).toEqual(T(2360, 9452));
    expect(r.boss.tile).toEqual(BOSS_TILE);
    expect(r.boss.spawn.size).toBe(4);
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      expect(playerHits(tick(r))).toEqual([]);
      expect(Math.abs(r.boss.tile.x - BOSS_TILE.x)).toBeLessThanOrEqual(WANDER_RANGE);
      expect(Math.abs(r.boss.tile.y - BOSS_TILE.y)).toBeLessThanOrEqual(WANDER_RANGE);
      seen.add(`${r.boss.tile.x},${r.boss.tile.y}`);
    }
    expect(seen.size).toBeGreaterThan(3);
    expect(r.s().log).toEqual([]);
  });

  it('attacks 1 tick after the first hit lands, and plays its defend seq as a player attack launches [K 49 of 49]', () => {
    const r = start();
    r.ctx().placePlayer(T(2364, 9450));
    tick(r);
    const now = r.ctx().now;
    r.inst().onPlayerAttack!(r.boss, wrapCtx(r.ctx(), r.emitted), undefined, launch(now + 1));
    expect(r.emitted.seqs.has(SEQ.defend)).toBe(true);
    tick(r);
    expect(r.s().log).toEqual([]);
    tick(r);
    expect(r.s().log[0]!.tick).toBe(now + 2);
  });

  it('a hit landing on it wakes it too', () => {
    const r = start();
    r.ctx().placePlayer(T(2364, 9450));
    r.ctx().damageNpc(r.boss, 5, { kind: 'player', pid: 0 });
    const at = r.ctx().now;
    tick(r);
    expect(r.s().log[0]!.tick).toBe(at + 1);
  });

  it('walks in until the player is within 8 tiles, then attacks every 2 ticks [W range 8, speed 2]', () => {
    const r = start();
    expect(dist(r)).toBeGreaterThan(ATTACK_RANGE);
    engage(r);
    for (let i = 0; i < 40; i++) tick(r);
    const log = r.s().log;
    expect(log.length).toBeGreaterThan(10);
    expect(dist(r)).toBeLessThanOrEqual(ATTACK_RANGE);
    for (let i = 1; i < log.length; i++) expect(log[i]!.tick - log[i - 1]!.tick).toBe(ATTACK_SPEED);
  });

  it('throws the smoke projectile 46 + 10 cycles a tile and lands floor(end / 30) ticks later [K, SD]', () => {
    const r = start();
    r.ctx().placePlayer(T(2369, 9452));
    engage(r);
    const rep = tick(r);
    const at = r.s().log[0]!;
    expect(at.tick).toBe(rep.tick);
    const d = dist(r);
    const p = r.engine.snapshot().projectiles.find((x) => x.spotAnimId === SPOT.smoke)!;
    expect(p).toBeDefined();
    expect([p.startHeight, p.endHeight, p.slope, p.progress]).toEqual([246, 160, 5, 0]);
    expect(at.land - at.tick).toBe(landTicks(smokeEnd(d)));
    expect(smokeEnd(d)).toBe(46 + 10 * d);
    expect([smokeEnd(1), smokeEnd(2), smokeEnd(3), smokeEnd(6)]).toEqual([56, 66, 76, 106]);
    expect([landTicks(56), landTicks(66), landTicks(76)]).toEqual([1, 2, 2]);
    expect(r.emitted.sounds.has(SOUND.attack)).toBe(true);
    expect(r.emitted.spots.has(SPOT.impact)).toBe(true);
    const reps = [rep, ...Array.from({ length: 4 }, () => tick(r))];
    const first = reps.find((x) => playerHits(x).length > 0);
    if (first) expect(first.tick).toBeGreaterThanOrEqual(at.land);
  });

  it('hits through Protect from Missiles, never above 8 [W typeless, max hit 8]', () => {
    const r = start({}, 3, { ...MASKED, quickPrayers: ['protect_from_missiles'] as Prayer[] });
    r.ctx().placePlayer(T(2368, 9452));
    engage(r);
    const hits = Array.from({ length: 400 }, () => tick(r, [])).flatMap(playerHits).filter((h) => h.label === LABEL.masked);
    expect(hits.length).toBeGreaterThan(100);
    expect(Math.max(...hits.map((h) => h.damage))).toBeLessThanOrEqual(MAX_HIT);
    expect(hits.some((h) => h.damage > 0)).toBe(true);
    // Magical ranged [W]: its Ranged roll against the player's Magic defence.
    const spec = r.emitted.hits.find((h) => h.label === LABEL.masked)!;
    expect([spec.style, spec.defenceStyle, spec.accuracy, spec.blockedByPrayer]).toEqual(['ranged', 'magic', 'roll', false]);
  });

  it('rolls against Magic defence: magic-defence gear is hit less often than ranged-defence gear', () => {
    const rate = (equipment: Loadout['equipment']): number => {
      const r = start({}, 9, loadout({ equipment: { head: one(11865), ...equipment } }));
      r.ctx().placePlayer(T(2364, 9450));
      engage(r);
      const hits = Array.from({ length: 1200 }, () => tick(r)).flatMap(playerHits).filter((h) => h.label === LABEL.masked);
      return hits.filter((h) => h.damage > 0).length / hits.length;
    };
    // Armadyl (magic defence +110, ranged +90) vs Torva (magic -20, ranged +244): Torva is hit more.
    expect(rate({ body: one(11828), legs: one(11830) })).toBeLessThan(rate({ body: one(26384), legs: one(26386) }));
  });

  it('counts a facemask, a gas mask and slayer helmets as masks [W Smoke_Devil_Dungeon]', () => {
    for (const id of [4164, 1506, 11864, 11865, 19639, 25912]) expect(masked(id)).toBe(true);
    expect(masked(undefined)).toBe(false);
    expect(masked(10828)).toBe(false);
  });

  it('without a mask hits a fixed 15, drains combat stats and Agility to 1 [W] and halves prayer points (UNVERIFIED)', () => {
    const r = start({}, 2, loadout());
    r.ctx().placePlayer(T(2368, 9452));
    engage(r);
    const before = r.engine.world.player.prayerPoints;
    let hit: Extract<CombatEvent, { kind: 'hit' }> | undefined;
    for (let i = 0; i < 10 && !hit; i++) hit = playerHits(tick(r)).find((h) => h.label === LABEL.unmasked);
    expect(hit?.damage).toBe(UNMASKED_HIT);
    expect(r.engine.world.player.prayerPoints).toBeLessThanOrEqual(Math.ceil(before / 2));
    const sk = r.engine.world.player.skills;
    expect([sk.attack, sk.strength, sk.defence, sk.ranged, sk.magic, sk.agility].map((x) => x.current)).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it('the dungeon smoke hurts a player with no mask every 20 ticks, never below 1 hp (UNVERIFIED numbers)', () => {
    const r = start({ invincible: false }, 2, loadout());
    const smoke = Array.from({ length: 200 }, () => tick(r, [], false)).flatMap((rep) =>
      playerHits(rep).filter((h) => h.label === LABEL.smoke)
        .map((h) => ({ tick: rep.tick, damage: h.damage, hp: r.engine.world.player.skills.hitpoints.current })));
    expect(smoke.length).toBeGreaterThan(5);
    for (let i = 1; i < smoke.length; i++) expect(smoke[i]!.tick - smoke[i - 1]!.tick).toBe(SMOKE_EVERY);
    expect(smoke.slice(0, 4).map((h) => h.damage)).toEqual([SMOKE_DAMAGE, SMOKE_DAMAGE, SMOKE_DAMAGE, SMOKE_DAMAGE]);
    // Down to 1 hp, never 0 (natural regeneration adds the odd point between).
    expect(smoke.every((h) => h.hp >= 1)).toBe(true);
    expect(Math.min(...smoke.map((h) => h.hp))).toBeLessThanOrEqual(2);
    expect(r.engine.world.player.dead).toBe(false);
    // A mask keeps it out.
    const m = start({ invincible: false }, 2);
    const masked = Array.from({ length: 100 }, () => tick(m, [], false)).flatMap(playerHits);
    expect(masked).toEqual([]);
  });

  it('the practice action makes the next attack the no-mask one', () => {
    const r = start();
    r.ctx().placePlayer(T(2368, 9452));
    r.inst().practice!('unmasked', r.ctx());
    for (let i = 0; i < 4; i++) tick(r);
    expect(r.s().log[0]!.what).toBe('unmasked');
    expect(r.s().log[1]!.what).toBe('masked');
  });

  it('does not attack a player standing under it [W walk-under method]', () => {
    const r = start();
    r.ctx().placePlayer(T(BOSS_TILE.x + 1, BOSS_TILE.y + 1));
    engage(r);
    const reps = Array.from({ length: 20 }, () => tick(r));
    expect(r.s().log).toEqual([]);
    expect(reps.flatMap(playerHits)).toEqual([]);
  });

  it('dies with seq 3849 and is removed 5 ticks later; the run is won', () => {
    const r = start();
    engage(r);
    tick(r);
    r.ctx().damageNpc(r.boss, 999, { kind: 'player', pid: 0 });
    const died = r.s().deathTick;
    expect(died).toBeGreaterThan(0);
    const reps = Array.from({ length: DEATH_TICKS + 1 }, () => tick(r));
    expect(reps.find((x) => x.tick === died + DEATH_TICKS - 1)!.status).toBe('running');
    expect(reps.find((x) => x.tick === died + DEATH_TICKS)!.status).toBe('won');
    expect(r.emitted.seqs.has(SEQ.death)).toBe(true);
  });
});

describe('Thermonuclear smoke devil: full fights', () => {
  for (const preset of smokeDevilEncounter.info.presets) {
    it(`${preset.name}: the player attacks until it dies and the run is won`, () => {
      expect(preset.inventory.length).toBe(28);
      // Unit tests carry only the hand item rows; a cache-only weapon is swapped for the whip.
      const w = preset.equipment.weapon!.id;
      const sub = createItemTables().combat(w) !== undefined ? preset : { ...preset, equipment: { ...preset.equipment, weapon: one(4151) } };
      const r = start({ quickPrayersOn: true }, 7, sub);
      for (let i = 0; i < 3000 && r.s().deathTick < 0; i++) tick(r, [pk.attack(r.boss.index)]);
      let last: TickReport | null = null;
      for (let i = 0; i < DEATH_TICKS + 1; i++) last = tick(r);
      expect(r.s().deathTick).toBeGreaterThan(0);
      expect(last!.status).toBe('won');
      expect(r.s().log.length).toBeGreaterThan(0);
    });
  }

  it('kills the player with Invincible off and no mask', () => {
    const r = start({ invincible: false }, 4, loadout());
    r.ctx().placePlayer(T(2368, 9452));
    engage(r);
    let last: TickReport | null = null;
    for (let i = 0; i < 200; i++) {
      last = tick(r, [], false);
      if (last.status !== 'running') break;
    }
    expect(last!.status).toBe('lost');
  });

  it('lists every npc, seq, spotanim and sound the fight emits in its manifest', () => {
    const m = smokeDevilEncounter.assets({});
    const r = start({}, 6);
    r.inst().practice!('unmasked', r.ctx());
    for (let i = 0; i < 200; i++) tick(r, [pk.attack(r.boss.index)]);
    r.ctx().damageNpc(r.boss, 999, { kind: 'player', pid: 0 });
    for (let i = 0; i < DEATH_TICKS + 1; i++) tick(r);
    for (const id of r.emitted.seqs) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of r.emitted.spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of r.emitted.sounds) expect(m.sounds ?? [], `sound ${id}`).toContain(id);
    for (const id of r.emitted.npcs) expect(m.npcs, `npc ${id}`).toContain(id);
    expect(m.npcs).toContain(NPC_ID);
    expect(m.regions).toContain(REGION);
    expect(r.emitted.seqs.has(SEQ.attack)).toBe(true);
    expect(smokeDevilEncounter.info.showcase!.seqs.every((s) => (Object.values(SEQ) as number[]).includes(s))).toBe(true);
  });
});

/**
 * Two recorded kills [K t381-t405 (its first) and t844-t866 (its 13th)], per tick: tick, the recorder's tile and the
 * boss's south-west tile at the end of the tick, damage splatted on the boss, boss attack seq (1/0), death seq, removed.
 */
type Row = readonly [number, number, number, number, number, number, number, number, number];
const KILL_1: readonly Row[] = [
  [381, 2372, 9452, 2360, 9452, 0, 0, 0, 0], [382, 2370, 9452, 2360, 9452, 0, 0, 0, 0], [383, 2368, 9452, 2360, 9452, 0, 0, 0, 0],
  [384, 2366, 9452, 2360, 9452, 0, 0, 0, 0], [385, 2364, 9450, 2360, 9452, 0, 0, 0, 0], [386, 2364, 9450, 2360, 9452, 0, 0, 0, 0],
  [387, 2364, 9450, 2360, 9452, 0, 0, 0, 0], [388, 2364, 9450, 2360, 9452, 0, 0, 0, 0], [389, 2364, 9452, 2361, 9453, 0, 0, 0, 0],
  [390, 2364, 9452, 2361, 9453, 15, 0, 0, 0], [391, 2364, 9452, 2361, 9453, 0, 1, 0, 0], [392, 2364, 9452, 2361, 9453, 0, 0, 0, 0],
  [393, 2364, 9452, 2361, 9453, 81, 1, 0, 0], [394, 2364, 9452, 2361, 9453, 0, 0, 0, 0], [395, 2364, 9452, 2361, 9453, 22, 1, 0, 0],
  [396, 2364, 9452, 2361, 9453, 69, 0, 0, 0], [397, 2364, 9452, 2361, 9453, 48, 1, 0, 0], [398, 2364, 9452, 2361, 9453, 0, 0, 0, 0],
  [399, 2364, 9452, 2361, 9453, 5, 0, 1, 0], [400, 2364, 9452, 2361, 9453, 0, 0, 0, 0], [401, 2364, 9452, 2361, 9453, 0, 0, 0, 0],
  [402, 2364, 9452, 2361, 9453, 0, 0, 0, 0], [403, 2364, 9452, 2361, 9453, 0, 0, 0, 0], [404, 2364, 9452, 2361, 9453, 0, 0, 0, 1],
  [405, 2364, 9452, 2361, 9453, 0, 0, 0, 0],
];
const KILL_13: readonly Row[] = [
  [844, 2364, 9453, 2360, 9452, 0, 0, 0, 0], [845, 2364, 9453, 2360, 9452, 0, 0, 0, 0], [846, 2364, 9453, 2360, 9452, 0, 0, 0, 0],
  [847, 2364, 9453, 2360, 9452, 7, 0, 0, 0], [848, 2364, 9453, 2360, 9452, 0, 1, 0, 0], [849, 2364, 9453, 2360, 9452, 0, 0, 0, 0],
  [850, 2364, 9453, 2360, 9452, 41, 1, 0, 0], [851, 2364, 9453, 2360, 9452, 0, 0, 0, 0], [852, 2364, 9453, 2360, 9452, 48, 1, 0, 0],
  [853, 2364, 9453, 2360, 9452, 16, 0, 0, 0], [854, 2364, 9453, 2360, 9452, 22, 1, 0, 0], [855, 2364, 9453, 2360, 9452, 0, 0, 0, 0],
  [856, 2364, 9453, 2360, 9452, 53, 1, 0, 0], [857, 2364, 9453, 2360, 9452, 0, 0, 0, 0], [858, 2364, 9453, 2360, 9452, 48, 1, 0, 0],
  [859, 2364, 9453, 2360, 9452, 0, 0, 0, 0], [860, 2364, 9453, 2360, 9452, 5, 0, 1, 0], [861, 2364, 9453, 2360, 9452, 0, 0, 0, 0],
  [862, 2364, 9453, 2360, 9452, 0, 0, 0, 0], [863, 2364, 9453, 2360, 9452, 0, 0, 0, 0], [864, 2364, 9453, 2360, 9452, 0, 0, 0, 0],
  [865, 2364, 9453, 2360, 9452, 0, 0, 0, 1], [866, 2364, 9453, 2360, 9452, 0, 0, 0, 0],
];

describe('Thermonuclear smoke devil: recorded kills', () => {
  for (const [name, rows] of [['first kill', KILL_1], ['13th kill', KILL_13]] as const) {
    it(`${name}: attacks, flights, splat delay, death and removal tick for tick [K]`, () => {
      const r = start();
      const base = rows[0]![0] - r.ctx().now - 1;
      const at = (t: number): Row | undefined => rows.find((x) => x[0] === t + base);
      r.hooks.tickStart = (c) => {
        // The recorded tiles at the end of the last tick (npcs act first), then this tick's splats on the boss.
        const prev = at(c.now - 1);
        if (prev) {
          c.placePlayer(T(prev[1], prev[2]));
          if (!r.boss.dead) c.moveNpc(r.boss, T(prev[3], prev[4]), 'teleport');
        }
        const row = at(c.now);
        if (row && row[5] > 0) c.damageNpc(r.boss, row[5], { kind: 'player', pid: 0 });
      };
      const removedAt: number[] = [];
      for (let i = 0; i < rows.length; i++) {
        const rep = tick(r);
        if (!r.engine.world.npcs.includes(r.boss) && removedAt.length === 0) removedAt.push(rep.tick + base);
      }
      expect(r.s().log.map((a) => a.tick + base)).toEqual(rows.filter((x) => x[6]).map((x) => x[0]));
      expect(r.s().log.every((a) => a.land - a.tick === 1 && a.what === 'masked')).toBe(true);
      expect(r.s().deathTick + base).toBe(rows.find((x) => x[7])![0]);
      expect(removedAt).toEqual([rows.find((x) => x[8])![0]]);
      expect(smokeEnd(1)).toBe(56);
    });
  }
});
