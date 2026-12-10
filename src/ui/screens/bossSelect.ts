// The boss select screen (docs/ux.md 2): hero text over the stage (kicker, name, detail, Set up fight and
// Quick start) and the thumbnail dock of portrait cards. The 3D boss on the stage is the app's; this is the DOM
// over it. Geometry comes from bossSelectLayout.ts; the selected boss is kept in localStorage. Hovering a card
// selects it after HOVER_INTENT_MS (sweeping across the dock selects nothing on the way); a click sets up its fight.

import { h } from './dom';
import { dockLayout, estimateLabel, neighbour, stageLayout, type Box, type DockLayout } from './bossSelectLayout';

/** One selectable boss. */
export interface SelectEntry {
  readonly id: string;
  readonly name: string;
  /** Muted line under the name (subtitle, combat level). */
  readonly detail: string;
}

export interface SelectGroupView {
  readonly name: string;
  readonly entries: readonly SelectEntry[];
}

export interface BossSelectHandlers {
  /** A boss was selected (hover, click, arrow key or the page hook): show it on the stage. */
  select(id: string): void;
  setup(id: string): void;
  quick(id: string): void;
  /** The pointer entered (true) or left (false) the dock. */
  hoverDock?(on: boolean): void;
}

export interface BossSelect {
  readonly el: HTMLElement;
  readonly selected: string;
  /** Select a boss as a hover or an arrow key does (ignored for an unknown id). */
  choose(id: string): void;
  /** Arrow keys and Enter. */
  key(k: 'left' | 'right' | 'up' | 'down' | 'enter'): void;
  /** Place the dock and text for a window (CSS px); returns the stage the boss is fitted into. */
  layout(width: number, height: number): Box;
  /** A boss's portrait (drawn once at boot); cards without one stay dark. */
  setPortrait(id: string, image: HTMLCanvasElement): void;
  /** The hero text: which boss it names (the one on the stage) and its opacity (the stage's fade). */
  hero(id: string, opacity: number): void;
  show(on: boolean): void;
}

/** localStorage key of the selected boss. */
export const SELECTED_KEY = 'sim.bossSelect';
/** How long the pointer rests on a card before it is selected, ms. */
export const HOVER_INTENT_MS = 100;

/** The saved boss when it is still selectable, else the first. */
export function savedBoss(ids: readonly string[], read: () => string | null): string {
  let v: string | null = null;
  try {
    v = read();
  } catch {
    // Storage blocked: the default.
  }
  return v && ids.includes(v) ? v : ids[0] ?? '';
}

export function createBossSelect(groups: readonly SelectGroupView[], handlers: BossSelectHandlers): BossSelect {
  const entries = groups.flatMap((g, gi) => g.entries.map((e) => ({ ...e, group: g.name, gi })));
  const ids = entries.map((e) => e.id);
  let current = savedBoss(ids, () => localStorage.getItem(SELECTED_KEY));
  let heroId = '', heroOpacity = '';
  let dock: DockLayout | null = null;
  let intent: { id: string; timer: ReturnType<typeof setTimeout> } | null = null;

  const kicker = h('div', { class: 'kicker' });
  const name = h('h1', { class: 'name' });
  const detail = h('div', { class: 'detail' });
  const text = h('div', { class: 'text' }, kicker, name, detail);
  const setup = h('button', { class: 'primary big', text: 'Set up fight', title: 'Pick gear and options (Enter)', onclick: () => handlers.setup(current) });
  const quick = h('button', { class: 'big', text: 'Quick start', title: 'Start at once with the last setup', onclick: () => handlers.quick(current) });
  const heroEl = h('div', { class: 'rl-sel-hero' }, text, h('div', { class: 'actions' }, setup, quick));

  const cancelIntent = (): void => {
    if (intent) clearTimeout(intent.timer);
    intent = null;
  };
  const labels = groups.map((g) => h('div', { class: 'rl-sel-group', text: g.name }));
  const cards = entries.map((e) =>
    h('button', {
      class: 'rl-sel-card', title: e.name, 'aria-label': `${e.name}: set up fight`,
      onpointerenter: () => {
        cancelIntent();
        if (e.id !== current) intent = { id: e.id, timer: setTimeout(() => ((intent = null), choose(e.id)), HOVER_INTENT_MS) };
      },
      onpointerleave: () => {
        if (intent?.id === e.id) cancelIntent();
      },
      onclick: () => {
        cancelIntent();
        choose(e.id);
        handlers.setup(e.id);
      },
    }),
  );
  const inner = h('div', { class: 'inner' }, ...labels, ...cards);
  const dockEl = h('div', {
    class: 'rl-sel-dock', onpointerenter: () => handlers.hoverDock?.(true),
    onpointerleave: () => {
      cancelIntent();
      handlers.hoverDock?.(false);
    },
  }, inner);
  // The root lets the stage's drags through to the game canvas (inline beats the "#ui > *" rule).
  const el = h('div', { class: 'rl-sel', style: 'pointer-events:none' }, heroEl, dockEl);

  const paintHero = (id: string): void => {
    const e = entries[ids.indexOf(id)];
    if (!e || id === heroId) return;
    heroId = id;
    kicker.textContent = e.group;
    name.textContent = e.name;
    detail.textContent = e.detail;
  };
  const paintCards = (): void => {
    const i = ids.indexOf(current);
    cards.forEach((c, k) => {
      c.classList.toggle('on', k === i);
      c.setAttribute('aria-pressed', k === i ? 'true' : 'false');
    });
  };

  function choose(id: string): void {
    if (!ids.includes(id)) return;
    current = id;
    try {
      localStorage.setItem(SELECTED_KEY, id);
    } catch {
      // Not kept: fine.
    }
    paintCards();
    cards[ids.indexOf(id)]?.scrollIntoView?.({ block: 'nearest' });
    handlers.select(id);
  }
  paintHero(current);
  paintCards();

  return {
    el,
    get selected() {
      return current;
    },
    choose,
    key(k) {
      if (k === 'enter') return handlers.setup(current);
      if (!dock) return;
      choose(ids[neighbour(dock, ids.indexOf(current), k)]!);
    },
    layout(width, height) {
      // Label widths as drawn (0 while hidden: the estimate).
      const specs = groups.map((g, i) => ({ count: g.entries.length, label: labels[i]!.scrollWidth || estimateLabel(g.name) }));
      dock = dockLayout(width, height, specs);
      const d = dock;
      dockEl.style.height = `${d.view}px`;
      dockEl.style.overflowY = d.scroll ? 'auto' : 'hidden';
      inner.style.height = `${d.height}px`;
      d.groups.forEach((g, i) => Object.assign(labels[i]!.style, { left: `${g.x}px`, top: `${g.y}px` }));
      d.cards.forEach((c, i) => Object.assign(cards[i]!.style, { left: `${c.x}px`, top: `${c.y}px`, width: `${d.card}px`, height: `${d.card}px` }));
      const { text: box, stage } = stageLayout(width, height, d.view);
      Object.assign(heroEl.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px` });
      return stage;
    },
    setPortrait(id, image) {
      const card = cards[ids.indexOf(id)];
      if (!card) return;
      image.className = 'portrait';
      card.replaceChildren(image);
    },
    hero(id, opacity) {
      paintHero(id);
      const o = opacity.toFixed(3);
      if (o !== heroOpacity) text.style.opacity = heroOpacity = o;
    },
    show(on) {
      el.style.display = on ? '' : 'none';
      if (!on) cancelIntent();
    },
  };
}
