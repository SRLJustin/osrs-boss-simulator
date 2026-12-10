// The boss select screen (docs/ux.md 2): the DOM over the ring of bosses - hero text at the top left (kicker,
// name, detail, Set up fight and Quick start), previous / next buttons at the stage's sides, and the dock of
// portrait cards along the bottom grouped under the group names. The ring itself is the app's; the dock and the
// hero follow its front boss (setFront). Geometry comes from bossSelectLayout.ts; the front boss is kept in
// localStorage. Resting the pointer on a card for HOVER_INTENT_MS turns the ring to it; a click sets up its fight.

import { h } from './dom';
import {
  HOVER_INTENT_MS, chevronLayout, createHoverIntent, dockLayout, estimateLabel, stageLayout, type Box,
} from './bossSelectLayout';

export { HOVER_INTENT_MS };

/** One selectable boss. */
export interface SelectEntry {
  readonly id: string;
  readonly name: string;
  /** Muted line under the name (subtitle, combat level). */
  readonly detail: string;
  /** An encounter tagged Unfinished: its card says so. */
  readonly unfinished?: boolean;
}

export interface SelectGroupView {
  readonly name: string;
  readonly entries: readonly SelectEntry[];
}

export interface BossSelectHandlers {
  /** Turn the ring to a boss (a card hovered or clicked). */
  focus(id: string): void;
  setup(id: string): void;
  quick(id: string): void;
  /** Previous / next boss (the stage's side buttons). */
  step(delta: -1 | 1): void;
}

export interface BossSelect {
  readonly el: HTMLElement;
  /** The front boss. */
  readonly selected: string;
  /** The ring's front boss changed: mark its card, cross-fade the hero text, remember it. */
  setFront(id: string): void;
  /** Place the hero, side buttons and dock for a window (CSS px); returns the stage the front boss is fitted into. */
  layout(width: number, height: number): Box;
  /** A boss's portrait (drawn once at boot); cards without one stay dark. */
  setPortrait(id: string, image: HTMLCanvasElement): void;
  show(on: boolean): void;
}

/** localStorage key of the front boss. */
export const SELECTED_KEY = 'sim.bossSelect';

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

/** `start` (stage embed): begin on that boss (else the first) and keep nothing in localStorage. */
export function createBossSelect(groups: readonly SelectGroupView[], handlers: BossSelectHandlers, start?: string | null): BossSelect {
  const entries = groups.flatMap((g) => g.entries.map((e) => ({ ...e, group: g.name })));
  const ids = entries.map((e) => e.id);
  const remember = start === undefined;
  let current = savedBoss(ids, () => (remember ? localStorage.getItem(SELECTED_KEY) : start));
  const intent = createHoverIntent((id) => handlers.focus(id), { set: (fn, ms) => setTimeout(fn, ms), clear: (t) => clearTimeout(t as ReturnType<typeof setTimeout>) });

  // Hero: two stacked text layers cross-fade; the buttons stay put.
  const layer = (): { el: HTMLElement; kicker: HTMLElement; name: HTMLElement; detail: HTMLElement } => {
    const kicker = h('div', { class: 'kicker' }), name = h('h1', { class: 'name' }), detail = h('div', { class: 'detail' });
    return { el: h('div', { class: 'text' }, kicker, name, detail), kicker, name, detail };
  };
  const texts = [layer(), layer()];
  let shown = 0;
  const setup = h('button', { class: 'primary big', text: 'Set up fight', title: 'Pick gear and options (Enter)', onclick: () => handlers.setup(current) });
  const quick = h('button', { class: 'big', text: 'Quick start', title: 'Start at once with the last setup', onclick: () => handlers.quick(current) });
  const hero = h('div', { class: 'rl-sel-hero' }, h('div', { class: 'texts' }, texts[0]!.el, texts[1]!.el), h('div', { class: 'actions' }, setup, quick));

  const prev = h('button', { class: 'rl-sel-chev prev', title: 'Previous boss (Left)', 'aria-label': 'Previous boss', onclick: () => handlers.step(-1) });
  const next = h('button', { class: 'rl-sel-chev next', title: 'Next boss (Right)', 'aria-label': 'Next boss', onclick: () => handlers.step(1) });

  // Dock: a label per group, a portrait card per boss.
  const labels = groups.map((g) => h('div', { class: 'rl-sel-group', text: g.name }));
  const cards = entries.map((e) =>
    h('button', {
      class: e.unfinished ? 'rl-sel-card unfinished' : 'rl-sel-card', title: e.unfinished ? `${e.name} (unfinished)` : e.name,
      'aria-label': `${e.name}: set up fight`,
      onpointerenter: () => intent.enter(e.id, current),
      onpointerleave: () => intent.leave(e.id),
      onclick: () => {
        intent.cancel();
        handlers.focus(e.id);
        handlers.setup(e.id);
      },
    }),
  );
  const inner = h('div', { class: 'inner' }, ...labels, ...cards);
  const dock = h('div', { class: 'rl-sel-dock', onpointerleave: () => intent.cancel() }, inner);
  // The root lets clicks on the stage through to the game canvas (inline beats the "#ui > *" rule).
  const el = h('div', { class: 'rl-sel', style: 'pointer-events:none' }, hero, prev, next, dock);

  const paint = (id: string, fade: boolean): void => {
    const i = ids.indexOf(id);
    const e = entries[i];
    if (!e) return;
    const t = texts[fade ? 1 - shown : shown]!;
    t.kicker.textContent = e.group;
    t.name.textContent = e.name;
    t.detail.textContent = e.detail;
    if (fade) shown = 1 - shown;
    texts.forEach((x, k) => x.el.classList.toggle('on', k === shown));
    cards.forEach((c, k) => {
      c.classList.toggle('on', k === i);
      c.setAttribute('aria-current', k === i ? 'true' : 'false');
    });
  };
  paint(current, false);

  return {
    el,
    get selected() {
      return current;
    },
    setFront(id) {
      if (id === current || !ids.includes(id)) return;
      current = id;
      try {
        if (remember) localStorage.setItem(SELECTED_KEY, id);
      } catch {
        // Not kept: fine.
      }
      paint(id, true);
      cards[ids.indexOf(id)]?.scrollIntoView?.({ block: 'nearest' });
    },
    layout(width, height) {
      // Label widths as drawn (0 while hidden: the estimate).
      const specs = groups.map((g, i) => ({ count: g.entries.length, label: labels[i]!.scrollWidth || estimateLabel(g.name) }));
      const d = dockLayout(width, height, specs);
      dock.style.height = `${d.view}px`;
      dock.style.overflowY = d.scroll ? 'auto' : 'hidden';
      inner.style.height = `${d.height}px`;
      d.groups.forEach((g, i) => Object.assign(labels[i]!.style, { left: `${g.x}px`, top: `${g.y}px` }));
      d.cards.forEach((c, i) => Object.assign(cards[i]!.style, { left: `${c.x}px`, top: `${c.y}px`, width: `${d.card}px`, height: `${d.card}px` }));
      const { text: box, stage } = stageLayout(width, height, d.view);
      Object.assign(hero.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px` });
      const ch = chevronLayout(stage);
      for (const [b, r] of [[prev, ch.prev], [next, ch.next]] as const) {
        Object.assign(b.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
      }
      return stage;
    },
    setPortrait(id, image) {
      const card = cards[ids.indexOf(id)];
      if (!card) return;
      image.className = 'portrait';
      card.replaceChildren(image);
    },
    show(on) {
      el.style.display = on ? '' : 'none';
      if (!on) intent.cancel();
    },
  };
}
