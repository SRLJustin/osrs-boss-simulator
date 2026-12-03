// Dev harness: real cache sounds through createAudio, one per tick, Jad-style delays. Open
// /src/audio/dev/index.html under `npx vite`; window.__audio exposes the AudioOut for probes.

import { CYCLES_PER_TICK, DEFAULT_CACHE_ID, DEFAULT_FETCH_CONCURRENCY, DEFAULT_OPENRS2_BASE, DEFAULT_SETTINGS, TICK_MS } from '../../shared';
import type { ActorView } from '../../shared';
import { createAssets, synthesizeSound } from '../../cache';
import { createAudio } from '../index';

const q = new URLSearchParams(location.search);
const ids = (q.get('ids') ?? '159,162,163,408,409,410').split(',').map(Number);
const log = document.getElementById('log')!;
const say = (t: string): void => void (log.textContent += t + '\n');

const assets = createAssets({ cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: DEFAULT_FETCH_CONCURRENCY, useIndexedDb: false });
const settings = {
  audio: { ...DEFAULT_SETTINGS.audio, master: Number(q.get('master') ?? 1), soundEffects: Number(q.get('effects') ?? 1) },
  simulation: DEFAULT_SETTINGS.simulation,
};
const audio = createAudio({ pcm: (id) => synthesizeSound(assets.soundBytes(id)) }, settings);
(window as unknown as { __audio: typeof audio }).__audio = audio;

const loaded = assets.require({ sounds: ids }).then(() => {
  for (const id of ids) say(`sound ${id}: ${synthesizeSound(assets.soundBytes(id))?.samples.length ?? 'missing'} samples`);
});

document.getElementById('play')!.addEventListener('click', async () => {
  await loaded;
  const t0 = performance.now();
  ids.forEach((soundId, i) => {
    setTimeout(() => {
      const tick = 100 + i;
      const cycleBase = tick * CYCLES_PER_TICK;
      const cycleNow = cycleBase + ((performance.now() - t0 - i * TICK_MS) / 20);
      audio.play({
        tick, cycleBase, localPlayer: 'p1', actors: [{ key: 'p1', tile: { x: 0, y: 0, plane: 0 } } as unknown as ActorView],
        sounds: [{ soundId, startCycle: cycleBase + (soundId === 163 ? 42 : 0), loops: 1, tile: null }],
      }, cycleNow);
      say(`tick ${tick}: sound ${soundId} (started ${audio.started})`);
    }, i * TICK_MS);
  });
});
