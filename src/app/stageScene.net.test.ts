// Network check (SIM_NET=1): every cache id in the sample stage embed scene (docs/embed.md "Scenes") has a def
// and its models load, so each prop draws: npcs, the player's worn items, the floating item, the loc, the seqs,
// the spotanims and the sprites.

import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CACHE_ID, DEFAULT_OPENRS2_BASE } from '../shared';
import { createAssets } from '../cache';
import { ModelStore } from '../render/models';
import { SAMPLE_SCENE } from './stageScene.sample';
import { sceneAppearance, sceneManifest, type SceneDefs } from './stageScene';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const NET = env.SIM_NET === '1';

if (NET) {
  const net = (await import('node:' + 'net')) as { setDefaultAutoSelectFamilyAttemptTimeout(ms: number): void };
  net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
}

const KITS = [0, 10, 18, 26, 33, 36, 42];

describe.skipIf(!NET)('stage scene assets on OpenRS2', () => {
  const assets = createAssets({ cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: 12, useIndexedDb: false });
  const m = sceneManifest(SAMPLE_SCENE, KITS);

  beforeAll(async () => {
    await assets.require({ ...m, regions: [], textures: false });
    const locDefs = (m.locs ?? []).flatMap((id) => assets.loc(id) ?? []);
    await assets.require({ models: locDefs.flatMap((d) => d.models.map((x) => x.model)), textures: false });
  }, 600_000);

  it('has every def', () => {
    for (const id of m.npcs ?? []) expect(assets.npc(id), `npc ${id}`).toBeDefined();
    for (const id of m.objs ?? []) expect(assets.obj(id), `obj ${id}`).toBeDefined();
    for (const id of m.seqs ?? []) expect(assets.seq(id), `seq ${id}`).toBeDefined();
    for (const id of m.spotAnims ?? []) expect(assets.spotAnim(id), `spotanim ${id}`).toBeDefined();
    for (const id of m.locs ?? []) expect(assets.loc(id), `loc ${id}`).toBeDefined();
    for (const id of m.sprites ?? []) expect(assets.sprite(id), `sprite ${id}`).toBeDefined();
  });

  it('builds every model the stage draws', () => {
    const models = new ModelStore(assets);
    for (const id of m.npcs ?? []) expect(models.npc(id), `npc ${id}`).not.toBeNull();
    for (const id of m.spotAnims ?? []) expect(models.spot(id), `spotanim ${id}`).not.toBeNull();
    for (const id of m.locs ?? []) expect(models.loc(id, 10, 0), `loc ${id}`).not.toBeNull();
    for (const it of SAMPLE_SCENE.items ?? []) expect(models.obj(it.item), `item ${it.item}`).not.toBeNull();
    const defs: SceneDefs = { obj: (id) => assets.obj(id), npc: (id) => assets.npc(id), kits: KITS, kitWearPos: [8, 11, 4, 6, 9, 7, 10] };
    for (const a of SAMPLE_SCENE.actors ?? []) {
      if (!a.player) continue;
      const look = sceneAppearance(a.player, defs, 808);
      expect(Object.keys(look.worn)).toHaveLength(a.player.length);
      expect(models.player(look), `player ${a.id}`).not.toBeNull();
    }
  });
});
