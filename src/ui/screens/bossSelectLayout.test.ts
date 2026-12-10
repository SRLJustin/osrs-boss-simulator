import { describe, expect, it } from 'vitest';
import { TOP_BAR_H } from '../hud/layout';
import { savedBoss } from './bossSelect';
import {
  CHEVRON, CHEVRON_AT, DOCK, HERO, HOVER_INTENT_MS, WHEEL, chevronLayout, createHoverIntent, dockLayout, estimateLabel, scrollToShow, stageLayout,
  wheelScroll, type DockGroupSpec, type DockLayout,
} from './bossSelectLayout';

/** Today's dock: the LOBBY_GROUPS names and sizes (src/app/lobby.ts; lobby.test.ts checks they match). */
const GROUPS = [
  ['Chambers of Xeric', 9], ['Theatre of Blood', 6], ['Tombs of Amascut', 5], ['The Fractured Archive', 8], ['God Wars Dungeon', 5],
  ['Desert Treasure II', 4], ['Inferno and Fight Caves', 2], ['Fortis Colosseum', 2], ['Slayer bosses', 9], ['Kourend and Kebos', 5],
  ['Varlamore', 5], ['World bosses', 10], ['Wilderness bosses', 9], ['Quest bosses', 5], ['Minigames', 5], ['Free-to-play bosses', 4],
  ['Practice', 1],
] as const;
const SPECS = GROUPS.map(([name, count]) => ({ count, label: estimateLabel(name) }));
const SIZES = [[1000, 720], [1280, 720], [1600, 900], [1920, 1080]] as const;

/**
 * Every card inside the strip's content and its group's box, groups left to right one groupGap apart on one line,
 * no two cards overlapping, labels never cut.
 */
function checkDock(d: DockLayout, specs: readonly DockGroupSpec[], what: string): void {
  const total = specs.reduce((a, g) => a + g.count, 0);
  expect(d.cards).toHaveLength(total);
  expect(d.card, what).toBeGreaterThanOrEqual(DOCK.minCard);
  expect(d.card, what).toBeLessThanOrEqual(DOCK.maxCard);
  let k = 0;
  d.groups.forEach((g, i) => {
    expect(g.y, what).toBe(DOCK.pad);
    expect(g.w, `${what}: group ${i} label`).toBeGreaterThanOrEqual(specs[i]!.label);
    if (i > 0) expect(g.x - (d.groups[i - 1]!.x + d.groups[i - 1]!.w), `${what}: groups ${i - 1} / ${i}`).toBe(DOCK.groupGap);
    for (let j = 0; j < specs[i]!.count; j++, k++) {
      const c = d.cards[k]!;
      expect(c.x, what).toBeGreaterThanOrEqual(g.x);
      expect(c.x + d.card, what).toBeLessThanOrEqual(g.x + g.w + 1e-9);
      expect(c.y, what).toBeGreaterThanOrEqual(DOCK.pad + DOCK.label);
      expect(c.y + d.card, what).toBeLessThanOrEqual(d.height - DOCK.pad + 1e-9);
    }
  });
  expect(d.groups[0]!.x, what).toBeGreaterThanOrEqual(DOCK.pad);
  expect(d.groups.at(-1)!.x + d.groups.at(-1)!.w, what).toBeLessThanOrEqual(d.width - DOCK.pad + 1e-9);
  for (let i = 0; i < d.cards.length; i++) {
    for (let j = i + 1; j < d.cards.length; j++) {
      const a = d.cards[i]!, b = d.cards[j]!;
      const apart = Math.abs(a.x - b.x) >= d.card + DOCK.gap - 1e-9 || Math.abs(a.y - b.y) >= d.card + DOCK.gap - 1e-9;
      expect(apart, `${what}: cards ${i} / ${j}`).toBe(true);
    }
  }
}

