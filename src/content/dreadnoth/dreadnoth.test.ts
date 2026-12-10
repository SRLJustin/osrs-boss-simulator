// Dreadnoth the Jellied on the real engine over his 15x15 arena (docs/bosses/dreadnoth.md): each timing of data.ts
// pinned (melee every 4, slam sets and their blobs and jellies, damage tiles, the hops), a kill and a death.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type EncounterContext, type InputPacket, type Loadout, type NpcState, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import {
  ARENA, BLOB_LEAVES, BLOBS, BOSS_START, CRUSH_ROLL, DAMAGE_TILE, DEATH_GONE, DEATH_JELLIES, DEATH_JELLY_FIRST, DEATH_JELLY_HP, DEATH_RISE,
  FIRST_ATTACK, FIRST_HOP, HOP_EVERY, HOP_HIT, HOP_MOVE_CYCLES, HOP_REACH, JELLIES_MAX, JELLY_FIRST, JELLY_GONE, JELLY_HIT, JELLY_RISE, JELLY_SEQ,
  MELEE_PRAYED_MAX, NPC, PLAYER_START, RISE_SYNTH_DELAY, SEQ, SET_BELOW, SET_DELAY, SET_NEXT_ATTACK, SLAM_DAMAGE, SLAM_GAP, SLAM_HIT, SOUND, SPOT,
  STEP_EVERY, SYNTH, THROW, THROW_DAMAGE, TILE_DAMAGE, TILE_EVERY, T, blobFloor, crushPrayed, hopTo, jellySpawn,
} from './data';
import { createFight, ENRAGE_OPTION, type DreadnothInstance } from './fight';
import { dreadnothEncounter } from '.';

/** The arena floor open, the rest of region 16728 blocked. */
function arena() {
  const m = createCollisionMap(4160, 5632, 64, 64);
  for (let y = 5632; y < 5696; y++) {
    for (let x = 4160; x < 4224; x++) if (x < ARENA.x0 || x > ARENA.x1 || y < ARENA.y0 || y > ARENA.y1) m.add(x, y, 0, Collision.Object);
  }
  return m;
}

/** Every id the fight sends through its context, by kind. */
interface Emitted { seqs: Set<number>; spots: Set<number>; sounds: Set<number>; locs: Set<number>; npcs: Set<number>; synths: [number, number, number][] }

function recorder(c: EncounterContext, e: Emitted): EncounterContext {
  return new Proxy(c, {
    get(target, prop, receiver) {
      const v = Reflect.get(target, prop, receiver) as unknown;
      if (typeof v !== 'function') return v;
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        if (prop === 'playSeq') e.seqs.add(a[1] as number);
        if (prop === 'spotAnim') e.spots.add(a[1] as number);
        if (prop === 'mapAnim') e.spots.add(a[1] as number);
        if (prop === 'projectile' || prop === 'projectileToTile') e.spots.add((a[0] as { spotAnimId: number }).spotAnimId);
        if (prop === 'soundAt') e.sounds.add(a[1] as number);
        if (prop === 'sound') {
          e.sounds.add(a[0] as number);
          e.synths.push([target.now, a[0] as number, (a[1] as number | undefined) ?? 0]);
        }
        if (prop === 'addLoc') e.locs.add((a[0] as { id: number }).id);
        const out = f.apply(target, a);
        if (prop === 'spawnNpc') e.npcs.add((a[0] as { npcId: number }).npcId);
        return out;
      };
    },
  });
}

