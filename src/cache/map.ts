// Map squares, archive 5: group = region id, file 0 terrain (RuneLite MapLoader + Region.loadTerrain +
// HeightCalc), file 1 locs (LocationsLoader). No XTEA since rev 237 (docs/cache.md 6).

import type { LocPlacement, MapSquare } from '../shared';
import { REGION_SIZE, tileIndex } from '../shared';
import { Reader } from './reader';

const PLANES = 4;
const TILES = PLANES * REGION_SIZE * REGION_SIZE;

// HeightCalc: 65536 * cos over 2048 steps per turn, with Java's Math.toRadians(360 / 2048) step.
const JAGEX_RADIAN = (360 / 2048) * (Math.PI / 180);
const COS = Int32Array.from({ length: 2048 }, (_, i) => Math.trunc(65536 * Math.cos(i * JAGEX_RADIAN)));

function noise(x: number, y: number): number {
  let n = (x + Math.imul(y, 57)) | 0;
  n ^= n << 13;
  const inner = (Math.imul(Math.imul(n, n), 15731) + 789221) | 0;
  return ((((Math.imul(n, inner) + 1376312589) | 0) & 0x7fffffff) >> 19) & 255;
}

function smoothedNoise(x: number, y: number): number {
  const corners = noise(x - 1, y - 1) + noise(x + 1, y - 1) + noise(x - 1, y + 1) + noise(x + 1, y + 1);
  const sides = noise(x - 1, y) + noise(x + 1, y) + noise(x, y - 1) + noise(x, y + 1);
  return Math.trunc(noise(x, y) / 4) + Math.trunc(sides / 8) + Math.trunc(corners / 16);
}

function interpolate(a: number, b: number, x: number, freq: number): number {
  const f = (65536 - COS[Math.trunc((1024 * x) / freq)]!) >> 1;
  return ((f * b) >> 16) + ((a * (65536 - f)) >> 16);
}

function interpolateNoise(x: number, y: number, freq: number): number {
  const ix = Math.trunc(x / freq);
  const fx = x & (freq - 1);
  const iy = Math.trunc(y / freq);
  const fy = y & (freq - 1);
  const i1 = interpolate(smoothedNoise(ix, iy), smoothedNoise(ix + 1, iy), fx, freq);
  const i2 = interpolate(smoothedNoise(ix, iy + 1), smoothedNoise(ix + 1, iy + 1), fx, freq);
  return interpolate(i1, i2, fy, freq);
}

/** HeightCalc.calculate: procedural ground height (10..60) for tiles with no stored height. */
export function perlinHeight(x: number, y: number): number {
  let n =
    interpolateNoise(x + 45365, y + 91923, 4) -
    128 +
    ((interpolateNoise(10294 + x, y + 37821, 2) - 128) >> 1) +
    ((interpolateNoise(x, y, 1) - 128) >> 2);
  n = 35 + Math.trunc(n * 0.3);
  return Math.min(60, Math.max(10, n));
}

export type Terrain = Omit<MapSquare, 'locs'>;

export function decodeTerrain(regionId: number, b: Uint8Array): Terrain {
  const baseX = (regionId >> 8) * REGION_SIZE;
  const baseY = (regionId & 0xff) * REGION_SIZE;
  const heights = new Int32Array(TILES);
  const underlays = new Uint16Array(TILES);
  const overlays = new Int16Array(TILES);
  const overlayPaths = new Uint8Array(TILES);
  const overlayRotations = new Uint8Array(TILES);
  const settings = new Uint8Array(TILES);
  const r = new Reader(b);
  for (let z = 0; z < PLANES; z++) {
    for (let x = 0; x < REGION_SIZE; x++) {
      for (let y = 0; y < REGION_SIZE; y++) {
        const t = tileIndex(z, x, y);
        let stored: number | null = null;
        for (;;) {
          const attr = r.u16();
          if (attr === 0) break;
          if (attr === 1) {
            stored = r.u8();
            break;
          }
          if (attr <= 49) {
            overlays[t] = r.s16();
            overlayPaths[t] = (attr - 2) >> 2;
            overlayRotations[t] = (attr - 2) & 3;
          } else if (attr <= 81) settings[t] = attr - 49;
          else underlays[t] = attr - 81;
        }
        const below = z > 0 ? heights[tileIndex(z - 1, x, y)]! : 0;
        if (stored === null) {
          heights[t] = z === 0 ? -perlinHeight(baseX + x + 0xe3b7b, baseY + y + 0x87cce) * 8 : below - 240;
        } else {
          const h = stored === 1 ? 0 : stored;
          heights[t] = z === 0 ? -h * 8 : below - h * 8;
        }
      }
    }
  }
  return { regionId, baseX, baseY, heights, underlays, overlays, overlayPaths, overlayRotations, settings };
}

export function decodeLocs(regionId: number, b: Uint8Array): LocPlacement[] {
  const baseX = (regionId >> 8) * REGION_SIZE;
  const baseY = (regionId & 0xff) * REGION_SIZE;
  const r = new Reader(b);
  const out: LocPlacement[] = [];
  let id = -1;
  for (let dId = r.uintSmartShortCompat(); dId !== 0; dId = r.uintSmartShortCompat()) {
    id += dId;
    let pos = 0;
    for (let dPos = r.ushortSmart(); dPos !== 0; dPos = r.ushortSmart()) {
      pos += dPos - 1;
      const attr = r.u8();
      out.push({
        id,
        x: baseX + ((pos >> 6) & 63),
        y: baseY + (pos & 63),
        plane: (pos >> 12) & 3,
        shape: attr >> 2,
        rotation: attr & 3,
      });
    }
  }
  return out;
}
