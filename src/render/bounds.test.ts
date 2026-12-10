import { describe, expect, it } from 'vitest';
import type { Assets } from '../shared';
import type { LitModel } from './lighting';
import { posedExtent } from './bounds';

const model = (xs: number[], ys: number[], zs: number[], faces: [number, number, number][], alphas?: number[], color3?: number[]): LitModel => ({
  vertexCount: xs.length, faceCount: faces.length,
  vx: Int32Array.from(xs), vy: Int32Array.from(ys), vz: Int32Array.from(zs),
  fa: Int32Array.from(faces.map((f) => f[0])), fb: Int32Array.from(faces.map((f) => f[1])), fc: Int32Array.from(faces.map((f) => f[2])),
  color3: Int32Array.from(color3 ?? faces.map(() => -1)), alphas: alphas ? Uint8Array.from(alphas) : null,
}) as unknown as LitModel;
const noSeqs = { seq: () => undefined } as unknown as Assets;

describe('posedExtent', () => {
  it('takes the farthest drawn vertex along x or z and the top, at the def scale', () => {
    const m = model([0, 100, -50, 0], [0, -300, 0, 0], [0, 0, 0, -200], [[0, 1, 2], [0, 2, 3]]);
    expect(posedExtent(noSeqs, m, -1)).toEqual({ reach: 200, top: 300, minX: -50, maxX: 100, minZ: -200, maxZ: 0 });
    expect(posedExtent(noSeqs, m, -1, 64, 256)).toEqual({ reach: 100, top: 600, minX: -25, maxX: 50, minZ: -100, maxZ: 0 });
  });

  it('leaves out vertices only on faces never drawn: hidden (colour -2) or alpha 254+', () => {
    const m = model([0, 10, 0, 900, 0, 0], [0, -20, 0, 0, -800, 0], [0, 0, 10, 0, 0, 0], [[0, 1, 2], [0, 1, 3], [0, 2, 4]], [0, 255, 0], [-1, -1, -2]);
    expect(posedExtent(noSeqs, m, -1)).toEqual({ reach: 10, top: 20, minX: 0, maxX: 10, minZ: 0, maxZ: 10 });
  });
});
