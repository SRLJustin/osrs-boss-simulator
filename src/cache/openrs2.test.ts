// Network acceptance tests against OpenRS2 cache 2746 (docs/cache.md numbers). Skipped unless SIM_NET=1.

import { beforeAll, describe, expect, it } from 'vitest';
import { Archive, ConfigGroup, DEFAULT_CACHE_ID, DEFAULT_OPENRS2_BASE, TransformType } from '../shared';
import { CacheAssetsImpl } from './assets';
import { decodeParam } from './config/small';
import { decodeLocs, decodeTerrain } from './map';
import { modelFormat } from './model';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const NET = env.SIM_NET === '1';

const config = { cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: 12, useIndexedDb: false };

// Node's happy-eyeballs gives each address 250 ms; OpenRS2 is ~0.9 s away with dead IPv6 here, so the IPv4
// connect times out (ETIMEDOUT) unless the attempt timeout is raised.
if (NET) {
  const net = (await import('node:' + 'net')) as { setDefaultAutoSelectFamilyAttemptTimeout(ms: number): void };
  net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
}

describe.skipIf(!NET)('OpenRS2 cache 2746', () => {
  const assets = new CacheAssetsImpl(config);

  beforeAll(async () => {
    await assets.require({
      npcs: [3127],
      seqs: [2656],
      spotAnims: [447, 448, 449, 450],
      regions: [9551],
      sprites: [127, 128, 129, 440],
      hitsplats: true,
      healthbars: true,
      sounds: [162, 163, 2526],
    });
  }, 120_000);

  it('Fight Caves wall recolours are u16 and hit the model face colours', () => {
    const wall = assets.loc(11818)!;
    expect(wall.recolor!.find).toEqual([33676]);
    let hit = false;
    for (const { model } of wall.models) if (assets.model(model)?.faceColors.includes(33676)) hit = true;
    expect(hit).toBe(true);
  });

  it('manifest sounds load raw synth bytes', () => {
    for (const id of [162, 163, 2526]) expect(assets.soundBytes(id)?.length).toBeGreaterThan(0);
  });

  it('npc 3127 is TzTok-Jad with model 9319 (type2, 483 verts, 957 faces)', async () => {
    const jad = assets.npc(3127)!;
    expect(jad.name).toBe('TzTok-Jad');
    expect(jad.models).toEqual([9319]);
    expect(jad.size).toBe(5);
    expect(jad.combatLevel).toBe(702);
    expect(jad.stats).toEqual([640, 480, 960, 250, 960, 480]);
    expect([jad.standSeq, jad.walkSeq]).toEqual([2650, 2651]);
    expect(jad.ambient).toBe(60);
    const raw = await assets.archives.group(Archive.Models, 9319);
    expect(modelFormat(raw!)).toBe('type2');
    const m = assets.model(9319)!;
    expect(m.vertexCount).toBe(483);
    expect(m.faceCount).toBe(957);
    expect(m.faceTextures).toBeNull();
    for (const arr of [m.faceA, m.faceB, m.faceC]) for (const v of arr) expect(v).toBeLessThan(483);
    expect(m.vertexGroups).not.toBeNull();
  });

  it('seq 2656 is 31 frames of 5 cycles and its frames address the Jad model', async () => {
    const seq = assets.seq(2656)!;
    expect(seq.frameLengths.length).toBe(31);
    expect([...seq.frameLengths].every((l) => l === 5)).toBe(true);
    expect(seq.animMayaId).toBe(-1);
    const model = assets.model(9319)!;
    for (const id of seq.frameIds) {
      const frame = assets.frame(id)!;
      expect(frame).toBeDefined();
      const map = assets.framemap(frame.framemapId)!;
      expect(map).toBeDefined();
      expect(map.boneCount).toBe(0);
      expect(frame.labels.length).toBeGreaterThan(0);
      for (const label of frame.labels) {
        expect(label).toBeLessThan(map.types.length);
        // Every vertex group a transform names exists in the Jad model.
        for (const g of map.labels[label]!) expect(g).toBeLessThan(model.vertexGroups!.length);
      }
    }
    // Every file of each frame group decoded.
    for (const group of new Set([...seq.frameIds].map((f) => f >>> 16))) {
      const fileIds = assets.archives.table(Archive.Frames)!.groups.get(group)!.fileIds;
      for (const file of fileIds) expect(assets.frame((group << 16) | file)).toBeDefined();
    }
    const groups = model.vertexGroups!;
    const firstMap = assets.framemap(assets.frame(seq.frameIds[0]!)!.framemapId)!;
    const used = new Set(firstMap.labels.flatMap((l) => [...l]));
    expect([...used].some((g) => (groups[g]?.length ?? 0) > 0)).toBe(true);
    expect(firstMap.types.some((t) => t === TransformType.Rotate)).toBe(true);
  });

  it('spotanims 447-450 match the spec', () => {
    expect([447, 448, 449, 450].map((id) => [assets.spotAnim(id)!.model, assets.spotAnim(id)!.seq])).toEqual([
      [9334, 2658],
      [9337, 2659],
      [9338, 2659],
      [9339, 2659],
    ]);
    for (const id of [447, 448, 449, 450]) {
      expect(assets.spotAnim(id)!.ambient).toBe(60);
      expect(assets.spotAnim(id)!.contrast).toBe(60);
      expect(assets.model(assets.spotAnim(id)!.model)).toBeDefined();
    }
    expect(assets.seq(2659)!.frameLengths).toEqual(Uint16Array.from([4, 4, 4, 4, 4, 4, 4, 4]));
  });

  it('region 9551 terrain and locs decode exactly', async () => {
    const files = (await assets.archives.files(Archive.Maps, 9551))!;
    expect([...files.keys()]).toEqual([0, 1, 2, 3, 4]);
    const terrain = decodeTerrain(9551, files.get(0)!);
    expect(terrain.baseX).toBe(2368);
    expect(terrain.baseY).toBe(5056);
    const locs = decodeLocs(9551, files.get(1)!);
    expect(locs.length).toBe(5976);
    expect(new Set(locs.map((l) => l.id)).size).toBe(29);
    const byShape = new Map<number, number>();
    for (const l of locs) byShape.set(l.shape, (byShape.get(l.shape) ?? 0) + 1);
    expect(Object.fromEntries(byShape)).toEqual({ 22: 2324, 10: 2290, 0: 586, 9: 388, 1: 386, 11: 2 });
    const sq = assets.mapSquare(9551)!;
    expect(sq.locs.length).toBe(5976);
    for (const l of sq.locs) expect(assets.loc(l.id)).toBeDefined();
    expect(sq.heights.some((h) => h !== 0)).toBe(true);
    expect(sq.underlays.some((u) => u > 0)).toBe(true);
  });

  it('decodes the prayer, overhead and hitsplat sprites', () => {
    for (const id of [127, 128, 129]) {
      const s = assets.sprite(id)!;
      expect(s.frames.length).toBe(1);
      const f = s.frames[0]!;
      expect(f.rgba.length).toBe(f.width * f.height * 4);
      expect(f.rgba.some((v, i) => i % 4 === 3 && v === 255)).toBe(true);
    }
    expect(assets.sprite(440)!.frames.length).toBeGreaterThan(3);
  });

  it('decodes hitsplat and health bar configs and their sprites', async () => {
    const splats = [0, 1, 2, 3].map((id) => assets.hitsplat(id));
    expect(splats.every((s) => s !== undefined)).toBe(true);
    const sprites = new Set<number>();
    for (const s of splats)
      for (const id of [s!.leftSprite, s!.leftSprite2, s!.backgroundSprite, s!.rightSprite]) if (id >= 0) sprites.add(id);
    expect(sprites.size).toBeGreaterThan(0);
    const bar = assets.healthbar(0)!;
    expect(bar.frontSprite).toBeGreaterThanOrEqual(0);
    expect(bar.backSprite).toBeGreaterThanOrEqual(0);
    await assets.require({ sprites: [...sprites, bar.frontSprite, bar.backSprite] });
    for (const id of [...sprites, bar.frontSprite, bar.backSprite]) expect(assets.sprite(id)).toBeDefined();
  });

  it('the texture records are 215 x 7 bytes', () => {
    expect(assets.textures().length).toBe(215);
    expect(assets.texture(0)!.spriteId).toBe(447);
  });
});

