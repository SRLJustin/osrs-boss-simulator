// Terrain from MapSquare (docs/render.md 8). Tile colours and corner light as the game client builds them
// (11x11 underlay blend, one colour per tile, corner light 96 + L.N / 213 minus loc
// shadows); overlay shapes from RuneLite MapImageDumper's 4x4 TILE_SHAPE_2D masks (BSD-2).
// Heights interpolate as Perspective.getTileHeight.

import { REGION_SIZE, TILE_UNITS, regionIdOf, tileIndex, type MapSquare, type OverlayDef, type TextureDef, type UnderlayDef } from '../shared';
import { shade } from './lighting';
import { packAbhsl, type VertexWriter } from './vertices';

const BLEND = 5;
const TILE_FLAG_BRIDGE = 2;

/** Scene-wide tile data assembled from the loaded regions. */
export class SceneGrid {
  /** Corner heights per plane, (width + 1) x (height + 1). */
  readonly heights: Int32Array;
  readonly settings: Uint8Array;
  readonly underlays: Uint16Array;
  readonly overlays: Int16Array;
  readonly paths: Uint8Array;
  readonly rotations: Uint8Array;
  /** Loc shadow per corner and plane, laid out as `heights` (class194: walls 50, shapes 10/11 up to 30). */
  readonly shadows: Uint8Array;

  constructor(
    /** World tile of local (0,0). */
    readonly baseX: number,
    readonly baseY: number,
    readonly width: number,
    readonly height: number,
  ) {
    const n = width * height * 4;
    this.heights = new Int32Array((width + 1) * (height + 1) * 4);
    this.settings = new Uint8Array(n);
    this.underlays = new Uint16Array(n);
    this.overlays = new Int16Array(n);
    this.paths = new Uint8Array(n);
    this.rotations = new Uint8Array(n);
    this.shadows = new Uint8Array(this.heights.length);
  }

  /** Corner shadow, 0 off the grid. */
  shadow(plane: number, x: number, y: number): number {
    if (x < 0 || y < 0 || x > this.width || y > this.height) return 0;
    return this.shadows[(plane * (this.width + 1) + x) * (this.height + 1) + y]!;
  }

  setShadow(plane: number, x: number, y: number, v: number, keepMax: boolean): void {
    if (x < 0 || y < 0 || x > this.width || y > this.height) return;
    const i = (plane * (this.width + 1) + x) * (this.height + 1) + y;
    if (!keepMax || v > this.shadows[i]!) this.shadows[i] = v;
  }

  tile(plane: number, x: number, y: number): number {
    return (plane * this.width + x) * this.height + y;
  }

  corner(plane: number, x: number, y: number): number {
    const cx = Math.max(0, Math.min(this.width, x)), cy = Math.max(0, Math.min(this.height, y));
    return this.heights[(plane * (this.width + 1) + cx) * (this.height + 1) + cy]!;
  }

  /** Ground height under a local point (Perspective.getTileHeight, bridge flag lifts to the plane above). */
  heightAt(localX: number, localZ: number, plane: number): number {
    // Off the scene: clamp to the edge tile (a loc vertex hanging over the edge must not drop to 0).
    localX = Math.max(0, Math.min(this.width * TILE_UNITS - 1e-3, localX));
    localZ = Math.max(0, Math.min(this.height * TILE_UNITS - 1e-3, localZ));
    const tx = Math.floor(localX / TILE_UNITS), ty = Math.floor(localZ / TILE_UNITS);
    let p = plane;
    if (plane < 3 && (this.settings[this.tile(1, tx, ty)]! & TILE_FLAG_BRIDGE) !== 0) p = plane + 1;
    const fx = localX - tx * TILE_UNITS, fy = localZ - ty * TILE_UNITS;
    const h00 = this.corner(p, tx, ty), h10 = this.corner(p, tx + 1, ty);
    const h01 = this.corner(p, tx, ty + 1), h11 = this.corner(p, tx + 1, ty + 1);
    const a = (fx * h10 + (TILE_UNITS - fx) * h00) / TILE_UNITS;
    const b = (h01 * (TILE_UNITS - fx) + fx * h11) / TILE_UNITS;
    return ((TILE_UNITS - fy) * a + fy * b) / TILE_UNITS;
  }
}

/**
 * The tile a view ray first meets the ground of `plane` at (march then bisect), null = off the scene. The
 * plane is the local player's, so arenas on plane 1 (Ocellus) pick against their own floor heights.
 */
