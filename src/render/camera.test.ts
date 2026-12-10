import { describe, expect, it } from 'vitest';
import {
  NEAR, OrbitCamera, PITCH_MAX, PITCH_MAX_EXPANDED, PITCH_MIN, PITCH_MIN_EXPANDED, ZOOM_DEFAULT, ZOOM_INNER_MAX, ZOOM_MAX, ZOOM_MIN,
  yawToward, zoomFov,
  pixelRay, projectPoint, toView, viewProjection, type ViewState,
} from './camera';
import { COSINE14, SINE14 } from './trig';

/** RuneLite Perspective.localToCanvasCpu in integers (x east, y north, z height). */
function rlProject(v: ViewState, x: number, yNorth: number, height: number): [number, number] | null {
  x -= Math.round(v.eyeX);
  yNorth -= Math.round(v.eyeZ);
  height -= Math.round(v.eyeY);
  const ps = SINE14[v.pitch]!, pc = COSINE14[v.pitch]!, ys = SINE14[v.yaw]!, yc = COSINE14[v.yaw]!;
  const x1 = (x * yc + yNorth * ys) >> 16;
  const y1 = (yNorth * yc - x * ys) >> 16;
  const y2 = (height * pc - y1 * ps) >> 16;
  const z1 = (y1 * pc + height * ps) >> 16;
  if (z1 < 50) return null;
  return [Math.trunc(v.width / 2 + (x1 * v.scale) / z1), Math.trunc(v.height / 2 + (y2 * v.scale) / z1)];
}

function cam(yaw: number, pitch: number): OrbitCamera {
  const c = new OrbitCamera();
  c.setFocus({ x: 6400, y: -200, z: 6400 });
  c.yaw = yaw;
  c.pitch = pitch;
  return c;
}

describe('projection', () => {
  it('puts the focus at the viewport centre', () => {
    const v = cam(3000, 2000).view(800, 600);
    const p = projectPoint(v, 6400, -200, 6400)!;
    expect(p.x).toBeCloseTo(400, 6);
    expect(p.y).toBeCloseTo(300, 6);
  });

  it('agrees with the integer RuneLite formula within 1 px', () => {
    for (const [yaw, pitch] of [[0, 1024], [4096, 2000], [9000, 3000], [15000, 1500]] as const) {
      const v0 = cam(yaw, pitch).view(765, 503);
      const v = { ...v0, eyeX: Math.round(v0.eyeX), eyeY: Math.round(v0.eyeY), eyeZ: Math.round(v0.eyeZ) };
      for (const [x, y, z] of [[6400, 0, 6400], [6000, -300, 6900], [7000, -50, 6100]] as const) {
        const a = projectPoint(v, x, y, z)!;
        const b = rlProject(v, x, z, y)!;
        expect(Math.abs(a.x - b[0])).toBeLessThanOrEqual(1.5);
        expect(Math.abs(a.y - b[1])).toBeLessThanOrEqual(1.5);
      }
    }
  });

  it('yaw 0 looks north: a point north of the focus is farther; up (negative y) is up on screen', () => {
    const v = cam(0, 1536).view(800, 600);
    const t = new Float64Array(3);
    toView(v, 6400, -200, 7400, t);
    const t0 = new Float64Array(3);
    toView(v, 6400, -200, 6400, t0);
    expect(t[2]!).toBeGreaterThan(t0[2]!);
    expect(projectPoint(v, 6400, -600, 6400)!.y).toBeLessThan(300);
    expect(projectPoint(v, 6600, -200, 6400)!.x).toBeGreaterThan(400);
  });

  it('the GL matrix gives the same pixels and reverse-Z depth 2*NEAR/depth - 1', () => {
    const v = cam(7000, 2500).view(1024, 768);
    const m = viewProjection(v);
    const [x, y, z] = [6100, -400, 6700];
    const cx = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
    const cy = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
    const cz = m[2]! * x + m[6]! * y + m[10]! * z + m[14]!;
    const cw = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
    const p = projectPoint(v, x, y, z)!;
    expect(((cx / cw + 1) / 2) * 1024).toBeCloseTo(p.x, 1);
    expect(((1 - cy / cw) / 2) * 768).toBeCloseTo(p.y, 1);
    const t = new Float64Array(3);
    toView(v, x, y, z, t);
    expect(cz / cw).toBeCloseTo((2 * NEAR) / t[2]! - 1, 5);
  });

  it('pixelRay through the centre points at the focus', () => {
    const v = cam(1234, 2222).view(640, 480);
    const r = pixelRay(v, 320, 240);
    const d = [6400 - v.eyeX, -200 - v.eyeY, 6400 - v.eyeZ];
    const len = (a: number[]): number => Math.hypot(...a);
    for (let i = 0; i < 3; i++) expect(r[i]! / len(r)).toBeCloseTo(d[i]! / len(d), 6);
  });

  it('a lens shift moves the picture on screen alike in the CPU projection, the GL matrix and pixelRay', () => {
    const c = cam(7000, 2500);
    c.setShift(180, -60);
    const v = c.view(1024, 768);
    expect([v.cx, v.cy]).toEqual([512 + 180, 384 - 60]);
    const p = projectPoint(v, 6400, -200, 6400)!;
    expect(p.x).toBeCloseTo(692, 6);
    expect(p.y).toBeCloseTo(324, 6);
    const m = viewProjection(v);
    const [x, y, z] = [6100, -400, 6700];
    const cx = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
    const cy = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
    const cw = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
    const q = projectPoint(v, x, y, z)!;
    expect(((cx / cw + 1) / 2) * 1024).toBeCloseTo(q.x, 1);
    expect(((1 - cy / cw) / 2) * 768).toBeCloseTo(q.y, 1);
    const r = pixelRay(v, 692, 324);
    const d = [6400 - v.eyeX, -200 - v.eyeY, 6400 - v.eyeZ];
    const len = (a: number[]): number => Math.hypot(...a);
    for (let i = 0; i < 3; i++) expect(r[i]! / len(r)).toBeCloseTo(d[i]! / len(d), 6);
  });
});