describe('boss select dock', () => {
  it('is one strip of readable cards at most 30% of the window high at every size, scrolling sideways when wider', () => {
    const got: string[] = [];
    for (const [w, h] of SIZES) {
      const d = dockLayout(w, h, SPECS);
      checkDock(d, SPECS, `${w}x${h}`);
      expect(d.view).toBeLessThanOrEqual(Math.floor(h * DOCK.maxFrac));
      // Today's 94 bosses cannot fit across: a scrolling strip, two card rows per group, the scrollbar under them.
      expect(d.scroll).toBe(true);
      expect(d.rows).toBe(2);
      expect(d.view).toBe(d.height + DOCK.bar);
      expect(d.width).toBeGreaterThan(d.viewport.w);
      expect(d.card).toBeGreaterThanOrEqual(72);
      got.push(`${w}x${h} ${d.card}/${d.view}`);
    }
    expect(got).toEqual(['1000x720 80/214', '1280x720 80/214', '1600x900 96/246', '1920x1080 96/246']);
  });

  it('puts the edge arrows at the dock sides beside the cards, the viewport between them', () => {
    for (const [w, h] of SIZES) {
      const d = dockLayout(w, h, SPECS);
      const { prev, next } = d.arrows!;
      expect(prev.x).toBeGreaterThanOrEqual(0);
      expect(prev.x + prev.w).toBeLessThanOrEqual(d.viewport.x);
      expect(next.x).toBeGreaterThanOrEqual(d.viewport.x + d.viewport.w);
      expect(next.x + next.w).toBeLessThanOrEqual(w);
      expect(prev.y).toBe(DOCK.pad + DOCK.label);
      expect(prev.y + prev.h).toBe(d.height - DOCK.pad);
      expect(d.viewport.w).toBeGreaterThan(w * 0.9);
    }
  });

  it('fits a small roster across the window without scrolling, centred, the biggest cards first in one row', () => {
    const few = [{ count: 2, label: estimateLabel('Inferno and Fight Caves') }, { count: 3, label: estimateLabel('Slayer bosses') }];
    const d = dockLayout(1280, 720, few);
    checkDock(d, few, 'few');
    expect(d.scroll).toBe(false);
    expect(d.arrows).toBeNull();
    expect(d.rows).toBe(1);
    expect(d.card).toBe(DOCK.maxCard);
    expect(d.view).toBe(d.height);
    const left = d.groups[0]!.x, right = d.width - (d.groups[1]!.x + d.groups[1]!.w);
    expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
  });

  it('takes two card rows when one row does not fit but two do', () => {
    const mid = [{ count: 12, label: 60 }, { count: 12, label: 60 }];
    const d = dockLayout(1280, 720, mid);
    checkDock(d, mid, 'mid');
    expect(d.scroll).toBe(false);
    expect(d.rows).toBe(2);
    expect(new Set(d.cards.map((c) => c.y)).size).toBe(2);
  });

  it('keeps the hero text and the stage clear of the top bar, each other and the dock, the stage over half the height', () => {
    for (const [w, h] of SIZES) {
      const d = dockLayout(w, h, SPECS);
      const { text, stage } = stageLayout(w, h, d.view);
      expect(text.x).toBe(HERO.pad);
      expect(text.w).toBeGreaterThanOrEqual(HERO.minW);
      expect(text.y).toBeGreaterThan(TOP_BAR_H);
      expect(stage.y).toBeGreaterThan(TOP_BAR_H);
      // Centred on the window, so the front boss stands in the middle of the screen.
      expect(stage.x + stage.w / 2).toBe(w / 2);
      expect(stage.x + stage.w).toBeLessThanOrEqual(w);
      expect(stage.y + stage.h).toBeLessThanOrEqual(h - d.view);
      expect(stage.w).toBeGreaterThan(w * 0.5);
      expect(stage.h).toBeGreaterThan(h * 0.6);
    }
  });

  it('puts the previous / next buttons inside the stage at its left and right edges, below its middle', () => {
    for (const [w, h] of SIZES) {
      const { stage } = stageLayout(w, h, dockLayout(w, h, SPECS).view);
      const { prev, next } = chevronLayout(stage);
      expect(prev.x).toBe(stage.x + CHEVRON.inset);
      expect(next.x + next.w).toBe(stage.x + stage.w - CHEVRON.inset);
      for (const b of [prev, next]) {
        expect(Math.abs(b.y + b.h / 2 - (stage.y + stage.h * CHEVRON_AT))).toBeLessThanOrEqual(0.5);
        // Clear of the hero text's buttons, which end about 215 px under the stage's top.
        expect(b.y).toBeGreaterThan(stage.y + 225);
        expect(b.y).toBeGreaterThanOrEqual(stage.y);
        expect(b.y + b.h).toBeLessThanOrEqual(stage.y + stage.h);
      }
      expect(next.x - (prev.x + prev.w)).toBeGreaterThan(stage.w * 0.8);
    }
  });
});

