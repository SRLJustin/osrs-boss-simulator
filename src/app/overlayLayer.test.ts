import { describe, expect, it } from 'vitest';
import type { ActorAnchor, ActorView, Tile, TileQuad } from '../shared';
import { actorIconAt, actorOutlinePoints, alphaBounds, outerEdges, colourSegments, timerAnchor, type OverlayRenderer } from './overlayLayer';

// Tile (x, y) projects to a unit square at (x*10, y*10); corners sw, se, ne, nw.
const flat = (t: Tile): TileQuad => [
  { x: t.x * 10, y: t.y * 10 }, { x: t.x * 10 + 10, y: t.y * 10 }, { x: t.x * 10 + 10, y: t.y * 10 + 10 }, { x: t.x * 10, y: t.y * 10 + 10 },
];
const boss = { key: 'n1', tile: { x: 1, y: 2, plane: 1 }, size: 3 } as unknown as ActorView;

describe('actor outline', () => {
  it('uses the posed model hull when the renderer has one (RuneLite getConvexHull)', () => {
    const hull = [{ x: 5, y: 5 }, { x: 40, y: 8 }, { x: 22, y: 60 }];
    const r: OverlayRenderer = { projectTile: flat, actorHull: (k) => (k === 'n1' ? hull : null) };
    expect(actorOutlinePoints(r, boss)).toBe(hull);
  });

  it('falls back to the footprint outer corners before the first hull', () => {
    const r: OverlayRenderer = { projectTile: flat, actorHull: () => null };
    expect(actorOutlinePoints(r, boss)).toEqual([{ x: 10, y: 20 }, { x: 40, y: 20 }, { x: 40, y: 50 }, { x: 10, y: 50 }]);
  });
});

describe('actor icon', () => {
  it('puts the sprite top-left at the ground point plus its offset (the Fight Caves prayer by Jad)', () => {
    expect(actorIconAt({ x: 100.4, y: 200 }, { dx: -6, dy: -48 })).toEqual({ x: 94, y: 152 });
  });
});

describe('attack timer anchor', () => {
  const at = (groundY: number, centreY: number) =>
    ({ key: 'n1', head: { x: 100, y: centreY - 40 }, centre: { x: 100, y: centreY }, ground: { x: 100, y: groundY }, visible: true }) as unknown as ActorAnchor;
  it('stays at the feet when the hitsplats are well above them', () => {
    expect(timerAnchor(at(300, 200), 13)).toEqual({ x: 100, y: 300 });
  });
  it('drops below the lowest hitsplat when the model is short or the camera steep, never into it', () => {
    for (const lift of [0, 5, 10, 20, 26]) {
      const p = timerAnchor(at(300, 300 - lift), 13);
      // The digits' top (baseline - ascent) is under the lowest splat (centred on the mid height, 12 px half).
      expect(p.y - 13).toBeGreaterThan(300 - lift + 12);
    }
  });
  it('adds an encounter dy on top (Verzik moves her special row)', () => {
    expect(timerAnchor(at(300, 200), 13, 20)).toEqual({ x: 100, y: 320 });
  });
});

describe('timer row icons', () => {
  it('crops a sprite to its opaque pixels before scaling (trimToHeight)', () => {
    const px = new Uint8ClampedArray(4 * 4 * 4);
    for (const [x, y] of [[1, 1], [2, 3]] as const) px[(y * 4 + x) * 4 + 3] = 255;
    expect(alphaBounds(px, 4, 4)).toEqual({ x: 1, y: 1, w: 2, h: 3 });
    expect(alphaBounds(new Uint8ClampedArray(16), 2, 2)).toBeNull();
  });
});

describe('safespot area edges', () => {
  it('keeps only the outer edges: two tiles side by side share none of their 6 outer sides', () => {
    const e = outerEdges([{ x: 0, y: 0, plane: 0 }, { x: 1, y: 0, plane: 0 }]);
    expect(e).toHaveLength(6);
    expect(e.some((x) => x.tile.x === 0 && x.side === 1)).toBe(false);
    expect(e.some((x) => x.tile.x === 1 && x.side === 3)).toBe(false);
  });
});

describe('overlay text', () => {
  it('splits <col> tags into coloured segments (the Sol grapple call)', () => {
    expect(colourSegments('<col=ff0000>I\'LL BREAK YOUR <col=ffffff>LEGS<col=FF0000>!', '#ffff00')).toEqual([
      { text: "I'LL BREAK YOUR ", color: '#ff0000' }, { text: 'LEGS', color: '#ffffff' }, { text: '!', color: '#ff0000' },
    ]);
    expect(colourSegments('plain', '#ffff00')).toEqual([{ text: 'plain', color: '#ffff00' }]);
  });
});
