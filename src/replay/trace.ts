// The replay's trace strip (the whole fight at a glance under the scrubber), the tick log list and the marks
// (bookmarks). The numbers behind them are in tracelog.ts; this file is the DOM and the canvas.

import { h } from '../ui/screens/dom';
import { trackDevicePixels } from '../shared/pixels';
import type { Recording } from './recording';
import { recordingKey } from './store';
import {
  LOG_KINDS, autoMarks, columnsOf, logText, neighbourMark, sentence, tickAtX, tickX, toggleMark, traceOf,
  type LogEntry, type LogKind, type Mark, type TickRow,
} from './tracelog';

const PREFS = 'sim.replayLog';
const MARKS = 'sim.replayMarks';
/** Own marks kept per recording; the newest recordings' lists are kept, the rest dropped. */
const KEEP_MARK_LISTS = 40;

interface Prefs {
  open: boolean;
  hidden: LogKind[];
}

const read = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
};

const loadMarks = (rec: Recording): number[] => {
  const all = read<Record<string, number[]>>(MARKS, {});
  return Array.isArray(all[recordingKey(rec)]) ? all[recordingKey(rec)]! : [];
};
const saveMarks = (rec: Recording, ticks: number[]): void => {
  const all = read<Record<string, number[]>>(MARKS, {});
  const key = recordingKey(rec);
  delete all[key]; // re-insert last: the newest lists survive the cut
  if (ticks.length) all[key] = ticks;
  write(MARKS, Object.fromEntries(Object.entries(all).slice(-KEEP_MARK_LISTS)));
};

export const TRACE_CSS = `
.rl-trace { position: relative; height: 44px; background: #120f0c; border: 1px solid var(--line); cursor: pointer; }
.rl-trace canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.rl-tlog { position: absolute; top: 0; right: calc(100% + 6px); width: 250px; max-height: 330px; display: flex; flex-direction: column; box-sizing: border-box;
  background: #17130fee; border: 1px solid var(--line); border-radius: 4px; font-size: 12px; }
.rl-tlog .head { display: flex; flex-wrap: wrap; gap: 3px; padding: 5px; border-bottom: 1px solid var(--line); }
.rl-tlog .head button { padding: 1px 5px; font-size: 11px; }
.rl-tlog .head button.off { color: var(--dim); background: transparent; }
.rl-tlog .list { overflow-y: auto; padding: 2px 0; }
.rl-tlog .ln { display: flex; gap: 6px; padding: 1px 6px; cursor: pointer; }
.rl-tlog .ln:hover { background: #2a231b; }
.rl-tlog .ln.now { background: #3a2f20; }
.rl-tlog .ln .t { color: var(--dim); font-family: ui-monospace, Consolas, monospace; min-width: 30px; text-align: right; }
.rl-tlog .ln .e { flex: 1; min-width: 0; }
.rl-tlog .ln .e div { overflow-wrap: anywhere; }
.rl-tlog .k-mark { color: var(--gold); } .rl-tlog .k-spawn { color: #8fb4d8; } .rl-tlog .k-death { color: var(--red); }
.rl-tlog .k-attack { color: #e09050; } .rl-tlog .k-taken { color: #e07060; } .rl-tlog .k-special { color: #e8c88a; }
.rl-tlog .k-hit { color: #8fc88f; } .rl-tlog .k-prayer { color: #b49ad8; } .rl-tlog .k-action { color: var(--dim); }
.rl-tlog .good { color: #6cc070; } .rl-tlog .bad { color: var(--red); }
@media (max-width: 1100px) { .rl-tlog { top: 100%; right: 0; left: 0; width: auto; margin-top: 6px; max-height: 220px; } }
`;

const COLOUR = { dealt: '#7fc47f', taken: '#d8604c', attack: '#e09050', special: '#e8c88a', kill: '#d8604c', prayer: '#b49ad8', mark: '#e8c88a', auto: '#8c7d64', head: '#f0d9a8', mid: '#3a3226' };

export interface TraceView {
  readonly strip: HTMLElement;
  readonly log: HTMLElement;
  readonly toggleLog: HTMLButtonElement;
  readonly markButton: HTMLButtonElement;
  readonly prevMark: HTMLButtonElement;
  readonly nextMark: HTMLButtonElement;
  /** The tick on screen changed. */
  update(tick: number): void;
}

