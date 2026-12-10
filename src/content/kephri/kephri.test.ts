// Kephri on the real engine over the lecture hall's walk mask (docs/bosses/kephri.md). "LJ" / "S3429" cite the
// recordings listed in data.ts by their transcript tick.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, Encounter, EncounterContext, EncounterOptions, InputPacket, NpcController, TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { pk } from '../../engine/enginetest';
import {
  ATTACK_SPEED, BOSS_TILE, DUNG_HIT, DUNG_WARN, EGG_LAND, EGG_LIFE, FIRST_ATTACK, NPC, PLAYER_START, SEQ, SPECIAL_GAP, SPOT, SWARMS,
  SWARM_MERGE, readSettings, scaledHp, throwDirection,
} from './data';
import type { KephriInstance } from './fight';
import { kephriEncounter } from '.';

/** Walk mask of region 14164 plane 0 (cache collision dump), y 5420 down to 5396, x from 3536; the room is x 3543..3559, y 5400..5416. */
const MASK = [
  '###############################',
  '##########################.####',
  '##########################.####',
  '##########################.####',
  '#######.................#######',
  '#######.................#######',
  '#######.................#######',
  '#######.................#######',
  '#######.................#######',
  '#######.................#######',
  '........................#######',
  '........................#######',
  '........................#######',
  '........................#######',
  '........................#######',
  '#######.................#######',
  '#######.................#######',
  '#######.................#######',
  '#######.................#######',
  '#######.................#######',
  '#######.................#######',
  '#######.................#######',
  '###############################',
  '###############################',
  '###############################',
];

/** Ids the fight emits, gathered through every ctx it is handed. */
interface Seen { npcs: Set<number>; seqs: Set<number>; spots: Set<number>; sounds: Set<number>; locs: Set<number> }

function spy(c: EncounterContext, seen: Seen): EncounterContext {
  return new Proxy(c, {
    get(target, prop, recv) {
      const v = Reflect.get(target, prop, recv) as unknown;
      if (typeof v !== 'function') return v;
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        const x = a[0] as Record<string, unknown> | number;
        if (prop === 'spawnNpc') seen.npcs.add((x as { npcId: number }).npcId);
        if (prop === 'transformNpc') { const id = (a[1] as { npcId?: number }).npcId; if (id !== undefined) seen.npcs.add(id); }
        if (prop === 'playSeq') seen.seqs.add(a[1] as number);
        if (prop === 'spotAnim') seen.spots.add(a[1] as number);
        if (prop === 'mapAnim') seen.spots.add(a[1] as number);
        if (prop === 'projectile' || prop === 'projectileToTile') seen.spots.add((x as { spotAnimId: number }).spotAnimId);
        if (prop === 'sound') seen.sounds.add(x as number);
        if (prop === 'soundAt') seen.sounds.add(a[1] as number);
        if (prop === 'addLoc') seen.locs.add((x as { id: number }).id);
        return f.apply(target, a);
      };
    },
  });
}

function wrapController(k: NpcController, seen: Seen): NpcController {
  return {
    tick: (n, c) => k.tick(n, spy(c, seen)),
    ...(k.onHit ? { onHit: (n, d, b, c, s) => k.onHit!(n, d, b, spy(c, seen), s) } : {}),
    ...(k.modifyIncoming ? { modifyIncoming: (n, h, c) => k.modifyIncoming!(n, h, spy(c, seen)) } : {}),
    ...(k.onDeath ? { onDeath: (n, c) => k.onDeath!(n, spy(c, seen)) } : {}),
  };
}

function start(options: EncounterOptions = {}, preset = 1, seed = 1) {
  let inst!: KephriInstance;
  let ctx!: EncounterContext;
  const seen: Seen = { npcs: new Set(), seqs: new Set(), spots: new Set(), sounds: new Set(), locs: new Set() };
  const enc: Encounter = {
    ...kephriEncounter,
    create: (c) => {
      ctx = c;
      inst = kephriEncounter.create(spy(c, seen)) as KephriInstance;
      const ctl = new Map<NpcController, NpcController>();
      return {
        ...inst,
        controller: (n) => {
          const k = inst.controller(n);
          if (!k) return undefined;
          if (!ctl.has(k)) ctl.set(k, wrapController(k, seen));
          return ctl.get(k);
        },
        practice: (id, c) => inst.practice!(id, spy(c, seen)),
      };
    },
  };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { quickPrayersOn: false, ...options }, loadout: kephriEncounter.info.presets[preset]!, collision: collisionFromMask(MASK, 3536, 5396),
    items: createItemTables(), assets: NO_ASSETS, seed,
  });
  return { engine, s: () => inst.state, inst: () => inst, ctx: () => ctx, seen };
}
type Run = ReturnType<typeof start>;
const tick = (r: Run, packets: InputPacket[] = []): TickReport => r.engine.runTick(packets);
const run = (r: Run, n: number): TickReport[] => Array.from({ length: n }, () => tick(r));
const hitsOn = (reps: readonly TickReport[], label?: string) =>
  reps.flatMap((rep) => rep.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (!label || e.label === label));
