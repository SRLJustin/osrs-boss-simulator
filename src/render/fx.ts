// Boss select stage (`LobbyStage`, own design): no floor, a dark backdrop with a soft haze behind the front boss
// and a vignette (drawn per pixel by the fx shader), and on the ground under every boss a soft pool of light
// inside a faint engraved sigil (three thin rings, tick marks and rune-like strokes, all generated here) that
// slowly turns, with a few motes drifting up round the front boss. Each stand is sized from its boss's bounding
// cylinder and takes its group's tint. Geometry is built on the CPU in local units (x east, y down, z north) as
// FX_FLOATS floats per vertex.

/** The stage under one boss (local units; colours 0..1 rgb). */
export interface LobbyStand {
  /** Ground centre: the boss's vertical axis (footprint centre). */
  readonly x: number;
  readonly z: number;
  /** Sigil outer radius (the pool fills it). */
  readonly radius: number;
  /** Height above the ground the motes rise to and the backdrop haze reaches. */
  readonly top: number;
  /** The group's hue: sigil, pool, motes and haze. */
  readonly tint: readonly [number, number, number];
}

/** Every boss's stand, and the motes drifting up round the front one (renderer stageFocus). */
export interface LobbyStage {
  readonly stands: readonly LobbyStand[];
  readonly motes: number;
}

/** x y z, normal x y z, r g b a. */
export const FX_FLOATS = 10;

/** Growable float stream of fx vertices. */
export class FxWriter {
  data: Float32Array;
  count = 0;
  constructor(capacity = 1024) {
    this.data = new Float32Array(capacity * FX_FLOATS);
  }
  reset(): void {
    this.count = 0;
  }
  push(x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, g: number, b: number, a: number): void {
    if ((this.count + 1) * FX_FLOATS > this.data.length) {
      const next = new Float32Array(this.data.length * 2);
      next.set(this.data);
      this.data = next;
    }
    const o = this.count * FX_FLOATS;
    const d = this.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = nx; d[o + 4] = ny; d[o + 5] = nz;
    d[o + 6] = r; d[o + 7] = g; d[o + 8] = b; d[o + 9] = a;
    this.count++;
  }
  floats(): Float32Array {
    return this.data.subarray(0, this.count * FX_FLOATS);
  }
}

/** Deterministic 0..1 hash of an integer (own). */
export function hash01(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Full-screen quad in clip space; the fx shader's backdrop mode colours it per pixel. */
export function emitBackdrop(w: FxWriter): void {
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) w.push(x, y, 0, 0, 0, 0, 0, 0, 0, 1);
}

/** Sigil radius for a boss's bounding cylinder radius: just outside it, never tiny (own values). */
export const sigilRadius = (cylinder: number): number => Math.max(96, cylinder) * 1.12;

/** Peak alphas (additive, tint): sigil lines, pool centre and motes; faint by design (own values). */
export const SIGIL_ALPHA = 0.34;
export const POOL_ALPHA = 0.2;
export const MOTE_ALPHA = 0.5;
/** Sigil turn, radians per second (one turn in 150 s). */
export const SIGIL_SPIN = (2 * Math.PI) / 150;
/** Lift over the ground (local units, up is negative) so the decals never fight the boss's own ground faces. */
export const DECAL_LIFT = 1;

/**
 * The dark past the front boss: linear fog from just behind its stand (eye distance to its axis plus its sigil
 * radius, so the front boss is never touched) over `depth` units, toward the backdrop's base colour. Own value.
 */
export const STAGE_FOG = { depth: 3400 } as const;

/** The backdrop's base colour for a tint (the fx shader's backdrop before vignette and haze), into `out`. */
export function stageFogColor(r: number, g: number, b: number, out: [number, number, number]): void {
  out[0] = r * 0.05 + 0.012;
  out[1] = g * 0.05 + 0.011;
  out[2] = b * 0.05 + 0.014;
}

/** One stroke of the sigil in unit polar coordinates (radius 1 = sigil radius): a ring, or a straight line. */
export type SigilStroke =
  | { readonly kind: 'ring'; readonly r: number; readonly width: number; readonly alpha: number }
  | { readonly kind: 'line'; readonly a0: number; readonly r0: number; readonly a1: number; readonly r1: number; readonly width: number; readonly alpha: number };

/** Sigil layout (unit radius): ring radii, the tick band and the glyph band. Own design. */
export const SIGIL = {
  rings: [{ r: 1, width: 0.016 }, { r: 0.92, width: 0.009 }, { r: 0.77, width: 0.012 }],
  ticks: 72,
  /** Every Nth tick runs the whole band. */
  longEvery: 6,
  tickBand: [0.935, 0.985] as const,
  glyphs: 16,
  glyphBand: [0.8, 0.895] as const,
  stroke: 0.01,
} as const;

/**
 * Rune-like strokes per glyph cell, in cell coordinates (u -1..1 across the cell's arc, v 0..1 outward): a stem
 * and one or two more strokes picked by hash from a small set.
 */