export function createTraceView(rec: Recording, rows: readonly TickRow[], seek: (tick: number) => void): TraceView {
  const prefs = read<Prefs>(PREFS, { open: true, hidden: [] });
  const trace = traceOf(rows);
  const auto: Mark[] = autoMarks(rows, rec.resultTick, { won: 'Kill', lost: 'Death', left: 'Left' }[rec.result]);
  let own = loadMarks(rec);
  let at = 0;
  const marks = (): { tick: number; label: string | null }[] => [...auto, ...own.map((tick) => ({ tick, label: null }))];

  // ---- the strip
  const canvas = h('canvas');
  const strip = h('div', { class: 'rl-trace', title: 'Click or drag to go to a tick' }, canvas);
  const px = trackDevicePixels(canvas);
  const draw = (): void => {
    const { w, h: ph } = px();
    if (w === 0 || ph === 0) return;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== ph) canvas.height = ph;
    const g = canvas.getContext('2d');
    if (!g) return;
    const k = w / Math.max(1, canvas.getBoundingClientRect().width); // device px per css px
    const mid = ph / 2;
    g.clearRect(0, 0, w, ph);
    g.fillStyle = COLOUR.mid;
    g.fillRect(0, Math.round(mid), w, Math.max(1, Math.round(k)));
    const cols = columnsOf(trace, rec.ticks, w);
    // Bar height is the square root of the damage so small hits still show beside the big ones.
    const peak = Math.max(1, ...cols.map((c) => Math.sqrt(Math.max(c.dealt, c.taken))));
    const room = mid - 6 * k;
    const bar = Math.max(1, Math.round(k));
    for (const c of cols) {
      if (c.dealt) {
        g.fillStyle = COLOUR.dealt;
        const hh = Math.max(k, (Math.sqrt(c.dealt) / peak) * room);
        g.fillRect(c.x, mid - hh, bar, hh);
      }
      if (c.taken) {
        g.fillStyle = COLOUR.taken;
        const hh = Math.max(k, (Math.sqrt(c.taken) / peak) * room);
        g.fillRect(c.x, mid, bar, hh);
      }
      if (c.attack) { g.fillStyle = COLOUR.attack; g.fillRect(c.x, 0, bar, 3 * k); }
      if (c.special) { g.fillStyle = COLOUR.special; g.fillRect(c.x, 3 * k, bar, 3 * k); }
      if (c.prayer) { g.fillStyle = COLOUR.prayer; g.fillRect(c.x, ph - 3 * k, bar, 3 * k); }
      if (c.kills || c.died) { g.fillStyle = COLOUR.kill; g.globalAlpha = 0.55; g.fillRect(c.x, 0, bar, ph); g.globalAlpha = 1; }
    }
    for (const m of marks()) {
      const x = tickX(m.tick, rec.ticks, w);
      g.fillStyle = m.label === null ? COLOUR.mark : COLOUR.auto;
      g.beginPath();
      g.moveTo(x - 3 * k, ph);
      g.lineTo(x + 3 * k, ph);
      g.lineTo(x, ph - 6 * k);
      g.fill();
    }
    g.fillStyle = COLOUR.head;
    g.fillRect(Math.min(w - bar, Math.round(tickX(at, rec.ticks, w))), 0, bar, ph);
  };
  new ResizeObserver(draw).observe(canvas);
  const seekAt = (e: PointerEvent): void => seek(tickAtX(e.clientX - strip.getBoundingClientRect().left, rec.ticks, strip.getBoundingClientRect().width));
  strip.addEventListener('pointerdown', (e) => {
    strip.setPointerCapture?.(e.pointerId);
    seekAt(e);
  });
  strip.addEventListener('pointermove', (e) => {
    const r = strip.getBoundingClientRect();
    const t = tickAtX(e.clientX - r.left, rec.ticks, r.width);
    if (e.buttons & 1) return seekAt(e);
    // The lines of the nearest tick within 3 px, else the tick alone.
    const reach = Math.ceil((3 / Math.max(1, r.width)) * rec.ticks);
    const near = rows.filter((row) => Math.abs(row.tick - t) <= reach).sort((a, b) => Math.abs(a.tick - t) - Math.abs(b.tick - t))[0];
    strip.title = near ? `Tick ${near.tick}: ${near.entries.map(sentence).join('; ')}` : `Tick ${t}`;
  });

  // ---- the log
  const kindOn = (k: LogKind): boolean => !prefs.hidden.includes(k);
  const rowEls = new Map<number, HTMLElement>();
  const list = h('div', { class: 'list' });
  const withMarks = (): TickRow[] => {
    const byTick = new Map<number, LogEntry[]>(rows.map((r) => [r.tick, [...r.entries]]));
    for (const m of marks()) {
      const entries = byTick.get(m.tick) ?? [];
      entries.unshift({ kind: 'mark', text: m.label === null ? 'Your mark' : m.label });
      byTick.set(m.tick, entries);
    }
    return [...byTick].map(([tick, entries]) => ({ tick, entries })).sort((a, b) => a.tick - b.tick);
  };
  const renderList = (): void => {
    rowEls.clear();
    list.replaceChildren();
    for (const row of withMarks()) {
      const shown = row.entries.filter((e) => kindOn(e.kind));
      if (!shown.length) continue;
      const el = h(
        'div',
        { class: 'ln', onclick: () => seek(row.tick) },
        h('span', { class: 't', text: String(row.tick) }),
        h('span', { class: 'e' }, ...shown.map((e) => h('div', { class: `k-${e.kind}${e.tone ? ` ${e.tone}` : ''}`, text: sentence(e) }))),
      );
      rowEls.set(row.tick, el);
      list.append(el);
    }
    if (!list.firstChild) list.append(h('div', { class: 'ln', text: 'Nothing on these filters.' }));
    mark(at, true);
  };
  let lit: HTMLElement | null = null;
  /** Highlights the last row at or before the tick and keeps it in view. */
  const mark = (tick: number, force = false): void => {
    let best = -1;
    for (const t of rowEls.keys()) if (t <= tick && t > best) best = t;
    const el = best < 0 ? null : rowEls.get(best)!;
    if (el === lit && !force) return;
    lit?.classList.remove('now');
    lit = el;
    el?.classList.add('now');
    if (el && log.style.display !== 'none') list.scrollTop = Math.max(0, el.offsetTop - list.clientHeight / 2);
  };
  const head = h('div', { class: 'head' });
  const chips = LOG_KINDS.map((k) => {
    const b = h('button', { text: k.label, title: k.info, onclick: () => {
      prefs.hidden = kindOn(k.key) ? [...prefs.hidden, k.key] : prefs.hidden.filter((x) => x !== k.key);
      b.classList.toggle('off', !kindOn(k.key));
      write(PREFS, prefs);
      renderList();
    } });
    b.classList.toggle('off', !kindOn(k.key));
    return b;
  });
  const copy = h('button', { text: 'Copy', title: 'Copy the log as text', onclick: () => void navigator.clipboard?.writeText(logText(withMarks(), kindOn)).catch(() => undefined) });
  head.append(...chips, copy);
  const log = h('div', { class: 'rl-tlog rl-ui' }, head, list);
  log.addEventListener('pointerdown', (e) => e.stopPropagation());
  log.style.display = prefs.open ? '' : 'none';
  const toggleLog = h('button', { text: 'Log', title: 'The tick log', onclick: () => {
    prefs.open = log.style.display === 'none';
    log.style.display = prefs.open ? '' : 'none';
    toggleLog.classList.toggle('on', prefs.open);
    write(PREFS, prefs);
    mark(at, true);
  } });
  toggleLog.classList.toggle('on', prefs.open);

  // ---- marks
  const ticks = (): number[] => marks().map((m) => m.tick);
  const markButton = h('button', { text: 'Mark', title: 'Mark this tick, or take its mark away (a click on the strip or the log goes to any mark)', onclick: () => {
    own = toggleMark(own, at);
    saveMarks(rec, own);
    renderList();
    draw();
  } });
  const jump = (dir: -1 | 1) => (): void => {
    const t = neighbourMark(ticks(), dir, at);
    if (t !== null) seek(t);
  };
  const prevMark = h('button', { text: '<M', title: 'Previous mark', onclick: jump(-1) });
  const nextMark = h('button', { text: 'M>', title: 'Next mark', onclick: jump(1) });

  renderList();
  return {
    strip,
    log,
    toggleLog,
    markButton,
    prevMark,
    nextMark,
    update(tick) {
      at = tick;
      mark(tick);
      markButton.classList.toggle('on', own.includes(tick));
      draw();
    },
  };
}
