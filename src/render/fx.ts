// Boss select stage (`LobbyStage`, own design): the bosses stand on black glass in fog. A near-black backdrop with
// a slow large-scale fog gradient and a broad soft wash of light from above (drawn per pixel by the fx shader), a
// dark glossy floor that shows a faint fading mirror image of each boss (the renderer draws the posed models a
// second time mirrored about the ground, shaders/main.ts uReflect), and thin sheets of ground fog in the front
// boss's group tint drifting over it, thicker with distance. Geometry is a few big quads built on the CPU in local
// units (x east, y down, z north) as FX_FLOATS floats per vertex; the look is all in the shader.

/** One boss on the stage (local units; tint rgb 0..1). */
export interface LobbyStand {
  /** Ground centre: the boss's vertical axis (footprint centre). */
  readonly x: number;
  readonly z: number;
  /** Its bounding cylinder's radius: the fog thins inside it. */
  readonly radius: number;
  /** Its height: the backdrop's wash is placed from it. */
  readonly top: number;
  /** The group's muted hue: fog, floor sheen and backdrop. */
  readonly tint: readonly [number, number, number];
}

/** Every boss's stand and the side of the square floor (units, from the scene's base). */
export interface LobbyStage {
  readonly stands: readonly LobbyStand[];
  readonly side: number;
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

/** Full-screen quad in clip space; the fx shader's backdrop mode colours it per pixel. */
export function emitBackdrop(w: FxWriter): void {
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) w.push(x, y, 0, 0, 0, 0, 0, 0, 0, 1);
}

/**
 * How far floor and fog reach from the square's centre each way (units): past anything the ring camera sees, so
 * their edge is never on screen (the shader fades them out long before).
 */
export const FLOOR_REACH = 40000;

/** A horizontal quad round the square's centre at height y (up is negative), every vertex carrying `c` as its colour. */
function groundQuad(w: FxWriter, side: number, y: number, c: readonly [number, number, number, number]): void {
  const a = side / 2 - FLOOR_REACH, b = side / 2 + FLOOR_REACH;
  for (const [x, z] of [[a, a], [b, a], [b, b], [a, a], [b, b], [a, b]] as const) w.push(x, y, z, 0, -1, 0, c[0], c[1], c[2], c[3]);
}

/** The glass floor: one quad at ground height (its colour is the shader's). */
export function emitFloor(side: number, w: FxWriter): void {
  groundQuad(w, side, 0, [0, 0, 0, 1]);
}

/**
 * The ground fog's sheets (own values): height over the floor (units), noise scale (cycles per 1000 units), drift
 * (noise units per second, along x), peak alpha. Thin, low and slow; the upper ones fainter.
 */
export const FOG_SHEETS: readonly { readonly height: number; readonly scale: number; readonly drift: number; readonly alpha: number }[] = [
  { height: 6, scale: 0.9, drift: 0.035, alpha: 0.5 },
  { height: 26, scale: 1.2, drift: 0.05, alpha: 0.36 },
  { height: 64, scale: 1.6, drift: 0.065, alpha: 0.24 },
  { height: 120, scale: 2.1, drift: 0.08, alpha: 0.14 },
];

/** The fog sheets as ground quads, each carrying (scale, seed, drift, alpha) in its vertex colour for the shader. */
export function emitFogSheets(side: number, w: FxWriter): void {
  FOG_SHEETS.forEach((s, i) => groundQuad(w, side, -s.height, [s.scale, 13.7 * (i + 1), s.drift, s.alpha]));
}

/**
 * The dark past the front boss: linear fog by ground distance from its axis, from its radius (so the front boss
 * is never touched) over `depth` units, toward the backdrop's base colour. Own value.
 */
export const STAGE_FOG = { depth: 2200 } as const;

/** The backdrop's mean colour for a tint (the fx shader's `haze`: base plus a little fog), into `out`. */
export function stageFogColor(r: number, g: number, b: number, out: [number, number, number]): void {
  out[0] = r * 0.0405 + 0.011225;
  out[1] = g * 0.0405 + 0.010225;
  out[2] = b * 0.0405 + 0.0134;
}

/**
 * The mirror image under the floor (main shader uReflect): its brightness at the floor and the depth below it
 * (units) over which it falls to 1 / e, dimmed toward a cool tint. Own values: faint and short.
 */
export const REFLECTION = { gain: 0.75, falloff: 170, tint: [0.82, 0.86, 0.95] } as const;
