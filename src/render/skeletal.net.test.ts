// Network check (SIM_NET=1): Sol Heredit and Ocellus posed from OpenRS2 cache 2746 reproduce the prototype's
// proofs (docs/skeletal.md 1): rest pose = identity skin, no NaN, bounded coordinates, vertices moving, death
// alpha. Uses the cache module only to fetch and decode.

import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CACHE_ID, DEFAULT_OPENRS2_BASE } from '../shared';
import { createAssets } from '../cache';
import type { LitModel } from './lighting';
import { ModelStore } from './models';
import { newPose, resetPose, skeletalFrameAt } from './pose';
import { SkeletalAnimator, SkeletonPoser, bindChannels, prepareRig } from './skeletal';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const NET = env.SIM_NET === '1';

if (NET) {
  const net = (await import('node:' + 'net')) as { setDefaultAutoSelectFamilyAttemptTimeout(ms: number): void };
  net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
}

// [npc, seq, prototype max |coord|, prototype frames with motion]
const CASES: [number, number, number, number][] = [
  [12821, 10874, 335, 23], [12821, 10883, 342, 60], [12821, 10885, 412, 40], [12821, 10888, 335, 72],
  [16674, 14804, 500, 18], [16674, 14809, 591, 30], [16674, 14811, 647, 20],
  [16677, 14840, 678, 23], [16677, 14842, 678, 15], [16677, 14846, 711, 22],
];

describe.skipIf(!NET)('skeletal posing on OpenRS2 cache 2746', () => {
  const assets = createAssets({ cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: 12, useIndexedDb: false });
  const store = new ModelStore(assets);

  beforeAll(async () => {
    await assets.require({ npcs: [12821, 16674, 16677], seqs: CASES.map((c) => c[1]), textures: false });
  }, 300_000);

  it('the rest pose gives identity skin matrices on every skeleton', () => {
    for (const seqId of [10874, 14804, 14840]) {
      const anim = assets.skeletalHeader(assets.seq(seqId)!.animMayaId)!;
      const rig = prepareRig(assets.framemap(anim.skeletonId)!, anim.pose)!;
      const skin = new SkeletonPoser().pose(rig, { channels: bindChannels({ ...anim, curves: [] }, rig.boneCount), time: 0 });
      let err = 0;
      for (let k = 0; k < skin.length; k++) err = Math.max(err, Math.abs(skin[k]! - (k % 16 % 5 === 0 ? 1 : 0)));
      expect(err).toBeLessThan(1e-4);
    }
  });

  it.each(CASES)('npc %i seq %i: no NaN, bounded, moving', (npc, seqId, maxCoord, moving) => {
    const m = store.npc(npc) as LitModel;
    const seq = assets.seq(seqId)!;
    expect(m.bones).not.toBeNull();
    const sa = new SkeletalAnimator(assets);
    const p = newPose(m);
    const len = seq.mayaEnd - seq.mayaStart;
    let prev: Float32Array | null = null;
    let maxAbs = 0, moved = 0;
    for (let f = 0; f < len; f++) {
      resetPose(p, m);
      expect(sa.pose(p, m, seq, skeletalFrameAt(seq, f, false), undefined, 0)).toBe(true);
      const cur = new Float32Array(m.vertexCount * 3);
      for (let v = 0; v < m.vertexCount; v++) {
        cur[v * 3] = p.x[v]!;
        cur[v * 3 + 1] = p.y[v]!;
        cur[v * 3 + 2] = p.z[v]!;
      }
      for (const x of cur) {
        expect(Number.isFinite(x)).toBe(true);
        maxAbs = Math.max(maxAbs, Math.abs(x));
      }
      if (prev) {
        let d = 0;
        for (let i = 0; i < cur.length; i += 3) d += Math.hypot(cur[i]! - prev[i]!, cur[i + 1]! - prev[i + 1]!, cur[i + 2]! - prev[i + 2]!);
        if (d / m.vertexCount > 0.01) moved++;
      }
      prev = cur;
    }
    expect(maxAbs).toBeLessThan(maxCoord * 1.05);
    expect(maxAbs).toBeGreaterThan(maxCoord * 0.8);
    expect(moved).toBeGreaterThanOrEqual(moving - 2);
  });

  it('Sol death 10888 ends with all but 2 of the 3860 body faces at alpha 255', () => {
    const m = store.npc(12821)!;
    const seq = assets.seq(10888)!;
    const p = newPose(m);
    new SkeletalAnimator(assets).pose(p, m, seq, skeletalFrameAt(seq, seq.mayaEnd - 1, false), undefined, 0);
    let hidden = 0;
    for (let f = 0; f < 3860; f++) if (p.alphas![f] === 255) hidden++;
    expect(hidden).toBeGreaterThanOrEqual(3858);
  });

  it('Sol melee 10882 masks the leg bones 89-98 for the movement seq', () => {
    expect([...(assets.seq(10882)?.boneMask ?? [])].sort((a, b) => a - b)).toEqual([89, 90, 91, 92, 93, 94, 95, 96, 97, 98]);
  });
});
