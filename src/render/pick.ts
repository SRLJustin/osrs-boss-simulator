// What the mouse picks, the client's rule (docs/render.md 12.3 item 6). Each tagged model gets a
// box from its posed vertices at its orientation (Model.calculateBoundingBox): the extents always hold the
// origin, x / z half sizes are at least 32, and 8 more on "bounds only" models (size-1 npcs, players,
// ground items). The mouse ray (depth 50 to far) must cross that box.
// A bounds-only model is then picked; any other is picked only when the mouse is within
// 5 px of the screen bounding box of one of its faces, back faces included.

import { NEAR, pixelRay, type ViewState } from './camera';

/** Box half sizes on x / z are at least this (calculateBoundingBox). */
export const BOX_MIN_HALF = 32;
/** Added to x / z on bounds-only models. */
export const BOUNDS_ONLY_PAD = 8;
/** Face box margin around the mouse, px (draw0: 5, or 20 on a bounds-only model, which never gets there). */
export const FACE_MARGIN = 5;
/** Added to a box hit's distance (the client's depth bias). */
export const BOX_DEPTH_BIAS = 32;

/** One model's pick box in world units: centre and half sizes (AABB fields 2332/2335/2334, 2336/2333/2337). */
export interface PickBox {
  readonly cx: number;
  readonly cy: number;
  readonly cz: number;
  readonly hx: number;
  readonly hy: number;
  readonly hz: number;
}

/**
 * Box of a model's vertex offsets from its origin, already turned to its orientation (calculateBoundingBox):
 * min / max start at 0, centre = (max + min) / 2, half = (max - min + 1) / 2, both truncated.
 */
export function modelBox(xs: ArrayLike<number>, ys: ArrayLike<number>, zs: ArrayLike<number>, n: number, boundsOnly: boolean): PickBox {
  let x0 = 0, y0 = 0, z0 = 0, x1 = 0, y1 = 0, z1 = 0;
  for (let i = 0; i < n; i++) {
    const x = Math.trunc(xs[i]!), y = Math.trunc(ys[i]!), z = Math.trunc(zs[i]!);
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  const pad = boundsOnly ? BOUNDS_ONLY_PAD : 0;
  return {
    cx: Math.trunc((x1 + x0) / 2), cy: Math.trunc((y1 + y0) / 2), cz: Math.trunc((z1 + z0) / 2),
    hx: Math.max(BOX_MIN_HALF, Math.trunc((x1 - x0 + 1) / 2)) + pad,
    hy: Math.trunc((y1 - y0 + 1) / 2),
    hz: Math.max(BOX_MIN_HALF, Math.trunc((z1 - z0 + 1) / 2)) + pad,
  };
}

/**
 * Depth along a pixelRay (view units, >= NEAR) where it enters the box centred on (bx, by, bz), or -1 when it
 * misses. Bounds count as inside (compared with >).
 */
export function rayEntry(ex: number, ey: number, ez: number, dir: readonly number[], bx: number, by: number, bz: number, b: PickBox): number {
  let t0 = NEAR, t1 = Infinity;
  const o = [ex - bx - b.cx, ey - by - b.cy, ez - bz - b.cz];
  const h = [b.hx, b.hy, b.hz];
  for (let k = 0; k < 3; k++) {
    const d = dir[k]!, s = o[k]!, e = h[k]!;
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(s) > e) return -1;
      continue;
    }
    let a = (-e - s) / d, c = (e - s) / d;
    if (a > c) [a, c] = [c, a];
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return -1;
  }
  return t0;
}

/** Pick boxes and face screen boxes of the models drawn last frame. */
export class PickBuffer {
  /** Per owner slot: x, y, z of the model origin, box (6), bounds only (0/1). */
  boxes = new Float64Array(10 * 64);
  boxOwner = new Int32Array(64);
  boxCount = 0;
  /** Per face: min x, min y, max x, max y, mean depth. */
  faces = new Float32Array(5 * 4096);
  faceOwner = new Int32Array(4096);
  faceCount = 0;
  private view: ViewState | null = null;

