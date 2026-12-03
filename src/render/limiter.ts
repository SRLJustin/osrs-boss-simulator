// rAF frame gate (docs/render.md 12.4): draw when now >= next - 1 ms, then next = max(next + 1000/target, now).
// Keeps the cap's phase on any refresh rate; after a stall at most one catch-up frame. Never touches ticks.

import type { CreateFrameLimiter, FpsCap, FrameLimiter } from '../shared';

const SLACK_MS = 1;

export const createFrameLimiter: CreateFrameLimiter = (initial: FpsCap): FrameLimiter => {
  let cap: FpsCap = initial;
  let next = -Infinity;
  const stamps: number[] = [];
  let fps = 0;
  return {
    setCap(c) {
      cap = c;
      next = -Infinity;
    },
    shouldRender(now) {
      if (cap !== 0) {
        if (now < next - SLACK_MS) return false;
        next = next === -Infinity ? now + 1000 / cap : Math.max(next + 1000 / cap, now);
      }
      stamps.push(now);
      while (stamps.length > 0 && stamps[0]! <= now - 1000) stamps.shift();
      fps = stamps.length;
      return true;
    },
    get fps() {
      return fps;
    },
  };
};
