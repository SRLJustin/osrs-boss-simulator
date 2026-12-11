// CPU posing of frame animations (docs/render.md 10.2-10.3). Transform maths ported from RuneLite
// cache/definitions/ModelDefinition.animate (BSD-2): origin, translate, rotate (z, x, y), scale about the pivot.

import { TransformType, type FrameData, type Framemap, type SeqDef } from '../shared';
import type { LitModel } from './lighting';
import { COSINE, SINE } from './trig';

/** Where a seq is at a moment: frame index, the next frame and the fraction through this one. */
export interface SeqFrame {
  readonly frame: number;
  readonly next: number;
  /** 0..1 through `frame` (for smoothing). */
  readonly t: number;
  /** Action seq finished (play the movement seq instead). */
  readonly done: boolean;
}

const frameLen = (seq: SeqDef, i: number): number => Math.max(1, seq.frameLengths[i] ?? 1);

/**
 * Frame of `seq` after `elapsed` client cycles. Movement seqs (`loop`) wrap to frame 0. Action seqs play once;
 * with frameStep >= 0 they step back frameStep frames at the end (UNVERIFIED reading of op 2) up to maxLoops.
 */
export function seqFrameAt(seq: SeqDef, elapsed: number, loop: boolean): SeqFrame {
  if (seq.animMayaId >= 0) return skeletalFrameAt(seq, elapsed, loop);
  const n = seq.frameLengths.length;
  if (n === 0) return { frame: 0, next: 0, t: 0, done: true };
  let total = 0;
  for (let i = 0; i < n; i++) total += frameLen(seq, i);
  let e = Math.max(0, elapsed);
  let start = 0;
  if (e >= total) {
    if (loop) {
      e %= total;
    } else {
      if (seq.frameStep <= 0 || seq.frameStep > n) return { frame: n - 1, next: n - 1, t: 1, done: true };
      start = n - seq.frameStep;
      let tail = 0;
      for (let i = start; i < n; i++) tail += frameLen(seq, i);
      e -= total;
      const loops = 1 + Math.floor(e / tail);
      if (loops >= Math.max(1, seq.maxLoops)) return { frame: n - 1, next: n - 1, t: 1, done: true };
      e = sumTo(seq, start) + (e % tail);
    }
  }
  let i = 0;
  while (i < n - 1 && e >= frameLen(seq, i)) e -= frameLen(seq, i++);
  const next = i + 1 < n ? i + 1 : loop ? 0 : seq.frameStep > 0 && seq.frameStep <= n ? n - seq.frameStep : i;
  return { frame: i, next, t: Math.min(1, e / frameLen(seq, i)), done: false };
}

/**
 * Skeletal seqs (docs/skeletal.md 6): one frame per client cycle, length = mayaEnd - mayaStart. At the end the
 * frame steps back frameStep frames (loop count + 1); an action is done when loops reach maxLoops or the frame
 * leaves [0, length); a movement seq restarts at 0 then. `t` is the sub-cycle fraction (curve time = frame + t).
 */
export function skeletalFrameAt(seq: SeqDef, elapsed: number, loop: boolean): SeqFrame {
  const len = Math.max(1, seq.mayaEnd - seq.mayaStart);
  const e = Math.max(0, elapsed);
  const whole = Math.floor(e);
  const t = e - whole;
  const step = seq.frameStep;
  const stepOk = step > 0 && step <= len;
  let frame = whole;
  if (whole >= len) {
    const over = whole - len;
    if (stepOk) {
      if (!loop && 1 + Math.floor(over / step) >= Math.max(1, seq.maxLoops)) return { frame: len - 1, next: len - 1, t: 0, done: true };
      frame = len - step + (over % step);
    } else if (loop) {
      frame = whole % len;
    } else {
      return { frame: len - 1, next: len - 1, t: 0, done: true };
    }
  }
  return { frame, next: frame, t, done: false };
}

/** Frame count of a seq: classic frames or skeletal cycles. */
export function seqLength(seq: SeqDef): number {
  return seq.animMayaId >= 0 ? Math.max(1, seq.mayaEnd - seq.mayaStart) : seq.frameLengths.length;
}

/** Cycles of one pass through a seq: its frame lengths, or one cycle per skeletal frame. */
export function seqCycles(seq: SeqDef): number {
  if (seq.animMayaId >= 0) return seqLength(seq);
  let total = 0;
  for (let i = 0; i < seq.frameLengths.length; i++) total += frameLen(seq, i);
  return total;
}

