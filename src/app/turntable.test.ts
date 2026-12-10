import { describe, expect, it } from 'vitest';
import { JAU14 } from '../shared';
import { TURN, YAW_PER_PX, createTurntable } from './turntable';

/** Total yaw from stepping a turntable from t0 to t1 every `ms`. */
function run(t: ReturnType<typeof createTurntable>, t0: number, t1: number, ms: number): number {
  let sum = 0;
  for (let now = t0 + ms; now <= t1 + 1e-9; now += ms) sum += t.step(now);
  return sum;
}

describe('turntable', () => {
  it('follows a drag 1:1, one turn per TURN.pxPerTurn, and steps nothing while held', () => {
    const t = createTurntable(0);
    t.grab(500, 0);
    expect(t.dragging).toBe(true);
    let sum = 0;
    for (let i = 1; i <= 60; i++) {
      sum += t.drag(500 + i * 10, i * 16);
      expect(t.step(i * 16)).toBe(0);
    }
    expect(sum).toBeCloseTo(600 * YAW_PER_PX, 9);
    expect(-YAW_PER_PX * TURN.pxPerTurn).toBe(JAU14);
    expect(t.drag(0, 2000) + 0).not.toBe(0); // still held
  });

  it('keeps turning after release at the drag speed and eases out, the same at 30 and 144 fps', () => {
    const fling = (fps: number): { total: number; first: number; speed: number } => {
      const t = createTurntable(0);
      t.grab(0, 0);
      for (let i = 1; i <= 10; i++) t.drag(i * 8, i * 10); // 800 px/s
      t.release(100);
      const d = t.step(100 + 1000 / fps);
      const total = d + run(t, 100 + 1000 / fps, 100 + 3000, 1000 / fps);
      return { total, first: d * fps, speed: t.speed };
    };
    const want = 800 * YAW_PER_PX;
    const a = fling(30), b = fling(144);
    // Starts at the drag's speed (a little under after the first frame's decay), the drag's way.
    expect(Math.abs(a.first)).toBeLessThanOrEqual(Math.abs(want));
    expect(Math.abs(b.first)).toBeGreaterThan(Math.abs(want) * 0.9);
    expect(Math.sign(a.first)).toBe(Math.sign(want));
    // Coasts speed * tau in all at either frame rate, then stops (inside 3 s; the idle turn has not begun).
    expect(Math.abs(a.total - b.total)).toBeLessThan(1);
    expect(Math.abs(a.total)).toBeLessThanOrEqual(Math.abs(want) * TURN.inertiaTau * 1.01);
    expect(Math.abs(a.total)).toBeGreaterThan(Math.abs(want) * TURN.inertiaTau * 0.97);
    expect(a.speed).toBe(0);
  });

  it('caps a wild fling and gives a slow release (pointer at rest) no inertia', () => {
    const t = createTurntable(0);
    t.grab(0, 0);
    t.drag(5000, 10);
    t.release(10);
    expect(Math.abs(t.speed)).toBeLessThanOrEqual(TURN.maxSpin);
    const s = createTurntable(0);
    s.grab(0, 0);
    s.drag(100, 50);
    s.release(400); // held still for 350 ms first
    expect(s.speed).toBe(0);
  });

  it('starts a slow idle turn a few seconds after the last interaction, easing in, the same at any frame rate', () => {
    const idleAt = (fps: number, until: number): number => {
      const t = createTurntable(0);
      return run(t, 0, until, 1000 / fps);
    };
    expect(idleAt(60, TURN.idleDelay - 50)).toBe(0);
    const later = idleAt(60, TURN.idleDelay + 10_000);
    expect(later).toBeGreaterThan(0);
    // Eased in: less than the full idle speed over those 10 s, more than half of it.
    expect(later).toBeLessThan(TURN.idleSpeed * 10);
    expect(later).toBeGreaterThan(TURN.idleSpeed * 10 * 0.8);
    // Within one 30 fps frame of idle turn (where the delay ends falls on a frame).
    expect(Math.abs(idleAt(30, TURN.idleDelay + 10_000) - later)).toBeLessThan(TURN.idleSpeed * 0.05);
    // Slow: a full turn takes tens of seconds.
    expect(JAU14 / TURN.idleSpeed).toBeGreaterThan(30);
  });

  it('holds the idle turn off while hold is on (the dock hovered) and eases it out', () => {
    const t = createTurntable(0);
    run(t, 0, TURN.idleDelay + 5000, 16);
    expect(t.speed).toBeGreaterThan(TURN.idleSpeed * 0.9);
    t.hold(true, TURN.idleDelay + 5000);
    const during = run(t, TURN.idleDelay + 5000, TURN.idleDelay + 20_000, 16);
    expect(t.speed).toBeLessThan(TURN.idleSpeed * 0.01);
    // Eased out, not stopped dead: some turn in the first second only.
    expect(during).toBeGreaterThan(0);
    expect(during).toBeLessThan(TURN.idleSpeed * TURN.idleTau * 1.1);
    t.hold(false, TURN.idleDelay + 20_000);
    expect(run(t, TURN.idleDelay + 20_000, TURN.idleDelay * 2 + 20_000 - 50, 16)).toBeLessThan(1);
  });

  it('stop drops inertia and idle and restarts the idle delay, but keeps a drag held', () => {
    const t = createTurntable(0);
    run(t, 0, 10_000, 16);
    t.stop(10_000);
    expect(t.speed).toBe(0);
    expect(run(t, 10_000, 10_000 + TURN.idleDelay - 50, 16)).toBe(0);
    t.grab(0, 20_000);
    t.stop(20_010);
    expect(t.dragging).toBe(true);
    expect(t.drag(12, 20_020)).toBeCloseTo(12 * YAW_PER_PX, 9);
  });
});