export function rayTile(
  g: SceneGrid, eye: readonly [number, number, number], dir: readonly [number, number, number], plane: number, near: number,
): { x: number; y: number; plane: number } | null {
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  const dx = dir[0] / len, dy = dir[1] / len, dz = dir[2] / len;
  const below = (t: number): boolean => eye[1] + dy * t >= g.heightAt(eye[0] + dx * t, eye[2] + dz * t, plane);
  let lo = near, hi = near;
  const max = 64 * TILE_UNITS;
  while (hi < max && !below(hi)) {
    lo = hi;
    hi += 32;
  }
  if (hi >= max) return null;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (below(mid)) hi = mid;
    else lo = mid;
  }
  const x = eye[0] + dx * hi, z = eye[2] + dz * hi;
  const tx = Math.floor(x / TILE_UNITS), ty = Math.floor(z / TILE_UNITS);
  if (tx < 0 || ty < 0 || tx >= g.width || ty >= g.height) return null;
  return { x: g.baseX + tx, y: g.baseY + ty, plane };
}

/** Copy the listed regions into a grid whose local (0,0) is world (baseX, baseY); `size` = [w, h] tiles, default to their far edge. */
export function buildGrid(squares: readonly MapSquare[], baseX: number, baseY: number, size?: readonly [number, number]): SceneGrid {
  let maxX = baseX, maxY = baseY;
  for (const s of squares) {
    maxX = Math.max(maxX, s.baseX + REGION_SIZE);
    maxY = Math.max(maxY, s.baseY + REGION_SIZE);
  }
  const g = new SceneGrid(baseX, baseY, size?.[0] ?? maxX - baseX, size?.[1] ?? maxY - baseY);
  const byId = new Map(squares.map((s) => [s.regionId, s]));
  for (let p = 0; p < 4; p++) {
    for (let x = 0; x <= g.width; x++) {
      for (let y = 0; y <= g.height; y++) {
        // Corner (x, y) is tile (x, y)'s south-west corner; past the last loaded tile reuse the edge.
        const wx = baseX + Math.min(x, g.width - 1), wy = baseY + Math.min(y, g.height - 1);
        const s = byId.get(regionIdOf(wx, wy));
        const ix = tileIndex(p, wx - (s?.baseX ?? 0), wy - (s?.baseY ?? 0));
        g.heights[(p * (g.width + 1) + x) * (g.height + 1) + y] = s ? s.heights[ix]! : 0;
        if (x < g.width && y < g.height && s) {
          const t = g.tile(p, x, y);
          g.settings[t] = s.settings[ix]!;
          g.underlays[t] = s.underlays[ix]!;
          g.overlays[t] = s.overlays[ix]!;
          g.paths[t] = s.overlayPaths[ix]!;
          g.rotations[t] = s.overlayRotations[ix]!;
        }
      }
    }
  }
  return g;
}

/** Config lookups the terrain needs (Assets subset). */
export interface TerrainDefs {
  underlay(id: number): UnderlayDef | undefined;
  overlay(id: number): OverlayDef | undefined;
  texture(id: number): TextureDef | undefined;
}

/** Full-range HSL (8 bits each) to the packed 6/3/7 model colour. */
export function packFullHsl(h: number, s: number, l: number): number {
  return (((h >> 2) & 63) << 10) | (((s >> 5) & 7) << 7) | ((l >> 1) & 127);
}

/**
 * Client HSL pack : saturation halves past lightness 179, 192, 217 and 243, then
 * 6/3/7 bits. Used for underlay blends and overlay colours.
 */
export function packTileHsl(h: number, s: number, l: number): number {
  if (l > 179) s = Math.trunc(s / 2);
  if (l > 192) s = Math.trunc(s / 2);
  if (l > 217) s = Math.trunc(s / 2);
  if (l > 243) s = Math.trunc(s / 2);
  // A negative overlay hue (cache value) wraps: the client shades it through `& 0xff80`, i.e. 16 bits.
  return ((Math.trunc(s / 32) << 7) + (Math.trunc(h / 4) << 10) + Math.trunc(l / 2)) & 0xffff;
}

/**
 * Blended underlay colour per tile of one plane (-1 = no underlay): the client's 11x11 box average,
 * hue = sum(hue) * 256 / sum(hueMultiplier), saturation and lightness plain means.
 */
