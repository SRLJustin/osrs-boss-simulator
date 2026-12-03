// Tick clock (engine) and frame limiter (render): one time source, performance.now(); docs/render.md 12.4.

import type { Cycle, TickNo } from './types';

/** Fixed 600 ms tick scheduler on an accumulator; rendering never advances it. */
export interface TickClock {
  /** Start at tick 0 at time now. */
  start(now: number): void;
  /** Ticks due by now (0 while paused); caps the catch-up at maxCatchUp then resyncs. */
  due(now: number): number;
  /** Mark one due tick processed; returns its boundary time (packets stamped before it belong to it). */
  advance(): number;
  /** Last processed tick. */
  readonly tick: TickNo;
  /** Boundary time of the last processed tick. */
  readonly tickStart: number;
  /** 0..1 progress through the current tick (movement interpolation). */
  alpha(now: number): number;
  /** Fractional absolute client cycle at now. */
  cycle(now: number): Cycle;
  /** Pause (menus, unfocused tab) and resume without running the paused time. */
  pause(now: number): void;
  resume(now: number): void;
  readonly paused: boolean;
  /** Playback speed multiplier (0.5, 1, 2), switched at time now (ms). */
  setSpeed(speed: number, now: number): void;
}

/** FPS cap; 0 = unlimited (render every rAF). */
export type FpsCap = 0 | 30 | 60 | 90 | 120 | 144;

/** rAF gate: next = max(next + 1000/target, now), 1 ms slack (docs/render.md 12.4). */
export interface FrameLimiter {
  setCap(cap: FpsCap): void;
  /** True when a frame should be drawn in this rAF callback. */
  shouldRender(now: number): boolean;
  /** Measured fps over the last second. */
  readonly fps: number;
}

/** Factory src/engine exports as createTickClock. */
export type CreateTickClock = (opts?: { readonly maxCatchUp?: number }) => TickClock;
/** Factory src/render exports as createFrameLimiter. */
export type CreateFrameLimiter = (cap: FpsCap) => FrameLimiter;
