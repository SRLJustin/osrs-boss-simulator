// Skeletal ("animaya") posing (docs/skeletal.md 4-8): curve evaluation, bind rig, bone matrices with the op-17
// mask, weighted skinning in bone space and alpha curves. Our own code from the format and the client's
// observed behaviour; matrices are 16 floats column-major with column-vector maths (m[c*4 + r]).

import { TransformType, type Assets, type Framemap, type SeqDef, type SkeletalAnim, type SkeletalCurve, type SkeletalKey } from '../shared';
import type { LitModel } from './lighting';
import { seqFrameAt, type Pose, type SeqFrame } from './pose';

/** float ulp(1): the client's epsilon in the tangent constraint. */
const EPS = 1.1920929e-7;
const THIRD = 1 / 3;
/** FLT_MAX tangents mark a step-next key. */
const STEP = 3.4e38;

// ---------------------------------------------------------------------------------------------- curves

/** Root of x(u) = ((a u + b) u + c) u - tx in [0, 1] by bisection (x is monotone after the constraint). */
function solveU(a: number, b: number, c: number, tx: number): number {
  const f = (u: number): number => ((a * u + b) * u + c) * u - tx;
  let lo = 0, hi = 1;
  let flo = f(lo);
  if (flo === 0) return 0;
  if (flo * f(hi) > 0) return 0;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (fm * flo <= 0) hi = mid;
    else {
      lo = mid;
      flo = fm;
    }
  }
  return (lo + hi) / 2;
}

/** Weighted (Bezier) segment with Maya's monotone-x tangent limit. */
function bezier(k0: SkeletalKey, k1: SkeletalKey, t: number): number {
  const t0 = k0.time, dt = k1.time - t0, v0 = k0.value, v1 = k1.value;
  if (t === t0) return v0;
  if (t === k1.time) return v1;
  const ox1 = (THIRD * k0.outX) / dt, ox2 = 1 - (THIRD * k1.inX) / dt;
  let y1 = v0 + THIRD * k0.outY, y2 = v1 - THIRD * k1.inY;
  let x1 = Math.max(0, ox1), x2 = Math.min(1, ox2);
  if (x1 > 1 || x2 < -1) {
    let r = Math.max(0, 1 - x2);
    if (1 + x1 * (x1 - 2 + r) + (r - 2) * r + EPS > 0) {
      if (x1 + EPS < 4 / 3) {
        const a = x1 - 2, b = x1 - 1;
        const s = Math.sqrt(Math.max(0, a * a - 4 * b * b));
        const hi = (-a + s) / 2, lo = (-a - s) / 2;
        if (r + EPS > hi) r = hi - EPS;
        else if (r < lo + EPS) r = lo + EPS;
      } else {
        x1 = 4 / 3 - EPS;
        r = 1 / 3 - EPS;
      }
    }
    x2 = 1 - r;
  }
  if (x1 !== ox1 && ox1 !== 0) y1 = v0 + ((y1 - v0) * x1) / ox1;
  if (x2 !== ox2 && ox2 !== 1) y2 = v1 - ((v1 - y2) * (1 - x2)) / (1 - ox2);
  const tx = (t - t0) / dt;
  const u = Math.abs(x1 - THIRD) < 1e-7 && Math.abs(x2 - 2 * THIRD) < 1e-7
    ? tx
    : solveU(3 * x1 - 3 * x2 + 1, -6 * x1 + 3 * x2, 3 * x1, tx);
  const iu = 1 - u;
  return iu * iu * iu * v0 + 3 * iu * iu * u * y1 + 3 * iu * u * u * y2 + u * u * u * v1;
}

/** Value between k0 and k1 (k0.time <= t <= k1.time). */
function segment(c: SkeletalCurve, k0: SkeletalKey, k1: SkeletalKey, t: number): number {
  if (k0.outX === 0 && k0.outY === 0) return k0.value;
  if (k0.outX >= STEP && k0.outY >= STEP) return t !== k0.time ? k1.value : k0.value;
  const dt = k1.time - k0.time;
  if (dt === 0) return k0.value;
  if (c.weighted) return bezier(k0, k1, t);
  // Hermite in time with slopes outY/outX and inY/inX.
  const v0 = k0.value, dv = k1.value - v0, s = t - k0.time;
  const m0 = k0.outX !== 0 ? k0.outY / k0.outX : 0;
  const m1 = k1.inX !== 0 ? k1.inY / k1.inX : 0;
  const a = (m0 * dt + m1 * dt - 2 * dv) / (dt * dt * dt);
  const b = (3 * dv - 2 * m0 * dt - m1 * dt) / (dt * dt);
  return ((a * s + b) * s + m0) * s + v0;
}

