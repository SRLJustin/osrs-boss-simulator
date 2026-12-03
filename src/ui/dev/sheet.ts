// Labelled contact sheet of cache sprites, to check sprite ids by eye. ?ids=115-154,502-509 (frames of a
// group are shown when ?frames=1).

import { DEFAULT_CACHE_ID, DEFAULT_FETCH_CONCURRENCY, DEFAULT_OPENRS2_BASE, type CreateAssets } from '../../shared';
import { rgbaCanvas } from '../draw/sprites';

function parseIds(spec: string): number[] {
  return spec.split(',').flatMap((part) => {
    const [a, b] = part.split('-').map(Number);
    if (a === undefined || Number.isNaN(a)) return [];
    return b === undefined ? [a] : Array.from({ length: b - a + 1 }, (_, i) => a + i);
  });
}

async function main(): Promise<void> {
  const q = new URLSearchParams(location.search);
  const ids = parseIds(q.get('ids') ?? '115-154');
  const mods = import.meta.glob<{ createAssets?: CreateAssets }>('../../cache/index.ts');
  const load = mods['../../cache/index.ts'];
  const grid = document.getElementById('grid')!;
  if (!load) return void (grid.textContent = 'no cache module');
  const m = await load();
  const assets = m.createAssets!({ cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: DEFAULT_FETCH_CONCURRENCY, useIndexedDb: true });
  await assets.require({ sprites: ids, textures: false }).catch((e: unknown) => (grid.textContent = String(e)));
  for (const id of ids) {
    const s = assets.sprite(id);
    const frames = s ? (q.get('frames') ? s.frames : s.frames.slice(0, 1)) : [];
    frames.forEach((f, i) => {
      const c = rgbaCanvas(f.width, f.height, f.rgba);
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.append(c, `${id}${frames.length > 1 ? `:${i}` : ''} ${f.width}x${f.height}`);
      grid.append(cell);
    });
    if (!s) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.textContent = `${id} -`;
      grid.append(cell);
    }
  }
}

void main();
