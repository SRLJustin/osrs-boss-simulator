// Boss select screen geometry (docs/ux.md 2), pure so it is tested without a DOM: the thumbnail dock along the
// bottom (every group and every boss card on screen at once, never scrolling: groups flow left to right and wrap
// onto further lines, each a label over its square portrait cards in one or two rows, at the biggest card size
// that fits), the hero text at the top left and the stage the front boss of the ring is fitted into (what the
// text, the top bar and the dock leave free), the previous / next buttons at its sides, and the dock's hover intent.

import { TOP_BAR_H } from '../hud/layout';

/** A screen rectangle, CSS px. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Dock spacing (CSS px) and card size range. */
export const DOCK = {
  /** Inner padding of the dock. */
  pad: 10,
  /** Between cards of a group. */
  gap: 6,
  /** Between groups on a line. */
  groupGap: 20,
  /** Between lines of groups. */
  lineGap: 8,
  /** Group label line above its cards. */
  label: 18,
  /** Smallest card; a window too small for it within maxFrac gets a taller dock. */
  minCard: 24,
  maxCard: 96,
  /** Card rows per group: one or two, whichever gives the bigger cards. */
  maxRows: 2,
  /** Most of the window's height the dock takes. */
  maxFrac: 0.4,
} as const;

/** Hero text column: left padding and width range (a share of the window). */
export const HERO = { pad: 28, minW: 280, maxW: 440, frac: 0.3 } as const;

/** One group's place in the dock: its label at (x, y), cards below it in `cols` columns. */
export interface DockGroup {
  readonly x: number;
  readonly y: number;
  readonly cols: number;
  /** The group's width: its cards, or its label when that is wider. */
  readonly w: number;
}

export interface DockLayout {
  /** Card side, CSS px. */
  readonly card: number;
  /** Card rows per group. */
  readonly rows: number;
  /** Lines of groups. */
  readonly lines: number;
  /** Height the dock takes on screen. */
  readonly view: number;
  readonly groups: readonly DockGroup[];
  /** Every card's top left, groups in order. */
  readonly cards: readonly { readonly x: number; readonly y: number }[];
}

/** A dock group: how many cards, and its label's width (CSS px; the group is at least that wide). */
export interface DockGroupSpec {
  readonly count: number;
  readonly label: number;
}

/**
 * The dock at one card size and row count in a window `width` wide: groups left to right, wrapping onto a new
 * line when the next does not fit, every line centred; cards row by row inside each group. `fits` is false when
 * a single group is wider than the window.
 */
function flow(specs: readonly DockGroupSpec[], c: number, rows: number, width: number): DockLayout & { fits: boolean } {
  const step = c + DOCK.gap, room = width - 2 * DOCK.pad;
  const sized = specs.map(({ count, label }) => {
    const cols = Math.max(1, Math.ceil(count / rows));
    return { count, cols, w: Math.max(label, cols * step - DOCK.gap), used: Math.ceil(count / cols) };
  });
  const lines: { from: number; to: number; w: number; used: number }[] = [];
  for (const [i, g] of sized.entries()) {
    const line = lines[lines.length - 1];
    if (line && line.w + DOCK.groupGap + g.w <= room) {
      line.to = i + 1;
      line.w += DOCK.groupGap + g.w;
      line.used = Math.max(line.used, g.used);
    } else lines.push({ from: i, to: i + 1, w: g.w, used: g.used });
  }
  const groups: DockGroup[] = [];
  const cards: { x: number; y: number }[] = [];
  let y = DOCK.pad;
  for (const line of lines) {
    let x = Math.max(DOCK.pad, Math.floor((width - line.w) / 2));
    for (const g of sized.slice(line.from, line.to)) {
      groups.push({ x, y, cols: g.cols, w: g.w });
      for (let k = 0; k < g.count; k++) cards.push({ x: x + (k % g.cols) * step, y: y + DOCK.label + Math.floor(k / g.cols) * step });
      x += g.w + DOCK.groupGap;
    }
    y += DOCK.label + line.used * step - DOCK.gap + DOCK.lineGap;
  }
  return { card: c, rows, lines: lines.length, view: y - DOCK.lineGap + DOCK.pad, groups, cards, fits: sized.every((g) => g.w <= room) };
}

