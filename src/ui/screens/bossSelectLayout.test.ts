import { describe, expect, it } from 'vitest';
import { TOP_BAR_H } from '../hud/layout';
import { CAPTION, RAIL, estimateHeading, railLayout, stageLayout } from './bossSelectLayout';

/** The registered groups' sizes (lobby.test.ts pins LOBBY_GROUPS to these) and names. */
const GROUPS = [2, 1, 2, 3, 4, 2, 2, 2, 11].map((count) => ({ count }));
const NAMES = [
  'Theatre of Blood', 'Chambers of Xeric', 'Tombs of Amascut', 'The Fractured Archive', 'Desert Treasure II', 'Inferno and Fight Caves',
  'Fortis Colosseum', 'Slayer bosses', 'Bosses',
];

describe('boss select rail', () => {
  it('shows every boss at once with no scrolling from 1000x720 up: rows x columns per window size', () => {
    const want: Record<string, number> = { '1000x720': 2, '1280x720': 2, '1600x900': 2, '1920x1080': 1 };
    for (const [key, cols] of Object.entries(want)) {
      const [w, h] = key.split('x').map(Number) as [number, number];
      const r = railLayout(w, h, GROUPS);
      expect(r.cols, key).toBe(cols);
      expect(r.scroll, key).toBe(false);
      expect(r.box.y).toBeGreaterThanOrEqual(TOP_BAR_H);
      expect(r.box.y + r.box.h).toBeLessThanOrEqual(h);
      expect(r.box.w).toBeLessThanOrEqual(w * RAIL.maxFrac);
      // Every row inside the rail, each group whole in one column, columns in order.
      const rows = GROUPS.reduce((a, g) => a + g.count, 0);
      expect(rows).toBe(29);
      r.groups.forEach((g, i) => {
        expect(g.x + RAIL.col).toBeLessThanOrEqual(r.box.w - RAIL.pad + 1e-9);
        expect(g.y + RAIL.head + GROUPS[i]!.count * RAIL.row).toBeLessThanOrEqual(r.box.h - RAIL.pad + 1e-9);
        if (i > 0) expect(g.x > r.groups[i - 1]!.x || g.y > r.groups[i - 1]!.y).toBe(true);
      });
      expect(new Set(r.groups.map((g) => g.x)).size).toBe(cols);
    }
  });

  it('balances the columns and keeps every heading inside its column', () => {
    const r = railLayout(1280, 720, GROUPS);
    const bottoms = [...new Set(r.groups.map((g) => g.x))].map((x) =>
      Math.max(...r.groups.flatMap((g, i) => (g.x === x ? [g.y + RAIL.head + GROUPS[i]!.count * RAIL.row] : []))));
    expect(Math.abs(bottoms[0]! - bottoms[1]!)).toBeLessThan(RAIL.head + 11 * RAIL.row);
    for (const n of NAMES) expect(estimateHeading(n), n).toBeLessThanOrEqual(RAIL.col);
  });

  it('scrolls only below 640 px high', () => {
    expect(railLayout(1280, 640, GROUPS).scroll).toBe(false);
    const short = railLayout(1280, 500, GROUPS);
    expect(short.scroll).toBe(true);
    expect(short.box.h).toBeLessThan(short.height);
    expect(short.box.y + short.box.h).toBeLessThanOrEqual(500);
  });
});

describe('boss select caption and stage', () => {
  it('puts the caption at the bottom centre of the stage and fits the boss above it, right of the rail', () => {
    for (const [w, h] of [[1000, 720], [1280, 720], [1600, 900], [1920, 1080]] as const) {
      const rail = railLayout(w, h, GROUPS).box;
      const { caption, stage } = stageLayout(w, h, rail);
      expect(caption.x).toBeGreaterThanOrEqual(rail.x + rail.w);
      expect(caption.x + caption.w).toBeLessThanOrEqual(w);
      expect(caption.w).toBeGreaterThanOrEqual(400);
      expect(caption.y + caption.h).toBe(h - CAPTION.bottom);
      expect(caption.x + caption.w / 2).toBeCloseTo(rail.x + rail.w + (w - rail.x - rail.w) / 2, 0);
      expect(stage.x).toBeGreaterThan(rail.x + rail.w);
      expect(stage.x + stage.w).toBeLessThanOrEqual(w);
      expect(stage.y).toBeGreaterThan(TOP_BAR_H);
      expect(stage.y + stage.h).toBeLessThanOrEqual(caption.y);
      expect(stage.h).toBeGreaterThan(h * 0.5);
    }
  });
});
