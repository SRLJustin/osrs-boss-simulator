// The build id (Settings shows it) and the stale page check: a static host or the browser may keep serving an
// old index.html, so the page fetches itself past the cache and offers a reload when the build differs.

import { h } from './dom';

/** Commit and build time of this page, "dev" under the dev server (vite.config.ts). */
export const SIM_BUILD: string = (import.meta.env?.VITE_SIM_BUILD as string | undefined) ?? 'dev';

let graphics = '';

/** Graphics line under the build in Settings: API in use and GPU renderer string (main.ts sets it). */
export function setGraphicsInfo(text: string): void {
  graphics = text;
}

/** "Build <id>", plus the graphics line once the renderer exists. */
export function buildLine(): string {
  return graphics ? `Build ${SIM_BUILD} - ${graphics}` : `Build ${SIM_BUILD}`;
}

/** The sim-build meta of a page's html, null when it has none (or an unreplaced placeholder). */
export function buildOf(html: string): string | null {
  const m = /<meta\s+name="sim-build"\s+content="([^"]*)"/i.exec(html);
  const id = m?.[1]?.trim();
  return id && !id.startsWith('%') ? id : null;
}

/**
 * The build the server has now when it differs from `current`, else null. The fetch skips the HTTP cache and
 * refreshes it ('reload'), so a reload then gets the new page. Dev builds and failed fetches (file://) are left.
 */
export async function newerBuild(current: string, url: string, fetchFn: typeof fetch = fetch): Promise<string | null> {
  if (current === 'dev') return null;
  try {
    const res = await fetchFn(url, { cache: 'reload' });
    if (!res.ok) return null;
    const served = buildOf(await res.text());
    return served && served !== current ? served : null;
  } catch {
    return null;
  }
}

/** Banner over the top of the page: this page is an old build, reload for the new one. */
export function createStaleBanner(served: string, reload: () => void): HTMLElement {
  return h(
    'div',
    { class: 'rl-stale' },
    h('span', { text: `This page is an old build (${SIM_BUILD}); ${served} is out.` }),
    h('button', { text: 'Reload', onclick: reload }),
  );
}
