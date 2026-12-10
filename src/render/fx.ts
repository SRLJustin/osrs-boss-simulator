// Boss select stage set dressing (`LobbyDecor`, own design): a dark backdrop gradient behind the floor, and per boss a soft
// additive spotlight cone falling from above (narrow up high, widening onto the boss, leaning a little outward),
// a floor pool where it lands and a few embers rising along it; for a round floor, a mask that cuts its tiles
// round and a faint rim along the edge. Clearly visible, soft enough that the bosses
// keep their own colours. Geometry is built on the CPU in local units (x east,
// y down, z north) as FX_FLOATS floats per vertex.

/** One spotlight over a boss, local units; colour 0..1 rgb. */
export interface LobbyLight {
  readonly x: number;
  /** Floor height under the boss (local units, negative = up); default 0. */
  readonly y?: number;
  readonly z: number;
  /** Pool radius on the floor. */
  readonly radius: number;
  /** Cone height above the floor. */
  readonly height: number;
  readonly color: readonly [number, number, number];
}

/** The lobby's look (SceneSpec.lobby once it is a contract; render-local until then). */
export interface LobbyDecor {
  /** Floor centre, local units: the shafts lean away from it. */
  readonly floorX: number;
  readonly floorZ: number;
  /** Backdrop colours, 0..1 rgb: top of the screen and at the horizon (also the clear and fog colour). */
  readonly top: readonly [number, number, number];
  readonly horizon: readonly [number, number, number];
  readonly lights: readonly LobbyLight[];
  /** Embers per light, 0 = none. */
  readonly embers: number;
  /**
   * A round floor centred on (floorX, floorZ) at height 0: a ring in the horizon colour from `radius` outward
   * hides the floor tiles beyond it, and a faint additive rim glows along the edge (no `rim`, none). `shade`:
   * the floor shade's alpha at the centre, rising to 1 (the horizon colour) at `black` units out; absent, the
   * default SHADE_CENTRE..SHADE_EDGE over the whole disc.
   */
  readonly disc?: {
    readonly radius: number;
    readonly rim?: readonly [number, number, number];
    readonly shade?: { readonly centre: number; readonly black: number };
  };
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

/** Full-screen gradient in clip space (y = 1 top colour, y = -1 horizon colour); drawn first, depth off. */
export function emitBackdrop(d: LobbyDecor, w: FxWriter): void {
  const [tr, tg, tb] = d.top, [hr, hg, hb] = d.horizon;
  const quad: [number, number, boolean][] = [[-1, -1, false], [1, -1, false], [1, 1, true], [-1, -1, false], [1, 1, true], [-1, 1, true]];
  for (const [x, y, top] of quad) w.push(x, y, 0, 0, 0, 0, top ? tr : hr, top ? tg : hg, top ? tb : hb, 1);
}

/** Segments round the floor's edge (a 16-tile disc: under a pixel of chord error at the lobby zoom). */
export const DISC_SEGMENTS = 192;
/** Floor mask: lift over the floor (local units, beats the tiles' depth) and width beyond the edge (past every tile it cuts). */
export const MASK_LIFT = 3;
const MASK_WIDTH = 4 * 128;
/** Rim glow: peak alpha on the edge, fading over RIM_IN inward and RIM_OUT outward (local units). Own values. */
export const RIM_ALPHA = 0.22;
const RIM_IN = 40;
const RIM_OUT = 90;

/** Ring of quads between radii r0 and r1 round (cx, cz) at height y, alpha a0 inside to a1 outside. */
function annulus(w: FxWriter, cx: number, cz: number, y: number, r0: number, r1: number, c: readonly [number, number, number], a0: number, a1: number): void {
  const [r, g, b] = c;
  for (let s = 0; s < DISC_SEGMENTS; s++) {
    const u0 = (s / DISC_SEGMENTS) * 2 * Math.PI, u1 = ((s + 1) / DISC_SEGMENTS) * 2 * Math.PI;
    const p = (u: number, rad: number, a: number): void => w.push(cx + Math.cos(u) * rad, y, cz + Math.sin(u) * rad, 0, -1, 0, r, g, b, a);
    p(u0, r0, a0); p(u0, r1, a1); p(u1, r1, a1);
    p(u0, r0, a0); p(u1, r1, a1); p(u1, r0, a0);
  }
}

/** Opaque ring in the horizon colour from the disc's edge outward, just over the floor: cuts the square tiles round. */
export function emitDiscMask(d: LobbyDecor, w: FxWriter): void {
  if (!d.disc) return;
  annulus(w, d.floorX, d.floorZ, -MASK_LIFT, d.disc.radius, d.disc.radius + MASK_WIDTH, d.horizon, 1, 1);
}

/**
 * Floor shade: the horizon colour blended over the disc, SHADE_CENTRE alpha in the middle rising to SHADE_EDGE at
 * the edge (square of the radius fraction), so the floor reads as lit from the middle in a dark room. Own values,
 * over the game's flat-ground light 84 (terrain.ts cornerLight): the floor keeps the look it had when it was lit ~121.
 */
export const SHADE_CENTRE = 0;
export const SHADE_EDGE = 0.57;
const SHADE_RINGS = 12;

/** Alpha-blended shade over the floor (under the mask's height), drawn after the floor and before the actors. */
export function emitShade(d: LobbyDecor, w: FxWriter): void {
  if (!d.disc) return;
  const R = d.disc.radius, s = d.disc.shade;
  // Rings over 0..span with alpha(f) at their edges, then solid shade from span to the edge.
  const span = s ? Math.min(R, s.black) : R;
  const alpha = s
    ? (f: number): number => s.centre + (1 - s.centre) * f * f
    : (f: number): number => SHADE_CENTRE + (SHADE_EDGE - SHADE_CENTRE) * f * f;
  for (let i = 0; i < SHADE_RINGS; i++) {
    const f0 = i / SHADE_RINGS, f1 = (i + 1) / SHADE_RINGS;
    annulus(w, d.floorX, d.floorZ, 1 - MASK_LIFT, f0 * span, f1 * span, d.horizon, alpha(f0), alpha(f1));
  }
  if (span < R) annulus(w, d.floorX, d.floorZ, 1 - MASK_LIFT, span, R, d.horizon, alpha(1), alpha(1));
}

/** Additive glow along the disc's edge, over the mask: brightest on the edge, gone RIM_IN inside and RIM_OUT outside. */
export function emitRim(d: LobbyDecor, w: FxWriter): void {
  if (!d.disc?.rim) return;
  const R = d.disc.radius, y = -MASK_LIFT - 1;
  annulus(w, d.floorX, d.floorZ, y, R - RIM_IN, R, d.disc.rim, 0, RIM_ALPHA);
  annulus(w, d.floorX, d.floorZ, y, R, R + RIM_OUT, d.disc.rim, RIM_ALPHA, 0);
}

const POOL_SEGMENTS = 32;
/**
 * Peak alpha of the floor pool and the cone: between the first lights (0.36 / 0.34, too intense) and the faint
 * ones (0.14 / 0.1, looked absent), picked from screenshots of three levels.
 */
export const POOL_ALPHA = 0.25;
export const CONE_ALPHA = 0.2;
/** Cone radius at the top (the source) relative to its foot. */
const CONE_TOP = 0.35;
const CONE_SEGMENTS = 20;
const CONE_BANDS = 8;

/** Additive pool of light on the floor: bright centre, zero at the rim; lifted 1 unit over the floor at l.y. */
export function emitPool(l: LobbyLight, w: FxWriter): void {
  const [r, g, b] = l.color;
  const y = (l.y ?? 0) - 1;
  for (let s = 0; s < POOL_SEGMENTS; s++) {
    const a0 = (s / POOL_SEGMENTS) * 2 * Math.PI, a1 = ((s + 1) / POOL_SEGMENTS) * 2 * Math.PI;
    // Two rings: centre..half radius strong, half..rim falling to 0.
    const ring = (rad: number, a: number): [number, number] => [l.x + Math.cos(a) * rad, l.z + Math.sin(a) * rad];
    const mid = l.radius * 0.55;
    const [m0x, m0z] = ring(mid, a0), [m1x, m1z] = ring(mid, a1), [o0x, o0z] = ring(l.radius, a0), [o1x, o1z] = ring(l.radius, a1);
    const am = POOL_ALPHA * 0.55;
    w.push(l.x, y, l.z, 0, -1, 0, r, g, b, POOL_ALPHA);
    w.push(m1x, y, m1z, 0, -1, 0, r, g, b, am);
    w.push(m0x, y, m0z, 0, -1, 0, r, g, b, am);
    w.push(m0x, y, m0z, 0, -1, 0, r, g, b, am);
    w.push(m1x, y, m1z, 0, -1, 0, r, g, b, am);
    w.push(o1x, y, o1z, 0, -1, 0, r, g, b, 0);
    w.push(m0x, y, m0z, 0, -1, 0, r, g, b, am);
    w.push(o1x, y, o1z, 0, -1, 0, r, g, b, 0);
    w.push(o0x, y, o0z, 0, -1, 0, r, g, b, 0);
  }
}

/** Shaft alpha at height fraction t (0 floor .. 1 top): soft foot into the pool, long fade out at the top. */
export function coneAlpha(t: number): number {
  if (t >= 1) return 0;
  const foot = Math.min(1, 0.55 + t * 6);
  return CONE_ALPHA * foot * Math.pow(Math.max(0, 1 - t), 0.9);
}

/**
 * Cone fragments closer to the eye than CONE_FADE_NEAR draw nothing, full beyond CONE_FADE_FAR (smoothstep).
 * The lobby camera orbits through the bosses' cones: without this the cone round the eye washes the whole
 * view brighter at some yaws only. Own values: the cones beside and across the lobby stay past FAR.
 */
export const CONE_FADE_NEAR = 1300;
export const CONE_FADE_FAR = 1900;

/** The fx shader's cone fade at a fragment `dist` from the eye. */
export function coneEyeFade(dist: number): number {
  const t = Math.min(1, Math.max(0, (dist - CONE_FADE_NEAR) / (CONE_FADE_FAR - CONE_FADE_NEAR)));
  return t * t * (3 - 2 * t);
}

/**
 * Horizontal lean of a shaft per unit of height: the source sits above and a little outward of the boss, so from
 * the spawn every cone tilts away (the bosses stand all round it and the camera turns).
 */
export const SHAFT_LEAN = 0.12;
/** Shaft length relative to the light height (it runs off the top of the screen). */
export const SHAFT_REACH = 1.6;

/**
 * Unit horizontal direction a light's shaft leans toward: straight away from the floor centre (the spawn); a
 * light on the centre leans north.
 */
export function shaftDir(d: LobbyDecor, l: LobbyLight): [number, number] {
  const dx = l.x - d.floorX, dz = l.z - d.floorZ;
  const n = Math.hypot(dx, dz);
  if (n < 1) return [0, 1];
  return [dx / n, dz / n];
}

/** Axis point of a light's shaft at height fraction t (0 = on the boss). */
export function shaftAt(d: LobbyDecor, l: LobbyLight, t: number): [number, number, number] {
  const [dx, dz] = shaftDir(d, l);
  const h = t * l.height * SHAFT_REACH;
  return [l.x + dx * h * SHAFT_LEAN, (l.y ?? 0) - h, l.z + dz * h * SHAFT_LEAN];
}

/** Rays per light: [radius fraction at the foot, sideways offset fraction, alpha weight]: a wide soft cone and a brighter core. Own values. */
const RAYS: readonly (readonly [number, number, number])[] = [[0.95, 0, 0.55], [0.45, 0, 0.6]];

/**
 * A spotlight cone falling onto a boss: per ray an open tube along the leaning axis, narrowing upward to
 * CONE_TOP, as bands of quads with radial normals; the shader fades faces seen edge-on, so every ray has soft
 * sides. Drawn additively with culling off (front and back shells add up).
 */
export function emitShafts(d: LobbyDecor, l: LobbyLight, w: FxWriter): void {
  const [r, g, b] = l.color;
  const [dx, dz] = shaftDir(d, l);
  // Sideways (perpendicular to the lean, horizontal) for the side rays.
  const px = -dz, pz = dx;
  for (const [rf, off, aw] of RAYS) {
    const rad = (t: number): number => l.radius * rf * (1 - (1 - CONE_TOP) * t);
    for (let band = 0; band < CONE_BANDS; band++) {
      const t0 = band / CONE_BANDS, t1 = (band + 1) / CONE_BANDS;
      const c0p = shaftAt(d, l, t0), c1p = shaftAt(d, l, t1);
      const s0 = off * l.radius * (1 + t0), s1 = off * l.radius * (1 + t1);
      const r0 = rad(t0), r1 = rad(t1);
      const a0 = coneAlpha(t0) * aw, a1 = coneAlpha(t1) * aw;
      for (let s = 0; s < CONE_SEGMENTS; s++) {
        const u0 = (s / CONE_SEGMENTS) * 2 * Math.PI, u1 = ((s + 1) / CONE_SEGMENTS) * 2 * Math.PI;
        const v = (u: number, c: readonly number[], so: number, rr: number, a: number): void => {
          const cs = Math.cos(u), sn = Math.sin(u);
          w.push(c[0]! + px * so + cs * rr, c[1]!, c[2]! + pz * so + sn * rr, cs, 0, sn, r, g, b, a);
        };
        v(u0, c0p, s0, r0, a0); v(u1, c0p, s0, r0, a0); v(u1, c1p, s1, r1, a1);
        v(u0, c0p, s0, r0, a0); v(u1, c1p, s1, r1, a1); v(u0, c1p, s1, r1, a1);
      }
    }
  }
}

/** Seconds an ember lives; rise in local units per second. */
const EMBER_LIFE = 6;
const EMBER_RISE = 320;
const EMBER_SIZE = 7;

/**
 * Embers rising inside each cone at time `seconds`, as camera-facing diamonds (right = camera right vector
 * in world axes). A pure function of time: each ember's phase and spot come from its index.
 */
export function emitEmbers(d: LobbyDecor, seconds: number, right: readonly [number, number, number], w: FxWriter): void {
  if (d.embers <= 0) return;
  const [rx, ry, rz] = right;
  d.lights.forEach((l, li) => {
    const [cr, cg, cb] = l.color;
    for (let i = 0; i < d.embers; i++) {
      const seed = li * 10007 + i * 31;
      const life = EMBER_LIFE * (0.8 + 0.4 * hash01(seed + 1));
      const phase = (seconds / life + hash01(seed + 2)) % 1;
      // Spawn inside the pool radius, thickest near the centre; drift sideways a little as it rises.
      const ang = hash01(seed + 3) * 2 * Math.PI + phase * 0.6;
      const rad = l.radius * 0.8 * Math.sqrt(hash01(seed + 4));
      const rise = hash01(seed + 5) * 40 + phase * EMBER_RISE * life;
      if (rise > l.height) continue;
      const y = (l.y ?? 0) - rise;
      // Ride the slanted shaft: the axis moves outward with height.
      const [ax, , az] = shaftAt(d, l, rise / (l.height * SHAFT_REACH));
      const x = ax + Math.cos(ang) * rad, z = az + Math.sin(ang) * rad;
      const a = Math.sin(Math.PI * phase) * 0.5;
      const s = EMBER_SIZE * (0.5 + hash01(seed + 6));
      const bright = 0.6 + 0.4 * hash01(seed + 7);
      const r = Math.min(1, cr * 1.6 * bright), g = Math.min(1, cg * 1.6 * bright), b = Math.min(1, cb * 1.6 * bright);
      // Diamond: top, right, bottom, left around (x, y, z).
      // Pushed directly (T R B, T B L): per-frame tuples here were most of the lobby's garbage.
      w.push(x, y - s, z, 0, 0, 0, r, g, b, a);
      w.push(x + rx * s, y + ry * s, z + rz * s, 0, 0, 0, r, g, b, a);
      w.push(x, y + s, z, 0, 0, 0, r, g, b, a);
      w.push(x, y - s, z, 0, 0, 0, r, g, b, a);
      w.push(x, y + s, z, 0, 0, 0, r, g, b, a);
      w.push(x - rx * s, y - ry * s, z - rz * s, 0, 0, 0, r, g, b, a);
    }
  });
}
