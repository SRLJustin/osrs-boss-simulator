import { describe, expect, it } from 'vitest';
import type { FpsCap } from '../shared';
import { createFrameLimiter } from './limiter';

/** Frames drawn in one second of rAF callbacks at `hz`. */
function drawn(cap: FpsCap, hz: number, ms = 1000): number {
  const l = createFrameLimiter(cap);
  let n = 0;
  for (let i = 0; i * (1000 / hz) < ms; i++) if (l.shouldRender(i * (1000 / hz))) n++;
  return n;
}

describe('createFrameLimiter', () => {
  it('a 144 cap on a 144 Hz display draws every frame (the 1 ms slack)', () => {
    expect(drawn(144, 144)).toBe(144);
  });

  it('caps 60 and 30 on a 144 Hz display', () => {
    expect(drawn(60, 144)).toBeGreaterThanOrEqual(58);
    expect(drawn(60, 144)).toBeLessThanOrEqual(61);
    expect(drawn(30, 144)).toBeGreaterThanOrEqual(29);
    expect(drawn(30, 144)).toBeLessThanOrEqual(31);
  });

  it('90 and 120 caps on 240 Hz', () => {
    expect(Math.abs(drawn(90, 240) - 90)).toBeLessThanOrEqual(2);
    expect(Math.abs(drawn(120, 240) - 120)).toBeLessThanOrEqual(2);
  });

  it('unlimited renders every callback', () => {
    expect(drawn(0, 240)).toBe(240);
  });

  it('after a stall draws one catch-up frame, then resumes the cap', () => {
    const l = createFrameLimiter(60);
    expect(l.shouldRender(0)).toBe(true);
    expect(l.shouldRender(10)).toBe(false);
    expect(l.shouldRender(500)).toBe(true);
    expect(l.shouldRender(504)).toBe(true);
    expect(l.shouldRender(508)).toBe(false);
    expect(l.shouldRender(516)).toBe(true);
  });

  it('measures fps over the last second', () => {
    const l = createFrameLimiter(0);
    for (let t = 0; t < 2000; t += 10) l.shouldRender(t);
    expect(l.fps).toBe(100);
  });
});
