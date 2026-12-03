import { describe, expect, it } from 'vitest';
import { tileIndex, type LocDef, type MapSquare, type OverlayDef, type UnderlayDef } from '../../shared';
import { tileToMinimap } from './minimap';
import { hsl16ToRgb, minimapPixels, REGION_PX, regionOrigin, type MinimapDefs } from './minimapImage';

function square(): MapSquare {
  const n = 4 * 4096;
  const sq = {
    regionId: (37 << 8) | 79,
    baseX: 2368,
    baseY: 5056,
    heights: new Int32Array(n),
    underlays: new Uint16Array(n).fill(1), // underlay 0 everywhere
    overlays: new Int16Array(n),
    overlayPaths: new Uint8Array(n),
    overlayRotations: new Uint8Array(n),
    settings: new Uint8Array(n),
    locs: [
      { id: 1, x: 2368 + 10, y: 5056 + 20, plane: 0, shape: 0, rotation: 1 }, // north wall
      { id: 2, x: 2368 + 11, y: 5056 + 20, plane: 0, shape: 0, rotation: 0 }, // door, west side
    ],
  };
  sq.overlays[tileIndex(0, 5, 6)] = 2; // overlay 1 (lava)
  return sq;
}

const defs: MinimapDefs = {
  underlay: (id) => (id === 0 ? ({ id, rgb: 0x403020 } as UnderlayDef) : undefined),
  overlay: (id) => (id === 1 ? ({ id, rgb: 0xff4000, texture: -1 } as OverlayDef) : undefined),
  texture: () => undefined,
  // 3 = a Fight Caves cliff edge (contoured to the ground).
  loc: (id) => ({ id, ops: id === 2 ? ['Open', null, null, null, null] : [], contouredGround: id === 3 ? 0 : -1 }) as unknown as LocDef,
};

const rgbAt = (px: Uint8ClampedArray, x: number, y: number): number => {
  const o = (y * REGION_PX + x) * 4;
  return (px[o]! << 16) | (px[o + 1]! << 8) | px[o + 2]!;
};

describe('minimap terrain', () => {
  it('fills each tile 4x4 from its underlay / overlay colour, north up', () => {
    const px = minimapPixels(square(), 0, defs);
    expect(rgbAt(px, 0, REGION_PX - 1)).toBe(0x403020); // SW tile at the bottom left
    // tile (5, 6): image x 20..23, rows (63 - 6) * 4 = 228..231
    expect(rgbAt(px, 21, 229)).toBe(0xff4000);
    expect(rgbAt(px, 21, 233)).toBe(0x403020);
  });

  it('draws walls white and doors red on the tile edge', () => {
    const px = minimapPixels(square(), 0, defs);
    const top = (63 - 20) * 4;
    expect(rgbAt(px, 41, top)).toBe(0xeeeeee); // north edge of (10, 20)
    expect(rgbAt(px, 41, top + 2)).toBe(0x403020);
    expect(rgbAt(px, 44, top + 2)).toBe(0xee0000); // west edge of (11, 20)
  });

  it('draws no line for cliff walls that contour to the ground', () => {
    const sq = { ...square(), locs: [{ id: 3, x: 2368 + 10, y: 5056 + 20, plane: 0, shape: 0, rotation: 1 }] };
    const px = minimapPixels(sq, 0, defs);
    const top = (63 - 20) * 4;
    for (let k = 40; k < 44; k++) expect(rgbAt(px, k, top)).toBe(0x403020);
  });

  it('places tiles under the dots: a tile centre lands where tileToMinimap puts it at yaw 0', () => {
    const me = { x: 2400, y: 5080 };
    const o = regionOrigin(2368, 5056, me);
    for (const [tx, ty] of [[2400, 5080], [2405, 5071], [2390, 5100]] as const) {
      const centre = { u: o.u + (tx - 2368) * 4 + 2, v: o.v + (63 - (ty - 5056)) * 4 + 2 };
      const dot = tileToMinimap(tx - me.x, ty - me.y, 0);
      expect(centre.u).toBe(dot.x);
      expect(centre.v + 0).toBe(dot.y + 0);
    }
  });

  it('paints an overlay its minimap (secondary) colour, also when it is hidden in 3D', () => {
    const d: MinimapDefs = { ...defs, overlay: (id) => (id === 1 ? ({ id, rgb: 0xff00ff, texture: 31, secondaryRgb: 0xf6ce0e } as OverlayDef) : undefined) };
    expect(rgbAt(minimapPixels(square(), 0, d), 21, 229)).toBe(0xf6ce0e);
  });

  it('converts texture average colours from HSL16', () => {
    expect(hsl16ToRgb(0)).toBe(0x000000);
    const white = hsl16ToRgb(127);
    expect((white >> 16) & 255).toBeGreaterThan(240);
  });
});
