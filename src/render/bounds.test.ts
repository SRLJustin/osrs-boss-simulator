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
  it('takes the farthest drawn vertex from the vertical axis and the top, at the def scale', () => {
    const m = model([0, 120, -50, 0], [0, -300, 0, 0], [0, 160, 0, -180], [[0, 1, 2], [0, 2, 3]]);
    expect(posedExtent(noSeqs, m, -1)).toEqual({ radius: 200, top: 300 });
    expect(posedExtent(noSeqs, m, -1, 64, 256)).toEqual({ radius: 100, top: 600 });
  });

  it('measures from the axis when the model sits off it (a loc over its npc)', () => {
    const m = model([0, 100, 0], [0, -50, 0], [0, 0, 100], [[0, 1, 2]]);
    expect(posedExtent(noSeqs, m, -1, 128, 128, 0, 64).radius).toBe(164);
    expect(posedExtent(noSeqs, m, -1, 128, 128, 0, -64).radius).toBeCloseTo(Math.hypot(100, 64), 9);
  });

  it('leaves out vertices only on faces never drawn: hidden (colour -2) or alpha 254+', () => {
    const m = model([0, 10, 0, 900, 0, 0], [0, -20, 0, 0, -800, 0], [0, 0, 10, 0, 0, 0], [[0, 1, 2], [0, 1, 3], [0, 2, 4]], [0, 255, 0], [-1, -1, -2]);
    expect(posedExtent(noSeqs, m, -1)).toEqual({ radius: 10, top: 20 });
  });
});
