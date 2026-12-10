// Replay chrome: the control bar while a replay plays (play / pause, steps, tick scrubber, speed, free camera,
// export, the list, exit) and the list of saved fights (watch, export, delete, import a file).

import { h } from '../ui/screens/dom';
import { tickTime, type Recording } from './recording';
import type { StoredReplay } from './store';
import { logOf } from './runner';
import { createTraceView, TRACE_CSS } from './trace';

/** Playback speeds offered (x real time). */
export const REPLAY_SPEEDS = [0.25, 0.5, 1, 2, 4] as const;

let styled = false;
const CSS = `
.rl-replay { position: absolute; left: 50%; top: 52px; transform: translateX(-50%); z-index: 12; width: min(760px, calc(100vw - 16px));
  box-sizing: border-box; background: #17130fee; border: 1px solid var(--line); border-radius: 4px; padding: 6px 8px; display: flex; flex-direction: column; gap: 5px; }
.rl-replay .row { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.rl-replay .title { color: #e8c88a; font-weight: bold; margin-right: auto; }
.rl-replay .warn { color: var(--red); }
.rl-replay input[type=range] { flex: 1; min-width: 120px; width: auto; }
.rl-replay .time { font: 12px ui-monospace, Consolas, monospace; color: var(--dim); min-width: 150px; text-align: right; }
.rl-replay button { padding: 3px 8px; }
.rl-replay .speeds button { padding: 3px 6px; }
.rl-replays table { width: 100%; border-collapse: collapse; }
.rl-replays td, .rl-replays th { padding: 5px 6px; border-bottom: 1px solid var(--line); text-align: left; white-space: nowrap; }
.rl-replays th { color: var(--dim); font-weight: normal; font-size: 11px; }
.rl-replays td.won { color: #6cc070; } .rl-replays td.lost { color: var(--red); } .rl-replays td.left { color: var(--dim); }
.rl-replays td.acts { text-align: right; } .rl-replays td.acts button { padding: 3px 8px; margin-left: 4px; }
${TRACE_CSS}`;
const style =(): void => {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  document.head.append(h('style', { text: CSS }));
};

export interface ReplayBarHandlers {
  playPause(): void;
  seek(tick: number): void;
  speed(x: number): void;
  freeCamera(on: boolean): void;
  exportFile(): void;
  list(): void;
  exit(): void;
}

export interface ReplayBar {
  readonly el: HTMLElement;
  /** Refresh for the tick on screen. */
  update(s: { tick: number; length: number; playing: boolean; speed: number; freeCamera: boolean; desynced: boolean }): void;
}

const RESULT_TEXT = { won: 'Kill', lost: 'Death', left: 'Left' } as const;