const logTicks = (r: Run, what: string): number[] => r.s().log.filter((l) => l.what === what).map((l) => l.tick);
function until(r: Run, limit: number, done: () => boolean): number {
  for (let i = 0; i < limit; i++) {
    if (done()) return r.engine.world.tick;
    tick(r);
  }
  throw new Error('not reached');
}

describe('Kephri', () => {
  it('starts shielded at her full shield with the player at the crystal', () => {
    const r = start();
    const boss = r.inst().boss;
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(boss.tile).toEqual(BOSS_TILE);
    expect(boss.spawn.npcId).toBe(NPC.shielded);
    expect(boss.hp).toBe(150);
    // S3429: 530 shield and 285 final hitpoints at raid 500, path 3.
    expect(scaledHp(150, 500, 3)).toBe(530);
    expect(scaledHp(80, 500, 3)).toBe(285);
  });

  it('casts a fireball 6 ticks in and every 6 ticks, three before the first Dung Strike (LJ 864, 870, 876, 887)', () => {
    const r = start();
    run(r, 60);
    const f = logTicks(r, 'fireball');
    const d = logTicks(r, 'dung');
    expect(f[0]).toBe(FIRST_ATTACK);
    expect(f[1]! - f[0]!).toBe(ATTACK_SPEED);
    expect(f[2]! - f[1]!).toBe(ATTACK_SPEED);
    expect(d[0]! - f[2]!).toBe(SPECIAL_GAP.dung.before);
    expect(f[3]! - d[0]!).toBe(SPECIAL_GAP.dung.after);
  });

  it('lands the fireball on the tile the player stood on 3 ticks after the cast, after the fall (120 / 90 / 60 cycles)', () => {
    for (const [path, fall] of [['0', 4], ['2', 3], ['4', 2]] as const) {
      const r = start({ path });
      const reps = run(r, 20);
      const hit = hitsOn(reps, 'Kephri fireball')[0]!;
      expect(hit.tick - logTicks(r, 'fireball')[0]!).toBe(3 + fall);
    }
  });

  it('misses a player who steps off the target before it lands', () => {
    const r = start({ aerial: true });
    run(r, FIRST_ATTACK + 3);
    tick(r, [pk.walk(PLAYER_START.x, PLAYER_START.y + 3)]);
    const reps = run(r, 6);
    expect(hitsOn(reps, 'Kephri fireball')).toEqual([]);
  });

  it('Protect from Magic takes the fireball to a third', () => {
    const s = readSettings({ other: '300' });
    let worst = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const r = start({ other: '300' }, 1, seed);
      tick(r, [pk.pray('protect_from_magic')]);
      for (const h of hitsOn(run(r, 40), 'Kephri fireball')) worst = Math.max(worst, h.damage);
    }
    expect(worst).toBeGreaterThan(0);
    expect(worst).toBeLessThanOrEqual(Math.floor(s.fireballMax / 3));
  });

  it('warns with flies 5 ticks before Dung Strike, throws the player away from her and drops a line of dung', () => {
    const r = start();
    run(r, 40);
    const d = logTicks(r, 'dung')[0]!;
    expect(r.seen.spots.has(SPOT.dungFlies)).toBe(true);
    expect(d - DUNG_WARN).toBeGreaterThan(0);
    // Thrown west from (3545, 5408) into the wall: one tile to the room edge.
    expect(r.engine.world.player.tile.x).toBeLessThan(PLAYER_START.x);
    expect(r.s().dung.size).toBeGreaterThan(0);
    for (const k of r.s().dung) expect(Number(k.split(',')[1])).toBe(5408);
  });

  it('lays eggs at the second special; they burst 15 ticks after landing and dark ones hatch agile scarabs', () => {
    const r = start();
    until(r, 120, () => logTicks(r, 'eggs').length > 0);
    const e = logTicks(r, 'eggs')[0]!;
    const d = logTicks(r, 'dung')[0]!;
    const f = logTicks(r, 'fireball').filter((t) => t > d && t < e);
    expect(f).toHaveLength(5);
    run(r, EGG_LAND);
    expect(r.engine.world.npcs.filter((n) => n.spawn.npcId === NPC.eggExplode || n.spawn.npcId === NPC.eggHatch).length).toBe(10);
    run(r, EGG_LIFE);
    expect(r.engine.world.npcs.filter((n) => !n.dead && n.spawn.npcId === NPC.agile).length).toBe(2);
  });

  it('is stunned at an empty shield: 28 swarms on the 4/3/2/1 gaps, she wakes the tick after the last (S3429 546 -> 600)', () => {
    const r = start();
    r.inst().practice!('intermission1', r.ctx());
    const t0 = r.engine.world.tick;
    expect(r.inst().boss.spawn.npcId).toBe(NPC.stunned);
    const ticks = [...r.s().swarmTicks];
    expect(ticks).toHaveLength(SWARMS.normal[0].total);
    expect(ticks.slice(0, 13).map((t, i, a) => (i ? t - a[i - 1]! : t - t0))).toEqual([5, 4, 4, 4, 3, 3, 3, 3, 2, 2, 2, 2, 1]);
    expect(r.s().wakeTick - t0).toBe(54);
    // The spitter comes on the stun tick (S3429 546).
    expect(r.engine.world.npcs.some((n) => n.spawn.npcId === NPC.spitter)).toBe(true);
    until(r, 80, () => r.s().phase === 'shield');
    expect(r.engine.world.tick).toBe(ticks[ticks.length - 1]! + 1);
    // Every swarm leaked: the first 18 heal a tenth each, capped at the full shield.
    expect(r.inst().boss.hp).toBe(r.inst().settings.shieldHp);
    expect(r.inst().boss.spawn.npcId).toBe(NPC.shielded);
  });

  it('merges a swarm into her 10 ticks after it spawns', () => {
    const r = start();
    r.inst().practice!('intermission1', r.ctx());
    until(r, 40, () => r.s().swarms.length > 0);
    const w = r.s().swarms[0]!;
    until(r, 20, () => w.merged);
    expect(r.engine.world.tick - w.born).toBe(SWARM_MERGE);
    expect(r.s().recharge).toBeGreaterThan(0);
  });

  it('brings a soldier then an arcane scarab in the second intermission with 24 swarms (S3429 608 -> 659)', () => {
    const r = start();
    r.inst().practice!('intermission2', r.ctx());
    const t0 = r.engine.world.tick;
    expect(r.s().swarmTicks).toHaveLength(SWARMS.normal[1].total);
    expect(r.s().wakeTick - t0).toBe(51);
    const live = () => r.engine.world.npcs.filter((n) => !n.dead).map((n) => n.spawn.npcId);
    expect(live()).toContain(NPC.soldier);
    expect(live()).not.toContain(NPC.arcane);
    tick(r);
    expect(live()).toContain(NPC.arcane);
  });

  it('runs 24 then 20 swarms with More Overlords, its guardians a tick apart (LJ 934 -> 985, 1012 -> 1060)', () => {
    const r = start({ overlords: true });
    r.inst().practice!('intermission1', r.ctx());
    let t0 = r.engine.world.tick;
    expect(r.s().swarmTicks).toHaveLength(24);
    expect(r.s().swarmTicks[0]! - t0).toBe(6);
    expect(r.s().wakeTick - t0).toBe(51);
    r.inst().practice!('intermission2', r.ctx());
    t0 = r.engine.world.tick;
    expect(r.s().swarmTicks).toHaveLength(20);
    expect(r.s().swarmTicks[0]! - t0).toBe(7);
    expect(r.s().wakeTick - t0).toBe(48);
    const order: number[] = [];
    for (let i = 0; i < 3; i++) {
      for (const n of r.engine.world.npcs) if (!n.dead && [NPC.soldier, NPC.spitter, NPC.arcane].includes(n.spawn.npcId as never) && !order.includes(n.spawn.npcId)) order.push(n.spawn.npcId);
      tick(r);
    }
    expect(order).toEqual([NPC.arcane, NPC.spitter, NPC.soldier]);
  });

  it('throws along the major axis when the player is less than half as far off the other (RJ 1013: (6, 3) goes east)', () => {
    expect(throwDirection(6, 3)).toEqual({ dx: 1, dy: 0 });
    expect(throwDirection(6, -3)).toEqual({ dx: 1, dy: -1 });
    expect(throwDirection(2, 3)).toEqual({ dx: 1, dy: 1 });
    expect(throwDirection(-6, 0)).toEqual({ dx: -1, dy: 0 });
  });

  it('heals 1.8% of her shield per soldier heal at its full hitpoints (LJ: 12 at 670)', () => {
    const r = start({ other: '340', overlords: true });
    r.inst().practice!('intermission1', r.ctx());
    until(r, 30, () => r.s().recharge > 0);
    expect(r.s().log.filter((l) => l.what === 'merge')).toHaveLength(0);
    expect(r.s().recharge).toBe(Math.floor((r.inst().settings.shieldHp * 18) / 1000));
  });

  it('lands 8 on a player under the dung (RJ 1193, S3431 484)', () => {
    expect(DUNG_HIT).toBe(8);
  });

  it('opens the final phase on her own hitpoints with a Dung Strike', () => {
    const r = start();
    r.inst().practice!('final', r.ctx());
    expect(r.s().phase).toBe('final');
    expect(r.inst().boss.spawn.npcId).toBe(NPC.final);
    expect(r.inst().boss.hp).toBe(r.inst().settings.finalHp);
    expect(logTicks(r, 'dung')).toEqual([r.engine.world.tick]);
  });

  it('keeps alternating her specials in the final phase, eggs included (rsprox 1845 final phase)', () => {
    const r = start({ invincible: true });
    r.inst().practice!('final', r.ctx());
    const t0 = r.engine.world.tick;
    until(r, 200, () => logTicks(r, 'eggs').some((t) => t > t0));
    expect(r.s().phase).toBe('final');
  });

  it('runs to a kill with a preset', () => {
    const r = start({ invincible: true });
    let rep: TickReport = tick(r);
    for (let i = 0; i < 4000 && rep.status === 'running'; i++) {
      const p = r.engine.world.player;
      const b = r.inst().boss;
      rep = tick(r, !p.interaction && b.spawn.attackable !== false && !b.dead ? [pk.attack(b.index)] : []);
    }
    expect(rep.status).toBe('won');
    expect(logTicks(r, 'stunned1')).toHaveLength(1);
    expect(logTicks(r, 'stunned2')).toHaveLength(1);
    expect(logTicks(r, 'final')).toHaveLength(1);
    expect(r.inst().boss.spawn.npcId).toBe(NPC.dead);
    expect(r.seen.seqs.has(SEQ.death)).toBe(true);
  }, 60_000);

  it('kills a player who stands still with Invincible off', () => {
    const r = start({ other: '400', path: '2', aerial: true });
    let rep: TickReport = tick(r);
    for (let i = 0; i < 600 && rep.status === 'running'; i++) rep = tick(r);
    expect(rep.status).toBe('lost');
  });

  it('lists every id it emits in its asset manifest', () => {
    const r = start({ invincible: true, larvae: true, overlords: true, aerial: true, path: '4' });
    r.inst().practice!('intermission2', r.ctx());
    run(r, 60);
    r.inst().practice!('final', r.ctx());
    run(r, 40);
    r.inst().practice!('eggs', r.ctx());
    run(r, 30);
    const r2 = start({ invincible: true });
    let rep: TickReport = tick(r2);
    for (let i = 0; i < 4000 && rep.status === 'running'; i++) {
      const b = r2.inst().boss;
      rep = tick(r2, !r2.engine.world.player.interaction && b.spawn.attackable !== false && !b.dead ? [pk.attack(b.index)] : []);
    }
    const m = kephriEncounter.assets({});
    for (const x of [r, r2]) {
      for (const id of x.seen.npcs) expect(m.npcs).toContain(id);
      // Player seqs the fight plays (the throw) are the game's; seq ids all come from data.ts.
      for (const id of x.seen.seqs) expect(m.seqs).toContain(id);
      for (const id of x.seen.spots) expect(m.spotAnims).toContain(id);
      for (const id of x.seen.sounds) expect(m.sounds).toContain(id);
      for (const id of x.seen.locs) expect(m.locs).toContain(id);
    }
    expect(m.npcs).toContain(kephriEncounter.info.lobbyNpcId);
  }, 60_000);
});