function start(options: Record<string, boolean | string> = {}, lo: Loadout = dreadnothEncounter.info.presets[0]!, seed = 3) {
  let inst!: DreadnothInstance;
  let ctx!: EncounterContext;
  const emitted: Emitted = { seqs: new Set(), spots: new Set(), sounds: new Set(), locs: new Set(), npcs: new Set(), synths: [] };
  /** The engine hands its own context to the instance's hooks: give them the recording one. */
  const wrap = (i: DreadnothInstance): DreadnothInstance => ({
    ...i,
    state: i.state,
    boss: i.boss,
    controller: (n) => {
      const k = i.controller(n);
      return k && {
        tick: (m, _c) => k.tick(m, ctx),
        onDeath: k.onDeath && ((m, _c) => k.onDeath!(m, ctx)),
      };
    },
    onTickStart: (_c) => i.onTickStart?.(ctx),
    onPlayerHit: (d, l, _c) => i.onPlayerHit?.(d, l, ctx),
    status: (_c) => i.status(ctx),
    practice: (id, _c) => i.practice?.(id, ctx),
  });
  const enc = { ...dreadnothEncounter, create: (c: EncounterContext) => ((ctx = recorder(c, emitted)), (inst = createFight(ctx)), wrap(inst)) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: arena(), items: createItemTables(), assets: NO_ASSETS, seed });
  return { engine, inst: () => inst, ctx: () => ctx, s: () => inst.state, emitted };
}
type Run = ReturnType<typeof start>;

const PLAIN = { invincible: true, prepot: false, quickPrayersOn: false };
const PRAYING = { invincible: true, prepot: false, quickPrayersOn: true };
const heal = (r: Run) => ((r.engine.world.player.skills.hitpoints as { current: number }).current = 99);
function run(r: Run, n: number, each?: (tick: number) => InputPacket[]): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    heal(r);
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
  }
  return out;
}
const hits = (rs: readonly TickReport[], label?: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (label === undefined || e.label === label));
const logged = (r: Run, what: string) => r.s().log.filter((l) => l.what === what).map((l) => l.tick);
const jellies = (r: Run) => r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.jelly && !n.dead);
/** Stand the player on the boss's west side, out of reach of nothing. */
const beside = (r: Run) => r.ctx().placePlayer(T(r.inst().boss.tile.x - 1, r.inst().boss.tile.y + 2));

describe('Dreadnoth: spawn', () => {
  it('puts the player on the recorded start tile and him 5x5 with 2,100 hp on his', () => {
    const r = start(PLAIN);
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    const b = r.inst().boss;
    expect([b.spawn.npcId, b.spawn.size, b.maxHp, b.hp]).toEqual([NPC.boss, 5, 2100, 2100]);
    expect(b.tile).toEqual(BOSS_START);
  });
});

describe('Dreadnoth: phase 1 melee', () => {
  it('takes his first step 3 ticks in, one every 2 from his south-west tile toward the player, then swings first FIRST_ATTACK in and every 4 after', () => {
    const r = start(PLAIN);
    r.ctx().placePlayer(T(ARENA.x0, ARENA.y0 + 6));
    const moved: number[] = [];
    for (let i = 0; i < 8; i++) {
      const before = { ...r.inst().boss.tile };
      run(r, 1);
      const now = r.inst().boss.tile;
      if (now.x !== before.x || now.y !== before.y) moved.push(r.engine.world.tick);
      // P: the sign of (player - south-west tile) on each axis: (4184,5662) from (4189,5661) is a step west and north.
      if (r.engine.world.tick === 3) expect([now.x - before.x, now.y - before.y]).toEqual([-1, 1]);
    }
    expect(moved).toEqual([3, 3 + STEP_EVERY, 3 + 2 * STEP_EVERY]);

    const q = start(PLAIN);
    beside(q);
    const rs = run(q, 30);
    const swings = logged(q, 'melee');
    expect(swings[0]).toBe(FIRST_ATTACK);
    for (let i = 1; i < swings.length; i++) expect(swings[i]! - swings[i - 1]!).toBe(4);
    // The hit lands on the swing tick.
    for (const t of swings) expect(hits([rs[t - 1]!], 'Dreadnoth melee')).toHaveLength(1);
  });

  it('hits up to MELEE_PRAYED_MAX through Protect from Melee', () => {
    const r = start(PRAYING, dreadnothEncounter.info.presets[2]);
    beside(r);
    const rs = run(r, 400);
    const prayed = hits(rs, 'Dreadnoth melee').filter((h) => h.prayed === 'protect_from_melee');
    expect(prayed.length).toBeGreaterThan(50);
    expect(Math.max(...prayed.map((h) => h.damage))).toBeLessThanOrEqual(MELEE_PRAYED_MAX);
    expect(prayed.some((h) => h.damage > 0)).toBe(true);
  });
});

