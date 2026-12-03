// Skeletal posing rules (docs/skeletal.md 4-8) on synthetic rigs; the real-cache proofs are in skeletal.net.test.ts.

import { describe, expect, it } from 'vitest';
import type { Framemap, SeqDef, SkeletalAnim, SkeletalCurve, SkeletalKey } from '../shared';
import { flattenBoneWeights, itemLight, lightModel } from './lighting';
import { newPose } from './pose';
import {
  SkeletalAnimator, SkeletonPoser, bindChannels, boneLocal, evalCurve, invert, mul, prepareRig, restChannels,
  skeletalAlpha, skinPose,
} from './skeletal';
import { testModel } from './testModel';

const F = 3.5e38;
const key = (time: number, value: number, inX = 0, inY = 0, outX = 0, outY = 0): SkeletalKey => ({ time, value, inX, inY, outX, outY });
const curve = (keys: SkeletalKey[], o: Partial<SkeletalCurve> = {}): SkeletalCurve => ({
  kind: 1, target: 0, channel: 1, preInfinity: 0, postInfinity: 0, weighted: false, keys, ...o,
});

describe('evalCurve (skeletal.md 5)', () => {
  it('out tangent (0, 0) holds the key value', () => {
    const c = curve([key(0, 1), key(10, 5)]);
    expect(evalCurve(c, 7.5)).toBe(1);
  });

  it('FLT_MAX out tangent steps to the next value except exactly at the key', () => {
    const c = curve([key(0, 1, 0, 0, F, F), key(4, 5, 0, 0, F, F), key(8, 9)]);
    expect(evalCurve(c, 0)).toBe(1);
    expect(evalCurve(c, 0.5)).toBe(5);
    expect(evalCurve(c, 3)).toBe(5);
    expect(evalCurve(c, 4)).toBe(5);
    expect(evalCurve(c, 5)).toBe(9);
  });

  it('Hermite with matching slopes is linear; holds the first / last value outside', () => {
    const c = curve([key(0, 0, 10, 10, 10, 10), key(10, 10, 10, 10, 10, 10)]);
    expect(evalCurve(c, 2.5)).toBeCloseTo(2.5, 9);
    expect(evalCurve(c, -5)).toBe(0);
    expect(evalCurve(c, 50)).toBe(10);
  });

  it('weighted keys with third-point tangents give the linear Bezier', () => {
    const c = curve([key(0, 0, 4, 8, 4, 8), key(4, 8, 4, 8, 4, 8)], { weighted: true });
    expect(evalCurve(c, 1)).toBeCloseTo(2, 6);
    expect(evalCurve(c, 4)).toBe(8);
  });

  it('weighted keys with overshooting x tangents stay finite and inside the key span', () => {
    const c = curve([key(0, 0, 1, 1, 40, 2), key(4, 1, 40, 0.5, 1, 1)], { weighted: true });
    for (let t = 0; t <= 4; t += 0.25) {
      const v = evalCurve(c, t);
      expect(Number.isFinite(v)).toBe(true);
      expect(Math.abs(v)).toBeLessThan(3);
    }
  });

  it('infinity modes: linear, cycle, cycle + offset, oscillate', () => {
    const k = [key(0, 0, 1, 1, 1, 1), key(10, 10, 1, 1, 1, 1)];
    expect(evalCurve(curve(k, { postInfinity: 1 }), 15)).toBeCloseTo(15, 9);
    expect(evalCurve(curve(k, { preInfinity: 1 }), -3)).toBeCloseTo(-3, 9);
    expect(evalCurve(curve(k, { postInfinity: 2 }), 13)).toBeCloseTo(3, 9);
    expect(evalCurve(curve(k, { postInfinity: 3 }), 13)).toBeCloseTo(13, 9);
    expect(evalCurve(curve(k, { postInfinity: 4 }), 13)).toBeCloseTo(7, 9);
  });
});

/** Generic rotation about one axis, column-major. */
function rot(axis: 0 | 1 | 2, a: number): Float64Array {
  const m = new Float64Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  const i = (axis + 1) % 3, j = (axis + 2) % 3, c = Math.cos(a), s = Math.sin(a);
  m[i * 4 + i] = c;
  m[j * 4 + i] = -s;
  m[i * 4 + j] = s;
  m[j * 4 + j] = c;
  return m;
}
const product = (...ms: Float64Array[]): Float64Array =>
  ms.reduce((acc, m) => {
    const o = new Float64Array(16);
    mul(o, 0, acc, 0, m, 0);
    return o;
  });
