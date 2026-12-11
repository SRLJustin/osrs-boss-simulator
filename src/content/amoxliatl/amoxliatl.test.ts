// Amoxliatl on the real engine over the chamber floor of region 5446 (docs/bosses/amoxliatl.md): each recorded timing
// pinned, a fight to the kill and one to the player's death. "R t<tick>" cites replays/bosses/OSRS-Amoxa.bin.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, Tile, TickReport, WorldSnapshot } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout, pk } from '../../engine/enginetest';
import {
  AFTER_ICICLE, AFTER_SHATTER, AFTER_UNSTABLE, ATTACK_SPEED, BOSS_START, CENTRE, DEATH_TICKS, EXIT_TILES, FIRST_ATTACK, ICE_BURST, ICE_GONE,
  ICE_LANDS, ICE_SHATTER_SEQ, ICICLE_TICKS, LATE_DEATH, LOC, MAX_HIT, NPC, PLAYER_START, POOL_ACTIVE, POOL_DAMAGE, REGION, SEQ, SPAWN_DELAY,
  SPIKE_DAMAGE, SPIKE_DELAY, SPOT, WALK_HOLD, AREA_SOUND, onFloor, onPlatform,
} from './data';
import { LABEL, type AmoxliatlInstance } from './fight';
import { PRESETS } from './presets';
import { amoxliatlEncounter } from '.';

const PLAYER = { kind: 'player', pid: 0 } as const;
const BASE = { x: 1352, y: 4500 } as const;
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** The chamber floor of region 5446 (C collision dump): the octagon and the way in, walls round it. */
function room() {
  const rows: string[] = [];
  for (let y = BASE.y + 23; y >= BASE.y; y--) {
    let r = '';
    for (let x = BASE.x; x < BASE.x + 30; x++) r += onFloor({ x, y }) ? '.' : '#';
    rows.push(r);
  }
  return collisionFromMask(rows, BASE.x, BASE.y);
}

function start(options: EncounterOptions = {}, seed = 1, l = loadout()) {
  let ctx!: EncounterContext;
  let inst!: AmoxliatlInstance;
  const enc: Encounter = { ...amoxliatlEncounter, create: (c) => ((ctx = c), (inst = amoxliatlEncounter.create(c) as AmoxliatlInstance)) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true, ...options }, loadout: l, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  // She appears SPAWN_DELAY ticks in (R t8 -> 13).
  for (let i = 0; i < SPAWN_DELAY; i++) engine.runTick([]);
  const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.boss)!;
  return { engine, ctx: () => ctx, s: () => inst.state, inst: () => inst, boss };
}
type Run = ReturnType<typeof start>;
const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const run = (r: Run, n: number): TickReport[] => Array.from({ length: n }, () => tick(r));
const hits = (reps: TickReport[], label?: string) =>
  reps.flatMap((rep) => rep.events.filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label)).map((e) => ({ ...e, at: rep.tick })));
const until = (r: Run, what: string, max = 200): number => {
  for (let i = 0; i < max; i++) {
    tick(r);
    const last = r.s().log[r.s().log.length - 1];
    if (last && last[0] === r.engine.world.tick && last[1] === what) return last[0];
  }
  throw new Error(`no ${what}`);
};
/** Beside her east side, in melee reach, on the platform. */
const beside = (r: Run): void => r.ctx().placePlayer(T(r.boss.tile.x + 3, r.boss.tile.y + 1));

