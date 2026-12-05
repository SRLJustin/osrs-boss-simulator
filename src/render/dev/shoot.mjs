// Screenshots of the render harness (needs `npx vite` running and network access to OpenRS2).
// Usage: node src/render/dev/shoot.mjs <base url> <out dir> [puppeteer-core dir]
// puppeteer-core is taken from the given dir, else $PUPPETEER_CORE_DIR, ./node_modules or a sibling
// checkout's node_modules; the browser is $BROWSER_PATH, else Edge's default Windows path.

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
  ['jad-stand', 'still=40'],
  ['jad-magic', 'seq=2656&still=60&proj=1'],
  ['jad-magic-proj', 'seq=2656&still=110&proj=1&smooth=1'],
  ['jad-ranged-side', 'seq=2652&still=25&yaw=4096&pitch=1400'],
  ['jad-smooth-banding', 'still=40&banding=smooth&zoom=700&focus=jad&pitch=1300'],
  ['jad-banded-close', 'still=40&zoom=700&focus=jad&pitch=1300'],
  ['arena-wide', 'still=40&zoom=160&pitch=3000'],
  ['jad-dead-held', 'seq=2654&still=3700&dead=1'],
  ['icons', 'still=40&icons=385,2434,6685,9185,2444,995:5000,892:100,3024,11212:50'],
  // Skeletal npcs (docs/skeletal.md): idle and an attack mid-swing, plus textured (215) spotanims.
  ['skeletal-sol-idle', 'npc=12821&still=40&focus=jad&zoom=380&pitch=1900&yaw=4096'],
  ['skeletal-sol-attack', 'npc=12821&seq=10882&still=60&focus=jad&zoom=380&pitch=1900&yaw=4096'],
  ['skeletal-ocellus-p1-idle', 'npc=16674&still=40&focus=jad&zoom=700&pitch=1900&yaw=4096'],
  ['skeletal-ocellus-p1-attack', 'npc=16674&seq=14809&still=100&focus=jad&zoom=700&pitch=1900&yaw=4096'],
  ['skeletal-ocellus-p3-idle', 'npc=16677&still=40&focus=jad&zoom=450&pitch=1900&yaw=4096'],
  ['skeletal-ocellus-p3-attack', 'npc=16677&seq=14846&still=45&focus=jad&zoom=450&pitch=1900&yaw=4096'],
  ['skeletal-spot-texture-215', 'spots=4299,4300,4302&still=20&zoom=900&pitch=1700'],
];
// SHOTS=name,name limits the run.
const only = process.env.SHOTS ? new Set(process.env.SHOTS.split(',')) : null;

const GPU = { linux: ['--use-gl=angle', '--use-angle=gl-egl'], win32: ['--use-angle=d3d11'], darwin: ['--use-angle=metal'] };

fs.mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: edge,
  headless: 'new',
  // The real GPU: headless WebGL is otherwise drawn in software on every core.
  args: [...(GPU[process.platform] ?? []), '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1280,800'],
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  for (const [name, query] of shots) {
    if (only && !only.has(name)) continue;
    await page.goto(`${base}/src/render/dev/index.html?${query}`, { waitUntil: 'load' });
    const t0 = Date.now();
    let s = {};
    while (Date.now() - t0 < 90000) {
      s = (await page.evaluate(() => window.__render)) ?? {};
      if (s.error || (s.ready && s.frame > (name === 'icons' ? 60 : 3))) break;
      await new Promise((r) => setTimeout(r, 500));
    }
    if (s.error) errors.push(`${name}: ${s.error}`);
    await page.screenshot({ path: path.join(out, `${name}.png`) });
    console.log(name, JSON.stringify(s), `${Date.now() - t0} ms`);
  }
  if (errors.length) console.log('page errors:\n' + errors.join('\n'));
} finally {
  await browser.close();
}
