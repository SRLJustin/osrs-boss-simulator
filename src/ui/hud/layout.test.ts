import { describe, expect, it } from 'vitest';
import { SIDE_TABS } from '../../shared';
import { CHAT_CORNER_SIZE, computeLayout, inside, orbCircle, inventorySlotAt, inventorySlotRect, prayerAt, prayerRect, type Layout } from './layout';
import type { Rect } from '../menu/contextMenu';

const within = (outer: { width: number; height: number }, r: Rect): boolean =>
  r.x >= 0 && r.y >= 0 && r.x + r.w <= outer.width + 0.001 && r.y + r.h <= outer.height + 0.001;
const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('hud layout', () => {
  for (const mode of ['resizable-modern', 'resizable-classic', 'fixed'] as Layout[]) {
    it(`${mode}: every piece on screen, tabs in stone order, no overlaps`, () => {
      const L = computeLayout(mode, 1600, 1000, 1);
      const pieces = [L.panel, L.content, L.chat, L.chatButtons, L.compass, ...Object.values(L.orbs), ...L.tabs.map((t) => t.rect)];
      for (const r of pieces) expect(within(L, r)).toBe(true);
      expect(L.tabs.map((t) => t.tab)).toEqual([...SIDE_TABS]);
      for (const t of L.tabs) expect(overlap(t.rect, L.content)).toBe(false);
      expect(overlap(L.chat, L.panel)).toBe(false);
      const orbs = Object.values(L.orbs).map(orbCircle);
      for (let i = 0; i < orbs.length; i++)
        for (let j = i + 1; j < orbs.length; j++) expect(Math.hypot(orbs[i]!.x - orbs[j]!.x, orbs[i]!.y - orbs[j]!.y)).toBeGreaterThanOrEqual(28);
    });
  }

  it('modern: side panel bottom-right, minimap top-right, chat bottom-left', () => {
    const L = computeLayout('resizable-modern', 1600, 1000, 1);
    expect(L.tabs.at(-1)!.rect.x + L.tabs.at(-1)!.rect.w).toBe(1600);
    expect(L.tabs[0]!.rect.y + 36).toBe(1000);
    expect(L.minimap.cx).toBeGreaterThan(1500);
    expect(L.chat.x).toBe(0);
    expect(L.chatButtons.y + L.chatButtons.h).toBe(1000);
  });

  it('ui scale divides the css size', () => {
    const L = computeLayout('resizable-modern', 1600, 1000, 2);
    expect(L.width).toBe(800);
    expect(L.height).toBe(500);
  });

  it('fixed: the 765x503 frame is centred and the viewport is 512x334', () => {
    const L = computeLayout('fixed', 1600, 1000, 1);
    expect(L.frame).toEqual({ x: 417, y: 248, w: 765, h: 503 });
    expect(L.viewport).toEqual({ x: 421, y: 252, w: 512, h: 334 });
    expect(inside(L.frame!, L.content.x, L.content.y)).toBe(true);
  });
});

describe('content grids', () => {
  const c = { x: 100, y: 200, w: 190, h: 261 };
  it('inventory slots are 36x32 on a 42x36 pitch and fit the panel', () => {
    expect(inventorySlotRect(c, 0)).toEqual({ x: 114, y: 206, w: 36, h: 32 });
    expect(inventorySlotRect(c, 5)).toEqual({ x: 156, y: 242, w: 36, h: 32 });
    const last = inventorySlotRect(c, 27);
    expect(last.x + last.w).toBeLessThanOrEqual(c.x + c.w);
    expect(last.y + last.h).toBeLessThanOrEqual(c.y + c.h);
    expect(inventorySlotAt(c, 115, 207)).toBe(0);
    expect(inventorySlotAt(c, 151, 207)).toBe(-1); // gap between slots
  });
  it('prayer book is 5 wide', () => {
    expect(prayerRect(c, 6)).toEqual({ x: 140, y: 241, w: 37, h: 37 });
    expect(prayerAt(c, 29, 141, 242)).toBe(6);
  });
});

describe('chat corner overlay spot', () => {
  it('sits 50x50 above the chatbox right edge in every layout, and follows a moved chatbox', () => {
    for (const layout of ['fixed', 'resizable-classic', 'resizable-modern'] as const) {
      const L = computeLayout(layout, 1600, 1000, 1);
      const r = L.overlays.chatCorner;
      expect([r.w, r.h]).toEqual([CHAT_CORNER_SIZE, CHAT_CORNER_SIZE]);
      expect(r.x + r.w).toBe(L.chat.x + L.chat.w - 5);
      expect(r.y + r.h).toBe(L.chat.y - 5);
    }
    const moved = computeLayout('resizable-modern', 1600, 1000, 1, { chat: { dx: 200, dy: -100 } });
    expect(moved.overlays.chatCorner.x + moved.overlays.chatCorner.w).toBe(moved.chat.x + moved.chat.w - 5);
  });
});
