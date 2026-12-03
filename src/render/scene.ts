// Static scene build (docs/render.md 12.3 step 1): terrain + locs of the arena regions lit once and packed into
// one vertex buffer, opaque first then alpha. Locs keep their face order; static alpha is drawn unsorted.

import { locKey, TILE_UNITS, type Assets, type MapSquare, type SceneSpec } from '../shared';
import { faceTransparency, shade, type LitModel } from './lighting';
import type { ModelStore } from './models';
import { addLocShadow, buildGrid, emitTerrain, locShadowAmount, type SceneGrid } from './terrain';
import { overFloor, packAbhsl, VertexWriter } from './vertices';

export interface StaticScene {
  readonly grid: SceneGrid;
  readonly opaqueBytes: Uint8Array;
  readonly alphaBytes: Uint8Array;
  readonly opaqueCount: number;
  readonly alphaCount: number;
  /** Placements skipped because a def or model was not loaded. */
  readonly missingLocs: number;
  /**
   * Vertex ranges of the map locs by locKey, 4 numbers per loc on that slot: opaque first, count, alpha first,
   * count. Lets a removal blank the loc's vertices in the uploaded buffer instead of rebuilding the arena.
   */
  readonly locRanges?: ReadonlyMap<string, readonly number[]>;
}

/** Loc shapes whose model follows the ground under each vertex (ground decoration). */
const CONTOURED_SHAPES = new Set([22]);
/** Extra depth bias lifting ground decoration over other locs on its tile (all locs get OVER_FLOOR_BIAS). Own value. */
const GROUND_DECOR_BIAS = 2;

/** `textureLayer` (texture id -> array layer, -1 = not uploaded) lets terrain and locs draw real textures. */
export function buildStaticScene(
  spec: SceneSpec & { readonly removedLocs?: readonly string[] }, assets: Assets, models: ModelStore, textureLayer?: (id: number) => number,
): StaticScene {
  const removed = new Set(spec.removedLocs ?? []);
  const squares: MapSquare[] = [];
  for (const r of spec.regions) {
    const s = assets.mapSquare(r);
    if (s) squares.push(s);
  }
  const grid = buildGrid(squares, spec.baseX, spec.baseY);
  const opaque = new VertexWriter(1 << 16);
  const alpha = new VertexWriter(1 << 12);
  // Loc shadows darken the ground light (as the client does), so they go in before the terrain.
  for (const sq of squares) {
    for (const loc of sq.locs) {
      if (!spec.planes.includes(loc.plane)) continue;
      if (removed.size > 0 && removed.has(locKey({ x: loc.x, y: loc.y, plane: loc.plane }, loc.shape))) continue;
      const def = assets.loc(loc.id);
      if (!def || def.castsShadow === false) continue;
      let amount = 0;
      if (loc.shape === 10 || loc.shape === 11) {
        const m = models.loc(loc.id, loc.shape, loc.rotation);
        if (!m) continue;
        // A lit Model gives XYZMag; animated and merge-normals locs are other renderables (15).
        amount = locShadowAmount(def.anim !== -1 || def.mergeNormals ? null : xzRadius(m));
      }
      const odd = (loc.rotation & 1) === 1;
      addLocShadow(grid, loc.plane, loc.x - grid.baseX, loc.y - grid.baseY, loc.shape, loc.rotation,
        odd ? def.sizeY : def.sizeX, odd ? def.sizeX : def.sizeY, amount);
    }
  }
  for (const p of spec.planes) emitTerrain(grid, p, assets, opaque, textureLayer);
  let missing = 0;
  const locRanges = new Map<string, number[]>();
  for (const sq of squares) {
    for (const loc of sq.locs) {
      if (!spec.planes.includes(loc.plane)) continue;
      const key = locKey({ x: loc.x, y: loc.y, plane: loc.plane }, loc.shape);
      if (removed.size > 0 && removed.has(key)) continue;
      const def = assets.loc(loc.id);
      const m = def && models.loc(loc.id, loc.shape, loc.rotation);
      if (!def || !m) {
        missing++;
        continue;
      }
      const odd = (loc.rotation & 1) === 1;
      const sx = loc.shape >= 10 && loc.shape <= 11 ? (odd ? def.sizeY : def.sizeX) : 1;
      const sz = loc.shape >= 10 && loc.shape <= 11 ? (odd ? def.sizeX : def.sizeY) : 1;
      const cx = (loc.x - grid.baseX) * TILE_UNITS + (sx * TILE_UNITS) / 2;
      const cz = (loc.y - grid.baseY) * TILE_UNITS + (sz * TILE_UNITS) / 2;
      const contour = CONTOURED_SHAPES.has(loc.shape) || def.contouredGround >= 0;
      // Locs paint after their tile's floor in the client: overFloor in emitStatic; ground decoration a little more.
      const o0 = opaque.count, a0 = alpha.count;
      emitStatic(m, grid, loc.plane, cx, cz, contour, assets, opaque, alpha, loc.shape === 22 ? GROUND_DECOR_BIAS : 0, textureLayer);
      if (opaque.count > o0 || alpha.count > a0) {
        const r = locRanges.get(key) ?? [];
        r.push(o0, opaque.count - o0, a0, alpha.count - a0);
        locRanges.set(key, r);
      }
    }
  }
  return {
    grid,
    opaqueBytes: opaque.bytes().slice(),
    alphaBytes: alpha.bytes().slice(),
    opaqueCount: opaque.count,
    alphaCount: alpha.count,
    missingLocs: missing,
    locRanges,
  };
}

