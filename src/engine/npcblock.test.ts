// Npc-vs-npc step blocking (docs/engine.md 4.1).

import { describe, expect, it } from 'vitest';
import type { Encounter, NpcSpawn, NpcState, Tile } from '../shared';
import { JAD_COMBAT, startEngine } from './enginetest';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const one = (tile: Tile, over: Partial<NpcSpawn> = {}): NpcSpawn => ({
  npcId: 3128, name: 'Yt-HurKot', combatLevel: 108, tile, size: 1, standSeq: 2636, walkSeq: 2634, orientation: 0, combat: JAD_COMBAT, ...over,
});

/** Npcs spawned in order (index 0, 1, ...); `walk[i]` is where npc i steps each tick (none = stands). */
function run(spawns: readonly NpcSpawn[], walk: readonly (Tile | null)[], ticks = 1, kill: number[] = []) {
  const enc: Encounter = {
    info: { id: 'test', name: 'test', subtitle: '', wikiUrl: '', tags: [], lobbyNpcId: 0, options: [], presets: [], practice: [] },
    regions: () => [],
    assets: () => ({}) as never,
    create(ctx) {
      ctx.placePlayer(T(3040, 3040));
      const ns = spawns.map((s) => ctx.spawnNpc(s));
      for (const i of kill) ctx.queueHit({ source: { kind: 'player', pid: 0 }, target: { kind: 'npc', index: ns[i]!.index }, style: 'ranged', maxHit: 9999, prayerTick: 0, applyTick: 1, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'x' });
      return {
        controller: (n: NpcState) => ({ tick: (npc, c) => { const to = walk[ns.findIndex((m) => m.index === n.index)]; if (to && !npc.dead) c.stepToward(npc, to); } }),
        status: () => 'running',
      };
    },
  };
  const e = startEngine(enc);
  for (let i = 0; i < ticks; i++) e.runTick([]);
  return e.world.npcs;
}

describe('npcs block each other (engine.md 4.1)', () => {
  it('a step onto a standing npc is blocked and the naive fallback takes the other axis', () => {
    // Npc 1 heads north-east; npc 0 stands on that diagonal: it goes east (x before y).
    const [, b] = run([one(T(3011, 3011)), one(T(3010, 3010))], [null, T(3020, 3020)]);
    expect(b!.tile).toEqual(T(3011, 3010));
  });

  it('a step straight onto a standing npc with no other way stays put', () => {
    const [, b] = run([one(T(3011, 3010)), one(T(3010, 3010))], [null, T(3020, 3010)]);
    expect(b!.tile).toEqual(T(3010, 3010));
  });

  it('two healers walking at one tile never end on it together', () => {
    // Both head for (3015, 3010) from either side; after enough ticks they stand side by side.
    const ns = run([one(T(3010, 3010)), one(T(3020, 3010))], [T(3015, 3010), T(3015, 3010)], 10);
    expect(ns[0]!.tile).not.toEqual(ns[1]!.tile);
  });

  it('a follower takes the tile its leader (lower index) left the same tick', () => {
    const [a, b] = run([one(T(3011, 3010)), one(T(3010, 3010))], [T(3020, 3010), T(3020, 3010)]);
    expect(a!.tile).toEqual(T(3012, 3010));
    expect(b!.tile).toEqual(T(3011, 3010));
  });

  it('a large npc is blocked by a small one on the column it enters', () => {
    const [, big] = run([one(T(3015, 3012)), one(T(3010, 3010), { size: 5 })], [null, T(3030, 3012)]);
    expect(big!.tile).toEqual(T(3010, 3010));
  });

  it('a dead npc does not block', () => {
    const [, b] = run([one(T(3011, 3010)), one(T(3010, 3010))], [null, T(3020, 3010)], 2, [0]);
    expect(b!.tile.x).toBeGreaterThan(3010);
  });

  it('blocksNpcs: false walks through and is walked through', () => {
    const [, b] = run([one(T(3011, 3010), { blocksNpcs: false }), one(T(3010, 3010))], [null, T(3020, 3010)]);
    expect(b!.tile).toEqual(T(3011, 3010));
    const [, c] = run([one(T(3011, 3010)), one(T(3010, 3010), { blocksNpcs: false })], [null, T(3020, 3010)]);
    expect(c!.tile).toEqual(T(3011, 3010));
  });

  it('two npcs spawned on one tile walk apart', () => {
    const [a, b] = run([one(T(3010, 3010)), one(T(3010, 3010))], [T(3020, 3010), T(3000, 3010)]);
    expect(a!.tile).toEqual(T(3011, 3010));
    expect(b!.tile).toEqual(T(3009, 3010));
  });
});