export function blendUnderlays(g: SceneGrid, plane: number, defs: TerrainDefs): Int32Array {
  const w = g.width, h = g.height;
  // Summed-area tables of premultiplied hue, saturation, lightness, count and hue multiplier.
  const W = w + 1;
  const sums = Array.from({ length: 5 }, () => new Float64Array(W * (h + 1)));
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      const id = g.underlays[g.tile(plane, x, y)]!;
      const u = id > 0 ? defs.underlay(id - 1) : undefined;
      const vals = u ? [u.hue, u.saturation, u.lightness, 1, u.hueMultiplier] : [0, 0, 0, 0, 0];
      for (let k = 0; k < 5; k++) {
        const s = sums[k]!;
        s[(x + 1) * (h + 1) + y + 1] = vals[k]! + s[x * (h + 1) + y + 1]! + s[(x + 1) * (h + 1) + y]! - s[x * (h + 1) + y]!;
      }
    }
  }
  const box = (s: Float64Array, x0: number, y0: number, x1: number, y1: number): number =>
    s[x1 * (h + 1) + y1]! - s[x0 * (h + 1) + y1]! - s[x1 * (h + 1) + y0]! + s[x0 * (h + 1) + y0]!;
  const out = new Int32Array(w * h).fill(-1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      if (g.underlays[g.tile(plane, x, y)] === 0) continue;
      const x0 = Math.max(0, x - BLEND), y0 = Math.max(0, y - BLEND);
      const x1 = Math.min(w, x + BLEND + 1), y1 = Math.min(h, y + BLEND + 1);
      const n = box(sums[3]!, x0, y0, x1, y1);
      if (n <= 0) continue;
      const mul = Math.max(1, box(sums[4]!, x0, y0, x1, y1));
      const hue = Math.trunc((box(sums[0]!, x0, y0, x1, y1) * 256) / mul);
      const sat = Math.trunc(box(sums[1]!, x0, y0, x1, y1) / n);
      const lum = Math.max(0, Math.min(255, Math.trunc(box(sums[2]!, x0, y0, x1, y1) / n)));
      out[x * h + y] = packTileHsl(hue, sat, lum);
    }
  }
  return out;
}

/**
 * Overlay colour (packed HSL) for the 3D tile, or -1 when hidden (rgb 0xFF00FF). The secondary colour (op 7) is
 * the minimap's (MapImageDumper paints it there), so the 3D tile uses the primary colour.
 */
export function overlayHsl(o: OverlayDef, defs: TerrainDefs): number {
  if (o.texture >= 0) return defs.texture(o.texture)?.averageHsl ?? -1;
  if (o.rgb === 0xff00ff) return -1;
  return packTileHsl(o.hue, o.saturation, o.lightness);
}

/** Terrain light: ambient 96, L = (-50, -10, -50), divisor (int)sqrt(5100) * 768 >> 8 = 213. */
export const TERRAIN_AMBIENT = 96;
const TERRAIN_DIV = (Math.trunc(Math.sqrt(5100)) * 768) >> 8;

/**
 * Corner light level as the client computes it: normal from the height gradient, flat
 * ground = 84, minus the loc shadows of the corner (1/2) and its neighbours (west and south 1/4, east and north 1/8).
 */
export function cornerLight(g: SceneGrid, plane: number, x: number, y: number): number {
  const dx = g.corner(plane, x + 1, y) - g.corner(plane, x - 1, y);
  const dz = g.corner(plane, x, y + 1) - g.corner(plane, x, y - 1);
  const len = Math.trunc(Math.sqrt(dx * dx + dz * dz + 65536));
  const nx = Math.trunc((dx * 256) / len), ny = Math.trunc(65536 / len), nz = Math.trunc((dz * 256) / len);
  const light = Math.trunc((nz * -50 + nx * -50 + ny * -10) / TERRAIN_DIV) + TERRAIN_AMBIENT;
  const s = (g.shadow(plane, x - 1, y) >> 2) + (g.shadow(plane, x, y - 1) >> 2) + (g.shadow(plane, x + 1, y) >> 3)
    + (g.shadow(plane, x, y + 1) >> 3) + (g.shadow(plane, x, y) >> 1);
  return light - s;
}

/** Shadow of a shape 10/11 loc (class194): min(30, XYZMag / 4) for a lit static model, 15 for any other renderable. */
export function locShadowAmount(xzRadius: number | null): number {
  return xzRadius === null ? 15 : Math.min(30, Math.trunc(xzRadius / 4));
}