export function createReplayBar(rec: Recording, handlers: ReplayBarHandlers): ReplayBar {
  style();
  const play = h('button', { class: 'primary', title: 'Play / pause (Space)', onclick: handlers.playPause });
  let at = 0;
  const scrub = h('input', { type: 'range', min: 0, max: rec.ticks, step: 1, value: 0, title: 'Drag to any tick' });
  // While dragging, the label follows the thumb and the seek happens live.
  scrub.addEventListener('input', () => handlers.seek(Number(scrub.value)));
  const time = h('span', { class: 'time' });
  const speeds = REPLAY_SPEEDS.map((x) => h('button', { text: `${x}x`, onclick: () => handlers.speed(x) }));
  const free = h('button', { text: 'Free camera', title: 'Drag with the left mouse button to move the camera', onclick: () => handlers.freeCamera(!free.classList.contains('on')) });
  const warn = h('span', { class: 'warn', text: '' });
  // The tick log and trace strip come from the runner made for this recording (a bar without one has none).
  const view = createTraceView(rec, logOf(rec) ?? [], (t) => handlers.seek(t));
  const el = h(
    'div',
    { class: 'rl-replay rl-ui', 'data-replay': '' },
    h(
      'div',
      { class: 'row' },
      h('span', { class: 'title', text: `Replay - ${rec.name} - ${RESULT_TEXT[rec.result]}` }),
      warn,
      view.toggleLog,
      free,
      h('button', { text: 'Export', title: 'Save this replay as a file to share', onclick: handlers.exportFile }),
      h('button', { text: 'Replays', onclick: handlers.list }),
      h('button', { text: 'Exit', title: 'Back to boss select', onclick: handlers.exit }),
    ),
    h(
      'div',
      { class: 'row' },
      h('button', { text: '|<', title: 'Start (Home)', onclick: () => handlers.seek(0) }),
      h('button', { text: '<', title: 'Back one tick (Left)', onclick: () => handlers.seek(at - 1) }),
      play,
      h('button', { text: '>', title: 'Forward one tick (Right)', onclick: () => handlers.seek(at + 1) }),
      h('button', { text: '>|', title: 'End (End)', onclick: () => handlers.seek(rec.ticks) }),
      scrub,
      time,
      h('span', { class: 'row speeds' }, ...speeds),
    ),
    h('div', { class: 'row' }, view.prevMark, view.markButton, view.nextMark, h('div', { style: 'flex:1;min-width:120px' }, view.strip)),
    view.log,
  );
  // Clicks on the bar never reach the game.
  for (const ev of ['pointerdown', 'contextmenu', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation());
  return {
    el,
    update(s) {
      at = s.tick;
      play.textContent = s.playing ? 'Pause' : s.tick >= s.length ? 'Replay' : 'Play';
      if (document.activeElement !== scrub) scrub.value = String(s.tick);
      view.update(s.tick);
      time.textContent =`${s.tick} / ${s.length}  ${tickTime(s.tick)} / ${tickTime(s.length)}`;
      speeds.forEach((b, i) => b.classList.toggle('on', REPLAY_SPEEDS[i] === s.speed));
      free.classList.toggle('on', s.freeCamera);
      warn.textContent = s.desynced ? 'Desynced: this build plays the fight differently' : '';
    },
  };
}

export interface ReplayListHandlers {
  watch(rec: Recording): void;
  exportFile(rec: Recording): void;
  remove(id: number): void;
  /** A file the player picked. */
  importFile(file: File): void;
  close(): void;
}

const dateText = (at: number): string => {
  const d = new Date(at);
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
};

/** The saved fights, newest first. `error` shows above the list (a failed import). */
export function createReplayList(rows: readonly StoredReplay[], handlers: ReplayListHandlers, error = ''): HTMLElement {
  style();
  const file = h('input', { type: 'file', accept: '.json,application/json', style: 'display:none' });
  file.addEventListener('change', () => file.files?.[0] && handlers.importFile(file.files[0]));
  const table = rows.length
    ? h(
        'table',
        {},
        h('tr', {}, h('th', { text: 'BOSS' }), h('th', { text: 'DATE' }), h('th', { text: 'DURATION' }), h('th', { text: 'RESULT' }), h('th')),
        ...rows.map(({ id, rec }) =>
          h(
            'tr',
            {},
            h('td', { text: rec.name }),
            h('td', { text: dateText(rec.at) }),
            h('td', { text: `${tickTime(rec.ticks)} (${rec.ticks} ticks)` }),
            h('td', { class: rec.result, text: RESULT_TEXT[rec.result] }),
            h(
              'td',
              { class: 'acts' },
              h('button', { class: 'primary', text: 'Watch', onclick: () => handlers.watch(rec) }),
              h('button', { text: 'Export', onclick: () => handlers.exportFile(rec) }),
              h('button', { text: 'Delete', onclick: () => handlers.remove(id) }),
            ),
          ),
        ),
      )
    : h('div', { class: 'rl-hint', text: 'No fights recorded yet. Every fight you play is kept here.' });
  return h(
    'div',
    { class: 'rl-backdrop rl-ui', onclick: (e: Event) => e.target === e.currentTarget && handlers.close() },
    h(
      'div',
      { class: 'rl-modal rl-replays', style: 'width:min(760px, calc(100vw - 32px))' },
      h('header', {}, h('h2', { text: 'Replays' }), h('span', { class: 'rl-hint', style: 'margin-right:auto', text: 'Your last 20 fights' }),
        h('button', { text: 'Import file', onclick: () => file.click() }), h('button', { class: 'x', text: 'X', onclick: handlers.close })),
      h('div', { style: 'overflow:auto;padding:10px 18px' }, error ? h('div', { class: 'rl-hint', style: 'color:var(--red);margin-bottom:8px', text: error }) : null, table, file),
    ),
  );
}

/** Pans a free camera focus (world tiles) from a left-button drag on the canvas, relative to the camera yaw. */
export function freeCameraDrag(canvas: HTMLElement, active: () => boolean, yaw: () => number, pan: (dx: number, dy: number) => void): () => void {
  let last: { x: number; y: number } | null = null;
  const down = (e: PointerEvent): void => {
    if (!active() || e.button !== 0) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    last = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture?.(e.pointerId);
  };
  const move = (e: PointerEvent): void => {
    if (!last) return;
    e.stopImmediatePropagation();
    const sx = e.clientX - last.x, sy = e.clientY - last.y;
    last = { x: e.clientX, y: e.clientY };
    // JAU14 yaw: forward on the ground is (-sin, cos) in (x east, y north), right is (cos, sin).
    const a = (yaw() / 16384) * 2 * Math.PI;
    const k = 1 / 24; // tiles per px
    const right = { x: Math.cos(a), y: Math.sin(a) }, fwd = { x: -Math.sin(a), y: Math.cos(a) };
    pan((-sx * right.x + sy * fwd.x) * k, (-sx * right.y + sy * fwd.y) * k);
  };
  const up = (e: PointerEvent): void => {
    if (!last) return;
    e.stopImmediatePropagation();
    last = null;
  };
  canvas.addEventListener('pointerdown', down, { capture: true });
  canvas.addEventListener('pointermove', move, { capture: true });
  canvas.addEventListener('pointerup', up, { capture: true });
  return () => {
    canvas.removeEventListener('pointerdown', down, { capture: true });
    canvas.removeEventListener('pointermove', move, { capture: true });
    canvas.removeEventListener('pointerup', up, { capture: true });
  };
}
