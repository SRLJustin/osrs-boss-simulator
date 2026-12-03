import { describe, expect, it } from 'vitest';
import { cameraCycle, createCameraMotion, type CameraMotionState } from './camera';

const fresh = (): CameraMotionState => ({ yawSpeed: 0, pitchSpeed: 0, lastX: 0, lastY: 0 });
const none = { yaw: 0, pitch: 0 } as const;

describe('cameraCycle', () => {
  it('ramps a held key half way to the target speed each cycle (client integer maths)', () => {
    const s = fresh();
    const steps = [1, 2, 3, 4, 5].map(() => cameraCycle(s, { yaw: 1, pitch: 0 }, null)[0]);
    // Speeds 96, 144, 168, 180, 186 -> steps of speed / 2.
    expect(steps).toEqual([48, 72, 84, 90, 93]);
  });

  it('halves the speed each cycle after release instead of stopping dead', () => {
    const s = fresh();
    for (let i = 0; i < 20; i++) cameraCycle(s, { yaw: -1, pitch: 1 }, null);
    expect(s.yawSpeed).toBe(-191);
    expect(s.pitchSpeed).toBe(95);
    const after = [1, 2, 3].map(() => cameraCycle(s, none, null));
    expect(after).toEqual([[-47, 23], [-23, 11], [-11, 5]]);
  });

  it('lags a middle drag behind the mouse: the remembered point closes half the gap per cycle', () => {
    const s = fresh();
    // Mouse jumps 40 px right and stays: yaw falls (drag right turns like the Left arrow).
    const steps = [1, 2, 3, 4].map(() => cameraCycle(s, none, { x: 40, y: 0 })[0]);
    expect(steps).toEqual([-320, -160, -80, -40]);
    expect(s.lastX).toBe(37);
  });

  it('moves pitch up when dragging down', () => {
    const s = fresh();
    expect(cameraCycle(s, none, { x: 0, y: 10 })[1]).toBe(80);
  });
});

describe('drag distance per turn (JAU14: 16384 yaw per turn, pitch 1024..3064)', () => {
  // Drag `px` along one axis at `perCycle` px per 20 ms cycle, then hold still until the camera stops.
  const total = (px: number, perCycle: number, axis: 'x' | 'y'): number => {
    const s = fresh();
    let sum = 0, at = 0;
    const step = (): void => {
      const [dy, dp] = cameraCycle(s, none, axis === 'x' ? { x: at, y: 0 } : { x: 0, y: at });
      sum += axis === 'x' ? dy : dp;
    };
    while (at < px) {
      at = Math.min(px, at + perCycle);
      step();
    }
    for (let i = 0; i < 40; i++) step();
    return Math.abs(sum);
  };

  it('turns a full circle for about 1024 px of brisk drag, as the client (8 per px of lag per cycle)', () => {
    // An 8x unit mix-up (client 2048-unit constants on the 16384-unit yaw) would turn it in 128 px.
    const t = total(1024, 8, 'x');
    expect(t).toBeGreaterThan(16384 * 0.95);
    expect(t).toBeLessThanOrEqual(16384);
  });

  it('turns half as far for a 1 px per cycle crawl (the client snaps a 1 px lag)', () => {
    expect(total(1024, 1, 'x')).toBe(8 * 1024);
  });

  it('sweeps the vanilla pitch range (2040) in about 128 px of brisk drag', () => {
    const t = total(128, 8, 'y');
    expect(t).toBeGreaterThan(2040 * 0.95);
    expect(t).toBeLessThanOrEqual(2048);
  });

  it('turns a held arrow key at 96 per cycle, a full circle in about 3.4 s', () => {
    const s = fresh();
    let sum = 0, cycles = 0;
    while (sum < 16384) {
      sum += cameraCycle(s, { yaw: 1, pitch: 0 }, null)[0];
      cycles++;
    }
    expect(cycles * 20).toBeGreaterThan(3300);
    expect(cycles * 20).toBeLessThan(3500);
  });
});

describe('createCameraMotion', () => {
  it('turns the same total at 30 and 144 fps', () => {
    const run = (fps: number): number => {
      const m = createCameraMotion();
      let yaw = 0;
      for (let t = 0; t <= 1000; t += 1000 / fps) yaw += m.frame(t, { yaw: 1, pitch: 0 }, null, 1)[0];
      yaw += m.frame(1000, { yaw: 1, pitch: 0 }, null, 1)[0];
      return yaw;
    };
    expect(Math.abs(run(30) - run(144))).toBeLessThan(1e-6);
  });

  it('spreads a cycle step over the frames inside it', () => {
    const m = createCameraMotion();
    m.frame(0, { yaw: 1, pitch: 0 }, null, 1);
    const a = m.frame(20, { yaw: 1, pitch: 0 }, null, 1)[0]; // cycle 1 begins: step 48, 0 of it shown
    const b = m.frame(30, { yaw: 1, pitch: 0 }, null, 1)[0]; // half way
    expect(a).toBe(0);
    expect(b).toBe(24);
  });

  // Drag `css` px right from x=100 at 8 css px per cycle with drag scale k; total yaw once it settles.
  const dragYaw = (css: number, k?: number, perCycle = 8): number => {
    const m = createCameraMotion();
    m.startDrag(100, 50, k);
    let yaw = 0, at = 0, t = 0;
    m.frame(t, none, { x: 100, y: 50 }, 1);
    while (at < css || t < 2000) {
      at = Math.min(css, at + perCycle);
      t += 20;
      yaw += m.frame(t, none, { x: 100 + at, y: 50 }, 1)[0];
    }
    return yaw;
  };

  it('turns a drag of N CSS px exactly as N * scale client px (Middle-mouse drag speed)', () => {
    const cycles = (px: number, perCycle: number): number => {
      const s = fresh();
      s.lastX = 100;
      s.lastY = 50;
      let yaw = 0, at = 0;
      for (let i = 0; i < 100; i++) {
        at = Math.min(px, at + perCycle);
        yaw += cameraCycle(s, none, { x: 100 + at, y: 50 })[0];
      }
      return yaw;
    };
    expect(dragYaw(512)).toBe(cycles(512, 8));
    expect(dragYaw(512, 0.5)).toBe(dragYaw(256, 1, 4));
    expect(dragYaw(256, 2)).toBe(dragYaw(512, 1, 16));
    expect(dragYaw(512, 0.5)).not.toBe(dragYaw(512));
  });

  it('no speed setting scales the middle drag: 100 px turns the same at Keyboard speed 1 and 5', () => {
    const drag = (keyMul: number): number => {
      const m = createCameraMotion();
      m.startDrag(100, 50);
      let yaw = 0;
      m.frame(0, none, { x: 100, y: 50 }, keyMul);
      for (let t = 20; t <= 2000; t += 20) yaw += m.frame(t, none, { x: Math.min(200, 100 + t / 2.5), y: 50 }, keyMul)[0];
      return yaw;
    };
    expect(drag(5)).toBe(drag(1));
    expect(Math.abs(drag(1))).toBeGreaterThan(1600);
    expect(Math.abs(drag(1))).toBeLessThan(1800);
  });
});