/**
 * A spotanim on an actor or a tile has ended: the client drops it once its frames run past
 * the end, whatever its seq's frameStep / maxLoops (those loop actor seqs only). Looping spotanims are timed apart.
 */
export function spotDone(seq: SeqDef, elapsed: number): boolean {
  return elapsed >= seqCycles(seq);
}

/**
 * The action seq's frame to draw, or null to fall back to the movement seq. A dead actor holds the last frame
 * of its (death) seq once it ends instead of popping back to the stand pose.
 */
export function actionFrame(seq: SeqDef, elapsed: number, dead: boolean): SeqFrame | null {
  const f = seqFrameAt(seq, elapsed, false);
  if (!f.done) return f;
  const n = seq.animMayaId >= 0 ? seqLength(seq) : seq.frameLengths.length;
  if (!dead || n === 0) return null;
  return { frame: n - 1, next: n - 1, t: 0, done: true };
}

function sumTo(seq: SeqDef, k: number): number {
  let s = 0;
  for (let i = 0; i < k; i++) s += frameLen(seq, i);
  return s;
}

/** Posed vertex positions (and face alphas when a frame animates them). */
export interface Pose {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly z: Float32Array;
  /** Copy of the face alphas when changed by a type 5 transform, else the model's own (or null). */
  alphas: Uint8Array | null;
}

export function newPose(m: LitModel): Pose {
  return { x: Float32Array.from(m.vx), y: Float32Array.from(m.vy), z: Float32Array.from(m.vz), alphas: m.alphas };
}

/** Reset a pose to the base model. */
export function resetPose(p: Pose, m: LitModel): void {
  p.x.set(m.vx);
  p.y.set(m.vy);
  p.z.set(m.vz);
  p.alphas = m.alphas;
}

/**
 * Which labels a frame may touch: all, only those in the op-3 list (the movement frame) or only those outside it
 * (the action frame); origins always run (docs/skeletal.md 7).
 */
export type MaskMode = 'all' | 'in' | 'out';

/** Apply one frame's transforms in label order. `snap` = vanilla integer maths (>> 16, truncating division). */
export function applyFrame(
  p: Pose, m: LitModel, frame: FrameData, map: Framemap, snap: boolean,
  mask: Uint8Array | null = null, mode: MaskMode = 'all',
): void {
  // Alpha transforms work on face groups, so a model without vertex groups still gets them.
  const groups = m.vertexGroups ?? [];
  if (!m.vertexGroups && !m.faceGroups) return;
  const inMask = (label: number): boolean => (mask ? mask.includes(label) : false);
  let ox = 0, oy = 0, oz = 0;
  for (let i = 0; i < frame.labels.length; i++) {
    const label = frame.labels[i]!;
    const type = map.types[label]!;
    if (type !== TransformType.Origin && mode !== 'all' && inMask(label) !== (mode === 'in')) continue;
    const members = map.labels[label]!;
    const dx = frame.dx[i]!, dy = frame.dy[i]!, dz = frame.dz[i]!;
    if (type === TransformType.Origin) {
      let n = 0;
      ox = oy = oz = 0;
      for (const g of members) {
        const vs = groups[g];
        if (!vs) continue;
        for (const v of vs) {
          ox += p.x[v]!;
          oy += p.y[v]!;
          oz += p.z[v]!;
          n++;
        }
      }
      if (n > 0) {
        ox = dx + (snap ? Math.trunc(ox / n) : ox / n);
        oy = dy + (snap ? Math.trunc(oy / n) : oy / n);
        oz = dz + (snap ? Math.trunc(oz / n) : oz / n);
      } else {
        ox = dx;
        oy = dy;
        oz = dz;
      }
    } else if (type === TransformType.Translate) {
      // Plain loops, not a per-vertex callback: this runs for every label of every posed model each frame.
      const px = p.x, py = p.y, pz = p.z;
      for (let gi = 0; gi < members.length; gi++) {
        const vs = groups[members[gi]!];
        if (!vs) continue;
        for (let j = 0; j < vs.length; j++) {
          const v = vs[j]!;
          px[v] = px[v]! + dx;
          py[v] = py[v]! + dy;
          pz[v] = pz[v]! + dz;
        }
      }
    } else if (type === TransformType.Rotate) {
      const ax = (dx & 255) * 8, ay = (dy & 255) * 8, az = (dz & 255) * 8;
      const sz = SINE[az]!, cz = COSINE[az]!, sx = SINE[ax]!, cx = COSINE[ax]!, sy = SINE[ay]!, cy = COSINE[ay]!;
      const px = p.x, py = p.y, pz = p.z;
      for (let gi = 0; gi < members.length; gi++) {
        const vs = groups[members[gi]!];
        if (!vs) continue;
        for (let j = 0; j < vs.length; j++) {
          const v = vs[j]!;
          let x = px[v]! - ox, y = py[v]! - oy, z = pz[v]! - oz;
          if (az !== 0) {
            const t = rot(sz * y + cz * x, snap);
            y = rot(cz * y - sz * x, snap);
            x = t;
          }
          if (ax !== 0) {
            const t = rot(cx * y - sx * z, snap);
            z = rot(sx * y + cx * z, snap);
            y = t;
          }
          if (ay !== 0) {
            const t = rot(sy * z + cy * x, snap);
            z = rot(cy * z - sy * x, snap);
            x = t;
          }
          px[v] = x + ox;
          py[v] = y + oy;
          pz[v] = z + oz;
        }
      }
    } else if (type === TransformType.Scale) {
      const px = p.x, py = p.y, pz = p.z;
      for (let gi = 0; gi < members.length; gi++) {
        const vs = groups[members[gi]!];
        if (!vs) continue;
        for (let j = 0; j < vs.length; j++) {
          const v = vs[j]!;
          const x = px[v]! - ox, y = py[v]! - oy, z = pz[v]! - oz;
          px[v] = (snap ? Math.trunc((dx * x) / 128) : (dx * x) / 128) + ox;
          py[v] = (snap ? Math.trunc((dy * y) / 128) : (dy * y) / 128) + oy;
          pz[v] = (snap ? Math.trunc((dz * z) / 128) : (dz * z) / 128) + oz;
        }
      }
    } else if (type === TransformType.Alpha) {
      applyAlpha(p, m, members, dx);
    }
  }
}

