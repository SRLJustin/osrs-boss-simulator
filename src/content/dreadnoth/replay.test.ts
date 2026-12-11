// Replay check (docs/bosses/dreadnoth.md 12): two recorded solo runs re-driven through the fight with the player's
// recorded tiles, protection prayers and damage dealt; the boss's seqs, tiles, projectiles, jelly rises and damage-tile
// ticks are compared with the recording tick by tick (recorded.ts).

import { describe, expect, it } from 'vitest';
import { Collision, type EncounterContext, type NpcState, type Prayer } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { ARENA, NPC, SEQ, SPOT, T } from './data';
import { createFight, ENRAGE_OPTION, type DreadnothInstance } from './fight';
import { enrageKill, phase1, type RecordedRun } from './recorded';
import { dreadnothEncounter } from '.';

/** A: an Ice Barrage holds him 20 ticks (105 of the 426 recorded on him; 32 x 0.6 for his 40% freeze resistance). */
const FREEZE_TICKS = 20;

function arena() {
  const m = createCollisionMap(4160, 5632, 64, 64);
  for (let y = 5632; y < 5696; y++) {
    for (let x = 4160; x < 4224; x++) if (x < ARENA.x0 || x > ARENA.x1 || y < ARENA.y0 || y > ARENA.y1) m.add(x, y, 0, Collision.Object);
  }
  return m;
}

interface Seen { seqs: [number, number][]; projectiles: [number, number][]; moves: [number, number, number][]; tiles: Map<number, number>; rises: Map<number, number>; say: number[] }

/** Recorded tick k drives sim tick k + shift (the practice shout can come a tick apart). */
function replay(run: RecordedRun, options: Record<string, boolean> = {}, shift = 0, seed = 1): Seen {
  const seen: Seen = { seqs: [], projectiles: [], moves: [], tiles: new Map(), rises: new Map(), say: [] };
  let inst!: DreadnothInstance;
  let ctx!: EncounterContext;
  const bump = (m: Map<number, number>, k: number) => m.set(k, (m.get(k) ?? 0) + 1);
  const spy = (c: EncounterContext): EncounterContext => new Proxy(c, {
    get(target, prop, receiver) {
      const v = Reflect.get(target, prop, receiver) as unknown;
      if (typeof v !== 'function') return v;
      const f = v as (...a: unknown[]) => unknown;
      return (...a: unknown[]) => {
        const now = target.now - shift;
        const isBoss = (r: unknown) => (r as { kind: string; index?: number }).kind === 'npc' && (r as { index: number }).index === inst?.boss.index;
        if (prop === 'playSeq' && isBoss(a[0])) seen.seqs.push([now, a[1] as number]);
        if ((prop === 'projectile' || prop === 'projectileToTile') && isBoss((a[0] as { source: unknown }).source)) seen.projectiles.push([now, (a[0] as { spotAnimId: number }).spotAnimId]);
        if (prop === 'addLoc') bump(seen.tiles, now);
        if (prop === 'say') seen.say.push(now);
        if (prop === 'spawnNpc' && (a[0] as { npcId: number }).npcId === NPC.jelly) bump(seen.rises, now);
        return f.apply(target, a);
      };
    },
  });
  const jellyOrder: NpcState[] = [];
  const enc = {
    ...dreadnothEncounter,
    create: (c: EncounterContext) => {
      ctx = spy(c);
      inst = createFight(ctx);
      return {
        ...inst,
        controller: (n: NpcState) => {
          const k = inst.controller(n);
          return k && { tick: (m: NpcState) => k.tick(m, ctx), onDeath: k.onDeath && ((m: NpcState) => k.onDeath!(m, ctx)) };
        },
        onTickStart: () => {
          inst.onTickStart?.(ctx);
          // Damage dealt this tick lands before the npcs act.
          for (const [k, v] of run.bossHits) if (k + shift === ctx.now && !inst.boss.dead) ctx.damageNpc(inst.boss, v, { kind: 'player', pid: 0 });
          for (const n of ctx.world.npcs) if (n.spawn.npcId === NPC.jelly && !jellyOrder.includes(n)) jellyOrder.push(n);
          for (const [k, j, v] of run.jellyHits) {
            const n = jellyOrder[j];
            if (k + shift === ctx.now && n && !n.dead && ctx.world.npc(n.index)) ctx.damageNpc(n, v, { kind: 'player', pid: 0 });
          }
        },
        onPlayerHit: (d: number, l: string, _c: EncounterContext, h?: Parameters<NonNullable<DreadnothInstance['onPlayerHit']>>[3]) => inst.onPlayerHit?.(d, l, ctx, h),
        status: () => inst.status(ctx),
      };
    },
  };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: true, prepot: false, quickPrayersOn: false, ...options }, loadout: dreadnothEncounter.info.presets[0]!,
    collision: arena(), items: createItemTables(), assets: NO_ASSETS, seed,
  });
  const prayers = engine.world.player.prayers as Set<Prayer>;
  let last = `${inst.boss.tile.x},${inst.boss.tile.y}`;
  for (let k = 1; k < run.ticks + shift; k++) {
    const rk = k - shift;
    const tile = [...run.tiles].reverse().find((t) => t[0] <= rk) ?? run.tiles[0]!;
    if (`${tile[1]},${tile[2]}` !== `${engine.world.player.tile.x},${engine.world.player.tile.y}`) ctx.placePlayer(T(tile[1], tile[2]));
    for (const [t, p, on] of run.prayers) if (t === rk) (on ? prayers.add(p as Prayer) : prayers.delete(p as Prayer));
    (engine.world.player.skills.hitpoints as { current: number }).current = 99;
    engine.runTick([]);
    // A recorded Ice Barrage lands after his turn and holds him FREEZE_TICKS (no freeze call in the encounter API).
    if (run.freezes.includes(rk)) (engine.world.npc(inst.boss.index) as unknown as { frozenUntil: number }).frozenUntil = k + FREEZE_TICKS - 1;
    const b = inst.boss.tile;
    const at = `${b.x},${b.y}`;
    if (at !== last) seen.moves.push([rk, b.x, b.y]);
    last = at;
  }
  return seen;
}