/**
 * Mark one placed loc's shadow corners (class194, castsShadow locs only; op 64 clears it): wall (shape 0) 50 on the two
 * corners of its side, wall corners (1, 3) 50 on one corner, shapes 10/11 `amount` over every corner of the
 * footprint (keeping the larger). x, y are local tiles; sizeX/sizeY already turned by the rotation.
 */
export function addLocShadow(
  g: SceneGrid, plane: number, x: number, y: number, shape: number, rotation: number, sizeX: number, sizeY: number, amount: number,
): void {
  const r = rotation & 3;
  if (shape === 0) {
    const pts = r === 0 ? [[0, 0], [0, 1]] : r === 1 ? [[0, 1], [1, 1]] : r === 2 ? [[1, 0], [1, 1]] : [[0, 0], [1, 0]];
    for (const [dx, dy] of pts) g.setShadow(plane, x + dx!, y + dy!, 50, false);
  } else if (shape === 1 || shape === 3) {
    const [dx, dy] = r === 0 ? [0, 1] : r === 1 ? [1, 1] : r === 2 ? [1, 0] : [0, 0];
    g.setShadow(plane, x + dx!, y + dy!, 50, false);
  } else if (shape === 10 || shape === 11) {
    for (let i = 0; i <= sizeX; i++) for (let j = 0; j <= sizeY; j++) g.setShadow(plane, x + i, y + j, amount, true);
  }
}

/** 4x4 overlay masks, [shape 1..8][rotation], 1 = overlay; from MapImageDumper.genTileShapes1..8. */
export const TILE_SHAPES: readonly (readonly Uint8Array[])[] = buildShapes();

function buildShapes(): Uint8Array[][] {
  const S = 4;
  type Rule = [boolean, boolean, (o: number, i: number) => boolean];
  const mk = ([oAsc, iAsc, pred]: Rule): Uint8Array => {
    const m = new Uint8Array(S * S);
    let k = 0;
    for (let a = 0; a < S; a++) {
      const o = oAsc ? a : S - 1 - a;
      for (let b = 0; b < S; b++) {
        const i = iAsc ? b : S - 1 - b;
        m[k++] = pred(o, i) ? 1 : 0;
      }
    }
    return m;
  };
  const T = true, F = false;
  const rules: Rule[][] = [
    [[T, T, (o, i) => i <= o], [F, T, (o, i) => i <= o], [T, T, (o, i) => i >= o], [F, T, (o, i) => i >= o]],
    [[F, T, (o, i) => i <= o >> 1], [T, T, (o, i) => i >= o << 1], [T, F, (o, i) => i <= o >> 1], [F, F, (o, i) => i >= o << 1]],
    [[F, F, (o, i) => i <= o >> 1], [F, T, (o, i) => i >= o << 1], [T, T, (o, i) => i <= o >> 1], [T, F, (o, i) => i >= o << 1]],
    [[F, T, (o, i) => i >= o >> 1], [T, T, (o, i) => i <= o << 1], [T, F, (o, i) => i >= o >> 1], [F, F, (o, i) => i <= o << 1]],
    [[F, F, (o, i) => i >= o >> 1], [F, T, (o, i) => i <= o << 1], [T, T, (o, i) => i >= o >> 1], [T, F, (o, i) => i <= o << 1]],
    [[T, T, (_o, i) => i <= S / 2], [T, T, (o) => o <= S / 2], [T, T, (_o, i) => i >= S / 2], [T, T, (o) => o >= S / 2]],
    [[T, T, (o, i) => i <= o - S / 2], [F, T, (o, i) => i <= o - S / 2], [F, F, (o, i) => i <= o - S / 2], [T, F, (o, i) => i <= o - S / 2]],
    [[T, T, (o, i) => i >= o - S / 2], [F, T, (o, i) => i >= o - S / 2], [F, F, (o, i) => i >= o - S / 2], [T, F, (o, i) => i >= o - S / 2]],
  ];
  return rules.map((r) => r.map(mk));
}

/** Mask for an overlay path 1..12 and rotation (MapImageDumper convertTileShape / convertTileRotation). */
export function overlayMask(path: number, rotation: number): Uint8Array | null {
  if (path === 0) return null;
  let r = rotation & 3;
  if (path === 9) r = (r + 1) & 3;
  if (path === 10 || path === 11) r = (r + 3) & 3;
  const shape = path !== 9 && path !== 10 ? (path === 11 ? 8 : path) : 1;
  return TILE_SHAPES[shape - 1]?.[r] ?? null;
}