/** Inside [first, last]: the segment of the last key with time <= t. */
function inside(c: SkeletalCurve, t: number): number {
  const ks = c.keys;
  let lo = 0, hi = ks.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ks[mid]!.time <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1 < ks.length ? segment(c, ks[lo]!, ks[lo + 1]!, t) : ks[lo]!.value;
}

/** Curve value at t, with the Maya infinity modes outside the key span. */
export function evalCurve(c: SkeletalCurve, t: number): number {
  const ks = c.keys;
  if (ks.length === 0) return 0;
  const first = ks[0]!, last = ks[ks.length - 1]!;
  if (ks.length === 1 || last.time === first.time) return first.value;
  if (t >= first.time && t <= last.time) return inside(c, t);
  const pre = t < first.time;
  const mode = pre ? c.preInfinity : c.postInfinity;
  if (mode === 1) {
    if (pre) return first.inX !== 0 ? first.value - (first.inY * (first.time - t)) / first.inX : first.value;
    return last.outX !== 0 ? last.value + (last.outY * (t - last.time)) / last.outX : last.value;
  }
  if (mode < 2 || mode > 4) return pre ? first.value : last.value;
  const span = last.time - first.time;
  const rel = (t - first.time) / span;
  const cycles = Math.floor(rel);
  let local = (rel - cycles) * span;
  if (mode === 4 && Math.abs(cycles) % 2 === 1) local = span - local;
  const v = inside(c, first.time + local);
  return mode === 3 ? v + cycles * (last.value - first.value) : v;
}

// ---------------------------------------------------------------------------------------------- matrices

/** out = a * b (apply b first). out may not alias a or b. */
export function mul(out: Float64Array, oo: number, a: ArrayLike<number>, ao: number, b: ArrayLike<number>, bo: number): void {
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[oo + c * 4 + r] = a[ao + r]! * b[bo + c * 4]! + a[ao + 4 + r]! * b[bo + c * 4 + 1]!
        + a[ao + 8 + r]! * b[bo + c * 4 + 2]! + a[ao + 12 + r]! * b[bo + c * 4 + 3]!;
    }
  }
}

/** General 4x4 inverse (Gauss-Jordan with partial pivoting). */
export function invert(m: ArrayLike<number>): Float64Array {
  const a = new Float64Array(32);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      a[r * 8 + c] = m[c * 4 + r]!;
      a[r * 8 + 4 + c] = r === c ? 1 : 0;
    }
  }
  for (let col = 0; col < 4; col++) {
    let piv = col;
    for (let r = col + 1; r < 4; r++) if (Math.abs(a[r * 8 + col]!) > Math.abs(a[piv * 8 + col]!)) piv = r;
    if (piv !== col) {
      for (let k = 0; k < 8; k++) {
        const t = a[col * 8 + k]!;
        a[col * 8 + k] = a[piv * 8 + k]!;
        a[piv * 8 + k] = t;
      }
    }
    const p = a[col * 8 + col]!;
    if (Math.abs(p) < 1e-12) throw new Error('singular bone matrix');
    for (let k = 0; k < 8; k++) a[col * 8 + k] = a[col * 8 + k]! / p;
    for (let r = 0; r < 4; r++) {
      const f = a[r * 8 + col]!;
      if (r === col || f === 0) continue;
      for (let k = 0; k < 8; k++) a[r * 8 + k] = a[r * 8 + k]! - f * a[col * 8 + k]!;
    }
  }
  const out = new Float64Array(16);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) out[c * 4 + r] = a[r * 8 + 4 + c]!;
  return out;
}

/**
 * Local bone matrix into out[o..o+15]: rotate z, then x, then y (R = Ry Rx Rz), then scale (M = S R), then the
 * translation overwrites column 3.
 */