describe.skipIf(!NET)('models and skeletal headers', () => {
  const assets = new CacheAssetsImpl(config);

  it('JalTok-Jad 33012 is type3 with 1487 verts and 2822 faces; its magic seq poses', async () => {
    await assets.require({ npcs: [7700], seqs: [7592], textures: false });
    expect(modelFormat((await assets.archives.group(Archive.Models, 33012))!)).toBe('type3');
    const m = assets.model(33012)!;
    expect([m.vertexCount, m.faceCount]).toEqual([1487, 2822]);
    const seq = assets.seq(7592)!;
    expect(seq.frameLengths.length).toBe(50);
    const map = assets.framemap(assets.frame(seq.frameIds[0]!)!.framemapId)!;
    expect(map.id).toBe(1692);
    expect(map.types.length).toBe(148);
  }, 60_000);

  it('a sample of 200 models across the id range decodes with valid indices', async () => {
    const ids = Array.from({ length: 200 }, (_, i) => Math.floor((i * 62714) / 200) + 1);
    await assets.require({ models: ids, textures: false });
    let decoded = 0;
    for (const id of ids) {
      const m = assets.model(id);
      if (!m) continue;
      decoded++;
      for (const arr of [m.faceA, m.faceB, m.faceC]) for (const v of arr) expect(v).toBeLessThan(m.vertexCount);
      if (m.faceTextures) expect(m.faceUVs!.length).toBe(m.faceCount * 6);
    }
    expect(decoded).toBeGreaterThan(150);
  }, 120_000);

  it('Ocellus idle 14804 is skeletal: header 0..90 and a skeleton with bones', async () => {
    await assets.require({ seqs: [14804], textures: false });
    const seq = assets.seq(14804)!;
    expect(seq.animMayaId).toBeGreaterThanOrEqual(0);
    expect(seq.frameLengths.length).toBe(0);
    const h = assets.skeletalHeader(seq.animMayaId)!;
    expect(h.version).toBe(1);
    expect([h.start, h.end]).toEqual([seq.mayaStart, seq.mayaEnd]);
    expect([h.start, h.end]).toEqual([0, 90]);
    const skel = assets.framemap(h.skeletonId)!;
    expect(skel.types.length).toBe(0);
    expect(skel.boneCount).toBeGreaterThan(0);
  }, 60_000);
});

