// Frames (archive 0, RuneLite FrameLoader), framemaps (archive 1, FramemapLoader + the trailing u16 animaya bone
// count and skeletal bone block, docs/skeletal.md 3) and skeletal anims (archive 22, docs/skeletal.md 4).

import type { FrameData, Framemap, SkeletalAnim, SkeletalAnimHeader, SkeletalBone, SkeletalCurve, SkeletalKey } from '../shared';
import { TransformType } from '../shared';
import { Reader } from './reader';

export function decodeFramemap(id: number, data: Uint8Array): Framemap {
  const r = new Reader(data);
  const n = r.u8();
  const types = r.bytes(n).slice();
  const counts = r.bytes(n).slice();
  const labels: Uint8Array[] = [];
  for (let i = 0; i < n; i++) labels.push(r.bytes(counts[i]!).slice());
  // Classic maps end with u16 0; skeletal ones carry the bone block after the count (docs/skeletal.md 3).
  const boneCount = r.remaining >= 2 ? r.u16() : 0;
  let bones: SkeletalBone[] | null = null;
  if (boneCount > 0) {
    const poseCount = r.u8();
    bones = [];
    for (let i = 0; i < boneCount; i++) {
      const parent = r.s16();
      const poses: Float32Array[] = [];
      for (let p = 0; p < poseCount; p++) {
        const m = new Float32Array(16);
        for (let k = 0; k < 16; k++) m[k] = r.f32();
        poses.push(m);
        r.skip(12); // 3 floats the client reads and discards
      }
      if (parent >= boneCount) throw new Error(`framemap ${id}: bone ${i} parent ${parent} of ${boneCount}`);
      bones.push({ parent, poses });
    }
  }
  if (r.remaining !== 0) throw new Error(`framemap ${id}: ${r.remaining} bytes left over`);
  return { id, types, labels, boneCount, bones };
}

/** The framemap id a frame file starts with (needed to fetch the framemap before decoding). */
export function frameFramemapId(data: Uint8Array): number {
  return (data[0]! << 8) | data[1]!;
}

export function decodeFrame(id: number, data: Uint8Array, map: Framemap): FrameData {
  const flags = new Reader(data);
  const framemapId = flags.u16();
  const n = flags.u8();
  const values = new Reader(data);
  values.pos = 3 + n;
  const labels: number[] = [];
  const dx: number[] = [];
  const dy: number[] = [];
  const dz: number[] = [];
  let showing = false;
  let last = -1;
  for (let i = 0; i < n; i++) {
    const f = flags.u8();
    if (f === 0) continue;
    const type = map.types[i];
    if (type === undefined) throw new Error(`frame ${id}: label ${i} outside framemap ${map.id}`);
    // A transform after skipped labels pulls in the nearest skipped origin with zero offsets.
    if (type !== TransformType.Origin) {
      for (let j = i - 1; j > last; j--) {
        if (map.types[j] === TransformType.Origin) {
          labels.push(j);
          dx.push(0);
          dy.push(0);
          dz.push(0);
          break;
        }
      }
    }
    labels.push(i);
    const def = type === TransformType.Scale ? 128 : 0;
    dx.push(f & 1 ? values.shortSmart() : def);
    dy.push(f & 2 ? values.shortSmart() : def);
    dz.push(f & 4 ? values.shortSmart() : def);
    last = i;
    if (type === TransformType.Alpha) showing = true;
  }
  if (values.pos !== data.length) throw new Error(`frame ${id}: ${data.length - values.pos} bytes left over`);
  return {
    id,
    framemapId,
    labels: Int32Array.from(labels),
    dx: Int32Array.from(dx),
    dy: Int32Array.from(dy),
    dz: Int32Array.from(dz),
    showing,
  };
}

/** Archive 22 group header: u8 version, u16 skeleton (archive 1 group), u16 start, u16 end. */
export function decodeSkeletalHeader(id: number, data: Uint8Array): SkeletalAnimHeader {
  const r = new Reader(data);
  return { id, version: r.u8(), skeletonId: r.u16(), start: r.u16(), end: r.u16() };
}

/**
 * Whole skeletal anim (docs/skeletal.md 4): header, u8 pose, u16 curves; per curve u8 kind, shortSmart target,
 * u8 channel, u16 keys, u8 unit (unused), s8 pre/post infinity, u8 weighted, then 22-byte keys. Every byte
 * must be consumed.
 */
export function decodeSkeletalAnim(id: number, data: Uint8Array): SkeletalAnim {
  const r = new Reader(data);
  const version = r.u8();
  const skeletonId = r.u16();
  const start = r.u16();
  const end = r.u16();
  const pose = r.u8();
  const n = r.u16();
  const curves: SkeletalCurve[] = [];
  for (let i = 0; i < n; i++) {
    const kind = r.u8();
    const target = r.shortSmart();
    const channel = r.u8();
    const keyCount = r.u16();
    r.u8(); // unit: always matches the channel, the client ignores it
    const preInfinity = r.s8();
    const postInfinity = r.s8();
    const weighted = r.u8() !== 0;
    const keys: SkeletalKey[] = [];
    for (let k = 0; k < keyCount; k++) {
      keys.push({ time: r.s16(), value: r.f32(), inX: r.f32(), inY: r.f32(), outX: r.f32(), outY: r.f32() });
    }
    curves.push({ kind, target, channel, preInfinity, postInfinity, weighted, keys });
  }
  if (r.remaining !== 0) throw new Error(`skeletal anim ${id}: ${r.remaining} bytes left over`);
  return { id, version, skeletonId, start, end, pose, curves };
}