export function boneLocal(
  out: Float64Array, o: number, rx: number, ry: number, rz: number,
  tx: number, ty: number, tz: number, sx: number, sy: number, sz: number,
): void {
  const cx = Math.cos(rx), sxr = Math.sin(rx), cy = Math.cos(ry), syr = Math.sin(ry), cz = Math.cos(rz), szr = Math.sin(rz);
  out[o] = sx * (cy * cz + syr * sxr * szr);
  out[o + 1] = sy * (cx * szr);
  out[o + 2] = sz * (cy * sxr * szr - syr * cz);
  out[o + 3] = 0;
  out[o + 4] = sx * (syr * sxr * cz - cy * szr);
  out[o + 5] = sy * (cx * cz);
  out[o + 6] = sz * (syr * szr + cy * sxr * cz);
  out[o + 7] = 0;
  out[o + 8] = sx * (syr * cx);
  out[o + 9] = sy * -sxr;
  out[o + 10] = sz * (cy * cx);
  out[o + 11] = 0;
  out[o + 12] = tx;
  out[o + 13] = ty;
  out[o + 14] = tz;
  out[o + 15] = 1;
}

// ---------------------------------------------------------------------------------------------- rig

/** A skeleton prepared for one bind pose. */
export interface Rig {
  readonly id: number;
  readonly boneCount: number;
  readonly parent: Int32Array;
  /** Bones with every parent before its children. */
  readonly order: Int32Array;
  /** Per bone 16: inverse of the bind world matrix. */
  readonly invBind: Float64Array;
  /** Per bone 9 rest channel values: rotate x/y/z, translate x/y/z, scale x/y/z (docs/skeletal.md 4). */
  readonly rest: Float64Array;
}

/** Rest channels from a local bind matrix L: Euler angles of inverse(L), L's translation and column lengths. */
export function restChannels(local: ArrayLike<number>): number[] {
  const inv = invert(local);
  const rx = -Math.asin(Math.max(-1, Math.min(1, inv[6]!)));
  let ry: number, rz: number;
  if (Math.abs(Math.cos(rx)) > 0.005) {
    ry = Math.atan2(inv[2]!, inv[10]!);
    rz = Math.atan2(inv[4]!, inv[5]!);
  } else {
    ry = inv[6]! < 0 ? Math.atan2(inv[1]!, inv[0]!) : -Math.atan2(inv[1]!, inv[0]!);
    rz = 0;
  }
  const len = (k: number): number => Math.hypot(local[k]!, local[k + 1]!, local[k + 2]!);
  return [rx, ry, rz, local[12]!, local[13]!, local[14]!, len(0), len(4), len(8)];
}

export function prepareRig(map: Framemap, pose: number): Rig | null {
  const bones = map.bones;
  if (!bones || bones.length === 0) return null;
  const n = bones.length;
  const parent = Int32Array.from(bones, (b) => b.parent);
  const order = new Int32Array(n);
  const placed = new Uint8Array(n);
  let k = 0;
  const visit = (i: number, depth: number): void => {
    if (placed[i]) return;
    if (depth > n) throw new Error(`framemap ${map.id}: bone parent cycle`);
    const p = parent[i]!;
    if (p >= 0) visit(p, depth + 1);
    placed[i] = 1;
    order[k++] = i;
  };
  for (let i = n - 1; i >= 0; i--) visit(i, 0);
  const world = new Float64Array(n * 16);
  const invBind = new Float64Array(n * 16);
  const rest = new Float64Array(n * 9);
  for (const i of order) {
    const local = bones[i]!.poses[pose] ?? bones[i]!.poses[0]!;
    const p = parent[i]!;
    if (p >= 0) mul(world, i * 16, world, p * 16, local, 0);
    else world.set(local, i * 16);
    invBind.set(invert(world.subarray(i * 16, i * 16 + 16)), i * 16);
    rest.set(restChannels(local), i * 9);
  }
  return { id: map.id, boneCount: n, parent, order, invBind, rest };
}

/** An anim's curves indexed for posing. */
export interface AnimChannels {
  /** boneCount * 9 slots (bone * 9 + channel - 1), null = rest value. */
  readonly bones: readonly (SkeletalCurve | null)[];
  /** Kind-4 channel-16 curves by framemap label. */
  readonly alpha: ReadonlyMap<number, SkeletalCurve>;
}