describe('Amoxliatl setup', () => {
  it('places the player on the way in and her at (1362, 4510), 3x3, 520 hp, exit locs behind you', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.boss.tile).toEqual(BOSS_START);
    expect(r.boss.spawn.size).toBe(3);
    expect(r.boss.maxHp).toBe(520);
    for (const [tile] of EXIT_TILES) expect(r.engine.world.collision.canStep({ ...T(tile.x - 1, tile.y), size: 1 }, 1, 0)).toBe(false);
    expect(onFloor(PLAYER_START)).toBe(true);
  });

  it('she appears 5 ticks after you arrive (R t8 -> 13); the start camera looks at her spot until then', () => {
    let inst!: AmoxliatlInstance;
    const engine = createEngine();
    const enc: Encounter = { ...amoxliatlEncounter, create: (c) => (inst = amoxliatlEncounter.create(c) as AmoxliatlInstance) };
    engine.start({ encounter: enc, options: { invincible: true }, loadout: loadout(), collision: room(), items: createItemTables(), assets: NO_ASSETS, seed: 1 });
    expect(engine.world.npcs.some((n) => n.spawn.npcId === NPC.boss)).toBe(false);
    expect(inst.cameraTarget!()).toEqual({ tile: BOSS_START, size: 3 });
    for (let i = 1; i < SPAWN_DELAY; i++) engine.runTick([]);
    expect(engine.world.npcs.some((n) => n.spawn.npcId === NPC.boss)).toBe(false);
    engine.runTick([]);
    expect(engine.world.npcs.some((n) => n.spawn.npcId === NPC.boss)).toBe(true);
    expect(inst.cameraTarget!()).toBeNull();
    expect(inst.state.spawnTick).toBe(engine.world.tick);
  });

  it('the floor is the octagon of the cache dump (rows 4505..4517, 5 to 13 wide) and the 3-wide way in', () => {
    const widths: number[] = [];
    for (let y = 4505; y <= 4517; y++) {
      let n = 0;
      for (let x = 1350; x <= 1380; x++) if (onPlatform({ x, y })) n++;
      widths.push(n);
    }
    expect(widths).toEqual([5, 7, 9, 11, 13, 13, 13, 13, 13, 11, 9, 7, 5]);
    expect(onFloor(T(1376, 4510))).toBe(true);
    expect(onFloor(T(1376, 4513))).toBe(false);
    expect(onFloor(T(1377, 4511))).toBe(false);
  });
});

