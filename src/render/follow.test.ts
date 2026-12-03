import { describe, expect, it } from 'vitest';
import { CameraFollow, FOLLOW_SNAP, followCycle } from './follow';

describe('followCycle (client focal step)', () => {
  it('moves a sixteenth of the gap, truncated', () => {
    expect(followCycle(0, 0, 160, -160)).toEqual([10, -10]);
    expect(followCycle(0, 0, 15, -15)).toEqual([0, 0]);
    expect(followCycle(100, 100, 132, 100)).toEqual([102, 100]);
  });

  it('snaps when either axis is past 500', () => {
    expect(followCycle(0, 0, 500, 500)).toEqual([31, 31]);
    expect(followCycle(0, 0, 501, 0)).toEqual([501, 0]);
    expect(followCycle(0, 0, 0, -501)).toEqual([0, -501]);
  });
});

describe('CameraFollow', () => {
  it('starts on the player', () => {
    const f = new CameraFollow();
    expect(f.frame(1000.4, 6464, 6464)).toEqual([6464, 6464]);
  });

  it('lags a running player by about a tile and settles after it stops', () => {
    const f = new CameraFollow();
    let x = 6400;
    f.frame(0, x, 6400);
    // Run east at 8 fine units per cycle (2 tiles per tick), 144 fps.
    let shown = 0;
    for (let t = 0; t <= 300 * 20; t += 1000 / 144) {
      const c = t / 20;
      x = 6400 + Math.min(c, 300) * 8;
      shown = f.frame(c, x, 6400)[0];
    }
    // Steady lag = 16 * speed (128) plus the truncation, never locked on.
    expect(x - shown).toBeGreaterThan(120);
    expect(x - shown).toBeLessThan(150);
    for (let c = 300; c < 600; c++) shown = f.frame(c, x, 6400)[0];
    expect(x - shown).toBeGreaterThanOrEqual(0);
    expect(x - shown).toBeLessThan(16);
  });

  it('moves smoothly between frames at 144 fps (no per-cycle jump)', () => {
    const f = new CameraFollow();
    f.frame(0, 0, 0);
    let prev = f.frame(0, 0, 0)[0];
    let maxStep = 0;
    for (let t = 0; t < 2000; t += 1000 / 144) {
      const c = t / 20;
      const x = f.frame(c, 400, 0)[0];
      maxStep = Math.max(maxStep, Math.abs(x - prev));
      prev = x;
    }
    // A cycle step at 400 off is 25; a frame (1/2.88 cycle) shows about a third of it.
    expect(maxStep).toBeLessThan(10);
    expect(prev).toBeGreaterThan(380);
  });

  it('jumps to a teleport at once', () => {
    const f = new CameraFollow();
    f.frame(0, 0, 0);
    expect(f.frame(1.5, FOLLOW_SNAP + 200, 0)).toEqual([FOLLOW_SNAP + 200, 0]);
  });

  it('restarts on the player after reset', () => {
    const f = new CameraFollow();
    f.frame(0, 0, 0);
    f.reset();
    expect(f.frame(5, 300, 300)).toEqual([300, 300]);
  });
});
