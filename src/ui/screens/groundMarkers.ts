// Ground Markers controls: Import / Export / Clear in the Plugins drawer (RuneLite's World Map orb options, with
// a paste box instead of the clipboard read), and the Label / Color dialogs the Shift tile menu opens.

import type { Tile } from '../../shared';
import { argbOf, parseGroundMarkers, rgbOf, serializeGroundMarkers, type GroundMarkerStore } from '../settings/groundMarkers';
import { h } from './dom';

/** Import box, Export, Clear all and the marker count, appended inside the Ground Markers group. */
export function createMarkerControls(store: GroundMarkerStore): HTMLElement {
  const status = h('div', { class: 'rl-hint' });
  const count = h('span', { class: 'val' });
  const say = (s: string): void => void (status.textContent = s);
  const box = h('textarea', { rows: 3, placeholder: 'Paste ground markers JSON (RuneLite export or a Discord tile pack)', style: 'width:100%;box-sizing:border-box;font:12px monospace' });
  const doImport = (): void => {
    const r = parseGroundMarkers(box.value);
    if (r.error) return say(r.error);
    const n = store.merge(r.points);
    say(`Imported ${n} ground marker${n === 1 ? '' : 's'}${r.skipped ? `, skipped ${r.skipped} invalid` : ''}.`);
    box.value = '';
  };
  const doExport = (): void => {
    const pts = store.list();
    if (pts.length === 0) return say('You have no ground markers to export.');
    const json = serializeGroundMarkers(pts);
    box.value = json;
    box.select();
    const done = (): void => say(`Exported ${pts.length} ground marker${pts.length === 1 ? '' : 's'} (copied, and in the box above).`);
    try {
      void navigator.clipboard.writeText(json).then(done, () => say('Copy the text in the box above (the clipboard is blocked here).'));
    } catch {
      say('Copy the text in the box above (the clipboard is blocked here).');
    }
  };
  let confirmClear = false;
  const clear = h('button', {
    text: 'Clear all',
    onclick: () => {
      const n = store.list().length;
      if (n === 0) return say('You have no ground markers to clear.');
      if (!confirmClear) {
        confirmClear = true;
        clear.textContent = `Clear ${n}?`;
        return;
      }
      store.clear();
      say(`${n} ground marker${n === 1 ? ' was' : 's were'} cleared.`);
    },
  });
  const sync = (): void => {
    const n = store.list().length;
    count.textContent = `${n} marked`;
    confirmClear = false;
    clear.textContent = 'Clear all';
  };
  sync();
  // A closed drawer drops its subscription on the next change.
  const unsub = store.subscribe(() => (el.isConnected ? sync() : unsub()));
  const el = h(
    'div',
    {},
    h('div', { class: 'rl-row' }, h('label', { text: 'Markers' }), count),
    box,
    h('div', { class: 'rl-row' }, h('span', { class: 'ctl' }, h('button', { text: 'Import', onclick: doImport }), h('button', { text: 'Export', onclick: doExport }), clear)),
    status,
  );
  return el;
}

/** Label or Color dialog for one marked tile; `onClose` removes it. */
export function createMarkerDialog(kind: 'label' | 'color', tile: Tile, store: GroundMarkerStore, fallback: string, onClose: () => void): HTMLElement {
  const p = store.at(tile);
  const field =
    kind === 'label'
      ? h('input', { type: 'text', maxlength: 50, value: p?.label ?? '', style: 'width:100%;box-sizing:border-box' })
      : h('input', { type: 'color', value: rgbOf(p?.color ?? fallback) });
  const save = (): void => {
    if (kind === 'label') store.setLabel(tile, field.value);
    else store.setColor(tile, argbOf(field.value));
    onClose();
  };
  // Colours already in use (RuneLite's Color submenu lists them).
  const used = kind === 'color' ? [...new Set(store.list().flatMap((q) => (q.color ? [q.color] : [])))].filter((c) => c !== p?.color).slice(0, 8) : [];
  field.addEventListener('keydown', (e) => {
    if ((e as KeyboardEvent).key === 'Enter') save();
    if ((e as KeyboardEvent).key === 'Escape') onClose();
    e.stopPropagation();
  });
  queueMicrotask(() => field.focus());
  return h(
    'div',
    { class: 'rl-backdrop', onclick: (e: Event) => e.target === e.currentTarget && onClose() },
    h(
      'div',
      { class: 'rl-modal', style: 'width:min(360px, calc(100vw - 32px))' },
      h('header', {}, h('h2', { text: kind === 'label' ? 'Tile label' : 'Tile marker color' }), h('button', { class: 'x', text: 'X', onclick: onClose })),
      h(
        'div',
        { style: 'padding:12px 18px;display:flex;flex-direction:column;gap:10px' },
        field,
        used.length
          ? h('div', { style: 'display:flex;gap:6px' }, ...used.map((c) => h('button', { title: c, style: `width:26px;height:22px;padding:0;background:${rgbOf(c)}`, onclick: () => (store.setColor(tile, c), onClose()) })))
          : null,
        h('div', { style: 'display:flex;gap:6px' }, h('button', { class: 'primary', text: 'Save', onclick: save }), h('button', { text: 'Cancel', onclick: onClose })),
      ),
    ),
  );
}
