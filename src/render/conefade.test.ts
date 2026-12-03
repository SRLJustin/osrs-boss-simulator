import { describe, expect, it } from 'vitest';
import { OrbitCamera, type ViewState } from './camera';
import { CONE_FADE_FAR, FX_FLOATS, coneEyeFade, type LobbyDecor, type LobbyLight } from './fx';
import { buildLobbyFx } from './renderer';

// The lobby's ring as app/lobby.ts lays it out (zuk 7, jad 5, ocellus 3, sol 5 tiles; local units, floor centre 4160).
const C = 4160;
const light = (x: number, z: number, size: number): LobbyLight => ({
  x, z, radius: (size / 2 + 1) * 128, height: 14 * 128, color: [210 / 255, 170 / 255, 120 / 255],
});
const lights = [light(C, 5440, 7), light(5568, C, 5), light(C, 2624, 3), light(2752, C, 5)];
const decor: LobbyDecor = { floorX: C, floorZ: C, top: [0, 0, 0], horizon: [0, 0, 0], lights, embers: 0 };

function viewAt(yaw: number, pitch = 1536): ViewState {
  const cam = new OrbitCamera();
  cam.setFocus({ x: C, y: -50, z: C });
  cam.yaw = yaw;
  cam.pitch = pitch;
  return cam.view(1280, 800);
}

/** Cone alpha added along the ray from the eye to a floor point, as the fx shader draws it (additive). */
function coneLight(floats: Float32Array, first: number, count: number, v: ViewState, px: number, pz: number, fade: boolean): number {
  const e = [v.eyeX, v.eyeY, v.eyeZ];
  const d = [px - e[0]!, 0 - e[1]!, pz - e[2]!];
  const len = Math.hypot(d[0]!, d[1]!, d[2]!);
  const dir = d.map((x) => x / len);
  const vert = (i: number): Float32Array => floats.subarray(i * FX_FLOATS, i * FX_FLOATS + FX_FLOATS);
  const alphaOf = (p: Float32Array): number => {
    const vx = e[0]! - p[0]!, vy = e[1]! - p[1]!, vz = e[2]! - p[2]!;
    const facing = Math.abs((p[3]! * vx + p[4]! * vy + p[5]! * vz) / (Math.hypot(vx, vy, vz) * Math.hypot(p[3]!, p[4]!, p[5]!)));
    return p[9]! * facing * facing;
  };
  let sum = 0;
  for (let i = first; i < first + count; i += 3) {
    const a = vert(i), b = vert(i + 1), c = vert(i + 2);
    const e1 = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!], e2 = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
    const p = [dir[1]! * e2[2]! - dir[2]! * e2[1]!, dir[2]! * e2[0]! - dir[0]! * e2[2]!, dir[0]! * e2[1]! - dir[1]! * e2[0]!];
    const det = e1[0]! * p[0]! + e1[1]! * p[1]! + e1[2]! * p[2]!;
    if (Math.abs(det) < 1e-9) continue;
    const s = [e[0]! - a[0]!, e[1]! - a[1]!, e[2]! - a[2]!];
    const u = (s[0]! * p[0]! + s[1]! * p[1]! + s[2]! * p[2]!) / det;
    if (u < 0 || u > 1) continue;
    const q = [s[1]! * e1[2]! - s[2]! * e1[1]!, s[2]! * e1[0]! - s[0]! * e1[2]!, s[0]! * e1[1]! - s[1]! * e1[0]!];
    const w = (dir[0]! * q[0]! + dir[1]! * q[1]! + dir[2]! * q[2]!) / det;
    if (w < 0 || u + w > 1) continue;
    const t = (e2[0]! * q[0]! + e2[1]! * q[1]! + e2[2]! * q[2]!) / det;
    if (t <= 0 || t >= len) continue;
    const alpha = (1 - u - w) * alphaOf(a) + u * alphaOf(b) + w * alphaOf(c);
    sum += alpha * (fade ? coneEyeFade(t) : 1);
  }
  return sum;
}

describe('lobby cone eye fade', () => {
  const { floats, ranges } = buildLobbyFx(decor);
  const [first, count] = ranges.cones;
  const floor = [[3, 0], [0, 3], [-3, 0], [0, -3], [3, 3], [-3, -3]].map(([x, z]) => [C + x! * 128, C + z! * 128] as const);
  const spread = (fade: boolean, pitch?: number): number => {
    let lo = Infinity, hi = -Infinity;
    for (let yaw = 0; yaw < 16384; yaw += 1024) {
      const v = viewAt(yaw, pitch);
      for (const [x, z] of floor) {
        const a = coneLight(floats, first, count, v, x, z, fade);
        lo = Math.min(lo, a);
        hi = Math.max(hi, a);
      }
    }
    return hi - lo;
  };

  it('keeps the floor near the spawn equally lit at every camera yaw', () => {
    expect(spread(false)).toBeGreaterThan(0.05); // unfaded: the cone round the eye washes some yaws only
    // Vanilla and expanded pitch limits.
    for (const pitch of [512, 1024, 1536, 3064]) expect(spread(true, pitch)).toBeLessThan(0.01);
  }, 30000);

  it('leaves the other cones at the default camera as they were', () => {
    const v = viewAt(0);
    // Every cone but the one under the eye at yaw 0 (Ocellus, south) is past the fade.
    for (const l of [0, 1, 3]) {
      const per = count / lights.length;
      for (let i = first + l * per; i < first + (l + 1) * per; i++) {
        const o = i * FX_FLOATS;
        const dist = Math.hypot(floats[o]! - v.eyeX, floats[o + 1]! - v.eyeY, floats[o + 2]! - v.eyeZ);
        expect(dist).toBeGreaterThan(CONE_FADE_FAR);
      }
    }
  });
});