describe('Amoxliatl standard attack', () => {
  it('first attack 4 ticks after she appears (R t13 -> 17), then every 8 (R t17, 25, 33)', () => {
    const r = start({ firstSpecial: 'Icicle Crash' });
    beside(r);
    run(r, 60);
    const log = r.s().log;
    expect(log[0]).toEqual([SPAWN_DELAY + FIRST_ATTACK, 'standard']);
    const std = log.filter(([, a]) => a === 'standard').map(([t]) => t);
    expect(std[1]! - std[0]!).toBe(ATTACK_SPEED);
  });

  it('the magic hit lands on the attack tick; Protect from Magic takes it to 0; up to 22 unprayed', () => {
    const prayed = start({ quickPrayersOn: true }, 3, loadout({ quickPrayers: ['protect_from_magic'] }));
    beside(prayed);
    const a = run(prayed, 30);
    const std = prayed.s().log.filter(([, x]) => x === 'standard').map(([t]) => t);
    const landed = hits(a, LABEL.standard);
    expect(landed.map((h) => h.at)).toEqual(std);
    for (const h of landed) expect(h.damage).toBe(0);

    const open = start({}, 3);
    beside(open);
    const b = run(open, 200);
    const unprayed = hits(b, LABEL.standard);
    expect(unprayed.some((h) => h.damage > 0)).toBe(true);
    for (const h of unprayed) expect(h.damage).toBeLessThanOrEqual(MAX_HIT.standard);
  });

  it('spikes: your tile, seven of the eight round it, the rest 2-6 out on the floor, never on a pool', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const r = start({}, seed);
      beside(r);
      run(r, FIRST_ATTACK);
      const p = r.engine.world.player.tile;
      const wave = r.s().spikes[0]!;
      const tiles = wave.tiles.map((q) => `${q.x},${q.y}`);
      expect(tiles).toContain(`${p.x},${p.y}`);
      const ring = wave.tiles.filter((q) => Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) === 1);
      const ringFloor = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => T(p.x + dx, p.y + dy))).filter((q) => (q.x !== p.x || q.y !== p.y) && onFloor(q));
      expect(ring.length).toBe(ringFloor.length - 1);
      for (const q of wave.tiles) {
        expect(onFloor(q)).toBe(true);
        expect(Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y))).toBeLessThanOrEqual(6);
      }
      expect(wave.tiles.length).toBeGreaterThan(15);
      expect(wave.at).toBe(r.engine.world.tick + SPIKE_DELAY);
    }
  });

  it('the spikes rise 3 ticks on and hit whoever stands on one (typeless, R t74 -> 77); the pool forms where you stood', () => {
    const r = start({ invincible: true });
    beside(r);
    const p = { ...r.engine.world.player.tile };
    run(r, FIRST_ATTACK);
    const at = SPAWN_DELAY + FIRST_ATTACK;
    expect(r.s().log[0]).toEqual([at, 'standard']);
    const reps = run(r, SPIKE_DELAY);
    const spike = hits(reps, LABEL.spikes);
    expect(spike.map((h) => h.at)).toEqual([at + SPIKE_DELAY]);
    expect(spike[0]!.damage).toBeGreaterThanOrEqual(SPIKE_DAMAGE[0]);
    expect(spike[0]!.damage).toBeLessThanOrEqual(SPIKE_DAMAGE[1]);
    expect(r.s().pools.has(`${p.x},${p.y}`)).toBe(true);
    expect(r.engine.snapshot().locs?.some((l) => l.id === LOC.pool && l.tile.x === p.x && l.tile.y === p.y)).toBe(true);
    // R t77: no pool damage on the tick the pool forms.
    expect(hits(reps, LABEL.pool)).toEqual([]);
    // R t20: the room's pool sound as it forms.
    expect(r.engine.snapshot().sounds.some((so) => so.soundId === AREA_SOUND.pools[0])).toBe(true);
  });

  it('no pool sound when your tile is a pool already (R t231)', () => {
    const r = start({ firstSpecial: 'Icicle Crash' });
    beside(r);
    run(r, FIRST_ATTACK + SPIKE_DELAY);
    expect(r.s().pools.size).toBe(1);
    run(r, ATTACK_SPEED - SPIKE_DELAY);
    expect(r.s().log.filter(([, a]) => a === 'standard')).toHaveLength(2);
    let heard = false;
    for (let i = 0; i < SPIKE_DELAY; i++) {
      tick(r);
      heard ||= r.engine.snapshot().sounds.some((so) => so.soundId === AREA_SOUND.pools[0]);
    }
    expect(r.s().pools.size).toBe(1);
    expect(heard).toBe(false);
  });

  it('stepping off the spike tiles before they rise takes no spike damage', () => {
    const r = start();
    beside(r);
    run(r, FIRST_ATTACK);
    const spikes = new Set(r.s().spikes[0]!.tiles.map((q) => `${q.x},${q.y}`));
    const safe = [];
    for (let x = 1359; x <= 1376; x++) for (let y = 4505; y <= 4517; y++) if (onFloor({ x, y }) && !spikes.has(`${x},${y}`)) safe.push(T(x, y));
    r.ctx().placePlayer(safe[0]!);
    const reps = run(r, SPIKE_DELAY);
    expect(hits(reps, LABEL.spikes)).toEqual([]);
  });

  it('an icy pool hurts 6-10 every tick you end on it (R t223-229), from 3 ticks after it forms (none at 2: R t572, 613)', () => {
    const r = start();
    beside(r);
    run(r, FIRST_ATTACK + SPIKE_DELAY);
    const pool = [...r.s().pools.values()][0]!;
    expect(pool.formed).toBe(r.engine.world.tick);
    r.ctx().placePlayer(pool.tile);
    expect(hits(run(r, POOL_ACTIVE - 1), LABEL.pool)).toEqual([]);
    const reps = run(r, 4);
    const ph = hits(reps, LABEL.pool);
    expect(ph.map((h) => h.at - pool.formed)).toEqual([3, 4, 5, 6]);
    for (const h of ph) {
      expect(h.damage).toBeGreaterThanOrEqual(POOL_DAMAGE[0]);
      expect(h.damage).toBeLessThanOrEqual(POOL_DAMAGE[1]);
    }
  });
});

