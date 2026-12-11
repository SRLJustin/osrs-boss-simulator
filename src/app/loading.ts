// Boot screen: cache download progress over the canvas until the first scene is ready.

import type { LoadProgress } from '../shared';

export interface LoadingScreen {
  progress(label: string, p: LoadProgress): void;
  error(message: string): void;
  close(): void;
}

/** A bare screen draws nothing (the page's own backdrop shows) and only logs a failure: for a framing host page. */
export function createLoadingScreen(parent: HTMLElement, bare = false): LoadingScreen {
  if (bare) return { progress() {}, error: (message) => console.warn('[sim] loading failed:', message), close() {} };
  const el = document.createElement('div');
  el.style.cssText =
    'position:absolute;inset:0;z-index:50;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
    'gap:10px;background:#0c0907;color:#d8c8a8;font:13px sans-serif;pointer-events:auto';
  const title = document.createElement('div');
  title.textContent = 'OSRS Boss Simulator';
  title.style.cssText = 'font-size:22px;color:#ff981f;letter-spacing:2px';
  const bar = document.createElement('div');
  bar.style.cssText = 'width:300px;height:20px;border:1px solid #3a3226;background:#17130f;position:relative';
  const fill = document.createElement('div');
  fill.style.cssText = 'position:absolute;left:0;top:0;bottom:0;width:0;background:#8c1a10';
  const text = document.createElement('div');
  text.style.cssText = 'position:absolute;inset:0;text-align:center;line-height:20px;color:#fff';
  bar.append(fill, text);
  const note = document.createElement('div');
  note.style.cssText = 'color:#8c7d64;max-width:420px;text-align:center';
  note.textContent = 'Game data comes from the OpenRS2 cache archive and is kept in your browser after the first load.';
  el.append(title, bar, note);
  parent.append(el);
  return {
    progress(label, p) {
      const pct = p.total > 0 ? Math.min(100, Math.round((100 * p.done) / p.total)) : 0;
      fill.style.width = `${pct}%`;
      text.textContent = p.bytes > 0 ? `${label} ${pct}%  (${(p.bytes / 1024) | 0} KB)` : `${label} ${pct}%`;
    },
    error(message) {
      fill.style.background = '#5a1a1a';
      text.textContent = 'Loading failed';
      note.style.color = '#e06a5a';
      note.textContent = message;
    },
    close: () => el.remove(),
  };
}
