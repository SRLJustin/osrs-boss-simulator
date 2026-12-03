import { describe, expect, it } from 'vitest';
import { DynamicEmitter } from './dynamic';
import { PickBuffer } from './pick';
import { convexHull } from './hull';
import { itemLight, lightModel } from './lighting';
import { OrbitCamera } from './camera';
import { testModel } from './testModel';
import { VertexWriter } from './vertices';

describe('convexHull', () => {
  it('keeps the outer points only, counter-clockwise', () => {
    const xs = [0, 10, 10, 0, 5, 5], ys = [0, 0, 10, 10, 5, 2];
    expect(convexHull(xs, ys, 6)).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]);
  });

  it('skips filtered points and duplicates', () => {
    expect(convexHull([0, 0, 50, 4], [0, 0, 50, 4], 4, (i) => i !== 2)).toEqual([{ x: 0, y: 0 }, { x: 4, y: 4 }]);
  });
});

describe('actor hull', () => {
  it('follows the posed model, not the footprint: a tall thin model gives a tall thin hull', () => {
    const m = lightModel(testModel({
      verts: [[-10, 0, -10], [10, 0, -10], [10, 0, 10], [-10, 0, 10], [0, -400, 0]],
      faces: [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]],
    }), itemLight(0, 0));
    const cam = new OrbitCamera();
    cam.setFocus({ x: 1000, y: 0, z: 1000 });
    const view = cam.view(800, 600);
    const e = new DynamicEmitter();
    const pose = { x: Float32Array.from(m.vx), y: Float32Array.from(m.vy), z: Float32Array.from(m.vz), alphas: m.alphas };
    const placed = {
      x: 1000, y: 0, z: 1000, orientation: 0, pitch: 0, scaleXZ: 128, scaleY: 128, tint: null, textureColor: () => 0,
    };
    e.emit(m, pose, placed, view, new VertexWriter(64), new VertexWriter(64), new PickBuffer(), 0);
    const h = e.hull();
    expect(h.length).toBeGreaterThanOrEqual(3);
    const ys = h.map((p) => p.y), xs = h.map((p) => p.x);
    const tall = Math.max(...ys) - Math.min(...ys), wide = Math.max(...xs) - Math.min(...xs);
    expect(tall).toBeGreaterThan(wide * 3);
  });
});
