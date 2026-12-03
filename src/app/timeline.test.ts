import { describe, expect, it } from 'vitest';
import { CYCLES_PER_TICK, TICK_MS } from '../shared';
import { createTickClock } from '../engine';
import { frameTime } from './timeline';

describe('frameTime', () => {
  it('stays on the engine timeline after countdown ticks the engine never ran', () => {
    const clock = createTickClock({ maxCatchUp: 5 });
    clock.start(0);
    // A 3-tick countdown: the clock advances, the engine stays at tick 0 (cycleBase 0).
    let now = 0;
    for (let i = 0; i < 3; i++) {
      now += TICK_MS;
      expect(clock.due(now)).toBe(1);
      clock.advance();
    }
    // Then engine ticks: engine tick k has cycleBase k * 30 while the clock is at k + 3.
    for (let k = 1; k <= 5; k++) {
      now += TICK_MS;
      clock.advance();
      const cycleBase = k * CYCLES_PER_TICK;
      for (const f of [1, 150, 599]) {
        const t = frameTime(clock, cycleBase, now + f);
        expect(t.cycle - cycleBase).toBeGreaterThanOrEqual(0);
        expect(t.cycle - cycleBase).toBeLessThan(CYCLES_PER_TICK);
        // The old frame cycle (clock.cycle) ran a full countdown ahead.
        expect(clock.cycle(now + f) - t.cycle).toBeCloseTo(3 * CYCLES_PER_TICK, 6);
      }
    }
  });

  it('keeps the fraction of the tick', () => {
    const clock = createTickClock();
    clock.start(0);
    clock.advance();
    expect(frameTime(clock, 30, TICK_MS + 300).cycle).toBeCloseTo(45, 6);
    expect(frameTime(clock, 30, TICK_MS + 300).alpha).toBeCloseTo(0.5, 6);
  });
});