describe('OrbitCamera limits', () => {
  it('clamps pitch and wraps yaw', () => {
    const c = new OrbitCamera();
    c.rotate(-100, -99999);
    expect([c.yaw, c.pitch]).toEqual([16284, PITCH_MIN]);
    c.rotate(100, 99999);
    expect([c.yaw, c.pitch]).toEqual([0, PITCH_MAX]);
    c.setLimits({ expandPitch: true, innerLimit: false, outerLimit: 0 });
    c.rotate(0, 99999);
    expect(c.pitch).toBe(PITCH_MAX_EXPANDED);
    c.rotate(0, -99999);
    expect(c.pitch).toBe(PITCH_MIN_EXPANDED);
    expect([PITCH_MIN_EXPANDED, PITCH_MAX_EXPANDED]).toEqual([1, 4160]);
  });

  it('clamps zoom to vanilla 128..896, inner limit 1400 with the camera plugin', () => {
    const c = new OrbitCamera();
    c.zoomBy(10000);
    expect(c.zoom).toBe(ZOOM_MAX);
    c.setLimits({ expandPitch: false, innerLimit: true, outerLimit: 0 });
    c.zoomBy(10000);
    expect(c.zoom).toBe(1400);
    expect(ZOOM_INNER_MAX).toBe(1400);
    c.zoomBy(-10000);
    expect(c.zoom).toBe(ZOOM_MIN);
  });

  it('the outer limit adjust moves the outer limit by -400..400', () => {
    const c = new OrbitCamera();
    c.setLimits({ expandPitch: false, innerLimit: false, outerLimit: 50 });
    c.zoomBy(-10000);
    expect(c.zoom).toBe(ZOOM_MIN - 50);
    c.setLimits({ expandPitch: false, innerLimit: false, outerLimit: 1000 });
    c.zoomBy(-10000);
    expect(c.zoom).toBe(-272);
    expect(c.view(800, 600).scale).toBeGreaterThan(0);
    c.setLimits({ expandPitch: false, innerLimit: false, outerLimit: -1000 });
    expect(c.zoom).toBe(528);
  });

  it('maps zoom to the fov as viewport_setfov: 2^(v / 256 + 7)', () => {
    expect([zoomFov(-272), zoomFov(128), zoomFov(ZOOM_DEFAULT), zoomFov(896), zoomFov(1400)]).toEqual([61, 181, 512, 1448, 5668]);
    const c = new OrbitCamera();
    expect(c.view(512, 334).scale).toBe(512);
  });

  it('faceNorth resets yaw', () => {
    const c = new OrbitCamera();
    c.rotate(5000, 0);
    c.faceNorth();
    expect(c.yaw).toBe(0);
  });
});

describe('yawToward', () => {
  it('is 0 north, 4096 west, 8192 south, 12288 east', () => {
    expect([yawToward(0, 0, 0, 5), yawToward(0, 0, -5, 0), yawToward(0, 0, 0, -5), yawToward(0, 0, 5, 0)]).toEqual([0, 4096, 8192, 12288]);
  });

  it('puts the target straight ahead: centred on screen, above the focus', () => {
    // Player at tile (10, 10), target at (19, 0): south-east, like Jad from the Fight Caves start.
    const c = new OrbitCamera();
    c.setFocus({ x: 10 * 128 + 64, y: 0, z: 10 * 128 + 64 });
    c.yaw = yawToward(10, 10, 19, 0);
    c.pitch = 2200;
    const p = projectPoint(c.view(1000, 600), 19 * 128 + 64, 0, 0 * 128 + 64)!;
    expect(Math.abs(p.x - 500)).toBeLessThan(2);
    expect(p.y).toBeLessThan(300);
  });
});