const recordedSeqs = (run: RecordedRun, id: number) => run.seqs.filter((s) => s[1] === id).map((s) => s[0]);
const seenSeqs = (s: Seen, id: number) => s.seqs.filter((x) => x[1] === id).map((x) => x[0]);

const matched = (sim: readonly (readonly number[])[], rec: readonly (readonly number[])[]) => {
  const want = new Set(rec.map((m) => m.join(',')));
  return sim.filter((m) => want.has(m.join(','))).length;
};

describe('Dreadnoth replay check: the solo phase-1 run', () => {
  const s = replay(phase1);

  it('slams on the recorded ticks, its blobs leave with them and the jellies rise in the recorded numbers', () => {
    expect(seenSeqs(s, SEQ.slam)).toEqual(recordedSeqs(phase1, SEQ.slam));
    expect(s.projectiles.filter((p) => p[1] === SPOT.blob).map((p) => p[0])).toEqual(phase1.projectiles.filter((p) => p[1] === SPOT.blob).map((p) => p[0]));
    expect([...s.rises]).toEqual(phase1.rises.map(([k, n]) => [k, n]));
  });

  it('drops damage tiles only on recorded ticks, and each dying jelly a tick after its death', () => {
    const rec = phase1.damageTiles.map(([k]) => k);
    for (const k of s.tiles.keys()) expect(rec).toContain(k);
    const slamTicks = recordedSeqs(phase1, SEQ.slam).map((t) => t + 1);
    for (const k of rec.filter((t) => !slamTicks.includes(t))) expect([...s.tiles.keys()]).toContain(k);
  });

  it('walks to the recorded tiles on the recorded ticks: 132 of 140 steps', () => {
    expect(matched(s.moves, phase1.moves)).toBeGreaterThanOrEqual(132);
  });

  it('swings on the recorded ticks: 21 of 22', () => {
    const rec = recordedSeqs(phase1, SEQ.melee);
    expect(seenSeqs(s, SEQ.melee).filter((t) => rec.includes(t)).length).toBeGreaterThanOrEqual(21);
  });
});

describe('Dreadnoth replay check: the solo enrage kill', () => {
  // The practice shout came 2 ticks in here (3 in the other two runs, as the option does): drive it a tick late.
  const s = replay(enrageKill, { [ENRAGE_OPTION]: true }, 1);

  it('shouts, then hops every 8 on the recorded ticks', () => {
    expect(s.say).toEqual(enrageKill.say);
    const rec = recordedSeqs(enrageKill, SEQ.hop);
    expect(seenSeqs(s, SEQ.hop).slice(0, rec.length)).toEqual(rec);
  });

  it('lands on the recorded tiles (17 of 17) and throws only on recorded ticks', () => {
    expect(matched(s.moves, enrageKill.moves)).toBeGreaterThanOrEqual(17);
    const rec = enrageKill.projectiles.map(([k, id]) => [k, id]);
    expect(matched(s.projectiles, rec)).toBe(s.projectiles.length);
    expect(s.projectiles.length).toBeGreaterThanOrEqual(26);
  });
});
