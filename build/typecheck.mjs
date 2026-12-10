// tsc over src (tsconfig.json). With SIM_ADDON set (docs/addons.md) it checks src and the add-on together: a
// generated tsconfig extends ours with the add-on's files and maps `sim:addon`, `@sim/*` and `vitest` for them.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const posix = (p) => p.replace(/\\/g, '/');
const root = posix(resolve(fileURLToPath(new URL('..', import.meta.url))));
const tsc = (project) => execFileSync(process.execPath, [`${root}/node_modules/typescript/bin/tsc`, '-p', project], { stdio: 'inherit' });

const env = process.env.SIM_ADDON;
if (!env) {
  tsc(`${root}/tsconfig.json`);
} else {
  const dir = posix(resolve(env));
  if (!existsSync(`${dir}/index.ts`)) throw new Error(`SIM_ADDON=${env}: no index.ts there`);
  const out = `${root}/node_modules/.sim-addon`;
  mkdirSync(out, { recursive: true });
  const config = {
    extends: `${root}/tsconfig.json`,
    compilerOptions: {
      paths: {
        'sim:addon': [`${dir}/index.ts`],
        '@sim/*': [`${root}/src/*`],
        vitest: [`${root}/node_modules/vitest`],
      },
    },
    include: [`${root}/src`, dir],
  };
  writeFileSync(`${out}/tsconfig.json`, `${JSON.stringify(config, null, 2)}\n`);
  tsc(`${out}/tsconfig.json`);
}
