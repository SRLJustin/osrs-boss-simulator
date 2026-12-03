// Network check (SIM_NET=1): collision built from the real Fight Caves region 9551 must match the
// walkability mask in docs/bosses/jad.md 8. Uses the cache module only to fetch and decode the region.

import { beforeAll, describe, expect, it } from 'vitest';
import { Collision, DEFAULT_CACHE_ID, DEFAULT_OPENRS2_BASE } from '../shared';
import { createAssets } from '../cache';
import { buildCollision } from './collision';
import { findPath } from './pathfind';
import { fightCavesMask } from './testutil';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const NET = env.SIM_NET === '1';

if (NET) {
  const net = (await import('node:' + 'net')) as { setDefaultAutoSelectFamilyAttemptTimeout(ms: number): void };
  net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
}

describe.skipIf(!NET)('Fight Caves collision from OpenRS2 cache 2746', () => {
  const assets = createAssets({ cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: 12, useIndexedDb: false });

  beforeAll(async () => {
    await assets.require({ regions: [9551] });
  }, 180_000);

  it('matches the jad.md 8 mask tile for tile (2224 walkable, one area)', () => {
    const sq = assets.mapSquare(9551)!;
    expect(sq).toBeDefined();
    const col = buildCollision([sq], (id) => assets.loc(id));
    const { rows, baseX, baseY } = fightCavesMask();
    const diffs: string[] = [];
    let walkable = 0;
    rows.forEach((row, i) => {
      const y = baseY + rows.length - 1 - i;
      for (let j = 0; j < row.length; j++) {
        const blocked = (col.flags(baseX + j, y, 0) & Collision.BlockMovementFull) !== 0;
        if (!blocked) walkable++;
        if (blocked !== (row[j] === '#')) diffs.push(`${baseX + j},${y}`);
      }
    });
    expect(diffs).toEqual([]);
    expect(walkable).toBe(2224);
    // Entry tile to the far south-west corner.
    expect(findPath(col, { x: 2407, y: 5103, plane: 0 }, { kind: 'tile', x: 2372, y: 5066 }).reached).toBe(true);
  });
});
