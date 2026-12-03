import { describe, expect, it } from 'vitest';
import { QUADRANTS, inQuadrant } from './data';
import { p4RoomLocIds, p4RoomLocs } from './room';

const SLICES = { SW: [62937, 62938, 62939], NW: [62940, 62941, 62942], NE: [62943, 62944, 62945], SE: [62946, 62947, 62948] } as const;

describe('Phase 4 room (ocellus.md 6.1)', () => {
  it('the other three quadrants are collapsed and blocked, the last keeps its floor and barriers', () => {
    for (const q of QUADRANTS) {
      const locs = p4RoomLocs(q);
      const ids = new Set(locs.map((l) => l.id));
      for (const r of QUADRANTS) for (const id of SLICES[r]) expect([q, r, id, ids.has(id)]).toEqual([q, r, id, r !== q]);
      // The barrier pair stands at the last quadrant only.
      expect(locs.filter((l) => l.id === 63000 || l.id === 63001)).toHaveLength(2);
      // No floor blocker on the last quadrant's floor.
      expect(locs.filter((l) => l.id === 44803 && inQuadrant(q, l.tile.x, l.tile.y))).toEqual([]);
      expect(locs.filter((l) => l.id === 44803).length).toBe(3 * 84);
      // One loc per tile and shape.
      expect(new Set(locs.map((l) => `${l.tile.x},${l.tile.y},${l.shape}`)).size).toBe(locs.length);
    }
  });

  it('the cross is the collapsed _empty set and The Blade is gone', () => {
    const locs = p4RoomLocs('NW');
    expect(locs.filter((l) => l.id >= 62933 && l.id <= 62936)).toHaveLength(4);
    expect(locs.find((l) => l.tile.x === 4127 && l.tile.y === 5673 && l.shape === 10)?.id).toBe(29733);
    expect(p4RoomLocIds()).toContain(63001);
  });
});
