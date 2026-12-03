// Network check (SIM_NET=1): the Ocellus room (region 16472) locs that carry loc op 62. On cache 2746 these are
// 62898, 62900, 62913 and 62916; 62897 / 62912 are the unmirrored twins of 62898 / 62913 (same model).

import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CACHE_ID, DEFAULT_OPENRS2_BASE } from '../shared';
import { createAssets } from '../cache';
import { locMirrored } from './models';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const NET = env.SIM_NET === '1';

if (NET) {
  const net = (await import('node:' + 'net')) as { setDefaultAutoSelectFamilyAttemptTimeout(ms: number): void };
  net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
}

const REGION = 16472;
const MIRRORED = [62898, 62900, 62913, 62916];
const TWINS: [plain: number, mirrored: number][] = [[62897, 62898], [62912, 62913]];

describe.skipIf(!NET)('loc op 62 in region 16472 on OpenRS2', () => {
  const assets = createAssets({ cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: 12, useIndexedDb: false });

  beforeAll(async () => {
    await assets.require({ regions: [REGION], textures: false });
  }, 300_000);

  it('decodes op 62 on exactly the room locs that carry it', () => {
    const ids = [...new Set(assets.mapSquare(REGION)!.locs.map((l) => l.id))];
    expect(ids.filter((id) => assets.loc(id)?.mirror).sort()).toEqual(MIRRORED);
    for (const [plain, mirrored] of TWINS) {
      expect(assets.loc(plain)!.mirror).toBeUndefined();
      expect(assets.loc(plain)!.models).toEqual(assets.loc(mirrored)!.models);
    }
  });

  it('their placements (shape 10, rotation 0..3) draw mirrored', () => {
    const placed = assets.mapSquare(REGION)!.locs.filter((l) => MIRRORED.includes(l.id));
    expect(placed.length).toBeGreaterThan(5);
    for (const l of placed) expect([l.id, locMirrored(assets.loc(l.id)!, l.shape, l.rotation)]).toEqual([l.id, true]);
  });
});