describe('Amoxliatl Icicle Crash', () => {
  it('turns every prayer off, the shard lands 5 ticks later (R t41 -> 46), next attack 9 later (R t41 -> 50)', () => {
    const r = start({ firstSpecial: 'Icicle Crash', quickPrayersOn: true }, 1, loadout({ quickPrayers: ['protect_from_magic', 'piety'] }));
    beside(r);
    expect(r.engine.world.player.prayers.size).toBe(2);
    const at = until(r, 'icicle');
    expect(r.engine.world.player.prayers.size).toBe(0);
    expect(r.engine.snapshot().projectiles.some((p) => p.spotAnimId === SPOT.shard)).toBe(true);
    // Pray again the tick after (R t43): the shard lands on 0.
    const reps = [tick(r, [pk.pray('protect_from_magic')]), ...run(r, AFTER_ICICLE)];
    const shard = hits(reps, LABEL.icicle);
    expect(shard.map((h) => h.at)).toEqual([at + ICICLE_TICKS]);
    expect(shard[0]!.damage).toBe(0);
    const next = r.s().log.find(([t]) => t > at)!;
    expect(next).toEqual([at + AFTER_ICICLE, 'standard']);
  });

  it('unprayed it hits up to 34', () => {
    const seen: number[] = [];
    for (let seed = 1; seed <= 6; seed++) {
      const r = start({ firstSpecial: 'Icicle Crash' }, seed);
      beside(r);
      const at = until(r, 'icicle');
      seen.push(...hits(run(r, ICICLE_TICKS + 1), LABEL.icicle).map((h) => (expect(h.at).toBe(at + ICICLE_TICKS), h.damage)));
    }
    expect(seen.some((d) => d > 0)).toBe(true);
    for (const d of seen) expect(d).toBeLessThanOrEqual(MAX_HIT.icicle);
  });
});

describe('Amoxliatl Unstable Ice', () => {
  it('comes 9 after the attack before it, the next attack 7 after (R t440 -> 449 -> 456)', () => {
    const r = start({ firstSpecial: 'Unstable Ice' });
    beside(r);
    const at = until(r, 'unstable');
    const log = r.s().log;
    const before = log.filter(([t, a]) => t < at && a === 'standard').pop()!;
    expect(at - before[0]).toBe(ATTACK_SPEED + 1);
    run(r, AFTER_UNSTABLE);
    expect(r.s().log.find(([t]) => t > at)).toEqual([at + AFTER_UNSTABLE, 'standard']);
  });

  it('1-4 blocks land 3 ticks on, an even number of tiles from you, off her body, on the platform', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const r = start({ firstSpecial: 'Unstable Ice' }, seed);
      beside(r);
      until(r, 'unstable');
      const p = { ...r.engine.world.player.tile };
      run(r, ICE_LANDS);
      const blocks = r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.ice);
      expect(blocks.length).toBeGreaterThanOrEqual(1);
      expect(blocks.length).toBeLessThanOrEqual(4);
      for (const b of blocks) {
        expect(Math.abs(b.tile.x - p.x) % 2).toBe(0);
        expect(Math.abs(b.tile.y - p.y) % 2).toBe(0);
        expect(onPlatform(b.tile)).toBe(true);
        expect(b.maxHp).toBe(10);
      }
    }
  });

  it('left alone they shatter: her seq at +12, burst at +14 into pools 2 steps round each healing her 16-25 each, gone at +15 (R t452-467)', () => {
    const r = start({ firstSpecial: 'Unstable Ice' });
    beside(r);
    until(r, 'unstable');
    run(r, ICE_LANDS);
    const landed = r.engine.world.tick;
    const blocks = r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.ice);
    r.ctx().setNpcHp(r.boss, 300);
    r.ctx().placePlayer(T(1371, 4511));
    run(r, ICE_SHATTER_SEQ);
    expect(r.s().nextAt).toBeGreaterThanOrEqual(landed + ICE_SHATTER_SEQ + AFTER_SHATTER);
    const hpBefore = r.boss.hp;
    run(r, ICE_BURST - ICE_SHATTER_SEQ);
    expect(r.s().log.some(([t, a]) => t === landed + ICE_BURST && a === 'shatter')).toBe(true);
    const healed = r.boss.hp - hpBefore;
    expect(healed).toBeGreaterThanOrEqual(16 * blocks.length);
    expect(healed).toBeLessThanOrEqual(25 * blocks.length);
    // R t466: the diamond |dx| + |dy| <= 2 round each block, not the 3x3 corners only.
    for (const b of blocks) for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
      const q = T(b.tile.x + dx, b.tile.y + dy);
      if (onFloor(q) && Math.abs(dx) + Math.abs(dy) <= 2) expect(r.s().pools.has(`${q.x},${q.y}`)).toBe(true);
    }
    const sounds = r.engine.snapshot().sounds;
    expect(sounds.filter((so) => so.soundId === AREA_SOUND.iceBreaks[0])).toHaveLength(blocks.length);
    run(r, ICE_GONE - ICE_BURST);
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.ice)).toBe(false);
  });

  it('a melee hit breaks a block (10 hp) and the swing is ready again next tick; one pool forms on its tile 2 ticks on (R t648-650)', () => {
    const r = start({ firstSpecial: 'Unstable Ice' }, 1, loadout({ equipment: { weapon: { id: 4151, qty: 1 } } }));
    beside(r);
    until(r, 'unstable');
    run(r, ICE_LANDS);
    const block = r.engine.world.npcs.find((n) => n.spawn.npcId === NPC.ice)!;
    r.ctx().placePlayer(T(block.tile.x + 1, block.tile.y));
    let broke = -1;
    for (let i = 0; i < 8 && broke < 0; i++) {
      tick(r, i === 0 ? [pk.attack(block.index)] : []);
      if (block.dead) broke = r.engine.world.tick;
    }
    expect(broke).toBeGreaterThan(0);
    expect(r.engine.world.player.attackTimer).toBeLessThanOrEqual(1);
    run(r, 2);
    expect(r.s().pools.has(`${block.tile.x},${block.tile.y}`)).toBe(true);
    expect(r.engine.world.npcs.includes(block)).toBe(false);
  });

  it('a block takes no damage from anything but melee', () => {
    const r = start({ firstSpecial: 'Unstable Ice' });
    beside(r);
    until(r, 'unstable');
    run(r, ICE_LANDS);
    const block = r.engine.world.npcs.find((n) => n.spawn.npcId === NPC.ice)!;
    const ctrl = r.inst().controller(block)!;
    expect(ctrl.modifyIncoming!(block, { source: PLAYER, style: 'magic', damage: 9 }, r.ctx())).toBe(0);
    expect(ctrl.modifyIncoming!(block, { source: PLAYER, style: 'melee', damage: 0 }, r.ctx())).toBe(10);
  });

  it('from the way in she only uses Icicle Crash (W)', () => {
    const r = start({ firstSpecial: 'Unstable Ice' });
    r.ctx().placePlayer(T(1374, 4511));
    run(r, 80);
    const specials = r.s().log.filter(([, a]) => a !== 'standard' && a !== 'shatter').map(([, a]) => a);
    expect(specials.length).toBeGreaterThan(0);
    expect(specials.every((a) => a === 'icicle')).toBe(true);
  });
});