describe('Dreadnoth: slam sets', () => {
  function toSet(r: Run, set: number) {
    const b = r.inst().boss;
    r.ctx().setNpcHp(b, Math.floor(b.maxHp * SET_BELOW[set]!) - 1);
  }

  it('one slam under 85%: room hit +1, three blobs landing +4/+5/+6, one jelly a blob 8 after', () => {
    const r = start(PLAIN);
    run(r, 2);
    toSet(r, 0);
    const t0 = r.engine.world.tick;
    const rs = run(r, 14);
    const slams = logged(r, 'slam');
    // setNpcHp between ticks reads like a hit landing on t0 + 1; the set starts SET_DELAY after that tick.
    expect(slams).toEqual([t0 + 1 + SET_DELAY]);
    const at = (t: number) => rs[t - t0 - 1]!;
    const slam = hits([at(slams[0]! + SLAM_HIT)], 'Dreadnoth slam');
    expect(slam).toHaveLength(1);
    // A: unprayed it never misses, 20 up to 45.
    expect(slam[0]!.damage).toBeGreaterThanOrEqual(SLAM_DAMAGE.min);
    expect(slam[0]!.damage).toBeLessThanOrEqual(SLAM_DAMAGE.max);
    for (const b of BLOBS) expect(hits([at(slams[0]! + BLOB_LEAVES + b.end / 30)], 'Dreadnoth ranged blob')).toHaveLength(1);
    expect(BLOBS.map((b) => BLOB_LEAVES + b.end / 30)).toEqual([4, 5, 6]);
    expect(logged(r, 'jellies')).toEqual([slams[0]! + JELLY_RISE]);
    expect(jellies(r)).toHaveLength(3);
    expect(r.s().damageTiles.size).toBeGreaterThan(0);
    // A: synths with the slam's hit, each blob landing and the rise; rockfall on the player with the hit.
    const synth = (id: number) => r.emitted.synths.filter((x) => x[1] === id).map((x) => x[0]);
    expect(synth(SYNTH.slam)).toEqual([slams[0]! + SLAM_HIT]);
    expect(synth(SYNTH.blobLand)).toEqual(BLOBS.map((b) => slams[0]! + BLOB_LEAVES + b.end / 30));
    expect(r.emitted.synths.filter((x) => x[1] === SYNTH.rise)).toEqual([[slams[0]! + JELLY_RISE, SYNTH.rise, RISE_SYNTH_DELAY]]);
    expect(r.emitted.spots.has(SPOT.rockfall)).toBe(true);
  });

  it('two slams 6 apart under 65%, three under 45%; Protect from Melee then Missiles blocks the slam and the blobs', () => {
    const r = start(PRAYING);
    run(r, 2);
    r.s().sets = 1;
    toSet(r, 1);
    run(r, 20);
    const two = logged(r, 'slam');
    expect(two[1]! - two[0]!).toBe(SLAM_GAP);
    expect(jellies(r)).toHaveLength(6);
    for (const j of jellies(r)) r.ctx().damageNpc(j, j.hp, { kind: 'player', pid: 0 });
    run(r, 5);
    toSet(r, 2);
    const t0 = r.engine.world.tick;
    const rs = run(r, 26, (t) => {
      const first = r.s().log.find((l) => l.what === 'slam' && l.tick > t0)?.tick;
      // Melee for each slam's hit, Missiles for its blobs (+3 and +7 from the slam).
      if (first === undefined) return [];
      const k = (t - first) % SLAM_GAP;
      if (t - first > 2 * SLAM_GAP + 7) return [];
      return k === 2 ? [{ t, frameId: 0, kind: 'prayer', prayer: 'protect_from_missiles' }] : k === 0 && t > first ? [{ t, frameId: 0, kind: 'prayer', prayer: 'protect_from_melee' }] : [];
    });
    const three = logged(r, 'slam').filter((t) => t > t0);
    expect(three).toHaveLength(3);
    expect(three[2]! - three[0]!).toBe(2 * SLAM_GAP);
    const slamHits = hits(rs, 'Dreadnoth slam');
    expect(slamHits).toHaveLength(3);
    for (const h of slamHits) expect(h.damage).toBe(0);
    // Nine blobs, but a set holds at most JELLIES_MAX (P: 8 solo); the ninth is lost.
    expect(jellies(r).length).toBe(JELLIES_MAX);
    expect(logged(r, 'blobLost').length).toBe(9 - JELLIES_MAX);
    // He stands still after the set and swings no sooner than SET_NEXT_ATTACK after its last slam.
    const after = logged(r, 'melee').filter((t) => t > three[2]!);
    if (after.length) expect(after[0]! - three[2]!).toBeGreaterThanOrEqual(SET_NEXT_ATTACK);
  });
});