const GLYPH_PARTS: readonly (readonly [number, number, number, number])[] = [
  [-0.8, 0, 0.8, 1], [-0.8, 1, 0.8, 0], [-0.8, 0.5, 0.8, 0.5], [0, 1, 0.8, 0.6], [0, 0, -0.8, 0.4], [-0.8, 0.15, -0.8, 0.85], [0.8, 0.15, 0.8, 0.85],
];

/** The whole sigil, deterministic for a seed: three rings, the tick band and SIGIL.glyphs glyphs. */
export function sigilStrokes(seed: number): SigilStroke[] {
  const out: SigilStroke[] = SIGIL.rings.map((g, i) => ({ kind: 'ring', r: g.r, width: g.width, alpha: i === 1 ? 0.6 : 1 }));
  const [t0, t1] = SIGIL.tickBand;
  for (let i = 0; i < SIGIL.ticks; i++) {
    const a = (i / SIGIL.ticks) * 2 * Math.PI;
    const long = i % SIGIL.longEvery === 0;
    out.push({ kind: 'line', a0: a, r0: long ? t0 : t0 + 0.012, a1: a, r1: long ? t1 : t1 - 0.02, width: SIGIL.stroke * 0.8, alpha: long ? 0.9 : 0.6 });
  }
  const [g0, g1] = SIGIL.glyphBand;
  const cell = (2 * Math.PI) / SIGIL.glyphs;
  for (let i = 0; i < SIGIL.glyphs; i++) {
    const mid = (i + 0.5) * cell, half = cell * 0.22;
    const at = (u: number, v: number): [number, number] => [mid + u * half, g0 + v * (g1 - g0)];
    const parts: (readonly [number, number, number, number])[] = [[0, 0, 0, 1]];
    const first = Math.floor(hash01(seed * 131 + i * 7 + 1) * GLYPH_PARTS.length);
    parts.push(GLYPH_PARTS[first]!);
    if (hash01(seed * 131 + i * 7 + 2) < 0.5) parts.push(GLYPH_PARTS[(first + 2 + Math.floor(hash01(seed * 131 + i * 7 + 3) * 4)) % GLYPH_PARTS.length]!);
    for (const [u0, v0, u1, v1] of parts) {
      const [a0, r0] = at(u0, v0), [a1, r1] = at(u1, v1);
      out.push({ kind: 'line', a0, r0, a1, r1, width: SIGIL.stroke, alpha: 0.85 });
    }
  }
  return out;
}

const RING_SEGMENTS = 160;

/** A soft line on the ground from (x0, z0) to (x1, z1): full alpha on its centre line, 0 at its edges. */
function softLine(w: FxWriter, x0: number, z0: number, x1: number, z1: number, width: number, y: number, c: readonly [number, number, number], a: number): void {
  const len = Math.hypot(x1 - x0, z1 - z0) || 1;
  const nx = ((z0 - z1) / len) * (width / 2), nz = ((x1 - x0) / len) * (width / 2);
  const [r, g, b] = c;
  for (const s of [-1, 1]) {
    const ex0 = x0 + nx * s, ez0 = z0 + nz * s, ex1 = x1 + nx * s, ez1 = z1 + nz * s;
    w.push(x0, y, z0, 0, -1, 0, r, g, b, a); w.push(ex0, y, ez0, 0, -1, 0, r, g, b, 0); w.push(ex1, y, ez1, 0, -1, 0, r, g, b, 0);
    w.push(x0, y, z0, 0, -1, 0, r, g, b, a); w.push(ex1, y, ez1, 0, -1, 0, r, g, b, 0); w.push(x1, y, z1, 0, -1, 0, r, g, b, a);
  }
}

/** Ring of quads between radii r0 and r1 round (cx, cz) at height y, alpha a0 inside to a1 outside. */
function annulus(w: FxWriter, cx: number, cz: number, y: number, r0: number, r1: number, segs: number, c: readonly [number, number, number], a0: number, a1: number): void {
  const [r, g, b] = c;
  for (let s = 0; s < segs; s++) {
    const u0 = (s / segs) * 2 * Math.PI, u1 = ((s + 1) / segs) * 2 * Math.PI;
    const c0 = Math.cos(u0), s0 = Math.sin(u0), c1 = Math.cos(u1), s1 = Math.sin(u1);
    w.push(cx + c0 * r0, y, cz + s0 * r0, 0, -1, 0, r, g, b, a0); w.push(cx + c0 * r1, y, cz + s0 * r1, 0, -1, 0, r, g, b, a1); w.push(cx + c1 * r1, y, cz + s1 * r1, 0, -1, 0, r, g, b, a1);
    w.push(cx + c0 * r0, y, cz + s0 * r0, 0, -1, 0, r, g, b, a0); w.push(cx + c1 * r1, y, cz + s1 * r1, 0, -1, 0, r, g, b, a1); w.push(cx + c1 * r0, y, cz + s1 * r0, 0, -1, 0, r, g, b, a0);
  }
}

/** Tint lifted toward white a little so faint additive lines still read as light (own). */
export const glow = (c: readonly [number, number, number]): [number, number, number] =>
  [Math.min(1, c[0] * 0.8 + 0.25), Math.min(1, c[1] * 0.8 + 0.25), Math.min(1, c[2] * 0.8 + 0.25)];