describe('Amoxliatl movement', () => {
  it('stands still 2 ticks after she appears, then walks at you from the way in (R t14-17)', () => {
    const r = start();
    const at = { ...r.boss.tile };
    run(r, WALK_HOLD - 1);
    expect(r.boss.tile).toEqual(at);
    tick(r);
    expect(r.boss.tile).toEqual(T(at.x + 1, at.y));
  });

  it('2 tiles from her body she stays; 3 out she steps toward you (R t18, 28 stay; t175, 647 step)', () => {
    const r = start();
    run(r, WALK_HOLD);
    const at = { ...r.boss.tile };
    r.ctx().placePlayer(T(at.x + 4, at.y + 1));
    run(r, 12);
    expect(r.boss.tile).toEqual(at);
    r.ctx().placePlayer(T(at.x + 1, at.y - 3));
    tick(r);
    expect(r.boss.tile).toEqual(T(at.x, at.y - 1));
  });

  it('with you under her she takes one straight step (R t338, 455), not before her first attack (R t415)', () => {
    const early = start();
    run(early, WALK_HOLD);
    const at0 = { ...early.boss.tile };
    early.ctx().placePlayer(T(at0.x + 1, at0.y + 1));
    tick(early);
    expect(early.boss.tile).toEqual(at0);
    for (let seed = 1; seed <= 4; seed++) {
      const r = start({}, seed);
      beside(r);
      run(r, FIRST_ATTACK);
      const at = { ...r.boss.tile };
      r.ctx().placePlayer(T(at.x + 1, at.y + 1));
      tick(r);
      const d = [r.boss.tile.x - at.x, r.boss.tile.y - at.y];
      expect(Math.abs(d[0]!) + Math.abs(d[1]!)).toBe(1);
    }
  });
});