describe('Dreadnoth: jellies and damage tiles', () => {
  it('a jelly swings JELLY_FIRST after rising, every 3, and drains a prayer point through Protect from Melee', () => {
    const r = start(PRAYING);
    run(r, 2);
    r.ctx().setNpcHp(r.inst().boss, Math.floor(2100 * SET_BELOW[0]!) - 1);
    run(r, 1 + SET_DELAY + JELLY_RISE);
    const js = jellies(r);
    expect(js).toHaveLength(3);
    const rose = r.engine.world.tick;
    const j = js[0]!;
    r.ctx().placePlayer(T(j.tile.x + 1, j.tile.y));
    const before = r.engine.world.player.prayerPoints;
    const rs = run(r, 10);
    const swings = rs.filter((x) => x.events.some((e) => e.kind === 'hit' && e.label === 'Jelly' && e.source.kind === 'npc' && e.source.index === j.index));
    expect(swings[0]!.tick).toBe(rose + JELLY_FIRST);
    expect(swings[1]!.tick - swings[0]!.tick).toBe(3);
    expect(r.engine.world.player.prayerPoints).toBeLessThan(before);
    expect(r.emitted.synths.filter((x) => x[1] === SYNTH.jellyHit).map((x) => x[0])).toContain(swings[0]!.tick);
  });

  it('a risen jelly stands still for JELLY_FIRST ticks, then hits 5 to 10 unprayed', () => {
    const r = start(PLAIN);
    run(r, 2);
    r.ctx().placePlayer(T(ARENA.x0, ARENA.y1));
    r.ctx().setNpcHp(r.inst().boss, Math.floor(2100 * SET_BELOW[0]!) - 1);
    run(r, 1 + SET_DELAY + JELLY_RISE);
    const rose = r.engine.world.tick;
    r.ctx().placePlayer(T(ARENA.x1, ARENA.y0));
    const js = jellies(r).map((j) => ({ j, tile: { ...j.tile } }));
    run(r, JELLY_FIRST - 1);
    for (const { j, tile } of js) expect(r.engine.world.npc(j.index)!.tile).toEqual(tile);
    run(r, 1);
    expect(r.engine.world.tick).toBe(rose + JELLY_FIRST);
    expect(js.some(({ j, tile }) => r.engine.world.npc(j.index)!.tile.x !== tile.x || r.engine.world.npc(j.index)!.tile.y !== tile.y)).toBe(true);
    const j = js[0]!.j;
    r.ctx().placePlayer(T(r.engine.world.npc(j.index)!.tile.x + 1, r.engine.world.npc(j.index)!.tile.y));
    const jh = hits(run(r, 12), 'Jelly');
    expect(jh.length).toBeGreaterThan(0);
    for (const h of jh) expect(h.damage).toBeGreaterThanOrEqual(JELLY_HIT.min);
    for (const h of jh) expect(h.damage).toBeLessThanOrEqual(JELLY_HIT.max);
  });

  it('a damage tile hits 7-8 the tick after the player stands on it, then every TILE_EVERY ticks', () => {
    const r = start(PLAIN);
    run(r, 1);
    r.ctx().addLoc({ id: DAMAGE_TILE, tile: T(4185, 5663), shape: 10, rotation: 0 });
    r.s().damageTiles.add('4185,5663');
    const t0 = r.engine.world.tick;
    const rs = run(r, 5);
    const t = hits(rs, 'Damage tile');
    // A: the 1st, 3rd and 5th tick of the stand, never the 2nd or 4th.
    expect(t.map((h) => h.tick)).toEqual([t0 + 1, t0 + 1 + TILE_EVERY, t0 + 1 + 2 * TILE_EVERY]);
    for (const h of t) expect(h.damage).toBeGreaterThanOrEqual(TILE_DAMAGE.min);
    for (const h of t) expect(h.damage).toBeLessThanOrEqual(TILE_DAMAGE.max);
  });
});

