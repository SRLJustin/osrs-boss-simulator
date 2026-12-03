import { describe, expect, it } from 'vitest';
import { buttonRect, draggerRect, scrollRect, visibleLines } from './chatbox';
import { computeLayout, TOP_BAR_H } from './layout';

describe('chatbox geometry (interface 162)', () => {
  const row = { x: 0, y: 600, w: 519, h: 23 };
  it('puts the seven 56x22 tabs on a 62 px pitch and the 79x22 end button 3 px from the right', () => {
    expect(buttonRect(row, 0)).toEqual({ x: 3, y: 601, w: 56, h: 22 });
    expect(buttonRect(row, 6)).toEqual({ x: 375, y: 601, w: 56, h: 22 });
    expect(buttonRect(row, 7)).toEqual({ x: 437, y: 601, w: 79, h: 22 });
    // No button overlaps the next one or leaves the row.
    for (let i = 0; i < 7; i++) expect(buttonRect(row, i).x + 56).toBeLessThan(buttonRect(row, i + 1).x);
    expect(buttonRect(row, 7).x + 79).toBeLessThanOrEqual(519);
  });

  it('scrollbar dragger sits at the bottom on the newest lines and grows to the track when all fit', () => {
    const chat = { x: 0, y: 458, w: 519, h: 142 };
    const t = scrollRect(chat);
    const shown = visibleLines(chat);
    const all = draggerRect(t, shown, shown, 0);
    expect(all.y).toBe(t.y + 16);
    expect(all.y + all.h).toBe(t.y + t.h - 16);
    const newest = draggerRect(t, 100, shown, 0);
    expect(newest.y + newest.h).toBe(t.y + t.h - 16);
    const oldest = draggerRect(t, 100, shown, 1000);
    expect(oldest.y).toBe(t.y + 16);
  });
});

describe('hud corners', () => {
  it('fps text (about 50 x 12) stays clear of the minimap, compass and orbs at every layout and scale', () => {
    const boxes = (L: ReturnType<typeof computeLayout>) => {
      const m = L.minimap;
      return [L.compass, ...Object.values(L.orbs), { x: m.cx - m.r - 5, y: m.cy - m.r - 5, w: 2 * m.r + 10, h: 2 * m.r + 10 }];
    };
    for (const layout of ['fixed', 'resizable-classic', 'resizable-modern'] as const) {
      for (const [w, h] of [[765, 503], [1280, 720], [1600, 1000], [1920, 1080]] as const) {
        for (const u of [1, 1.5, 2, 3]) {
          for (const off of [undefined, { dx: -400, dy: 0 }, { dx: 0, dy: 2000 }]) {
            const L = computeLayout(layout, w, h, u, off ? { minimap: off } : {});
            const t = { x: L.fps.x - 50, y: L.fps.y - 10, w: 50, h: 12 };
            for (const r of boxes(L)) expect([layout, w, u, off?.dy, t.x + t.w <= r.x || r.x + r.w <= t.x || t.y + t.h <= r.y || r.y + r.h <= t.y]).toEqual([layout, w, u, off?.dy, true]);
            expect(t.y).toBeGreaterThanOrEqual(0);
          }
        }
      }
    }
  });

  it('mouse-over text clears the DOM top bar at every scale and in a small fixed window', () => {
    for (const u of [1, 1.5, 2, 3]) {
      const L = computeLayout('resizable-modern', 1280, 720, u);
      // Baseline in css px minus the 12 px font height stays under the bar.
      expect(L.mouseover.y * u - 12 * u).toBeGreaterThanOrEqual(TOP_BAR_H);
    }
    const F = computeLayout('fixed', 765, 503, 1);
    expect(F.mouseover.y - 12).toBeGreaterThanOrEqual(TOP_BAR_H);
  });
});