describe('Amoxliatl special order', () => {
  it('3-4 standard attacks before the first special (R 7 of 7, L), 2-4 between later ones, alternating after the first', () => {
    const firsts = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      const r = start({}, seed);
      beside(r);
      run(r, 300);
      const log = r.s().log.filter(([, a]) => a !== 'shatter');
      const specials = log.filter(([, a]) => a !== 'standard').map(([, a]) => a);
      expect(specials.length).toBeGreaterThan(3);
      for (let i = 1; i < specials.length; i++) expect(specials[i]).not.toBe(specials[i - 1]);
      let run_ = 0;
      const runs: number[] = [];
      for (const [, a] of log) {
        if (a === 'standard') run_++;
        else {
          runs.push(run_);
          run_ = 0;
        }
      }
      firsts.add(runs[0]!);
      for (const n of runs) {
        expect(n).toBeGreaterThanOrEqual(2);
        expect(n).toBeLessThanOrEqual(4);
      }
    }
    expect([...firsts].sort()).toEqual([3, 4]);
  });
});

describe('Amoxliatl death', () => {
  it('plays the death seq, every pool shatters, removed 2 ticks later and the fight is won (R t81 -> 83)', () => {
    const r = start();
    beside(r);
    // Killed 6 ticks after her second attack: not late.
    run(r, FIRST_ATTACK + ATTACK_SPEED + LATE_DEATH);
    expect(r.engine.world.tick - r.s().lastStandard).toBe(LATE_DEATH);
    expect(r.s().pools.size).toBeGreaterThan(0);
    r.ctx().damageNpc(r.boss, r.boss.hp, PLAYER);
    expect(r.s().deathTick).toBe(r.engine.world.tick);
    expect(r.s().pools.size).toBe(0);
    const reps = run(r, DEATH_TICKS + 1);
    expect(reps.slice(0, DEATH_TICKS - 1).every((rep) => rep.status === 'running')).toBe(true);
    expect(reps[DEATH_TICKS - 1]!.status).toBe('won');
    expect(r.engine.world.npcs.some((n) => n.index === r.boss.index)).toBe(false);
  });

  it('killed within 6 ticks of her attack, the death seq comes a tick later with the pool still forming (R t177 -> 178)', () => {
    const r = start();
    beside(r);
    run(r, FIRST_ATTACK);
    // One tile south, still beside her: the second attack's pool forms on a new tile.
    r.ctx().placePlayer(T(r.boss.tile.x + 3, r.boss.tile.y));
    run(r, ATTACK_SPEED + 5);
    const k = r.engine.world.tick;
    expect(k - r.s().lastStandard).toBe(5);
    const young = [...r.s().pools.values()].filter((p) => k - p.formed < POOL_ACTIVE);
    expect(young.length).toBe(1);
    r.ctx().damageNpc(r.boss, r.boss.hp, PLAYER);
    expect(r.s().deathTick).toBe(k + 1);
    expect([...r.s().pools.values()]).toEqual(young);
    tick(r);
    expect(r.engine.snapshot().actors.find((a) => a.kind === 'npc' && a.npcId === NPC.boss)?.actionSeq?.seqId).toBe(SEQ.death);
    expect(r.s().pools.size).toBe(0);
    const reps = run(r, DEATH_TICKS);
    expect(reps[DEATH_TICKS - 2]!.status).toBe('running');
    expect(reps[DEATH_TICKS - 1]!.status).toBe('won');
  });

  it('an Icicle Crash in flight never lands once she is dead (L t368 -> 370 -> 373)', () => {
    const r = start({ firstSpecial: 'Icicle Crash' });
    beside(r);
    until(r, 'icicle');
    tick(r);
    r.ctx().damageNpc(r.boss, r.boss.hp, PLAYER);
    expect(hits(run(r, ICICLE_TICKS), LABEL.icicle)).toEqual([]);
  });

  it('with Invincible off, standing in her pools and unprayed, the player dies and the fight is lost', () => {
    const r = start({ invincible: false }, 2);
    beside(r);
    let status: TickReport['status'] = 'running';
    for (let n = 0; n < 2000 && status === 'running'; n++) {
      const pool = [...r.s().pools.values()][0];
      if (pool && n % 2 === 0) r.ctx().placePlayer(pool.tile);
      status = tick(r).status;
    }
    expect(status).toBe('lost');
  });
});