describe.skipIf(!NET)('every config in cache 2746 decodes', () => {
  const assets = new CacheAssetsImpl(config);
  const groups = [
    [ConfigGroup.Underlay, 256],
    [ConfigGroup.Identkit, 307],
    [ConfigGroup.Overlay, 659],
    [ConfigGroup.Loc, 63256],
    [ConfigGroup.Npc, 16772],
    [ConfigGroup.Obj, 34732],
    [ConfigGroup.Param, 2774],
    [ConfigGroup.Seq, 15156],
    [ConfigGroup.SpotAnim, 4444],
  ] as const;

  it.each(groups)('config group %i (%i files)', async (group, count) => {
    await assets.archives.init();
    const files = (await assets.archives.files(Archive.Configs, group))!;
    expect(files.size).toBe(count);
    const get = {
      [ConfigGroup.Underlay]: (id: number) => assets.underlay(id),
      [ConfigGroup.Identkit]: (id: number) => assets.kit(id),
      [ConfigGroup.Overlay]: (id: number) => assets.overlay(id),
      [ConfigGroup.Loc]: (id: number) => assets.loc(id),
      [ConfigGroup.Npc]: (id: number) => assets.npc(id),
      [ConfigGroup.Obj]: (id: number) => assets.obj(id),
      [ConfigGroup.Param]: (id: number) => decodeParam(id, files.get(id)!), // no Assets getter (no consumer)
      [ConfigGroup.Seq]: (id: number) => assets.seq(id),
      [ConfigGroup.SpotAnim]: (id: number) => assets.spotAnim(id),
    }[group];
    await assets.require({
      npcs: group === ConfigGroup.Npc ? [0] : [],
      objs: group === ConfigGroup.Obj ? [0] : [],
      kits: group === ConfigGroup.Identkit ? [0] : [],
      spotAnims: group === ConfigGroup.SpotAnim ? [0] : [],
      seqs: group === ConfigGroup.Seq ? [0] : [],
      regions: [ConfigGroup.Loc, ConfigGroup.Underlay, ConfigGroup.Overlay].includes(group as 6) ? [9551] : [],
      textures: false,
    });
    for (const id of files.keys()) expect(get(id)).toBeDefined();
  }, 120_000);

  it('hitsplat (32) and health bar (33) groups decode', async () => {
    await assets.require({ hitsplats: true, healthbars: true, textures: false });
    for (const [group, get] of [
      [ConfigGroup.Hitsplat, (id: number) => assets.hitsplat(id)],
      [ConfigGroup.Healthbar, (id: number) => assets.healthbar(id)],
    ] as const) {
      const files = (await assets.archives.files(Archive.Configs, group))!;
      expect(files.size).toBeGreaterThan(0);
      for (const id of files.keys()) expect(get(id)).toBeDefined();
    }
  }, 60_000);
});

describe.skipIf(!NET)('a Jad fight load', () => {
  it('stays near the spec budget (about 3 MB in 150-250 requests)', async () => {
    const assets = new CacheAssetsImpl(config);
    await assets.require({
      npcs: [3127, 3128],
      spotAnims: [444, 447, 448, 449, 450, 451],
      regions: [9551],
      objs: [4151],
      kits: [0, 10, 18, 26, 33, 36, 42],
      sprites: [127, 128, 129, 440, 1060, 1063, 1064],
      hitsplats: true,
      healthbars: true,
    });
    const { requests, bytes } = assets.stats;
    console.log(`Jad load: ${requests} requests, ${(bytes / 1e6).toFixed(2)} MB`);
    expect(bytes).toBeLessThan(4_000_000);
    expect(requests).toBeLessThan(300);
    expect(assets.mapSquare(9551)).toBeDefined();
    expect(assets.model(9319)).toBeDefined();
  }, 180_000);
});