/**
 * The dock for a window (CSS px) and its groups: every card on screen, at the biggest card (one or two card rows
 * per group) whose lines fit the width and maxFrac of the height. A window too small for minCard cards gets
 * them anyway, in two rows, and a dock as tall as they need.
 */
export function dockLayout(width: number, height: number, groups: readonly DockGroupSpec[]): DockLayout {
  const cap = Math.floor(height * DOCK.maxFrac);
  let best: DockLayout | null = null;
  for (let rows = 1; rows <= DOCK.maxRows; rows++) {
    for (let c = DOCK.maxCard; c >= DOCK.minCard; c -= 2) {
      const d = flow(groups, c, rows, width);
      if (!d.fits || d.view > cap) continue;
      if (!best || d.card > best.card) best = d;
      break;
    }
  }
  return best ?? flow(groups, DOCK.minCard, DOCK.maxRows, width);
}

/** A group label's width where it cannot be measured (10 px capitals, .2em letter spacing): a generous estimate. */
export const estimateLabel = (text: string): number => Math.ceil(text.length * 8.6);


/**
 * Hero text column and the stage: the stage spans the window below the top bar and above the dock, so the front
 * boss stands on the window's centre line; the text lies over its top left corner.
 */
export function stageLayout(width: number, height: number, dockView: number): { text: Box; stage: Box } {
  const top = TOP_BAR_H + 12;
  const textW = Math.round(Math.min(HERO.maxW, Math.max(HERO.minW, width * HERO.frac)));
  const bottom = height - dockView - 8;
  const text: Box = { x: HERO.pad, y: top + 16, w: textW, h: Math.max(1, bottom - top - 16) };
  return { text, stage: { x: HERO.pad, y: top, w: Math.max(1, width - 2 * HERO.pad), h: Math.max(1, bottom - top) } };
}

/** The previous / next buttons: their size and inset from the stage's sides (CSS px). */
export const CHEVRON = { w: 40, h: 64, inset: 8 } as const;

/** How far down the stage the previous / next buttons sit: below its middle, clear of the hero text's buttons. */
export const CHEVRON_AT = 0.68;

/** The previous / next buttons at the stage's left and right edges, CHEVRON_AT down it. */
export function chevronLayout(stage: Box): { prev: Box; next: Box } {
  const y = Math.round(stage.y + stage.h * CHEVRON_AT - CHEVRON.h / 2);
  return {
    prev: { x: stage.x + CHEVRON.inset, y, w: CHEVRON.w, h: CHEVRON.h },
    next: { x: stage.x + stage.w - CHEVRON.inset - CHEVRON.w, y, w: CHEVRON.w, h: CHEVRON.h },
  };
}

/** How long the pointer rests on a card before the ring turns to it, ms. */
export const HOVER_INTENT_MS = 100;

/** Timer functions (setTimeout / clearTimeout; injected by tests). */
export interface IntentTimers {
  set(fn: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

/** Hover intent over the dock: a card fires once the pointer has rested on it for HOVER_INTENT_MS. */
export interface HoverIntent {
  /** The pointer entered a card; `current` is the front boss (resting on it fires nothing). */
  enter(id: string, current: string): void;
  /** The pointer left a card (cancels its pending intent only). */
  leave(id: string): void;
  cancel(): void;
}

/** Sweeping across the dock fires nothing on the way: only the card the pointer rests on. */
export function createHoverIntent(fire: (id: string) => void, timers: IntentTimers, delay = HOVER_INTENT_MS): HoverIntent {
  let pending: { id: string; handle: unknown } | null = null;
  const cancel = (): void => {
    if (pending) timers.clear(pending.handle);
    pending = null;
  };
  return {
    enter(id, current) {
      cancel();
      if (id === current) return;
      const p = { id, handle: null as unknown };
      p.handle = timers.set(() => {
        if (pending === p) pending = null;
        fire(id);
      }, delay);
      pending = p;
    },
    leave(id) {
      if (pending?.id === id) cancel();
    },
    cancel,
  };
}

