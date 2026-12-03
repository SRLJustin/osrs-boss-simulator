import { describe, expect, it } from 'vitest';
import { OrbitCamera, pixelRay, projectPoint } from './camera';
import { DynamicEmitter, type Placement } from './dynamic';
import { itemLight, lightModel } from './lighting';
import { BOUNDS_ONLY_PAD, BOX_MIN_HALF, PickBuffer, modelBox, rayEntry } from './pick';
import { newPose } from './pose';
import { testModel } from './testModel';
import { VertexWriter } from './vertices';

const cam = new OrbitCamera();
cam.setFocus({ x: 1000, y: 0, z: 1000 });
const view = cam.view(800, 600);
const at: Placement = { x: 1000, y: 0, z: 1000, orientation: 0, pitch: 0, scaleXZ: 128, scaleY: 128, tint: null, textureColor: () => 0 };

/** A small pyramid: base +-8, apex 20 up (a thin model such as a Void Rift). */
const tiny = lightModel(testModel({
  verts: [[-8, 0, -8], [8, 0, -8], [8, 0, 8], [-8, 0, 8], [0, -20, 0]],
  faces: [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]],
}), itemLight(0, 0));

const emit = (boundsOnly: boolean): PickBuffer => {
  const pick = new PickBuffer();
  new DynamicEmitter().emit(tiny, newPose(tiny), { ...at, boundsOnly }, view, new VertexWriter(64), new VertexWriter(64), pick, 3);
  return pick;
};
const screen = (x: number, y: number, z: number) => projectPoint(view, 1000 + x, y, 1000 + z)!;

describe('modelBox (Model.calculateBoundingBox)', () => {
  it('holds the origin, keeps x / z half sizes at least 32, pads bounds-only models by 8, leaves y as is', () => {
    const b = modelBox([-8, 8, 0], [-100, -90, -95], [-8, 8, 0], 3, false);
    expect(b).toEqual({ cx: 0, cy: -50, cz: 0, hx: BOX_MIN_HALF, hy: 50, hz: BOX_MIN_HALF });
    const o = modelBox([-8, 8], [0, 0], [-8, 8], 2, true);
    expect(o.hx).toBe(BOX_MIN_HALF + BOUNDS_ONLY_PAD);
    expect(o.hz).toBe(BOX_MIN_HALF + BOUNDS_ONLY_PAD);
    expect(o.hy).toBe(0);
  });

  it('keeps a big model its own extents, centred between min and max', () => {
    const b = modelBox([-300, 100], [-400, 0], [-50, 250], 2, true);
    expect(b).toEqual({ cx: -100, cy: -200, cz: 100, hx: 200 + BOUNDS_ONLY_PAD, hy: 200, hz: 150 + BOUNDS_ONLY_PAD });
  });
});

describe('rayEntry', () => {
  it('hits a box the ray crosses, misses beside it', () => {
    const box = { cx: 0, cy: 0, cz: 0, hx: 40, hy: 5, hz: 40 };
    const p = screen(39, 0, 0);
    expect(rayEntry(view.eyeX, view.eyeY, view.eyeZ, pixelRay(view, p.x, p.y), 1000, 0, 1000, box)).toBeGreaterThan(0);
    const q = screen(60, 0, 0);
    expect(rayEntry(view.eyeX, view.eyeY, view.eyeZ, pixelRay(view, q.x, q.y), 1000, 0, 1000, box)).toBe(-1);
  });
});

describe('PickBuffer', () => {
  it('picks a size-1 npc anywhere in its padded box, far outside its triangles', () => {
    const pick = emit(true);
    const inBox = screen(35, 0, 0);
    expect(pick.hit(inBox.x, inBox.y)).toEqual([3]);
    const beyond = screen(45, 0, 0);
    expect(pick.hit(beyond.x, beyond.y)).toEqual([]);
  });

  it('needs a face within 5 px on other models', () => {
    const pick = emit(false);
    const inBox = screen(35, 0, 0);
    expect(pick.hit(inBox.x, inBox.y)).toEqual([]);
    const centre = screen(0, 0, 0);
    expect(pick.hit(centre.x, centre.y)).toEqual([3]);
  });

  it('tests face screen boxes with a 5 px margin, back faces included, inside the box only', () => {
    const pick = new PickBuffer();
    const big = { cx: 0, cy: 0, cz: 0, hx: 1e6, hy: 1e6, hz: 1e6 };
    pick.box(1, 1000, 0, 1000, big, false, view);
    // Winding does not matter: only the face's screen bounding box counts.
    pick.face(1, 400, 300, 380, 300, 400, 280, 500);
    expect(pick.hit(405, 300)).toEqual([1]);
    expect(pick.hit(406, 300)).toEqual([]);
    expect(pick.hit(382, 282)).toEqual([1]);
    // Off the box: no face counts.
    const small = new PickBuffer();
    small.box(1, 5000, 0, 5000, { cx: 0, cy: 0, cz: 0, hx: 32, hy: 0, hz: 32 }, false, view);
    small.face(1, 400, 300, 380, 300, 400, 280, 500);
    expect(small.hit(400, 300)).toEqual([]);
  });

  it('returns owners nearest first', () => {
    const pick = new PickBuffer();
    const big = { cx: 0, cy: 0, cz: 0, hx: 1e6, hy: 1e6, hz: 1e6 };
    pick.box(0, 1000, 0, 1000, big, false, view);
    pick.box(1, 1000, 0, 1000, big, false, view);
    pick.face(0, 0, 0, 10, 0, 0, 10, 500);
    pick.face(1, 0, 0, 10, 0, 0, 10, 300);
    pick.face(0, 0, 0, 10, 0, 0, 10, 200);
    expect(pick.hit(2, 2)).toEqual([0, 1]);
    expect(pick.hit(20, 20)).toEqual([]);
  });
});