const near = (a: ArrayLike<number>, b: ArrayLike<number>, eps = 1e-9): void => {
  for (let k = 0; k < 16; k++) expect(Math.abs(a[k]! - b[k]!)).toBeLessThan(eps);
};

describe('bone matrices (skeletal.md 4, 6)', () => {
  it('rotates z, then x, then y, then scales; translation overwrites column 3', () => {
    const m = new Float64Array(16);
    boneLocal(m, 0, 0.3, -0.7, 1.1, 5, 6, 7, 2, 3, 4);
    const s = new Float64Array(16);
    s[0] = 2; s[5] = 3; s[10] = 4; s[15] = 1;
    const want = product(s, rot(1, -0.7), rot(0, 0.3), rot(2, 1.1));
    want[12] = 5; want[13] = 6; want[14] = 7;
    near(m, want);
  });

  it('rebuilds a unit-scale local bind matrix from its rest channels', () => {
    const l = new Float64Array(16);
    boneLocal(l, 0, 0.4, 2.1, -0.9, 12, -30, 7, 1, 1, 1);
    const r = restChannels(l);
    const back = new Float64Array(16);
    boneLocal(back, 0, r[0]!, r[1]!, r[2]!, r[3]!, r[4]!, r[5]!, r[6]!, r[7]!, r[8]!);
    near(back, l, 1e-6);
  });

  it('inverts a general matrix', () => {
    const l = new Float64Array(16);
    boneLocal(l, 0, 0.4, 1, -0.9, 12, -30, 7, 2, 2, 2);
    const id = new Float64Array(16);
    id[0] = id[5] = id[10] = id[15] = 1;
    near(product(l, invert(l)), id, 1e-9);
  });
});

/** Two bones: bone 1 is the root (parents come after children, as in the cache), bone 0 hangs off it. */
function rig2(): Framemap {
  const root = new Float64Array(16), child = new Float64Array(16);
  boneLocal(root, 0, 0, 0.5, 0, 0, 100, 0, 1, 1, 1);
  boneLocal(child, 0, 0.2, 0, 0, 0, 50, 0, 1, 1, 1);
  return {
    id: 9, types: Uint8Array.of(5, 2), labels: [Uint8Array.of(7), Uint8Array.of(7)], boneCount: 2,
    bones: [{ parent: 1, poses: [Float32Array.from(child)] }, { parent: -1, poses: [Float32Array.from(root)] }],
  };
}
const anim = (curves: SkeletalCurve[]): SkeletalAnim => ({ id: 1, version: 1, skeletonId: 9, start: 0, end: 10, pose: 0, curves });
const flat = (v: number, o: Partial<SkeletalCurve>): SkeletalCurve => curve([key(0, v), key(10, v)], o);

describe('posing and skinning (skeletal.md 6)', () => {
  const map = rig2();
  const rig = prepareRig(map, 0)!;

  it('orders parents first and gives identity skin matrices with no curves', () => {
    expect([...rig.order]).toEqual([1, 0]);
    const skin = new SkeletonPoser().pose(rig, { channels: bindChannels(anim([]), 2), time: 3 });
    const id = new Float64Array(16);
    id[0] = id[5] = id[10] = id[15] = 1;
    near(skin.subarray(0, 16), id, 1e-6);
    near(skin.subarray(16, 32), id, 1e-6);
  });

  it('a child bone follows its parent: translating the root moves both', () => {
    const r = rig.rest;
    const a = anim([flat(r[9 + 3]! + 10, { target: 1, channel: 4 })]);
    const skin = new SkeletonPoser().pose(rig, { channels: bindChannels(a, 2), time: 0 });
    expect(skin[12]).toBeCloseTo(10, 6);
    expect(skin[16 + 12]).toBeCloseTo(10, 6);
  });

  it('the op-17 mask takes masked bones from the movement anim, the rest from the action', () => {
    const r = rig.rest;
    const act = bindChannels(anim([flat(r[3]! + 10, { target: 0, channel: 4 }), flat(r[9 + 4]! + 20, { target: 1, channel: 5 })]), 2);
    const mov = bindChannels(anim([flat(r[3]! - 4, { target: 0, channel: 4 })]), 2);
    const skin = new SkeletonPoser().pose(rig, { channels: act, time: 0 }, { channels: mov, time: 0 }, Uint8Array.of(1));
    // Bone 1 (masked) plays the movement anim (no curve = rest), bone 0 the action's +10 in x.
    expect(skin[16 + 13]).toBeCloseTo(0, 6);
    const world0 = skin.subarray(0, 16);
    expect(Math.hypot(world0[12]!, world0[13]!, world0[14]!)).toBeGreaterThan(5);
  });

  it('skins weighted vertices in bone space (x, -y, -z), unweighted ones stay put', () => {
    const m = lightModel(testModel({ verts: [[0, 0, 0], [0, 0, 0], [7, 8, 9]], faces: [[0, 1, 2]] }), itemLight(0, 0));
    const lit = { ...m, bones: flattenBoneWeights([[{ bone: 0, scale: 128 }, { bone: 1, scale: 127 }], [{ bone: 1, scale: 255 }], []]) };
    const skin = new Float64Array(32);
    for (const o of [0, 16]) skin[o] = skin[o + 5] = skin[o + 10] = skin[o + 15] = 1;
    skin[16 + 12] = 10;
    skin[16 + 13] = 20;
    const p = newPose(lit);
    skinPose(p, lit, skin);
    expect(p.x[0]).toBeCloseTo((10 * 127) / 255, 5);
    expect(p.y[0]).toBeCloseTo((-20 * 127) / 255, 5);
    expect([p.x[1], p.y[1]]).toEqual([10, -20]);
    expect([p.x[2], p.y[2], p.z[2]]).toEqual([7, 8, 9]);
  });
});