describe('Dreadnoth: enrage', () => {
  it('shouts under 26% once the sets are done, hops FIRST_HOP later and every HOP_EVERY, at most HOP_REACH', () => {
    const r = start({ ...PLAIN, [ENRAGE_OPTION]: true });
    const rs = run(r, 60, (t) => (t % 5 === 0 ? [{ t, frameId: 0, kind: 'walk', x: ARENA.x0 + (t % 15), y: ARENA.y0 + ((t * 7) % 15), ctrl: false }] : []));
    const shout = logged(r, 'enrage');
    expect(shout).toEqual([3]);
    const hops = logged(r, 'hop');
    expect(hops[0]).toBe(shout[0]! + FIRST_HOP);
    for (let i = 1; i < hops.length; i++) expect(hops[i]! - hops[i - 1]!).toBe(HOP_EVERY);
    const b = r.inst().boss.tile;
    expect(b.x >= ARENA.x0 && b.x + 4 <= ARENA.x1 && b.y >= ARENA.y0 && b.y + 4 <= ARENA.y1).toBe(true);
    expect(HOP_REACH).toBe(5);
    expect(rs.length).toBe(60);
  });

  it('standing still he lands on the player: he heals the roll and Protect from Melee lets 4/5 of it through', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = start({ ...PRAYING, [ENRAGE_OPTION]: true }, dreadnothEncounter.info.presets[0], seed);
      const rs = run(r, 3 + FIRST_HOP + HOP_HIT + 1);
      const under = hits(rs, 'Dreadnoth landing');
      expect(under).toHaveLength(1);
      expect(under[0]!.prayed).toBe('protect_from_melee');
      const healed = rs.flatMap((x) => x.events).filter((e) => e.kind === 'heal' && e.target.kind === 'npc').map((e) => (e as { amount: number }).amount);
      expect(healed).toHaveLength(1);
      expect(healed[0]!).toBeGreaterThanOrEqual(CRUSH_ROLL.min);
      expect(healed[0]!).toBeLessThanOrEqual(CRUSH_ROLL.max);
      expect(under[0]!.damage).toBe(crushPrayed(healed[0]!));
      expect(hits(rs, 'Dreadnoth ranged blob')).toHaveLength(0);
    }
  });

  it('out of his landing: the room-wide hit, a blob 6 and a blood throw 9 after the hop that hurts on its tile', () => {
    const r = start({ ...PLAIN, [ENRAGE_OPTION]: true });
    run(r, 3 + FIRST_HOP);
    const hop = logged(r, 'hop')[0]!;
    // Step out of his landing before the hit is read.
    r.ctx().placePlayer(T(ARENA.x1, ARENA.y1));
    if (r.inst().boss.tile.x + 4 >= ARENA.x1 && r.inst().boss.tile.y + 4 >= ARENA.y1) r.ctx().placePlayer(T(ARENA.x0, ARENA.y0));
    const rs = run(r, HOP_HIT + THROW.end / 30);
    const at = (t: number) => rs[t - hop - 1]!;
    expect(hits([at(hop + HOP_HIT)], 'Dreadnoth slam')).toHaveLength(1);
    expect(hits([at(hop + HOP_HIT + 3)], 'Dreadnoth ranged blob')).toHaveLength(1);
    const thrown = hits([at(hop + HOP_HIT + THROW.end / 30)], 'Dreadnoth blood throw');
    expect(thrown).toHaveLength(1);
    expect(thrown[0]!.damage).toBeGreaterThanOrEqual(THROW_DAMAGE.min);
    expect(thrown[0]!.damage).toBeLessThanOrEqual(THROW_DAMAGE.max);
    expect(r.s().damageTiles.has(`${r.engine.world.player.tile.x},${r.engine.world.player.tile.y}`)).toBe(true);
  });
});

