// Stage embed scene ground (docs/embed.md "Scenery"): a patch of a map square's floor, built once with the arena
// terrain's own colours and light (terrain.ts) and drawn flat each frame where the scene stands, turned with its
// slot. Its edge fades out (vertex alpha) and darkens toward the backdrop, so the patch has no hard border.

import { TILE_UNITS, regionIdOf, type GroundView, type MapSquare } from '../shared';
import { shade, type LitModel } from './lighting';
import { emitStatic } from './scene';
import { buildGrid, emitTerrain, type TerrainDefs } from './terrain';
import { cos11, sin11 } from './trig';
import { packAbhsl, VertexWriter, WORDS } from './vertices';

/**
 * Own values, by eye: the patch's lift over the stage glass (units), how dark its rim gets (0..1), and the depth bias
 * of its ground decoration over its own floor (small: a ground spotanim's own bias still wins over it).
 */
export const GROUND = { lift: 3, dim: 0.6, decorBias: 24 } as const;
/** Loc shape of ground decoration (the map's floor planes, cracks, flowers). */
const GROUND_DECOR = 22;

/** One built patch: triangles in patch units about its centre (x east, z north), flat. */
export interface GroundPatch {
  readonly count: number;
  readonly x: Float32Array;
  /** Height over the floor (ground decoration), units, negative = up. */
  readonly y: Float32Array;
  readonly z: Float32Array;
  readonly bias: Uint8Array;
  /** The vertex stream's flags (1 = smooth colour). */
  readonly flags: Uint8Array;
  /** Packed HSL (untextured) or light level (textured), rim darkening applied. */
  readonly col: Int32Array;
  /** Texture id, -1 = none. */
  readonly tex: Int32Array;
  readonly u: Int16Array;
  readonly v: Int16Array;
  /** Transparency 0 opaque .. 255 gone. */
  readonly alpha: Uint8Array;
}

/** Regions a patch reads (its SW tile to its NE tile). */
export function groundRegions(from: { x: number; y: number }, w: number, h: number): number[] {
  const out = new Set<number>();
  for (const x of [from.x, from.x + w - 1]) for (const y of [from.y, from.y + h - 1]) out.add(regionIdOf(x, y));
  return [...out];
}

const smooth = (a: number, b: number, t: number): number => {
  const k = Math.max(0, Math.min(1, (t - a) / Math.max(1e-6, b - a)));
  return k * k * (3 - 2 * k);
};

/**
 * Build a patch from loaded map squares: the terrain of `w` x `h` tiles from `from` on its plane and its ground
 * decoration (shape 22 locs: many floors are drawn by them), heights flattened (the light keeps their slopes). The
 * rim is an ellipse inside the rectangle: transparent at its edge, opaque `fade` tiles in, and darkening from the
 * middle out. Null when a square it needs is not loaded.
 */