/**
 * Op-3 interleave (docs/skeletal.md 7): the action frame applies every label not in `list`, then the movement
 * frame applies the listed ones (origins run in both).
 */
export function applyInterleaved(
  p: Pose, m: LitModel, action: FrameData | undefined, actionMap: Framemap | undefined,
  movement: FrameData | undefined, movementMap: Framemap | undefined, snap: boolean, list: Uint8Array,
): void {
  if (action && actionMap) applyFrame(p, m, action, actionMap, snap, list, 'out');
  if (movement && movementMap) applyFrame(p, m, movement, movementMap, snap, list, 'in');
}

/** Integer path: Java `>> 16` (floor); float path: exact division. */
function rot(v: number, snap: boolean): number {
  return snap ? Math.floor(v / 65536) : v / 65536;
}


/** Type 5: face alpha += dx * 8, clamped 0..255, on a copy of the base alphas (docs/skeletal.md 8). */
function applyAlpha(p: Pose, m: LitModel, members: Uint8Array, dx: number): void {
  const fg = m.faceGroups;
  if (!fg) return;
  if (!p.alphas || p.alphas === m.alphas) p.alphas = m.alphas ? m.alphas.slice() : new Uint8Array(m.faceCount);
  const a = p.alphas;
  for (const g of members) {
    const fs = fg[g];
    if (!fs) continue;
    for (const f of fs) a[f] = Math.max(0, Math.min(255, a[f]! + dx * 8));
  }
}

/**
 * Quarter turns of a pose about y, as transformModel's loc rotation (x' = z, z' = -x); negative turns undo it.
 * An animated loc is turned back to rotation 0, posed, then turned again (as the client does):
 * its frames are authored unrotated, so posing the rotated model moves and tilts parts along the wrong axes.
 */
export function turnPose(p: Pose, turns: number): void {
  const n = ((turns % 4) + 4) % 4;
  if (n === 0) return;
  const { x, z } = p;
  for (let i = 0; i < x.length; i++) {
    const a = x[i]!, c = z[i]!;
    if (n === 1) { x[i] = c; z[i] = -a; } else if (n === 2) { x[i] = -a; z[i] = -c; } else { x[i] = -c; z[i] = a; }
  }
}

/** Lerp `a` toward `b` by t into `a` (Animation Smoothing, render.md 10.3). */
export function lerpPose(a: Pose, b: Pose, t: number): void {
  for (let i = 0; i < a.x.length; i++) {
    a.x[i] = a.x[i]! + (b.x[i]! - a.x[i]!) * t;
    a.y[i] = a.y[i]! + (b.y[i]! - a.y[i]!) * t;
    a.z[i] = a.z[i]! + (b.z[i]! - a.z[i]!) * t;
  }
}