describe('dock scrolling', () => {
  it('scrolls the least that shows a card with a gap round it, and never past the ends', () => {
    // In view: unchanged.
    expect(scrollToShow(100, 1000, 4000, 400, 80)).toBe(100);
    // Off the right: its right edge plus the margin at the viewport's right.
    expect(scrollToShow(100, 1000, 4000, 1200, 80)).toBe(1200 + 80 + DOCK.groupGap - 1000);
    // Off the left: its left edge less the margin at the viewport's left.
    expect(scrollToShow(900, 1000, 4000, 500, 80)).toBe(500 - DOCK.groupGap);
    expect(scrollToShow(900, 1000, 4000, 5, 80)).toBe(0);
    expect(scrollToShow(0, 1000, 4000, 3950, 40)).toBe(3000);
    // Content narrower than the viewport never scrolls.
    expect(scrollToShow(0, 1000, 600, 500, 80)).toBe(0);
  });

  it('shows every card of the real strip once scrolled to it', () => {
    for (const [w, h] of SIZES) {
      const d = dockLayout(w, h, SPECS);
      let s = 0;
      for (const c of d.cards) {
        s = scrollToShow(s, d.viewport.w, d.width, c.x, d.card);
        expect(c.x - s).toBeGreaterThanOrEqual(0);
        expect(c.x + d.card - s).toBeLessThanOrEqual(d.viewport.w);
      }
    }
  });

  it('turns a vertical wheel into a sideways scroll, in px, lines or pages, clamped', () => {
    expect(wheelScroll(100, 1000, 4000, 0, 120)).toBe(220);
    expect(wheelScroll(100, 1000, 4000, 0, -500)).toBe(0);
    expect(wheelScroll(100, 1000, 4000, 30, 5)).toBe(130);
    expect(wheelScroll(100, 1000, 4000, 0, 3, 1)).toBe(100 + 3 * WHEEL.line);
    expect(wheelScroll(100, 1000, 4000, 0, 1, 2)).toBe(100 + 1000 * WHEEL.page);
    expect(wheelScroll(2900, 1000, 4000, 0, 500)).toBe(3000);
  });
});

describe('dock hover intent', () => {
  /** Hand-driven timers: `advance` runs what is due. */
  const fakeTimers = () => {
    let now = 0;
    const due = new Map<number, { at: number; fn: () => void }>();
    let id = 0;
    return {
      timers: {
        set: (fn: () => void, ms: number) => (due.set(++id, { at: now + ms, fn }), id),
        clear: (h: unknown) => void due.delete(h as number),
      },
      advance(ms: number) {
        now += ms;
        for (const [k, t] of [...due]) {
          if (t.at <= now) {
            due.delete(k);
            t.fn();
          }
        }
      },
    };
  };

  it('turns to a card only once the pointer rests on it for HOVER_INTENT_MS', () => {
    const t = fakeTimers(), fired: string[] = [];
    const intent = createHoverIntent((id) => fired.push(id), t.timers);
    intent.enter('zuk', 'jad');
    t.advance(HOVER_INTENT_MS - 1);
    expect(fired).toEqual([]);
    t.advance(1);
    expect(fired).toEqual(['zuk']);
    t.advance(1000);
    expect(fired).toEqual(['zuk']);
  });

  it('fires nothing while sweeping across the dock, only for the card it stops on', () => {
    const t = fakeTimers(), fired: string[] = [];
    const intent = createHoverIntent((id) => fired.push(id), t.timers);
    for (const id of ['a', 'b', 'c', 'd']) {
      intent.enter(id, 'jad');
      t.advance(30);
      intent.leave(id);
    }
    intent.enter('e', 'jad');
    t.advance(HOVER_INTENT_MS);
    expect(fired).toEqual(['e']);
  });

  it('does nothing on the front boss\'s own card, and leaving or cancelling drops a pending turn', () => {
    const t = fakeTimers(), fired: string[] = [];
    const intent = createHoverIntent((id) => fired.push(id), t.timers);
    intent.enter('jad', 'jad');
    t.advance(500);
    intent.enter('zuk', 'jad');
    intent.leave('olm');
    t.advance(40);
    intent.cancel();
    t.advance(500);
    expect(fired).toEqual([]);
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