export function bindChannels(anim: SkeletalAnim, boneCount: number): AnimChannels {
  const bones: (SkeletalCurve | null)[] = new Array(boneCount * 9).fill(null);
  const alpha = new Map<number, SkeletalCurve>();
  for (const c of anim.curves) {
    if (c.kind === 1) {
      if (c.channel >= 1 && c.channel <= 9 && c.target >= 0 && c.target < boneCount) bones[c.target * 9 + c.channel - 1] = c;
    } else if (c.kind === 4 && c.channel === 16) {
      alpha.set(c.target, c);
    }
    // Kind 3 colour curves are ignored by the client (docs/skeletal.md 9).
  }
  return { bones, alpha };
}

// ---------------------------------------------------------------------------------------------- posing

/** One anim sampled at a time (cycles, sub-cycle fraction allowed). */
export interface Sample {
  readonly channels: AnimChannels;
  readonly time: number;
}

/** Channel slot `o` (bone * 9 + channel - 1) at time t, or the rest value without a curve. */
function channel(ch: readonly (SkeletalCurve | null)[], rest: Float64Array, o: number, t: number): number {
  const c = ch[o];
  return c ? evalCurve(c, t) : rest[o]!;
}

/** Bone and skin matrices for one draw; reused per rig. */
export class SkeletonPoser {
  private local = new Float64Array(0);
  private world = new Float64Array(0);
  /** Per bone 16: animated world * inverse bind. */
  skin = new Float64Array(0);
  /** Per bone 1 = from the movement anim; reused so posing allocates nothing. */
  private masked = new Uint8Array(0);

  /**
   * Skin matrices for `main`; with `movement` + `mask`, the masked bones come from the movement anim instead
   * (docs/skeletal.md 7).
   */
  pose(rig: Rig, main: Sample, movement: Sample | null = null, mask: Uint8Array | null = null): Float64Array {
    const n = rig.boneCount;
    if (this.local.length < n * 16) {
      this.local = new Float64Array(n * 16);
      this.world = new Float64Array(n * 16);
      this.skin = new Float64Array(n * 16);
    }
    let masked: Uint8Array | null = null;
    if (movement && mask) {
      if (this.masked.length < n) this.masked = new Uint8Array(n);
      masked = this.masked;
      masked.fill(0, 0, n);
      for (const b of mask) if (b < n) masked[b] = 1;
    }
    const rest = rig.rest;
    for (let i = 0; i < n; i++) {
      const s = masked && masked[i] ? movement! : main;
      const ch = s.channels.bones, t = s.time, o = i * 9;
      boneLocal(
        this.local, i * 16, channel(ch, rest, o, t), channel(ch, rest, o + 1, t), channel(ch, rest, o + 2, t),
        channel(ch, rest, o + 3, t), channel(ch, rest, o + 4, t), channel(ch, rest, o + 5, t),
        channel(ch, rest, o + 6, t), channel(ch, rest, o + 7, t), channel(ch, rest, o + 8, t),
      );
    }
    for (const i of rig.order) {
      const p = rig.parent[i]!;
      if (p >= 0) mul(this.world, i * 16, this.world, p * 16, this.local, i * 16);
      else this.world.set(this.local.subarray(i * 16, i * 16 + 16), i * 16);
      mul(this.skin, i * 16, this.world, i * 16, rig.invBind, i * 16);
    }
    return this.skin;
  }
}

/** skinPose's per-vertex blend matrix (single-threaded, filled per vertex before use). */
const SKIN_SCRATCH = new Float64Array(12);

/**
 * Skin the base model into `p`: per vertex K = sum (w / 255) K_bone, applied in bone space (x, -y, -z).
 * Vertices without weights keep their base position.
 */
