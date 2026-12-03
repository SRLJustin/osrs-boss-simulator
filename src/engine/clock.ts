// Tick clock (docs/engine.md 1, 12.8, 13): fixed 600 ms ticks on an accumulator against performance.now().
// Boundaries are origin + k * 600 in sim time, never summed, so they do not drift. Sim time runs at the playback
// speed and stops while paused; packets keep real stamps, so advance() maps each boundary back to real time.

import { CYCLE_MS, TICK_MS, type CreateTickClock } from '../shared';

interface Segment {
  readonly real: number;
  readonly sim: number;
  readonly speed: number;
}

export const createTickClock: CreateTickClock = (opts) => {
  const maxCatchUp = opts?.maxCatchUp ?? 5;
  let segments: Segment[] = [{ real: 0, sim: 0, speed: 1 }];
  let origin = 0;
  let processed = 0;
  let lastBoundaryReal = 0;
  let paused = false;
  let speed = 1;
  let lastNow = 0;

  const current = (): Segment => segments[segments.length - 1]!;

  const simAt = (real: number): number => {
    lastNow = Math.max(lastNow, real);
    let seg = segments[0]!;
    for (const s of segments) if (s.real <= real) seg = s;
    return seg.sim + Math.max(0, real - seg.real) * seg.speed;
  };

  // Last running segment that starts at or before the sim time.
  const realAt = (sim: number): number => {
    let seg: Segment | undefined;
    for (const s of segments) if (s.speed > 0 && s.sim <= sim) seg = s;
    seg ??= segments[0]!;
    return seg.speed > 0 ? seg.real + (sim - seg.sim) / seg.speed : seg.real;
  };

  const boundarySim = (): number => origin + processed * TICK_MS;

  const prune = (): void => {
    const keepFrom = boundarySim();
    while (segments.length > 2 && segments[1]!.sim <= keepFrom && segments[1]!.real <= lastNow) segments.shift();
  };

  const push = (real: number, newSpeed: number): void => {
    const sim = simAt(real);
    segments.push({ real, sim, speed: newSpeed });
    prune();
  };

  return {
    start(now) {
      segments = [{ real: now, sim: 0, speed: paused ? 0 : speed }];
      origin = 0;
      processed = 0;
      lastBoundaryReal = now;
      lastNow = now;
    },
    due(now) {
      if (paused) return 0;
      const pending = Math.floor((simAt(now) - origin) / TICK_MS) - processed;
      if (pending > maxCatchUp) {
        origin += (pending - maxCatchUp) * TICK_MS;
        return maxCatchUp;
      }
      return Math.max(0, pending);
    },
    advance() {
      processed++;
      lastBoundaryReal = realAt(boundarySim());
      prune();
      return lastBoundaryReal;
    },
    get tick() {
      return processed;
    },
    get tickStart() {
      return lastBoundaryReal;
    },
    alpha(now) {
      return Math.min(1, Math.max(0, (simAt(now) - boundarySim()) / TICK_MS));
    },
    cycle(now) {
      return processed * (TICK_MS / CYCLE_MS) + Math.max(0, simAt(now) - boundarySim()) / CYCLE_MS;
    },
    pause(now) {
      if (paused) return;
      paused = true;
      push(now, 0);
    },
    resume(now) {
      if (!paused) return;
      paused = false;
      push(now, speed);
    },
    get paused() {
      return paused;
    },
    setSpeed(next, now) {
      if (!(next > 0) || next === speed) return;
      speed = next;
      // Segments must stay in real-time order; a stale `now` switches at the last segment start.
      if (!paused) push(Math.max(now, current().real), speed);
    },
  };
};