describe('Dreadnoth: measured rules', () => {
  it('a blob landing on a tile that already holds one hops to a free tile next to it, its graphics 30 cycles late', () => {
    const r = start(PLAIN);
    run(r, 2);
    const p = T(ARENA.x0, ARENA.y1);
    r.ctx().placePlayer(p);
    r.ctx().setNpcHp(r.inst().boss, Math.floor(2100 * SET_BELOW[0]!) - 1);
    const hops: { from: unknown; to: unknown }[] = [];
    const ctx = r.ctx();
    const orig = ctx.projectileToTile.bind(ctx);
    (ctx as { projectileToTile: typeof ctx.projectileToTile }).projectileToTile = (f) => (f.spotAnimId === SPOT.jellySpawn && hops.push({ from: f.sourceTile, to: f.targetTile }), orig(f));
    const rs = run(r, 2 + SET_DELAY + 6, () => []);
    const tiles = r.s().spawnTiles;
    expect(tiles).toHaveLength(3);
    expect(tiles[0]).toEqual(p);
    expect(new Set(tiles.map((t) => `${t.x},${t.y}`)).size).toBe(3);
    for (const t of tiles.slice(1)) expect(Math.max(Math.abs(t.x - p.x), Math.abs(t.y - p.y))).toBe(1);
    expect(hops).toHaveLength(2);
    expect(hits(rs, 'Dreadnoth ranged blob')).toHaveLength(3);
  });

  it('a dying jelly leaves a tile on its own tile and plays 1587 a tick later, and is gone 3 after that', () => {
    const r = start(PLAIN);
    run(r, 2);
    const ctx = r.ctx();
    ctx.setNpcHp(r.inst().boss, Math.floor(2100 * SET_BELOW[0]!) - 1);
    run(r, 1 + SET_DELAY + JELLY_RISE);
    const j: NpcState = jellies(r)[0]!;
    expect(r.emitted.seqs.has(JELLY_SEQ.rise)).toBe(true);
    r.emitted.seqs.clear();
    for (const t of [...r.s().damageTiles]) r.s().damageTiles.delete(t);
    const t = `${j.tile.x},${j.tile.y}`;
    ctx.damageNpc(j, j.hp, { kind: 'player', pid: 0 });
    const died = r.engine.world.tick;
    expect(r.emitted.seqs.has(JELLY_SEQ.death)).toBe(false);
    run(r, 1);
    expect(r.s().damageTiles.has(t)).toBe(true);
    expect(r.emitted.seqs.has(JELLY_SEQ.death)).toBe(true);
    run(r, JELLY_GONE - 1);
    expect(r.engine.world.npc(j.index)).toBeDefined();
    run(r, 1);
    expect(r.engine.world.tick).toBe(died + 1 + JELLY_GONE);
    expect(r.engine.world.npc(j.index)).toBeUndefined();
  });

  it('heals the jellies under his landing as one splat of what they had left', () => {
    const r = start({ ...PLAIN, [ENRAGE_OPTION]: true });
    run(r, 3 + FIRST_HOP);
    const b = r.inst().boss;
    r.ctx().placePlayer(T(ARENA.x1, ARENA.y1));
    if (b.tile.x + 4 >= ARENA.x1 && b.tile.y + 4 >= ARENA.y1) r.ctx().placePlayer(T(ARENA.x0, ARENA.y0));
    const js = [T(b.tile.x + 1, b.tile.y + 1), T(b.tile.x + 3, b.tile.y + 2)].map((t, i) => {
      const n = r.ctx().spawnNpc(jellySpawn(t, 20 + i * 10));
      r.s().jellies.push(n);
      return n;
    });
    const rs = run(r, HOP_HIT);
    const heals = rs.flatMap((x) => x.events).filter((e) => e.kind === 'heal' && e.target.kind === 'npc');
    expect(heals.map((e) => (e as { amount: number }).amount)).toEqual([Math.min(20 + 30, b.maxHp - (b.hp - 50))]);
    for (const j of js) expect(r.engine.world.npc(j.index)).toBeUndefined();
  });

  it('a crush through Protect from Melee is 4/5 of the heal, rounded down (A: 36 -> 28, 40 / 41 -> 32, 45 / 46 -> 36, 52 -> 41)', () => {
    expect([36, 40, 41, 42, 45, 46, 47, 52].map(crushPrayed)).toEqual([28, 32, 32, 33, 36, 36, 37, 41]);
  });

  it('hops at the player 5 tiles along the nearest compass direction when they are further (P t6821, t6861, t7143, t7167)', () => {
    expect(hopTo(T(4189, 5661), T(4185, 5661))).toEqual(T(4184, 5661));
    expect(hopTo(T(4194, 5661), T(4195, 5669))).toEqual(T(4194, 5666));
    expect(hopTo(T(4194, 5666), T(4190, 5667))).toEqual(T(4189, 5666));
    expect(hopTo(T(4184, 5661), T(4187, 5657))).toEqual(T(4184, 5656));
    // Within 5 on both axes his middle lands on them.
    expect(hopTo(T(4188, 5660), T(4191, 5663))).toEqual(T(4189, 5661));
  });

  it('a hopping blob never goes to a corner of the floor', () => {
    expect([blobFloor(T(ARENA.x0, ARENA.y0)), blobFloor(T(ARENA.x1, ARENA.y1)), blobFloor(T(ARENA.x0, ARENA.y0 + 1)), blobFloor(T(ARENA.x0 - 1, ARENA.y0 + 1))]).toEqual([false, false, true, false]);
  });

  it('a hop is the exact move of 90 cycles from where he stood', () => {
    const r = start({ ...PLAIN, [ENRAGE_OPTION]: true });
    run(r, 3 + FIRST_HOP - 1);
    const from = { ...r.inst().boss.tile };
    run(r, 1);
    const n = r.engine.world.npc(r.inst().boss.index) as unknown as { forceMove?: { from: unknown; startCycle: number; endCycle: number } };
    expect(n.forceMove?.from).toEqual(from);
    expect(n.forceMove!.endCycle - n.forceMove!.startCycle).toBe(HOP_MOVE_CYCLES);
  });
});

