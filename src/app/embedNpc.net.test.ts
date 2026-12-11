// Network check (SIM_NET=1): a stage embed `npc:<id>` slot (docs/embed.md) gets the npc's cache model and a measured
// bounding cylinder, and an id with no npc def gets neither (so the slot is dropped).

import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CACHE_ID, DEFAULT_OPENRS2_BASE } from '../shared';
import { createAssets } from '../cache';
import { standingExtent } from '../render';
import { npcSlotInfo } from './embed';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const NET = env.SIM_NET === '1';

if (NET) {
  const net = (await import('node:' + 'net')) as { setDefaultAutoSelectFamilyAttemptTimeout(ms: number): void };
  net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
}

/** General Graardor. */
const GRAARDOR = 2215;
/** Past the end of the npc table. */
const NO_NPC = 9_999_999;

describe.skipIf(!NET)('stage embed npc slots on OpenRS2', () => {
  const assets = createAssets({ cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: 12, useIndexedDb: false });

  beforeAll(async () => {
    await assets.require({ npcs: [GRAARDOR, NO_NPC], regions: [], textures: false });
    await assets.require({ seqs: [assets.npc(GRAARDOR)?.standSeq ?? -1].filter((s) => s >= 0) });
  }, 600_000);

  it('a known npc has a model, a stand seq and an extent', () => {
    const def = assets.npc(GRAARDOR)!;
    expect(def.models.length).toBeGreaterThan(0);
    expect(def.standSeq).toBeGreaterThanOrEqual(0);
    const e = standingExtent(assets, GRAARDOR)!;
    expect(e.radius).toBeGreaterThan(100);
    expect(e.top).toBeGreaterThan(100);
    expect(npcSlotInfo(GRAARDOR, def.name)).toMatchObject({ id: 'npc:2215', name: 'General Graardor', lobbyNpcId: GRAARDOR });
  });

  it('an unknown id has no def and no extent', () => {
    expect(assets.npc(NO_NPC)).toBeUndefined();
    expect(standingExtent(assets, NO_NPC)).toBeUndefined();
  });
});
