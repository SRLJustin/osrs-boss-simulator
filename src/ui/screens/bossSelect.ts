// The boss select screen (docs/ux.md 2): the DOM over the ring of bosses - the index rail on the left (group
// headings, a row per boss, the front one marked) and the caption under the front boss (kicker, name, detail, Set
// up fight and Quick start, the position cue between previous / next buttons). The ring itself is the app's.
// Geometry comes from bossSelectLayout.ts; the front boss is kept in localStorage. Resting the pointer on a row
// for HOVER_INTENT_MS turns the ring to it (sweeping down the rail turns nothing on the way); a click sets up its fight.

import { h } from './dom';
import { railLayout, stageLayout, type Box } from './bossSelectLayout';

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
  /** Turn the ring to a boss (a row hovered or clicked). */
  focus(id: string): void;
  setup(id: string): void;
  quick(id: string): void;
  /** Previous / next boss (the caption's chevrons). */
  step(delta: -1 | 1): void;
}

export interface BossSelect {
  readonly el: HTMLElement;
  /** The front boss. */
  readonly selected: string;
  /** The ring's front boss changed: mark its row, cross-fade the caption, remember it. */
  setFront(id: string): void;
  /** Place the rail and caption for a window (CSS px); returns the stage the front boss is fitted into. */
  layout(width: number, height: number): Box;
  show(on: boolean): void;
}

/** localStorage key of the front boss. */
export const SELECTED_KEY = 'sim.bossSelect';
/** How long the pointer rests on a row before the ring turns to it, ms. */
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
  const entries = groups.flatMap((g) => g.entries.map((e) => ({ ...e, group: g.name })));
  const ids = entries.map((e) => e.id);
  let current = savedBoss(ids, () => localStorage.getItem(SELECTED_KEY));
  let intent: { id: string; timer: ReturnType<typeof setTimeout> } | null = null;
  const cancelIntent = (): void => {
    if (intent) clearTimeout(intent.timer);
    intent = null;
  };

  // Index rail: a heading per group, then a row per boss.
  const rows = new Map<string, HTMLElement>();
  const blocks = groups.map((g) =>
    h('div', { class: 'rl-sel-group' },
      h('div', { class: 'head', text: g.name, title: g.name }),
      ...g.entries.map((e) => {
        const row = h('button', {
          class: 'row', text: e.name, 'aria-label': `${e.name}: set up fight`,
          onpointerenter: () => {
            cancelIntent();
            if (e.id !== current) intent = { id: e.id, timer: setTimeout(() => ((intent = null), handlers.focus(e.id)), HOVER_INTENT_MS) };
          },
          onpointerleave: () => {
            if (intent?.id === e.id) cancelIntent();
          },
          onclick: () => {
            cancelIntent();
            handlers.focus(e.id);
            handlers.setup(e.id);
          },
        });
        rows.set(e.id, row);
        return row;
      })));
  const inner = h('div', { class: 'inner' }, ...blocks);
  const rail = h('nav', { class: 'rl-sel-rail', 'aria-label': 'Bosses', onpointerleave: cancelIntent }, inner);

  // Caption: two stacked text layers cross-fade; the buttons stay put.
  const layer = (): { el: HTMLElement; kicker: HTMLElement; name: HTMLElement; detail: HTMLElement } => {
    const kicker = h('div', { class: 'kicker' }), name = h('h1', { class: 'name' }), detail = h('div', { class: 'detail' });
    return { el: h('div', { class: 'text' }, kicker, name, detail), kicker, name, detail };
  };
  const texts = [layer(), layer()];
  let shown = 0;
  const cue = h('span', { class: 'cue' });
  const prev = h('button', { class: 'chev prev', title: 'Previous boss (Left)', 'aria-label': 'Previous boss', onclick: () => handlers.step(-1) });
  const next = h('button', { class: 'chev next', title: 'Next boss (Right)', 'aria-label': 'Next boss', onclick: () => handlers.step(1) });
  const setup = h('button', { class: 'primary big', text: 'Set up fight', title: 'Pick gear and options (Enter)', onclick: () => handlers.setup(current) });
  const quick = h('button', { class: 'big', text: 'Quick start', title: 'Start at once with the last setup', onclick: () => handlers.quick(current) });
  const caption = h('div', { class: 'rl-sel-caption' },
    h('div', { class: 'texts' }, texts[0]!.el, texts[1]!.el),
    h('div', { class: 'actions' }, setup, quick),
    h('div', { class: 'nav' }, prev, cue, next));
  // The root lets the stage's drags through to the game canvas (inline beats the "#ui > *" rule).
  const el = h('div', { class: 'rl-sel', style: 'pointer-events:none' }, rail, caption);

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
    cue.textContent = `${i + 1} / ${ids.length}`;
    for (const [rid, row] of rows) {
      row.classList.toggle('on', rid === id);
      row.setAttribute('aria-current', rid === id ? 'true' : 'false');
    }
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
        localStorage.setItem(SELECTED_KEY, id);
      } catch {
        // Not kept: fine.
      }
      paint(id, true);
      rows.get(id)?.scrollIntoView?.({ block: 'nearest' });
    },
    layout(width, height) {
      const r = railLayout(width, height, groups.map((g) => ({ count: g.entries.length })));
      Object.assign(rail.style, { left: `${r.box.x}px`, top: `${r.box.y}px`, width: `${r.box.w}px`, height: `${r.box.h}px`, overflowY: r.scroll ? 'auto' : 'hidden' });
      inner.style.height = `${r.height}px`;
      r.groups.forEach((g, i) => Object.assign(blocks[i]!.style, { left: `${g.x}px`, top: `${g.y}px` }));
      const { caption: c, stage } = stageLayout(width, height, r.box);
      Object.assign(caption.style, { left: `${c.x}px`, top: `${c.y}px`, width: `${c.w}px`, height: `${c.h}px` });
      return stage;
    },
    show(on) {
      el.style.display = on ? '' : 'none';
      if (!on) cancelIntent();
    },
  };
}
