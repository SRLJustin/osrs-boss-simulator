// The drawn time of a frame. Every start time in a snapshot (seqs, projectiles, spotanims, hitsplats) is on the
// engine's timeline (tick * 30 cycles); the tick clock can run ticks the engine never saw (countdown, catch-up
// resync), so the frame takes the engine's cycleBase plus the clock's progress through the current tick.

import { CYCLES_PER_TICK, type Cycle, type TickClock } from '../shared';

export interface FrameTime {
  readonly cycle: Cycle;
  readonly alpha: number;
}

export function frameTime(clock: Pick<TickClock, 'tick' | 'cycle' | 'alpha'>, cycleBase: Cycle, now: number): FrameTime {
  const into = Math.max(0, clock.cycle(now) - clock.tick * CYCLES_PER_TICK);
  return { cycle: cycleBase + into, alpha: clock.alpha(now) };
}
