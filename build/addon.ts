// The add-on seam at build time (docs/addons.md): SIM_ADDON names a directory whose index.ts default-exports a
// SimAddon (src/shared/addon.ts). `sim:addon` resolves to it, else to src/noaddon.ts; `@sim/` is this repo's src/ so
// the add-on can import the simulator. Read by vite.config.ts, vitest.config.ts and build/typecheck.mjs.

import { existsSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const posix = (p: string): string => p.replace(/\\/g, '/');

/** This repo's root. */
export const ROOT = posix(resolve(fileURLToPath(new URL('..', import.meta.url))));

/** The add-on directory (absolute, forward slashes), or null when SIM_ADDON is unset. */
export function addonDir(): string | null {
  const d = process.env.SIM_ADDON;
  if (!d) return null;
  const abs = posix(resolve(d));
  if (!existsSync(`${abs}/index.ts`)) throw new Error(`SIM_ADDON=${d}: no index.ts there`);
  return abs;
}

/** Vite / Vitest aliases for `sim:addon` and `@sim/`. */
export function addonAliases(): { find: RegExp; replacement: string }[] {
  const dir = addonDir();
  const out = [
    { find: /^sim:addon$/, replacement: dir ? `${dir}/index.ts` : `${ROOT}/src/noaddon.ts` },
    { find: /^@sim\//, replacement: `${ROOT}/src/` },
  ];
  // The add-on's tests import vitest from outside this repo: resolve it here.
  if (dir) out.push({ find: /^vitest$/, replacement: `${ROOT}/node_modules/vitest/dist/index.js` });
  return out;
}

/** Test globs: the simulator's, plus the add-on's when one is set (relative to the root, as Vitest takes them). */
export function testGlobs(): string[] {
  const dir = addonDir();
  return dir ? ['src/**/*.test.ts', `${posix(relative(ROOT, dir))}/**/*.test.ts`] : ['src/**/*.test.ts'];
}