describe('Amoxliatl with a preset', () => {
  it('preset 0 (scythe) runs to a kill, praying magic and attacking', () => {
    const r = start({ invincible: true, quickPrayersOn: true }, 5, PRESETS[0]!);
    let status: TickReport['status'] = 'running';
    for (let n = 0; n < 3000 && status === 'running'; n++) {
      const p = r.engine.world.player;
      const packets: InputPacket[] = [];
      if (!p.prayers.has('protect_from_magic')) packets.push(pk.pray('protect_from_magic'));
      if (!p.interaction && n % 2 === 0) packets.push(pk.attack(r.boss.index));
      status = tick(r, packets).status;
    }
    expect(status).toBe('won');
  }, 60_000);

  it('every preset has 28 slots, Protect from Magic and a melee weapon', () => {
    expect(PRESETS.length).toBeGreaterThanOrEqual(2);
    for (const p of PRESETS) {
      expect(p.inventory).toHaveLength(28);
      expect(p.quickPrayers).toContain('protect_from_magic');
      expect(p.equipment.weapon).toBeDefined();
    }
  });
});

describe('Amoxliatl assets', () => {
  it('the manifest holds every npc, seq, spotanim, loc and area sound a fight emits', () => {
    const m = amoxliatlEncounter.assets({});
    const seen = { npcs: new Set<number>(), seqs: new Set<number>(), spots: new Set<number>(), locs: new Set<number>(), sounds: new Set<number>() };
    const take = (s: WorldSnapshot): void => {
      for (const a of s.actors) {
        if (a.kind !== 'npc') continue;
        seen.npcs.add(a.npcId!);
        seen.seqs.add(a.baseSeq);
        if (a.actionSeq) seen.seqs.add(a.actionSeq.seqId);
        for (const sp of a.spotAnims) seen.spots.add(sp.spotAnimId);
      }
      const me = s.actors.find((a) => a.kind === 'player')!;
      for (const sp of me.spotAnims) seen.spots.add(sp.spotAnimId);
      for (const p of s.projectiles) seen.spots.add(p.spotAnimId);
      for (const a of s.mapAnims) seen.spots.add(a.spotAnimId);
      for (const l of s.locs ?? []) seen.locs.add(l.id);
      for (const so of s.sounds) if (so.tile) seen.sounds.add(so.soundId);
    };
    for (const first of ['Icicle Crash', 'Unstable Ice']) {
      const r = start({ firstSpecial: first });
      beside(r);
      for (let i = 0; i < 120; i++) {
        tick(r);
        take(r.engine.snapshot());
      }
      r.ctx().damageNpc(r.boss, r.boss.hp, PLAYER);
      for (let i = 0; i < 4; i++) {
        tick(r);
        take(r.engine.snapshot());
      }
    }
    for (const id of seen.npcs) expect(m.npcs).toContain(id);
    for (const id of seen.seqs) expect(m.seqs).toContain(id);
    for (const id of seen.spots) expect(m.spotAnims).toContain(id);
    for (const id of seen.locs) expect(m.locs).toContain(id);
    for (const id of seen.sounds) expect(m.sounds).toContain(id);
    expect(seen.spots).toContain(SPOT.spikes);
    expect(seen.spots).toContain(SPOT.shard);
    expect(seen.seqs).toContain(SEQ.summon);
    expect(m.npcs).toContain(amoxliatlEncounter.info.lobbyNpcId);
    expect(amoxliatlEncounter.regions({})).toEqual([REGION]);
    for (const s of amoxliatlEncounter.info.showcase!.seqs) expect(Object.values(SEQ)).toContain(s);
    expect(CENTRE).toEqual(T(1365, 4511));
  });
});
