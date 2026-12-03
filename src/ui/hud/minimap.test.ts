import { describe, expect, it } from 'vitest';
import { JAU14 } from '../../shared';
import { computeLayout } from './layout';
import { inTerrainMask, minimapToTile, tileToMinimap } from './minimap';

describe('minimap mask', () => {
  it('terrain stays inside the circle and off the orbs', () => {
    for (const layout of ['fixed', 'resizable-classic', 'resizable-modern'] as const) {
      const L = computeLayout(layout, 1600, 1000, 1);
      const m = L.minimap;
      expect(inTerrainMask(L, m.cx, m.cy)).toBe(true);
      expect(inTerrainMask(L, m.cx + m.r + 1, m.cy)).toBe(false);
      // Left rim between the hp and prayer orbs, where lava showed through.
      expect(inTerrainMask(L, m.cx - m.r + 2, m.cy - 4)).toBe(false);
      for (const o of Object.values(L.orbs)) expect(inTerrainMask(L, o.x + o.w - 1, o.y + o.h / 2)).toBe(false);
    }
  });
});

/** The renderer's view rotation (render/camera.ts toView, world z = tile y): [right, forward]. */
function rendererView(dx: number, dy: number, yaw: number): [number, number] {
  const a = (yaw / JAU14) * Math.PI * 2;
  return [dx * Math.cos(a) + dy * Math.sin(a), dy * Math.cos(a) - dx * Math.sin(a)];
}

describe('minimap mapping', () => {
  it('north is up at yaw 0, 4 px per tile', () => {
    expect(tileToMinimap(0, 3, 0)).toEqual({ x: 0, y: -12 });
    expect(tileToMinimap(2, 0, 0).x).toBe(8);
  });

  it('turns the same way as the 3D view at every yaw', () => {
    for (const yaw of [JAU14 / 4, 1000, 9000, 15000]) {
      for (const [dx, dy] of [[0, 1], [1, 0], [3, -2]] as const) {
        const [right, fwd] = rendererView(dx, dy, yaw);
        const p = tileToMinimap(dx, dy, yaw);
        expect(p.x / 4).toBeCloseTo(right, 6);
        expect(-p.y / 4).toBeCloseTo(fwd, 6);
      }
    }
    // A quarter turn: a north tile is right of the player on screen and on the minimap.
    expect(tileToMinimap(0, 1, JAU14 / 4).x).toBeCloseTo(4, 6);
  });

  it('round-trips a click to the same tile at any yaw', () => {
    for (const yaw of [0, 1000, JAU14 / 4, 9000, 15000]) {
      for (const [dx, dy] of [[3, -2], [-7, 5], [0, 10]] as const) {
        const p = tileToMinimap(dx, dy, yaw);
        expect(minimapToTile(p.x, p.y, yaw)).toEqual({ dx, dy });
      }
    }
  });
});
