// Boss select screen geometry (docs/ux.md 2), pure so it is tested without a DOM: the thumbnail dock along the
// bottom (groups of square portrait cards, flowing left to right and wrapping), the hero text at the top left and
// the stage the front boss of the ring is fitted into (what the text, the top bar and the dock leave free), the
// previous / next buttons at its sides, and the dock's hover intent.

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
  pad: 12,
  /** Between cards of a group. */
  gap: 6,
  /** Between groups on a row. */
  groupGap: 20,
  /** Group label line above its cards. */
  label: 18,
  /** Between rows of groups. */
  rowGap: 10,
  minCard: 48,
  maxCard: 112,
  /** A group of more cards than this may fold into two card rows when that gives bigger cards. */
  foldMin: 8,
  /** Most of the window's height the dock may take before it scrolls. */
  maxFrac: 0.34,
} as const;

/** Hero text column: left padding and width range (a share of the window). */
export const HERO = { pad: 28, minW: 280, maxW: 440, frac: 0.3 } as const;

/** One group's place in the dock: its label at (x, y), cards below it in `cols` columns. */
export interface DockGroup {
  readonly x: number;
  readonly y: number;
  readonly cols: number;
}

export interface DockLayout {
  /** Card side, CSS px. */
  readonly card: number;
  /** Height of all the dock's content. */
  readonly height: number;
  /** Height the dock takes on screen (content, or the cap when it scrolls). */
  readonly view: number;
  readonly scroll: boolean;
  readonly groups: readonly DockGroup[];
  /** Every card's top left, groups in order (content coordinates). */
  readonly cards: readonly { readonly x: number; readonly y: number }[];
}

/** A dock group: how many cards, and its label's width (CSS px; the group is at least that wide). */
export interface DockGroupSpec {
  readonly count: number;
  readonly label: number;
}

/**
 * The dock at one card size: groups wrap as whole units onto rows, each row centred. `fold`: groups of more than
 * DOCK.foldMin cards take two card rows.
 */
function place(width: number, specs: readonly DockGroupSpec[], c: number, fold = false): Omit<DockLayout, 'view' | 'scroll'> {
  const inner = Math.max(c, width - 2 * DOCK.pad);
  const step = c + DOCK.gap;
  const counts = specs.map((s) => s.count);
  const shapes = specs.map(({ count: n, label }) => {
    const most = fold && n > DOCK.foldMin ? Math.ceil(n / 2) : n;
    const cols = Math.max(1, Math.min(most, Math.floor((inner + DOCK.gap) / step)));
    const rows = Math.ceil(n / cols);
    return { n, cols, w: Math.min(inner, Math.max(label, cols * step - DOCK.gap)), h: DOCK.label + rows * step - DOCK.gap };
  });
  const rows: number[][] = [];
  let used = Infinity;
  shapes.forEach((s, i) => {
    if (used + DOCK.groupGap + s.w > inner) {
      rows.push([i]);
      used = s.w;
    } else {
      rows[rows.length - 1]!.push(i);
      used += DOCK.groupGap + s.w;
    }
  });
  const groups: DockGroup[] = new Array(counts.length);
  const cards: { x: number; y: number }[] = [];
  let y = DOCK.pad;
  for (const row of rows) {
    const w = row.reduce((a, i) => a + shapes[i]!.w, 0) + (row.length - 1) * DOCK.groupGap;
    let x = DOCK.pad + Math.max(0, (inner - w) / 2);
    for (const i of row) {
      groups[i] = { x: Math.round(x), y, cols: shapes[i]!.cols };
      x += shapes[i]!.w + DOCK.groupGap;
    }
    y += Math.max(...row.map((i) => shapes[i]!.h)) + DOCK.rowGap;
  }
  counts.forEach((n, i) => {
    const g = groups[i]!;
    for (let k = 0; k < n; k++) cards.push({ x: g.x + (k % g.cols) * step, y: g.y + DOCK.label + Math.floor(k / g.cols) * step });
  });
  return { card: c, height: y - DOCK.rowGap + DOCK.pad, groups, cards };
}

/** A group label's width where it cannot be measured (10 px capitals, .2em letter spacing): a generous estimate. */
export const estimateLabel = (text: string): number => Math.ceil(text.length * 8.6);

/**
 * The dock for a window (CSS px) and its groups: the largest card in DOCK's range whose dock fits in maxFrac of
 * the height, big groups unfolded before folded; when even the smallest does not, the smallest, scrolling.
 */
export function dockLayout(width: number, height: number, groups: readonly DockGroupSpec[]): DockLayout {
  const cap = Math.floor(height * DOCK.maxFrac);
  for (let c = DOCK.maxCard; c >= DOCK.minCard; c -= 2) {
    for (const fold of [false, true]) {
      const d = place(width, groups, c, fold);
      if (d.height <= cap) return { ...d, view: d.height, scroll: false };
    }
  }
  const d = place(width, groups, DOCK.minCard);
  return { ...d, view: cap, scroll: true };
}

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