describe('alpha curves (skeletal.md 8)', () => {
  const map = rig2();
  const m = lightModel(
    testModel({ verts: [[0, 0, 0], [1, 0, 0], [0, 0, 1]], faces: [[0, 1, 2], [0, 2, 1]], alphas: [10, 0], faceSkins: [7, 3] }),
    itemLight(0, 0),
  );

  it('type-5 label: clamp(trunc(base + v * 255)) on its transparency groups at the integer frame', () => {
    const a = anim([curve([key(0, 0, 0, 0, F, F), key(5, 0.5), key(10, 2)], { kind: 4, target: 0, channel: 16 })]);
    const p = newPose(m);
    skeletalAlpha(p, m, map, bindChannels(a, 2), 4);
    expect([...p.alphas!]).toEqual([137, 0]);
    skeletalAlpha(p, m, map, bindChannels(a, 2), 10);
    expect(p.alphas![0]).toBe(255);
    expect([...m.alphas!]).toEqual([10, 0]);
  });

  it('ignores curves on labels that are not type 5, and colour (kind 3) curves', () => {
    const a = anim([
      flat(0.5, { kind: 4, target: 1, channel: 16 }),
      flat(0.5, { kind: 3, target: 0, channel: 10 }),
    ]);
    const ch = bindChannels(a, 2);
    expect(ch.alpha.size).toBe(1);
    const p = newPose(m);
    skeletalAlpha(p, m, map, ch, 0);
    expect([...p.alphas!]).toEqual([10, 0]);
  });
});

describe('SkeletalAnimator', () => {
  it('poses from assets and leaves the base model while the anim is not loaded', () => {
    const map = rig2();
    const seq = { animMayaId: 5 << 16, boneMask: null } as unknown as SeqDef;
    const m = lightModel(testModel({ verts: [[0, 0, 0], [1, 0, 0], [0, 0, 1]], faces: [[0, 1, 2]] }), itemLight(0, 0));
    const lit = { ...m, bones: flattenBoneWeights([[{ bone: 1, scale: 255 }], [{ bone: 1, scale: 255 }], [{ bone: 1, scale: 255 }]]) };
    const rest = prepareRig(map, 0)!.rest;
    let loaded = false;
    const assets = {
      skeletalHeader: () => (loaded ? anim([flat(rest[9 + 3]! + 6, { target: 1, channel: 4 })]) : undefined),
      framemap: () => map,
    } as unknown as ConstructorParameters<typeof SkeletalAnimator>[0];
    const sa = new SkeletalAnimator(assets);
    const p = newPose(lit);
    expect(sa.pose(p, lit, seq, { frame: 0, next: 0, t: 0, done: false }, undefined, 0)).toBe(false);
    loaded = true;
    expect(sa.pose(p, lit, seq, { frame: 0, next: 0, t: 0, done: false }, undefined, 0)).toBe(true);
    expect(p.x[1]).toBeCloseTo(7, 5);
  });
});