/** Model.getXYZMag after calculateBoundsCylinder: ceil of the largest horizontal vertex distance from the origin. */
export function xzRadius(m: LitModel): number {
  let r2 = 0;
  for (let v = 0; v < m.vertexCount; v++) r2 = Math.max(r2, m.vx[v]! * m.vx[v]! + m.vz[v]! * m.vz[v]!);
  return Math.ceil(Math.sqrt(r2));
}

/** Centre of a loc's footprint in local units (shapes 10 / 11 span the def's rotated size). */
export function locCentre(x: number, y: number, shape: number, rotation: number, sizeX: number, sizeY: number, baseX: number, baseY: number): [number, number] {
  const odd = (rotation & 1) === 1;
  const sx = shape >= 10 && shape <= 11 ? (odd ? sizeY : sizeX) : 1;
  const sz = shape >= 10 && shape <= 11 ? (odd ? sizeX : sizeY) : 1;
  return [(x - baseX) * TILE_UNITS + (sx * TILE_UNITS) / 2, (y - baseY) * TILE_UNITS + (sz * TILE_UNITS) / 2];
}

/** One lit loc at (cx, cz) on the ground; contoured models add the ground height under each vertex. */
export function emitStatic(
  m: LitModel, grid: SceneGrid, plane: number, cx: number, cz: number, contour: boolean,
  assets: Pick<Assets, 'texture'>, opaque: VertexWriter, alpha: VertexWriter, extraBias = 0,
  textureLayer?: (id: number) => number,
): void {
  const base = grid.heightAt(cx, cz, plane);
  const vy = (v: number): number => {
    const x = cx + m.vx[v]!, z = cz + m.vz[v]!;
    return m.vy[v]! + (contour ? grid.heightAt(x, z, plane) : base);
  };
  for (let f = 0; f < m.faceCount; f++) {
    let c1 = m.color1[f]!, c2 = m.color2[f]!, c3 = m.color3[f]!;
    if (c3 === -2) continue;
    if (c3 === -1) c2 = c3 = c1;
    const tex = m.textures ? m.textures[f]! : -1;
    const layer = tex >= 0 && m.uvs && textureLayer ? textureLayer(tex) : -1;
    let t = 0, u1 = 0, v1 = 0, u2 = 0, v2 = 0, u3 = 0, v3 = 0;
    if (layer >= 0) {
      // Static models use the plain plane-solve UVs (SceneUploader project = false); c1..c3 are light levels.
      // Whole repeats drop out so the i16 * 256 UVs stay in range (REPEAT wrap), as dynamic.ts does.
      const uv = m.uvs!, o = f * 6;
      const du = Math.floor(Math.min(uv[o]!, uv[o + 2]!, uv[o + 4]!));
      const dv = Math.floor(Math.min(uv[o + 1]!, uv[o + 3]!, uv[o + 5]!));
      t = layer + 1;
      u1 = Math.round((uv[o]! - du) * 256); v1 = Math.round((uv[o + 1]! - dv) * 256);
      u2 = Math.round((uv[o + 2]! - du) * 256); v2 = Math.round((uv[o + 3]! - dv) * 256);
      u3 = Math.round((uv[o + 4]! - du) * 256); v3 = Math.round((uv[o + 5]! - dv) * 256);
    } else if (tex >= 0) {
      const avg = assets.texture(tex)?.averageHsl ?? 0;
      c1 = shade(avg, c1);
      c2 = shade(avg, c2);
      c3 = shade(avg, c3);
    }
    const al = faceTransparency(0, m.alphas ? m.alphas[f]! : 0);
    const bias = Math.min(255, overFloor(m.bias ? m.bias[f]! : 0) + extraBias);
    const w = al !== 0 ? alpha : opaque;
    const a = m.fa[f]!, b = m.fb[f]!, c = m.fc[f]!;
    w.push(cx + m.vx[a]!, vy(a), cz + m.vz[a]!, packAbhsl(al, bias, c1), t, u1, v1);
    w.push(cx + m.vx[b]!, vy(b), cz + m.vz[b]!, packAbhsl(al, bias, c2), t, u2, v2);
    w.push(cx + m.vx[c]!, vy(c), cz + m.vz[c]!, packAbhsl(al, bias, c3), t, u3, v3);
  }
}