export function buildGroundPatch(
  g: Pick<GroundView, 'from' | 'w' | 'h' | 'fade'>, square: (r: number) => MapSquare | undefined, defs: TerrainDefs,
  decor: (id: number, rotation: number) => LitModel | null = () => null,
): GroundPatch | null {
  const squares: MapSquare[] = [];
  for (const r of groundRegions(g.from, g.w, g.h)) {
    const s = square(r);
    if (!s) return null;
    squares.push(s);
  }
  const grid = buildGrid(squares, g.from.x, g.from.y, [g.w, g.h]);
  const out = new VertexWriter(1 << 12);
  // Texture ids stand in for layers here; the frame maps them to layers (or average colours) when it draws.
  const byId = (id: number): number => id;
  emitTerrain(grid, g.from.plane, defs, out, byId);
  const floorEnd = out.count;
  // Ground decoration on the flattened floor (its own alpha faces join the stream: the rim decides the pass).
  grid.heights.fill(0);
  const see = new VertexWriter(1 << 8);
  for (const sq of squares) {
    for (const l of sq.locs) {
      const x = l.x - g.from.x, y = l.y - g.from.y;
      if (l.shape !== GROUND_DECOR || l.plane !== g.from.plane || x < 0 || y < 0 || x >= g.w || y >= g.h) continue;
      const m = decor(l.id, l.rotation);
      if (m) emitStatic(m, grid, l.plane, x * TILE_UNITS + 64, y * TILE_UNITS + 64, true, defs, out, see, 0, byId);
    }
  }
  out.append(see);
  const n = out.count;
  const p: GroundPatch = {
    count: n, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), bias: new Uint8Array(n), flags: new Uint8Array(n),
    col: new Int32Array(n), tex: new Int32Array(n), u: new Int16Array(n), v: new Int16Array(n), alpha: new Uint8Array(n),
  };
  const hw = (g.w * TILE_UNITS) / 2, hh = (g.h * TILE_UNITS) / 2;
  const r0 = Math.max(0, 1 - g.fade / (Math.min(g.w, g.h) / 2));
  for (let i = 0; i < n; i++) {
    const [x, y, z] = out.pos(i);
    const [t, u, v] = out.tex(i);
    const ex = x - hw, nz = z - hh;
    const r = Math.hypot(ex / hw, nz / hh);
    const k = 1 - GROUND.dim * smooth(0, 1, r);
    const abhsl = out.abhsl(i), c = abhsl & 0xffff, own = (abhsl >>> 24) & 255;
    p.x[i] = ex;
    p.y[i] = i < floorEnd ? 0 : y;
    p.z[i] = nz;
    p.bias[i] = i < floorEnd ? 0 : GROUND.decorBias;
    p.flags[i] = out.i16[i * WORDS * 2 + 11]!;
    p.tex[i] = t - 1;
    p.u[i] = u;
    p.v[i] = v;
    p.col[i] = t > 0 ? Math.max(2, Math.min(126, Math.round(c * k))) : (c & 0xff80) | Math.round((c & 127) * k);
    // The rim's see-through over the face's own (a decoration plane's alpha).
    const rim = 255 * smooth(r0, 1, r);
    p.alpha[i] = Math.round(255 - ((255 - own) * (255 - rim)) / 255);
  }
  return p;
}

/**
 * Write a patch into the frame's streams centred on local (cx, cz), turned by `orientation` (JAU11, the model
 * rule) and scaled by `scale`: faces with any see-through corner go to the alpha stream, invisible ones nowhere.
 */
export function emitGroundPatch(
  p: GroundPatch, cx: number, cz: number, orientation: number, scale: number, opaque: VertexWriter, alpha: VertexWriter,
  textureLayer: (id: number) => number, textureColor: (id: number) => number,
): void {
  const os = sin11(orientation) * scale, oc = cos11(orientation) * scale;
  for (let f = 0; f + 2 < p.count; f += 3) {
    const a0 = p.alpha[f]!, a1 = p.alpha[f + 1]!, a2 = p.alpha[f + 2]!;
    if (a0 >= 250 && a1 >= 250 && a2 >= 250) continue;
    const w = a0 || a1 || a2 ? alpha : opaque;
    const o = w.reserve(3);
    const F = w.f32, I = w.i32, H = w.i16;
    for (let k = 0; k < 3; k++) {
      const i = f + k, ok = o + k * WORDS;
      const x = p.x[i]!, z = p.z[i]!;
      F[ok] = cx + z * os + x * oc;
      F[ok + 1] = p.y[i]! * scale - GROUND.lift;
      F[ok + 2] = cz + z * oc - x * os;
      const tex = p.tex[i]!;
      const layer = tex >= 0 ? textureLayer(tex) : -1;
      const col = tex >= 0 && layer < 0 ? shade(textureColor(tex), p.col[i]!) : p.col[i]!;
      I[ok + 3] = packAbhsl(p.alpha[i]!, p.bias[i]!, col);
      const h = ok * 2 + 8;
      H[h] = layer + 1;
      H[h + 1] = layer >= 0 ? p.u[i]! : 0;
      H[h + 2] = layer >= 0 ? p.v[i]! : 0;
      H[h + 3] = p.flags[i]!;
    }
  }
}