export function skinPose(p: Pose, m: LitModel, skin: Float64Array): void {
  const w = m.bones;
  if (!w) return;
  const k = SKIN_SCRATCH;
  const boneCount = skin.length / 16;
  for (let v = 0; v < m.vertexCount; v++) {
    const from = w.offsets[v]!, to = w.offsets[v + 1]!;
    if (from === to) continue;
    k.fill(0);
    for (let j = from; j < to; j++) {
      const b = w.ids[j]!;
      if (b >= boneCount) continue;
      const f = w.weights[j]! / 255;
      const o = b * 16;
      k[0] = k[0]! + skin[o]! * f; k[1] = k[1]! + skin[o + 1]! * f; k[2] = k[2]! + skin[o + 2]! * f;
      k[3] = k[3]! + skin[o + 4]! * f; k[4] = k[4]! + skin[o + 5]! * f; k[5] = k[5]! + skin[o + 6]! * f;
      k[6] = k[6]! + skin[o + 8]! * f; k[7] = k[7]! + skin[o + 9]! * f; k[8] = k[8]! + skin[o + 10]! * f;
      k[9] = k[9]! + skin[o + 12]! * f; k[10] = k[10]! + skin[o + 13]! * f; k[11] = k[11]! + skin[o + 14]! * f;
    }
    const x = m.vx[v]!, y = -m.vy[v]!, z = -m.vz[v]!;
    p.x[v] = k[0]! * x + k[3]! * y + k[6]! * z + k[9]!;
    p.y[v] = -(k[1]! * x + k[4]! * y + k[7]! * z + k[10]!);
    p.z[v] = -(k[2]! * x + k[5]! * y + k[8]! * z + k[11]!);
  }
}

/**
 * Alpha curves (docs/skeletal.md 8): for each type-5 label with a curve, faces in the label's transparency
 * groups get clamp(trunc(base + v * 255), 0, 255), v sampled at the integer frame. Base = model alpha or 0.
 */
export function skeletalAlpha(p: Pose, m: LitModel, map: Framemap, channels: AnimChannels, frame: number): void {
  const fg = m.faceGroups;
  if (!fg || channels.alpha.size === 0) return;
  const base = m.alphas;
  const out = base ? base.slice() : new Uint8Array(m.faceCount);
  for (const [label, curve] of channels.alpha) {
    if (map.types[label] !== TransformType.Alpha) continue;
    const v = evalCurve(curve, frame);
    for (const g of map.labels[label] ?? []) {
      const faces = fg[g];
      if (!faces) continue;
      for (const f of faces) out[f] = Math.max(0, Math.min(255, Math.trunc((base ? base[f]! : 0) + v * 255)));
    }
  }
  p.alphas = out;
}

// ---------------------------------------------------------------------------------------------- seqs

interface Loaded {
  readonly anim: SkeletalAnim;
  readonly map: Framemap;
  readonly rig: Rig;
  readonly channels: AnimChannels;
}

/** Poses models for skeletal seqs from finished Assets; rigs and channel tables cached per id. */
export class SkeletalAnimator {
  private readonly rigs = new Map<string, Rig | null>();
  private readonly anims = new Map<number, Loaded | null>();
  private readonly poser = new SkeletonPoser();

  constructor(private readonly assets: Assets) {}

  private load(seq: SeqDef): Loaded | null {
    const id = seq.animMayaId;
    if (this.anims.has(id)) return this.anims.get(id)!;
    const anim = this.assets.skeletalHeader(id);
    const map = anim ? this.assets.framemap(anim.skeletonId) : undefined;
    if (!anim || !map) return null; // not loaded yet: retry next frame
    const key = `${map.id}:${anim.pose}`;
    if (!this.rigs.has(key)) this.rigs.set(key, prepareRig(map, anim.pose));
    const rig = this.rigs.get(key)!;
    const out = rig ? { anim, map, rig, channels: bindChannels(anim, rig.boneCount) } : null;
    this.anims.set(id, out);
    return out;
  }

  /**
   * Pose `m` by `main` at `frame` (curve time frame + t). With `movement` (a skeletal seq on the same rig) and
   * main's op-17 mask, the masked bones play the movement seq at `movementElapsed` cycles. Alpha comes from
   * main only, at the integer frame. Returns false when the anim is not loaded (pose left as the base model).
   */
  pose(p: Pose, m: LitModel, main: SeqDef, frame: SeqFrame, movement: SeqDef | undefined, movementElapsed: number): boolean {
    const a = this.load(main);
    if (!a) return false;
    let mov: Sample | null = null;
    if (movement && movement.animMayaId >= 0 && main.boneMask) {
      const b = this.load(movement);
      if (b && b.rig === a.rig) {
        const f = seqFrameAt(movement, movementElapsed, true);
        mov = { channels: b.channels, time: f.frame + f.t };
      }
    }
    const skin = this.poser.pose(a.rig, { channels: a.channels, time: frame.frame + frame.t }, mov, main.boneMask);
    skinPose(p, m, skin);
    skeletalAlpha(p, m, a.map, a.channels, frame.frame);
    return true;
  }
}
