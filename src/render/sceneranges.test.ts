import { describe, expect, it } from 'vitest';
import { locKey, type Assets, type MapSquare } from '../shared';
import type { LitModel } from './lighting';
import type { ModelStore } from './models';
import { buildStaticScene } from './scene';
import { sameKeys } from './renderer';

/** One opaque face and one alpha face. */
const model = {
  vertexCount: 3, faceCount: 2,
  vx: Int32Array.of(0, 128, 0), vy: Int32Array.of(0, 0, 0), vz: Int32Array.of(0, 0, 128),
  fa: Int32Array.of(0, 0), fb: Int32Array.of(1, 2), fc: Int32Array.of(2, 1),
  color1: Int32Array.of(90, 91), color2: Int32Array.of(90, 91), color3: Int32Array.of(90, 91),
  alphas: Uint8Array.of(0, 100), priorities: null, bias: null, textures: null, uvs: null,
} as unknown as LitModel;

const N = 64 * 64 * 4;
const square: MapSquare = {
  regionId: (50 << 8) | 50, baseX: 3200, baseY: 3200,
  heights: new Int32Array(N), underlays: new Uint16Array(N), overlays: new Int16Array(N),
  overlayPaths: new Uint8Array(N), overlayRotations: new Uint8Array(N), settings: new Uint8Array(N),
  locs: [3205, 3207, 3209].map((x) => ({ id: 1, x, y: 3210, plane: 0, shape: 10, rotation: 0 })),
} as unknown as MapSquare;
const assets = {
  mapSquare: () => square,
  loc: () => ({ id: 1, sizeX: 1, sizeY: 1, contouredGround: -1 }),
  underlay: () => undefined, overlay: () => undefined, texture: () => undefined,
} as unknown as Assets;
const models = { loc: () => model } as unknown as ModelStore;
const spec = { regions: [square.regionId], planes: [0], baseX: 3200, baseY: 3200, terrainPaint: null };
const key = (x: number): string => locKey({ x, y: 3210, plane: 0 }, 10);

describe('static scene loc ranges', () => {
  it('cutting a loc range out of the full build gives the build without that loc', () => {
    const full = buildStaticScene(spec, assets, models);
    const without = buildStaticScene({ ...spec, removedLocs: [key(3207)] }, assets, models);
    const r = full.locRanges!.get(key(3207))!;
    expect(r).toHaveLength(4);
    const cut = (bytes: Uint8Array, first: number, count: number): number[] => {
      const b = [...bytes];
      b.splice(first * 24, count * 24);
      return b;
    };
    expect(cut(full.opaqueBytes, r[0]!, r[1]!)).toEqual([...without.opaqueBytes]);
    expect(cut(full.alphaBytes, r[2]!, r[3]!)).toEqual([...without.alphaBytes]);
    expect(r[1]).toBe(3);
    expect(r[3]).toBe(3);
  });

  it('removed-loc lists compare as sets', () => {
    expect(sameKeys(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(sameKeys(['a'], ['a', 'b'])).toBe(false);
    expect(sameKeys([], [])).toBe(true);
  });
});
