// The prayer overlay laid out: queue box sizes, stacking, colours and the default spot.

import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../shared';
import { computeLayout, PRAYER_HELPER_SIZE } from './layout';
import { QUEUE_OFF, QUEUE_ON, queueBoxes, strokeColours, tickColour, widgetItems, type PrayerItem } from './prayerOverlay';

const item = (prayer: PrayerItem['prayer'], ticks: number): PrayerItem => ({ kind: 'prayer', prayer, ticks, color: '#fff' });
const at = { x: 400, y: 500, w: 50, h: 50 };

describe('queue box', () => {
  it('puts the soonest prayer in the 50x50 square and the next ones at 0.6 and 0.3 of it, centred above, 3 px apart', () => {
    const boxes = queueBoxes([item('protect_from_melee', 5), item('protect_from_magic', 2), item('protect_from_missiles', 4)], at, 2);
    expect(boxes.map((b) => b.item.prayer)).toEqual(['protect_from_magic', 'protect_from_missiles', 'protect_from_melee']);
    expect(boxes.map((b) => b.rect)).toEqual([
      { x: 400, y: 500, w: 50, h: 50 },
      { x: 410, y: 467, w: 30, h: 30 },
      { x: 417, y: 449, w: 15, h: 15 },
    ]);
  });

  it('shows as many upcoming prayers as set (0-3), sized by how many are shown', () => {
    const four = [item('protect_from_magic', 1), item('protect_from_missiles', 2), item('protect_from_melee', 3), item('protect_from_magic', 4)];
    expect(queueBoxes(four, at, 0)).toHaveLength(1);
    expect(queueBoxes(four, at, 1).map((b) => b.rect.w)).toEqual([50, 30]);
    expect(queueBoxes(four, at, 3).map((b) => b.rect.w)).toEqual([50, 30, 15, 12]);
    expect(queueBoxes([], at, 2)).toEqual([]);
  });

  it('uses the overlay colours: green when the prayer is on, red when not, strokes 0.8x and 1.2x at 1.4x alpha', () => {
    expect(QUEUE_ON).toEqual([0, 255, 0, 0x4d]);
    expect(QUEUE_OFF).toEqual([255, 0, 0, 0x40]);
    expect(strokeColours(QUEUE_ON)).toEqual({ outer: 'rgba(0,204,0,0.420)', inner: 'rgba(0,255,0,0.420)' });
    expect(strokeColours(QUEUE_OFF)).toEqual({ outer: 'rgba(204,0,0,0.349)', inner: 'rgba(255,0,0,0.349)' });
  });

  it('draws the tick count white, red on the last tick when Colour on 1 is set', () => {
    expect(tickColour(2, true)).toBe('#ffffff');
    expect(tickColour(1, true)).toBe('#ff0000');
    expect(tickColour(1, false)).toBe('#ffffff');
  });

  it('sits 50x50 above the chatbox right edge in every layout, and follows a moved chatbox', () => {
    for (const layout of ['fixed', 'resizable-classic', 'resizable-modern'] as const) {
      const L = computeLayout(layout, 1600, 1000, 1);
      const r = L.overlays.prayerHelper;
      expect([r.w, r.h]).toEqual([PRAYER_HELPER_SIZE, PRAYER_HELPER_SIZE]);
      expect(r.x + r.w).toBe(L.chat.x + L.chat.w - 5);
      expect(r.y + r.h).toBe(L.chat.y - 5);
    }
    const moved = computeLayout('resizable-modern', 1600, 1000, 1, { chat: { dx: 200, dy: -100 } });
    expect(moved.overlays.prayerHelper.x + moved.overlays.prayerHelper.w).toBe(moved.chat.x + moved.chat.w - 5);
  });

  it('is on by default with two upcoming prayers, ticks and the prayer book highlights', () => {
    expect(DEFAULT_SETTINGS.plugins.prayerOverlay).toEqual({ on: true, queue: true, upcoming: 2, ticks: true, widget: true, redOnOne: true });
  });
});

describe('widget overlay', () => {
  it('shows each prayer once, with its soonest count', () => {
    const m = widgetItems([item('protect_from_magic', 4), item('protect_from_missiles', 3), item('protect_from_magic', 2)]);
    expect([...m.entries()].map(([p, i]) => [p, i.ticks])).toEqual([['protect_from_magic', 2], ['protect_from_missiles', 3]]);
  });
});
