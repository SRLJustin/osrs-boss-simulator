import { describe, expect, it } from 'vitest';
import { TOP_BAR_H } from '../hud/layout';
import { savedBoss } from './bossSelect';
import { DOCK, HERO, dockLayout, estimateLabel, neighbour, stageLayout, type DockLayout } from './bossSelectLayout';

/** Today's dock: the LOBBY_GROUPS names and sizes (src/app/lobby.ts; lobby.test.ts checks they match). */
const GROUPS = [
  ['Theatre of Blood', 2], ['Chambers of Xeric', 1], ['Tombs of Amascut', 2], ['The Fractured Archive', 3], ['Desert Treasure II', 4],
  ['Inferno and Fight Caves', 2], ['Fortis Colosseum', 2], ['Slayer bosses', 2], ['Bosses', 11],
] as const;
const SPECS = GROUPS.map(([name, count]) => ({ count, label: estimateLabel(name) }));
const TOTAL = SPECS.reduce((a, g) => a + g.count, 0);

/** No card leaves the window, no two cards or group boxes overlap, every card is in its group's column grid. */
function checkDock(d: DockLayout, w: number, what: string): void {
  expect(d.cards).toHaveLength(TOTAL);
  for (const c of d.cards) {
    expect(c.x, what).toBeGreaterThanOrEqual(DOCK.pad - 1e-9);
    expect(c.x + d.card, what).toBeLessThanOrEqual(w - DOCK.pad + 1e-9);
    expect(c.y + d.card, what).toBeLessThanOrEqual(d.height - DOCK.pad + 1e-9);
  }
  for (let i = 0; i < d.cards.length; i++) {
    for (let j = i + 1; j < d.cards.length; j++) {
      const a = d.cards[i]!, b = d.cards[j]!;
      const apart = Math.abs(a.x - b.x) >= d.card + DOCK.gap - 1e-9 || Math.abs(a.y - b.y) >= d.card + DOCK.gap - 1e-9;
      expect(apart, `${what}: cards ${i} / ${j}`).toBe(true);
    }
  }
  // Group boxes (label width or cards, whichever is wider) on one row stay groupGap apart.
  const boxes = d.groups.map((g, i) => ({ x: g.x, y: g.y, w: Math.max(SPECS[i]!.label, g.cols * (d.card + DOCK.gap) - DOCK.gap) }));
  for (let i = 1; i < boxes.length; i++) {
    const a = boxes[i - 1]!, b = boxes[i]!;
    if (a.y === b.y) expect(b.x - (a.x + a.w), `${what}: groups ${i - 1} / ${i}`).toBeGreaterThanOrEqual(DOCK.groupGap - 1);
    expect(b.x + b.w, what).toBeLessThanOrEqual(w - DOCK.pad + 1);
  }
}

describe('boss select dock', () => {
  it('fits two rows of cards over 60 px without scrolling at 1280x720', () => {
    const d = dockLayout(1280, 720, SPECS);
    checkDock(d, 1280, '1280x720');
    expect(d.scroll).toBe(false);
    expect(d.view).toBe(d.height);
    expect(d.height).toBeLessThanOrEqual(720 * DOCK.maxFrac);
    expect(new Set(d.groups.map((g) => g.y)).size).toBe(2);
    expect(d.card).toBeGreaterThanOrEqual(60);
  });

  it('grows the cards at 1600x900 and 1920x1080, still without scrolling', () => {
    let last = dockLayout(1280, 720, SPECS).card;
    for (const [w, h] of [[1600, 900], [1920, 1080]] as const) {
      const d = dockLayout(w, h, SPECS);
      checkDock(d, w, `${w}x${h}`);
      expect(d.scroll).toBe(false);
      expect(d.card).toBeGreaterThan(last);
      last = d.card;
    }
  });

  it('stays usable 1000 px wide: more rows, cards at least the minimum, the big group whole on a row, no scrolling', () => {
    const d = dockLayout(1000, 720, SPECS);
    checkDock(d, 1000, '1000x720');
    expect(d.card).toBeGreaterThanOrEqual(DOCK.minCard);
    expect(new Set(d.groups.map((g) => g.y)).size).toBeGreaterThanOrEqual(2);
    expect(d.view).toBeLessThanOrEqual(Math.floor(720 * DOCK.maxFrac));
    expect(d.scroll).toBe(false);
    const big = SPECS.findIndex((s) => s.count === 11);
    expect(d.groups[big]!.cols).toBe(11);
  });

  it('lets a group wider than the window wrap inside itself', () => {
    const d = dockLayout(560, 900, [{ count: 11, label: estimateLabel('Bosses') }]);
    expect(d.groups[0]!.cols).toBeLessThan(11);
    expect(new Set(d.cards.map((c) => c.y)).size).toBeGreaterThan(1);
    for (const c of d.cards) expect(c.x + d.card).toBeLessThanOrEqual(560 - DOCK.pad + 1e-9);
  });

  it('keeps the hero text and the stage clear of the top bar, each other and the dock', () => {
    for (const [w, h] of [[1000, 720], [1280, 720], [1600, 900], [1920, 1080]] as const) {
      const d = dockLayout(w, h, SPECS);
      const { text, stage } = stageLayout(w, h, d.view);
      expect(text.x).toBe(HERO.pad);
      expect(text.w).toBeGreaterThanOrEqual(HERO.minW);
      expect(text.y).toBeGreaterThan(TOP_BAR_H);
      expect(stage.y).toBeGreaterThan(TOP_BAR_H);
      expect(stage.x).toBeGreaterThanOrEqual(text.x + text.w);
      expect(stage.x + stage.w).toBeLessThanOrEqual(w);
      expect(stage.y + stage.h).toBeLessThanOrEqual(h - d.view);
      expect(stage.w).toBeGreaterThan(w * 0.5);
      expect(stage.h).toBeGreaterThan(h * 0.45);
    }
  });

  it('moves with the arrow keys: left / right through the order, up / down to the nearest card a row away', () => {
    const d = dockLayout(1280, 720, SPECS);
    expect(neighbour(d, 0, 'left')).toBe(TOTAL - 1);
    expect(neighbour(d, TOTAL - 1, 'right')).toBe(0);
    expect(neighbour(d, 3, 'right')).toBe(4);
    expect(neighbour(d, 0, 'up')).toBe(0);
    const down = neighbour(d, 0, 'down');
    expect(d.cards[down]!.y).toBeGreaterThan(d.cards[0]!.y);
    expect(neighbour(d, down, 'up')).not.toBe(down);
    const last = d.cards.length - 1;
    expect(neighbour(d, last, 'down')).toBe(last);
  });
});

describe('savedBoss', () => {
  it('keeps a saved boss that is still selectable, else the first; storage errors fall back too', () => {
    expect(savedBoss(['jad', 'zuk'], () => 'zuk')).toBe('zuk');
    expect(savedBoss(['jad', 'zuk'], () => 'gone')).toBe('jad');
    expect(savedBoss(['jad', 'zuk'], () => null)).toBe('jad');
    expect(savedBoss(['jad', 'zuk'], () => {
      throw new Error('blocked');
    })).toBe('jad');
  });
});