/**
 * Emit one plane's terrain triangles (opaque). Returns triangles written. With `textureLayer` a textured overlay
 * draws its texture (layer + 1, light level as the colour, docs/render.md 6) with RuneLite SceneUploader's tile
 * UVs: u = 256 * fraction east, v = 256 * fraction north, one texture per tile; without, its average colour.
 */
export function emitTerrain(
  g: SceneGrid, plane: number, defs: TerrainDefs, out: VertexWriter, textureLayer?: (id: number) => number,
): number {
  const blend = blendUnderlays(g, plane, defs);
  const T = TILE_UNITS;
  let tris = 0;
  for (let x = 0; x < g.width; x++) {
    for (let y = 0; y < g.height; y++) {
      const t = g.tile(plane, x, y);
      const ov = g.overlays[t]!;
      const own = blend[x * g.height + y]!;
      if (own < 0 && ov === 0) continue;
      const light = [cornerLight(g, plane, x, y), cornerLight(g, plane, x + 1, y), cornerLight(g, plane, x + 1, y + 1), cornerLight(g, plane, x, y + 1)];
      const hgt = [g.corner(plane, x, y), g.corner(plane, x + 1, y), g.corner(plane, x + 1, y + 1), g.corner(plane, x, y + 1)];
      let oc = -1, otex = 0;
      if (ov > 0) {
        const def = defs.overlay(ov - 1);
        oc = def ? overlayHsl(def, defs) : -1;
        const layer = def && def.texture >= 0 && textureLayer ? textureLayer(def.texture) : -1;
        if (layer >= 0) otex = layer + 1;
      }
      const mask = ov > 0 ? overlayMask(g.paths[t]!, g.rotations[t]!) : null;
      // Colour at (fx, fz) across the tile: bilinear corner light over the tile's one underlay colour (the
      // client shades the same blended HSL at all four corners).
      const colourAt = (fx: number, fz: number, base: number | null): number => {
        const l = bilerp(light, fx, fz);
        const hsl = base ?? (own >= 0 ? own : 0);
        return shade(hsl, Math.round(l));
      };
      const quad = (x0: number, z0: number, x1: number, z1: number, base: number | null, tex = 0): void => {
        const p = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const;
        // Textured: the colour slot carries the light level 2..126 the shader multiplies the texel by.
        const col = (fx: number, fz: number): number =>
          tex > 0 ? Math.max(2, Math.min(126, Math.round(bilerp(light, fx, fz)))) : colourAt(fx, fz, base);
        const v = p.map(([fx, fz]) => [(x + fx) * T, bilerp(hgt, fx, fz), (y + fz) * T, col(fx, fz), fx, fz] as const);
        // Two triangles ne,nw,se and sw,se,nw (SceneUploader order).
        for (const i of [2, 3, 1, 0, 1, 3]) {
          const q = v[i]!;
          if (tex > 0) out.push(q[0], q[1], q[2], packAbhsl(0, 0, q[3]), tex, Math.round(q[4] * 256), Math.round(q[5] * 256), 0);
          else out.push(q[0], q[1], q[2], packAbhsl(0, 0, q[3]), 0, 0, 0, 1);
        }
        tris += 2;
      };
      if (ov > 0 && !mask) {
        if (oc >= 0 || otex > 0) quad(0, 0, 1, 1, oc, otex);
        continue;
      }
      if (!mask) {
        quad(0, 0, 1, 1, null);
        continue;
      }
      for (let iy = 0; iy < 4; iy++) {
        for (let ix = 0; ix < 4; ix++) {
          const isOverlay = mask[iy * 4 + ix] !== 0;
          // Mask rows run north to south (MapImageDumper draws the image with y flipped).
          const z0 = (3 - iy) / 4, x0 = ix / 4;
          if (isOverlay) {
            if (oc >= 0 || otex > 0) quad(x0, z0, x0 + 0.25, z0 + 0.25, oc, otex);
          } else if (own >= 0) {
            quad(x0, z0, x0 + 0.25, z0 + 0.25, null);
          }
        }
      }
    }
  }
  return tris;
}

/** Bilinear over corner values [sw, se, ne, nw] at (fx, fz) in 0..1. */
function bilerp(c: readonly number[], fx: number, fz: number): number {
  const s = c[0]! + (c[1]! - c[0]!) * fx;
  const n = c[3]! + (c[2]! - c[3]!) * fx;
  return s + (n - s) * fz;
}