/** The sigil, unturned (the shader turns it by SIGIL_SPIN about the stage centre). */
export function emitSigil(d: LobbyStand, w: FxWriter, seed = 1): void {
  const R = d.radius, y = -DECAL_LIFT - 1, c = glow(d.tint);
  for (const s of sigilStrokes(seed)) {
    const a = SIGIL_ALPHA * s.alpha, half = (s.width * R) / 2;
    if (s.kind === 'ring') {
      annulus(w, d.x, d.z, y, s.r * R - half, s.r * R, RING_SEGMENTS, c, 0, a);
      annulus(w, d.x, d.z, y, s.r * R, s.r * R + half, RING_SEGMENTS, c, a, 0);
    } else {
      softLine(w, d.x + Math.cos(s.a0) * s.r0 * R, d.z + Math.sin(s.a0) * s.r0 * R, d.x + Math.cos(s.a1) * s.r1 * R, d.z + Math.sin(s.a1) * s.r1 * R, s.width * R, y, c, a);
    }
  }
}

const POOL_RINGS = 12;
const POOL_SEGMENTS = 64;

/** Pool alpha at a fraction of the sigil radius: brightest in the middle, flat to 0 at the edge (no visible rim). */
export function poolAlpha(f: number): number {
  if (f >= 1) return 0;
  const k = 1 - f * f;
  return POOL_ALPHA * k * k;
}

/** Additive pool of light filling the sigil. */
export function emitPool(d: LobbyStand, w: FxWriter): void {
  const y = -DECAL_LIFT;
  for (let i = 0; i < POOL_RINGS; i++) {
    const f0 = i / POOL_RINGS, f1 = (i + 1) / POOL_RINGS;
    annulus(w, d.x, d.z, y, f0 * d.radius, f1 * d.radius, POOL_SEGMENTS, d.tint, poolAlpha(f0), poolAlpha(f1));
  }
}

/** Mote life (s) range and the band round the axis they rise in (fractions of the sigil radius). Own values. */
const MOTE_LIFE = 8;
const MOTE_BAND = [0.3, 1.05] as const;

/** A mote's place this frame (local units), alpha and half size (units). */
export interface Mote {
  x: number;
  y: number;
  z: number;
  a: number;
  size: number;
}

/** Where mote `i` is at `seconds`, written into `out`: a pure function of time and index. */
export function moteAt(d: LobbyStand, i: number, seconds: number, out: Mote): Mote {
  const seed = i * 7919 + 17;
  const life = MOTE_LIFE * (0.75 + 0.5 * hash01(seed + 1));
  const phase = (seconds / life + hash01(seed + 2)) % 1;
  const reach = d.top + 0.25 * d.radius;
  const ang = hash01(seed + 3) * 2 * Math.PI + phase * (hash01(seed + 4) - 0.5) * 1.2;
  const rad = d.radius * (MOTE_BAND[0] + (MOTE_BAND[1] - MOTE_BAND[0]) * Math.sqrt(hash01(seed + 5)));
  const env = Math.sin(Math.PI * phase);
  out.x = d.x + Math.cos(ang) * rad;
  out.y = -DECAL_LIFT - phase * reach;
  out.z = d.z + Math.sin(ang) * rad;
  out.a = MOTE_ALPHA * env * env * (0.5 + 0.5 * hash01(seed + 6));
  out.size = d.radius * 0.022 * (0.6 + 0.8 * hash01(seed + 7));
  return out;
}

const mote: Mote = { x: 0, y: 0, z: 0, a: 0, size: 0 };
/** Diamond corners (up, right, down, left) along the camera's right vector (CX) and world up (CY, y down). */
const CX = [0, 1, 0, -1] as const;
const CY = [-1, 0, 1, 0] as const;

/**
 * The motes at `seconds` as soft camera-facing diamonds (centre alpha, corners 0; right = the camera's right
 * vector in world axes), written straight into `w` with no per-frame allocation.
 */
export function emitMotes(d: LobbyStand, count: number, seconds: number, right: readonly [number, number, number], w: FxWriter): void {
  const rx = right[0], ry = right[1], rz = right[2];
  const t = d.tint;
  const cr = Math.min(1, t[0] * 0.8 + 0.25), cg = Math.min(1, t[1] * 0.8 + 0.25), cb = Math.min(1, t[2] * 0.8 + 0.25);
  for (let i = 0; i < count; i++) {
    const m = moteAt(d, i, seconds, mote);
    if (m.a <= 0.002) continue;
    const s = m.size, x = m.x, y = m.y, z = m.z, a = m.a;
    // Four triangles from the centre to the corners up, right, down, left.
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) & 3;
      w.push(x, y, z, 0, 0, 0, cr, cg, cb, a);
      w.push(x + CX[k]! * rx * s, y + CY[k]! * s + CX[k]! * ry * s, z + CX[k]! * rz * s, 0, 0, 0, cr, cg, cb, 0);
      w.push(x + CX[n]! * rx * s, y + CY[n]! * s + CX[n]! * ry * s, z + CX[n]! * rz * s, 0, 0, 0, cr, cg, cb, 0);
    }
  }
}