  reset(): void {
    this.boxCount = 0;
    this.faceCount = 0;
  }

  /** One model's box at its origin, in the frame's view; `boundsOnly` models skip the face test. */
  box(owner: number, x: number, y: number, z: number, b: PickBox, boundsOnly: boolean, view: ViewState): void {
    this.view = view;
    if (this.boxCount >= this.boxOwner.length) {
      const t = new Float64Array(this.boxes.length * 2);
      t.set(this.boxes);
      this.boxes = t;
      const o = new Int32Array(this.boxOwner.length * 2);
      o.set(this.boxOwner);
      this.boxOwner = o;
    }
    const k = this.boxCount * 10;
    const t = this.boxes;
    t[k] = x; t[k + 1] = y; t[k + 2] = z;
    t[k + 3] = b.cx; t[k + 4] = b.cy; t[k + 5] = b.cz; t[k + 6] = b.hx; t[k + 7] = b.hy; t[k + 8] = b.hz;
    t[k + 9] = boundsOnly ? 1 : 0;
    this.boxOwner[this.boxCount++] = owner;
  }

  /** One face of a model that is not bounds only: its screen triangle. */
  face(owner: number, ax: number, ay: number, bx: number, by: number, cx: number, cy: number, depth: number): void {
    if (this.faceCount >= this.faceOwner.length) {
      const t = new Float32Array(this.faces.length * 2);
      t.set(this.faces);
      this.faces = t;
      const o = new Int32Array(this.faceOwner.length * 2);
      o.set(this.faceOwner);
      this.faceOwner = o;
    }
    const k = this.faceCount * 5;
    const t = this.faces;
    t[k] = Math.min(ax, bx, cx); t[k + 1] = Math.min(ay, by, cy);
    t[k + 2] = Math.max(ax, bx, cx); t[k + 3] = Math.max(ay, by, cy);
    t[k + 4] = depth;
    this.faceOwner[this.faceCount++] = owner;
  }

  /** Owners under (px, py), nearest first (box hits by distance + 32, face hits by mean face depth). */
  hit(px: number, py: number): number[] {
    const v = this.view;
    if (!v || this.boxCount === 0) return [];
    const dir = pixelRay(v, px, py);
    const len = Math.hypot(dir[0], dir[1], dir[2]);
    const best = new Map<number, number>();
    const needFaces = new Set<number>();
    const t = this.boxes;
    for (let i = 0; i < this.boxCount; i++) {
      const k = i * 10;
      const b: PickBox = { cx: t[k + 3]!, cy: t[k + 4]!, cz: t[k + 5]!, hx: t[k + 6]!, hy: t[k + 7]!, hz: t[k + 8]! };
      const entry = rayEntry(v.eyeX, v.eyeY, v.eyeZ, dir, t[k]!, t[k + 1]!, t[k + 2]!, b);
      if (entry < 0) continue;
      const o = this.boxOwner[i]!;
      if (t[k + 9] === 1) {
        const d = entry * len + BOX_DEPTH_BIAS;
        if (!best.has(o) || d < best.get(o)!) best.set(o, d);
      } else needFaces.add(o);
    }
    if (needFaces.size) {
      const f = this.faces, m = FACE_MARGIN;
      for (let i = 0; i < this.faceCount; i++) {
        const o = this.faceOwner[i]!;
        if (!needFaces.has(o)) continue;
        const k = i * 5;
        if (px + m < f[k]! || px - m > f[k + 2]! || py + m < f[k + 1]! || py - m > f[k + 3]!) continue;
        const d = f[k + 4]!;
        if (!best.has(o) || d < best.get(o)!) best.set(o, d);
      }
    }
    return [...best.entries()].sort((a, b) => a[1] - b[1]).map((e) => e[0]);
  }
}
