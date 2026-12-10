// Boss select screen geometry (docs/ux.md 2), pure so it is tested without a DOM: the thumbnail dock along the
// bottom (one strip of groups side by side, each a label over its square portrait cards in one or two rows; when
// the strip is wider than the window it scrolls sideways between two edge arrows), the hero text at the top left
// and the stage the front boss of the ring is fitted into (what the text, the top bar and the dock leave free),
// the previous / next buttons at its sides, and the dock's hover intent.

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
  /** Between groups. */
  groupGap: 20,
  /** Group label line above its cards. */
  label: 18,
  minCard: 48,
  maxCard: 96,
  /** Card rows per group: one, or two when one row does not fit. */
  maxRows: 2,
  /** Most of the window's height the dock takes. */
  maxFrac: 0.3,
  /** Height kept under the cards for the scrollbar when the strip scrolls. */
  bar: 10,
  /** Width of each edge arrow when the strip scrolls. */
  arrow: 28,
} as const;

/** Hero text column: left padding and width range (a share of the window). */
export const HERO = { pad: 28, minW: 280, maxW: 440, frac: 0.3 } as const;

/** One group's place in the strip (content coordinates): its label at (x, y), cards below it in `cols` columns. */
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
  /** Height of the strip's content (labels and cards). */
  readonly height: number;
  /** Width of the strip's content. */
  readonly width: number;
  /** Height the dock takes on screen (content, plus the scrollbar when it scrolls). */
  readonly view: number;
  /** The strip is wider than its viewport: it scrolls sideways (scrollbar and edge arrows shown). */
  readonly scroll: boolean;
  /** The strip's viewport across the dock (dock coordinates): between the edge arrows when it scrolls. */
  readonly viewport: { readonly x: number; readonly w: number };
  /** The edge arrows (dock coordinates), only when it scrolls. */
  readonly arrows: { readonly prev: Box; readonly next: Box } | null;
  readonly groups: readonly DockGroup[];
  /** Every card's top left, groups in order (content coordinates). */
  readonly cards: readonly { readonly x: number; readonly y: number }[];
}

/** A dock group: how many cards, and its label's width (CSS px; the group is at least that wide). */
export interface DockGroupSpec {
  readonly count: number;
  readonly label: number;
}

/** The strip at one card size and row count: groups left to right, cards row by row inside each. */
function strip(specs: readonly DockGroupSpec[], c: number, rows: number): Pick<DockLayout, 'card' | 'rows' | 'height' | 'width' | 'groups' | 'cards'> {
  const step = c + DOCK.gap;
  const groups: DockGroup[] = [];
  const cards: { x: number; y: number }[] = [];
  let x = DOCK.pad;
  for (const { count, label } of specs) {
    const cols = Math.max(1, Math.ceil(count / rows));
    const w = Math.max(label, cols * step - DOCK.gap);
    groups.push({ x, y: DOCK.pad, cols, w });
    for (let k = 0; k < count; k++) cards.push({ x: x + (k % cols) * step, y: DOCK.pad + DOCK.label + Math.floor(k / cols) * step });
    x += w + DOCK.groupGap;
  }
  const used = Math.min(rows, Math.max(1, ...specs.map((s) => s.count)));
  return { card: c, rows, height: DOCK.pad * 2 + DOCK.label + used * step - DOCK.gap, width: x - DOCK.groupGap + DOCK.pad, groups, cards };
}

/** Largest even card side for `rows` rows in `room` px of dock height (labels and padding taken off), capped. */
const cardFor = (room: number, rows: number): number => {
  const c = Math.floor((room - 2 * DOCK.pad - DOCK.label - (rows - 1) * DOCK.gap) / rows);
  return Math.min(DOCK.maxCard, c - (c % 2));
};

/**
 * The dock for a window (CSS px) and its groups, at most maxFrac of the height: the biggest cards whose strip fits
 * the width (one card row per group, else two), centred; when none fits, a sideways-scrolling strip between two
 * edge arrows at the biggest card that leaves room for the scrollbar, in two rows (one if two would go under
 * minCard).
 */
export function dockLayout(width: number, height: number, groups: readonly DockGroupSpec[]): DockLayout {
  const cap = Math.floor(height * DOCK.maxFrac);
  let best: ReturnType<typeof strip> | null = null;
  for (let rows = 1; rows <= DOCK.maxRows; rows++) {
    const c = cardFor(cap, rows);
    if (c < DOCK.minCard) continue;
    const d = strip(groups, c, rows);
    if (d.width <= width && (!best || d.card > best.card)) best = d;
  }
  if (best) {
    const dx = Math.floor((width - best.width) / 2);
    return {
      ...best, view: best.height, scroll: false, viewport: { x: 0, w: width }, arrows: null,
      groups: best.groups.map((g) => ({ ...g, x: g.x + dx })), cards: best.cards.map((p) => ({ x: p.x + dx, y: p.y })), width,
    };
  }
  const rows = cardFor(cap - DOCK.bar, DOCK.maxRows) >= DOCK.minCard ? DOCK.maxRows : 1;
  const d = strip(groups, Math.max(DOCK.minCard, cardFor(cap - DOCK.bar, rows)), rows);
  const view = d.height + DOCK.bar;
  const ay = DOCK.pad + DOCK.label, ah = d.height - ay - DOCK.pad;
  return {
    ...d, view, scroll: true, viewport: { x: DOCK.arrow, w: Math.max(1, width - 2 * DOCK.arrow) },
    arrows: { prev: { x: 4, y: ay, w: DOCK.arrow - 8, h: ah }, next: { x: width - DOCK.arrow + 4, y: ay, w: DOCK.arrow - 8, h: ah } },
  };
}

/** Scroll position (CSS px) that shows content [x, x + w) in a viewport `view` wide, `margin` clear, moving least. */
export function scrollToShow(scroll: number, view: number, content: number, x: number, w: number, margin = DOCK.groupGap): number {
  let s = scroll;
  if (x + w + margin > s + view) s = x + w + margin - view;
  if (x - margin < s) s = x - margin;
  return Math.max(0, Math.min(Math.max(0, content - view), s));
}

/** Pixels per wheel line (WheelEvent deltaMode 1) and per page (deltaMode 2, a share of the viewport). */
export const WHEEL = { line: 40, page: 0.8 } as const;

/**
 * The strip's scroll after a wheel event: the larger of the two deltas (a vertical wheel scrolls it sideways),
 * in px, lines or pages, clamped to the content.
 */
export function wheelScroll(scroll: number, view: number, content: number, dx: number, dy: number, mode = 0): number {
  const d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
  const px = mode === 1 ? d * WHEEL.line : mode === 2 ? d * view * WHEEL.page : d;
  return Math.max(0, Math.min(Math.max(0, content - view), scroll + px));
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

