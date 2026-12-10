import { describe, expect, it } from 'vitest';
import { TOP_BAR_H } from '../hud/layout';
import { savedBoss } from './bossSelect';
import {
  CHEVRON, CHEVRON_AT, DOCK, HERO, HOVER_INTENT_MS, chevronLayout, createHoverIntent, dockLayout, estimateLabel, stageLayout, type DockLayout,
} from './bossSelectLayout';

/** Today's dock: the LOBBY_GROUPS names and sizes (src/app/lobby.ts; lobby.test.ts checks they match). */
const GROUPS = [
  ['Theatre of Blood', 2], ['Chambers of Xeric', 1], ['Tombs of Amascut', 2], ['The Fractured Archive', 6], ['Desert Treasure II', 4],
  ['Inferno and Fight Caves', 2], ['Fortis Colosseum', 2], ['Slayer bosses', 3], ['God Wars Dungeon', 2], ['Bosses', 14],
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
  it('fits two rows of groups with cards of 52 px or more without scrolling at 1280x720, the big group folded', () => {
    const d = dockLayout(1280, 720, SPECS);
    checkDock(d, 1280, '1280x720');
    expect(d.scroll).toBe(false);
    expect(d.view).toBe(d.height);
    expect(d.height).toBeLessThanOrEqual(720 * DOCK.maxFrac);
    expect(new Set(d.groups.map((g) => g.y)).size).toBe(2);
    expect(d.card).toBeGreaterThanOrEqual(52);
    const big = SPECS.findIndex((s) => s.count === 14);
    expect(d.groups[big]!.cols).toBe(7);
  });

  it('folds a big group only when that gives bigger cards', () => {
    const one = dockLayout(1920, 1080, [{ count: 14, label: estimateLabel('Bosses') }]);
    expect(one.groups[0]!.cols).toBe(14);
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

  it('stays usable 1000 px wide: more rows, cards at least the minimum, the big group in at most two card rows, no scrolling', () => {
    const d = dockLayout(1000, 720, SPECS);
    checkDock(d, 1000, '1000x720');
    expect(d.card).toBeGreaterThanOrEqual(DOCK.minCard);
    expect(new Set(d.groups.map((g) => g.y)).size).toBeGreaterThanOrEqual(2);
    expect(d.view).toBeLessThanOrEqual(Math.floor(720 * DOCK.maxFrac));
    expect(d.scroll).toBe(false);
    const big = SPECS.findIndex((s) => s.count === 14);
    expect(d.groups[big]!.cols).toBeGreaterThanOrEqual(7);
  });

  it('lets a group wider than the window wrap inside itself', () => {
    const d = dockLayout(560, 900, [{ count: 14, label: estimateLabel('Bosses') }]);
    expect(d.groups[0]!.cols).toBeLessThan(14);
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
      // Centred on the window, so the front boss stands in the middle of the screen.
      expect(stage.x + stage.w / 2).toBe(w / 2);
      expect(stage.x + stage.w).toBeLessThanOrEqual(w);
      expect(stage.y + stage.h).toBeLessThanOrEqual(h - d.view);
      expect(stage.w).toBeGreaterThan(w * 0.5);
      expect(stage.h).toBeGreaterThan(h * 0.45);
    }
  });

  it('puts the previous / next buttons inside the stage at its left and right edges, below its middle', () => {
    for (const [w, h] of [[1000, 720], [1280, 720], [1600, 900], [1920, 1080]] as const) {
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
