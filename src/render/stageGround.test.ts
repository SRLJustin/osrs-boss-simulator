import { describe, expect, it } from 'vitest';
import type { MapSquare } from '../shared';
import { buildGroundPatch, emitGroundPatch, GROUND, groundRegions } from './stageGround';
import { VertexWriter, WORDS } from './vertices';

// One region of plain underlay 1 at plane 0 (world 3200..3263, 3200..3263), heights flat.
const N = 64 * 64 * 4;
const SQUARE: MapSquare = {
  regionId: 12850, baseX: 3200, baseY: 3200, heights: new Int32Array(N), underlays: new Uint16Array(N).fill(2), overlays: new Int16Array(N),
  overlayPaths: new Uint8Array(N), overlayRotations: new Uint8Array(N), settings: new Uint8Array(N), locs: [],
};
const DEFS = {
  underlay: () => ({ id: 1, rgb: 0, hue: 64, saturation: 128, lightness: 100, hueMultiplier: 1 }),
  overlay: () => undefined,
  texture: () => undefined,
};
const VIEW = { from: { x: 3210, y: 3210, plane: 0 }, w: 8, h: 6, fade: 2 };

describe('stage scene ground', () => {
  it('names the regions a patch reads', () => {
    expect(groundRegions({ x: 3210, y: 3210 }, 8, 6)).toEqual([12850]);
    expect(groundRegions({ x: 3260, y: 3210 }, 8, 6)).toEqual([12850, 13106]);
  });

  it('needs its squares loaded, then builds the floor about its centre, see-through and darker toward the rim', () => {
    expect(buildGroundPatch(VIEW, () => undefined, DEFS)).toBeNull();
    const p = buildGroundPatch(VIEW, () => SQUARE, DEFS)!;
    expect(p.count).toBe(8 * 6 * 6);
    const xs = Array.from(p.x), zs = Array.from(p.z);
    expect([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]).toEqual([-512, 512, -384, 384]);
    const near = (x: number, z: number): number => xs.findIndex((v, i) => v === x && zs[i] === z);
    const mid = near(0, 0), corner = near(-512, -384), edge = near(-512, 0);
    expect(p.alpha[mid]).toBe(0);
    expect(p.alpha[corner]).toBe(255);
    expect(p.alpha[edge]).toBe(255);
    expect(p.col[mid]! & 127).toBeGreaterThan(p.col[near(-384, 0)]! & 127);
    expect(Array.from(p.y).every((y) => y === 0)).toBe(true);
  });

  it('draws flat over the stage glass, turned and scaled, faces with a see-through corner in the alpha stream', () => {
    const p = buildGroundPatch(VIEW, () => SQUARE, DEFS)!;
    const op = new VertexWriter(), al = new VertexWriter();
    emitGroundPatch(p, 1000, 2000, 512, 2, op, al, () => -1, () => 0);
    expect(op.count % 3).toBe(0);
    expect(al.count % 3).toBe(0);
    expect(op.count + al.count).toBeLessThan(p.count);
    for (let i = 0; i < op.count; i++) expect(op.f32[i * WORDS + 1]).toBe(-GROUND.lift);
    // A quarter turn west: the patch's east runs south (the model rule), twice the size.
    const xs: number[] = [], zs: number[] = [];
    for (const w of [op, al]) {
      for (let i = 0; i < w.count; i++) {
        xs.push(w.f32[i * WORDS]!);
        zs.push(w.f32[i * WORDS + 2]!);
      }
    }
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(8 * 128 * 2, -1);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(6 * 128 * 2, -1);
  });
});
