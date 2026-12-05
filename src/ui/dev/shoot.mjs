// Screenshots of the ui harness, for checking the HUD and screens by eye.
// Usage: node src/ui/dev/shoot.mjs <base url, e.g. http://localhost:5173> <out dir> [puppeteer-core dir]
// Needs a running `npx vite` and a Chromium browser. puppeteer-core is taken from the given dir, else
// $PUPPETEER_CORE_DIR, ./node_modules or a sibling checkout's node_modules; the browser is $BROWSER_PATH, else
// Edge's default Windows path.

import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';

const [, , base = 'http://localhost:5173', out = 'shots', pdir] = process.argv;
const dirs = [pdir, process.env.PUPPETEER_CORE_DIR, path.join(process.cwd(), 'node_modules')];
const pdirFound = dirs.find((d) => d && fs.existsSync(path.join(d, 'puppeteer-core'))) ?? dirs[2];
const require = createRequire(path.resolve(pdirFound, 'x.js'));
const puppeteer = require('puppeteer-core');
const edge = process.env.BROWSER_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const shots = [
  ['hud-inventory', ''],
  ['hud-prayer', 'tab=prayer'],
  ['hud-combat', 'tab=combat'],
  ['hud-equipment', 'tab=equipment'],
  ['hud-skills', 'tab=skills'],
  ['hud-settings-tab', 'tab=settings'],
  ['menu-npc', 'screen=menu'],
  ['menu-item', 'screen=items'],
  ['modal', 'screen=modal'],
  ['countdown', 'screen=countdown'],
  ['death', 'screen=death'],
  ['encounters', 'screen=encounters'],
  ['settings-drawer', 'screen=settings'],
  ['plugins-drawer', 'screen=plugins'],
  ['fixed', 'layout=fixed'],
  ['classic', 'layout=resizable-classic'],
  ['software', 'software=1'],
];

const GPU = { linux: ['--use-gl=angle', '--use-angle=gl-egl'], win32: ['--use-angle=d3d11'], darwin: ['--use-angle=metal'] };

fs.mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: edge,
  headless: 'new',
  // The real GPU: headless WebGL is otherwise drawn in software on every core.
  args: [...(GPU[process.platform] ?? []), '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,1000'],
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1000 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  for (const [name, query] of shots.filter(([n]) => !only || only.includes(n))) {
    const cache = process.env.SIM_NET === '1' ? '' : 'cache=0&';
    await page.goto(`${base}/src/ui/dev/index.html?${cache}${query}`, { waitUntil: 'load' });
    await new Promise((r) => setTimeout(r, process.env.SIM_NET === '1' ? 6000 : 1200));
    await page.screenshot({ path: path.join(out, `${name}.png`) });
  }
  if (errors.length) console.log('page errors:\n' + errors.join('\n'));
  else console.log(`ok: ${shots.length} shots in ${out}`);
} finally {
  await browser.close();
}