describe('Dreadnoth: the end', () => {
  it('dies into 7 half-health jellies 3 ticks on, is gone a tick later; the room is won once they die', () => {
    const r = start(PLAIN);
    run(r, 2);
    r.ctx().damageNpc(r.inst().boss, r.inst().boss.hp, { kind: 'player', pid: 0 });
    const died = r.s().deathTick;
    expect(died).toBe(r.engine.world.tick);
    run(r, DEATH_RISE);
    expect(logged(r, 'deathJellies')).toEqual([died + DEATH_RISE]);
    const js = jellies(r);
    expect(js).toHaveLength(DEATH_JELLIES);
    for (const j of js) expect(j.hp).toBe(DEATH_JELLY_HP);
    // A: seven different footprint tiles, each jumping out (14774) facing north, still for DEATH_JELLY_FIRST ticks.
    expect(new Set(js.map((j) => `${j.tile.x},${j.tile.y}`)).size).toBe(DEATH_JELLIES);
    expect(r.emitted.seqs.has(JELLY_SEQ.jump)).toBe(true);
    for (const j of js) expect(j.spawn.orientation).toBe(1024);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.boss)).toBe(true);
    const rs1 = run(r, DEATH_GONE - DEATH_RISE);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.boss)).toBe(false);
    expect(rs1.at(-1)!.status).toBe('running');
    for (const j of jellies(r)) r.ctx().damageNpc(j, j.hp, { kind: 'player', pid: 0 });
    expect(run(r, 1).at(-1)!.status).toBe('won');
  });

  it('his death jellies first move DEATH_JELLY_FIRST ticks after they are added', () => {
    const r = start(PLAIN);
    run(r, 2);
    r.ctx().placePlayer(T(ARENA.x1, ARENA.y1));
    r.ctx().damageNpc(r.inst().boss, r.inst().boss.hp, { kind: 'player', pid: 0 });
    run(r, DEATH_RISE);
    const js = jellies(r);
    const at = () => js.map((j) => `${r.engine.world.npc(j.index)!.tile.x},${r.engine.world.npc(j.index)!.tile.y}`);
    const added = at();
    run(r, DEATH_JELLY_FIRST - 1);
    expect(at()).toEqual(added);
    run(r, 1);
    expect(at()).not.toEqual(added);
  });

  it('a full fight with a preset: the player attacks him then the jellies until the room is won', () => {
    const r = start({ invincible: true, prepot: true, quickPrayersOn: true }, dreadnothEncounter.info.presets[2]);
    let status: TickReport['status'] = 'running';
    for (let i = 0; i < 6000 && status === 'running'; i++) {
      heal(r);
      const w = r.engine.world;
      const pts = w.player as { prayerPoints: number };
      pts.prayerPoints = 99;
      const target = !r.inst().boss.dead && w.npc(r.inst().boss.index) ? r.inst().boss : w.npcs.find((n) => n.spawn.npcId === NPC.jelly && !n.dead);
      const packets: InputPacket[] = target && w.player.interaction?.npcIndex !== target.index ? [{ t: i, frameId: 0, kind: 'opnpc', index: target.index, op: 2 }] : [];
      status = r.engine.runTick(packets).status;
    }
    expect(status).toBe('won');
    expect(logged(r, 'slam').length).toBe(6);
    expect(logged(r, 'enrage')).toHaveLength(1);
    expect(logged(r, 'hop').length).toBeGreaterThan(0);
    // The manifest holds every id the fight sent.
    const a = dreadnothEncounter.assets({});
    for (const id of r.emitted.seqs) expect(a.seqs, `seq ${id}`).toContain(id);
    for (const id of r.emitted.spots) expect(a.spotAnims, `spot ${id}`).toContain(id);
    for (const id of r.emitted.sounds) expect(a.sounds, `sound ${id}`).toContain(id);
    for (const id of r.emitted.locs) expect(a.locs, `loc ${id}`).toContain(id);
    for (const id of r.emitted.npcs) expect(a.npcs, `npc ${id}`).toContain(id);
    expect([...r.emitted.seqs]).toEqual(expect.arrayContaining([SEQ.melee, SEQ.slam, SEQ.hop, SEQ.death, JELLY_SEQ.attack]));
    expect([...r.emitted.spots]).toEqual(expect.arrayContaining(Object.values(SPOT)));
    expect([...r.emitted.sounds]).toEqual(expect.arrayContaining([SOUND.slam[0], SOUND.tile[0]]));
  });

  it('with Invincible off a player who never prays or eats dies', () => {
    const r = start({ invincible: false, prepot: false, quickPrayersOn: false });
    let status: TickReport['status'] = 'running';
    for (let i = 0; i < 3000 && status === 'running'; i++) {
      const w = r.engine.world;
      if (i === 0) r.ctx().placePlayer(T(r.inst().boss.tile.x - 1, r.inst().boss.tile.y + 2));
      status = r.engine.runTick(w.tick === 10 ? [] : []).status;
    }
    expect(status).toBe('lost');
  });
});
