import { describe, expect, it } from 'vitest';
import { CONE_ALPHA, DISC_SEGMENTS, FX_FLOATS, MASK_LIFT, RIM_ALPHA, SHADE_CENTRE, SHADE_EDGE, FxWriter, POOL_ALPHA, SHAFT_REACH, coneAlpha, emitEmbers, shaftAt, shaftDir, type LobbyDecor, type LobbyLight } from './fx';
import { buildLobbyFx, lobbyScene } from './renderer';

const decor: LobbyDecor = {
  floorX: 4096, floorZ: 4096,
  top: [0.14, 0.09, 0.11], horizon: [0.1, 0.07, 0.08],
  lights: [
    { x: 3000, z: 5000, radius: 450, height: 2000, color: [0.67, 0.18, 0.14] },
    { x: 5000, z: 5000, radius: 450, height: 2000, color: [0.67, 0.18, 0.14] },
  ],
  embers: 50,
};

const at = (f: Float32Array, v: number, k: number): number => f[v * FX_FLOATS + k]!;

describe('lobby fx', () => {
  it('builds a backdrop, a pool and a cone per light (the floor is the lobby map square)', () => {
    const { floats, ranges } = buildLobbyFx(decor);
    expect(ranges.backdrop[1]).toBe(6);
    expect(ranges.pools[1] % 2).toBe(0); // same geometry per light
    expect(ranges.cones[1]).toBeGreaterThan(0);
    expect(floats.length).toBe((ranges.cones[0] + ranges.cones[1]) * FX_FLOATS);
    // Pools sit on each boss, centre brightest.
    const firstPool = ranges.pools[0];
    expect(at(floats, firstPool, 0)).toBe(3000);
    expect(at(floats, firstPool, 9)).toBeGreaterThan(0);
    // Shafts rise above the floor (y up is negative) and lean away from the floor centre as they rise.
    let minY = 0;
    for (let v = ranges.cones[0]; v < ranges.cones[0] + ranges.cones[1]; v++) minY = Math.min(minY, at(floats, v, 1));
    expect(minY).toBeCloseTo(-2000 * SHAFT_REACH, 3);
  });

  it('leans each shaft a little straight outward from the spawn, landing on its boss', () => {
    const [left, right] = decor.lights as [LobbyLight, LobbyLight];
    expect(shaftAt(decor, left, 0)).toEqual([left.x, 0, left.z]);
    const lt = shaftAt(decor, left, 1), rt = shaftAt(decor, right, 1);
    expect(lt[0]).toBeLessThan(left.x - 200); // north-west boss leans north-west
    expect(rt[0]).toBeGreaterThan(right.x + 200); // north-east boss leans north-east
    expect(lt[2]).toBeGreaterThan(left.z);
    // A boss south of the spawn leans south, away from the spawn (no fixed lean toward the north).
    const south = { ...left, x: decor.floorX, z: decor.floorZ - 1000 };
    expect(shaftDir(decor, south)).toEqual([0, -1]);
    // Mostly upright: the top drifts less than a fifth of the height.
    const top = shaftAt(decor, left, 1);
    expect(Math.hypot(top[0] - left.x, top[2] - left.z)).toBeLessThan(0.2 * -top[1]);
    const centre = { ...left, x: decor.floorX, z: decor.floorZ };
    expect(shaftDir(decor, centre)).toEqual([0, 1]);
  });

  it('narrows each cone upward toward its source, widest on the boss', () => {
    const l = decor.lights[0]!;
    const { floats, ranges } = buildLobbyFx({ ...decor, lights: [l] });
    const spread = (pick: (y: number) => boolean): number => {
      let m = 0;
      for (let v = ranges.cones[0]; v < ranges.cones[0] + ranges.cones[1]; v++) {
        if (!pick(at(floats, v, 1))) continue;
        const c = shaftAt(decor, l, -at(floats, v, 1) / (l.height * SHAFT_REACH));
        m = Math.max(m, Math.hypot(at(floats, v, 0) - c[0], at(floats, v, 2) - c[2]));
      }
      return m;
    };
    const foot = spread((y) => y > -1), top = spread((y) => y < -l.height * SHAFT_REACH + 1);
    expect(foot).toBeGreaterThan(l.radius * 0.8);
    expect(top).toBeLessThan(foot * 0.5);
  });

  it('sets the pool and the shaft foot on the floor height under the boss', () => {
    const raised: LobbyDecor = { ...decor, lights: [{ ...decor.lights[0]!, y: -400 }] };
    const { floats, ranges } = buildLobbyFx(raised);
    expect(at(floats, ranges.pools[0], 1)).toBe(-401);
    expect(shaftAt(raised, raised.lights[0]!, 0)[1]).toBe(-400);
  });

  it('keeps the lights between the too intense first ones and the faint ones that looked absent', () => {
    expect(POOL_ALPHA).toBeGreaterThan(0.14);
    expect(POOL_ALPHA).toBeLessThan(0.36);
    expect(CONE_ALPHA).toBeGreaterThan(0.1);
    expect(CONE_ALPHA).toBeLessThan(0.34);
  });

  it('fades the shaft softly at its foot and out toward its top', () => {
    expect(coneAlpha(0)).toBeGreaterThan(0);
    expect(coneAlpha(0.1)).toBeGreaterThan(coneAlpha(0));
    expect(coneAlpha(0.2)).toBeGreaterThan(coneAlpha(0.6));
    expect(coneAlpha(1)).toBe(0);
  });

  it('embers move over time and stay inside their cone', () => {
    const a = new FxWriter(), b = new FxWriter();
    emitEmbers(decor, 1, [1, 0, 0], a);
    emitEmbers(decor, 1.5, [1, 0, 0], b);
    expect(a.count).toBeGreaterThan(0);
    expect(a.count % 6).toBe(0);
    expect(Array.from(a.floats())).not.toEqual(Array.from(b.floats()));
    for (let v = 0; v < a.count; v++) {
      const y = at(a.floats(), v, 1);
      expect(y).toBeLessThanOrEqual(20);
      expect(y).toBeGreaterThanOrEqual(-2020);
      const near = decor.lights.some((l) => {
        const c = shaftAt(decor, l, -y / (l.height * SHAFT_REACH));
        return Math.hypot(at(a.floats(), v, 0) - c[0], at(a.floats(), v, 2) - c[2]) < l.radius + 20;
      });
      expect(near).toBe(true);
    }
    const none = new FxWriter();
    emitEmbers({ ...decor, embers: 0 }, 1, [1, 0, 0], none);
    expect(none.count).toBe(0);
  });

  it('cuts a round floor: an opaque mask from the edge outward just over the floor, a faint rim on the edge', () => {
    const none = buildLobbyFx(decor).ranges;
    expect(none.mask[1]).toBe(0);
    expect(none.rim[1]).toBe(0);
    const R = 2048;
    const round: LobbyDecor = { ...decor, horizon: [0, 0, 0], disc: { radius: R, rim: [0.8, 0.7, 0.5] } };
    const { floats, ranges } = buildLobbyFx(round);
    expect(ranges.mask[1]).toBe(DISC_SEGMENTS * 6);
    for (let v = ranges.mask[0]; v < ranges.mask[0] + ranges.mask[1]; v++) {
      const r = Math.hypot(at(floats, v, 0) - round.floorX, at(floats, v, 2) - round.floorZ);
      expect(r).toBeGreaterThanOrEqual(R - 0.01);
      expect(at(floats, v, 1)).toBe(-MASK_LIFT);
      expect([at(floats, v, 6), at(floats, v, 7), at(floats, v, 8), at(floats, v, 9)]).toEqual([0, 0, 0, 1]);
    }
    // Rim: over the mask, brightest exactly on the edge, faint.
    let peak = 0;
    for (let v = ranges.rim[0]; v < ranges.rim[0] + ranges.rim[1]; v++) {
      expect(at(floats, v, 1)).toBeLessThan(-MASK_LIFT);
      const a = at(floats, v, 9);
      if (a > 0) expect(Math.hypot(at(floats, v, 0) - round.floorX, at(floats, v, 2) - round.floorZ)).toBeCloseTo(R, 0);
      peak = Math.max(peak, a);
    }
    expect(peak).toBeCloseTo(RIM_ALPHA, 6);
    // Shade: over the floor, under the mask, inside the edge, darker toward it.
    expect(none.shade[1]).toBe(0);
    let inner = 1, outer = 0;
    for (let v = ranges.shade[0]; v < ranges.shade[0] + ranges.shade[1]; v++) {
      const y = at(floats, v, 1), a = at(floats, v, 9);
      expect(y).toBeLessThan(0);
      expect(y).toBeGreaterThan(-MASK_LIFT);
      const r = Math.hypot(at(floats, v, 0) - round.floorX, at(floats, v, 2) - round.floorZ);
      expect(r).toBeLessThanOrEqual(R + 0.01);
      if (r < 1) inner = Math.min(inner, a);
      if (r > R - 1) outer = Math.max(outer, a);
    }
    expect(inner).toBeCloseTo(SHADE_CENTRE, 6);
    expect(outer).toBeCloseTo(SHADE_EDGE, 6);
    expect(RIM_ALPHA).toBeLessThan(0.4);
  });

  it('gives the lobby a flat pickable grid', () => {
    const s = lobbyScene({ regions: [], planes: [0], baseX: 6400, baseY: 6400, terrainPaint: null, size: 64, lobby: decor });
    expect(s.grid.width).toBe(64);
    expect(s.grid.height).toBe(64);
    expect(s.grid.heightAt(4000, 4000, 0)).toBe(0);
    expect(s.opaqueCount).toBe(0);
  });
});
