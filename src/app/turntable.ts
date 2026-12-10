// Boss select turntable (docs/ux.md 2): the stage's yaw while the boss is shown. A drag turns it 1:1 with the
// pointer; on release it keeps turning at the drag's speed and eases out; a few seconds after the last
// interaction a slow idle turn eases in, held off while `hold` is on (the pointer over the dock). Pure: times in
// ms, yaw in JAU14 per call, so it is the same at any frame rate. Own values.

import { JAU14 } from '../shared';

export const TURN = {
  /** Drag distance (CSS px) for one full turn. */
  pxPerTurn: 1200,
  /** Inertia decay time constant, s (speed falls to 1 / e). */
  inertiaTau: 0.42,
  /** Fastest release speed, JAU14 per s. */
  maxSpin: JAU14 * 1.5,
  /** Below this the inertia stops, JAU14 per s. */
  minSpin: 15,
  /** Pointer samples older than this (ms) say nothing about the release speed. */
  sampleMs: 90,
  /** Quiet time before the idle turn starts, ms. */
  idleDelay: 3500,
  /** Idle turn speed, JAU14 per s (one turn in 48 s), and its ease time constant, s. */
  idleSpeed: JAU14 / 48,
  idleTau: 0.9,
} as const;

export interface Turntable {
  /** Pointer down on the stage at x (CSS px). */
  grab(x: number, now: number): void;
  /** Pointer moved while held: the yaw to turn by now (JAU14). */
  drag(x: number, now: number): number;
  /** Pointer up: inertia from the last moves' speed. */
  release(now: number): void;
  /** Hold the idle turn off (true while the pointer is over the dock); counts as interaction while on. */
  hold(on: boolean, now: number): void;
  /** Yaw to turn by since the last step (inertia + idle), JAU14. Nothing while dragging. */
  step(now: number): number;
  /** Stop all motion (a new boss); the idle turn waits its delay again. A drag in progress stays held. */
  stop(now: number): void;
  readonly dragging: boolean;
  /** Current speed (inertia + idle), JAU14 per s. */
  readonly speed: number;
}

/** Yaw per CSS px of drag: dragging right turns the camera like the in-fight drag (yaw falls). */
export const YAW_PER_PX = -JAU14 / TURN.pxPerTurn;

export function createTurntable(now = 0): Turntable {
  let dragging = false, held = false;
  let lastX = 0, lastStep = now, quiet = now;
  let spin = 0, idle = 0;
  // Recent pointer samples (time, x) for the release speed: a small ring, no allocation per move.
  const N = 8;
  const st = new Float64Array(N), sx = new Float64Array(N);
  let head = 0, count = 0;
  const sample = (x: number, t: number): void => {
    st[head] = t;
    sx[head] = x;
    head = (head + 1) % N;
    count = Math.min(N, count + 1);
  };
  const releaseSpeed = (t: number): number => {
    // Oldest sample within sampleMs of the release, against the newest.
    const newest = (head - 1 + N) % N;
    if (count < 2 || t - st[newest]! > TURN.sampleMs) return 0;
    let oldest = newest;
    for (let k = 1; k < count; k++) {
      const i = (newest - k + N) % N;
      if (t - st[i]! > TURN.sampleMs) break;
      oldest = i;
    }
    const dt = (st[newest]! - st[oldest]!) / 1000;
    if (dt <= 0) return 0;
    const v = ((sx[newest]! - sx[oldest]!) * YAW_PER_PX) / dt;
    return Math.max(-TURN.maxSpin, Math.min(TURN.maxSpin, v));
  };
  return {
    grab(x, t) {
      dragging = true;
      lastX = x;
      spin = 0;
      idle = 0;
      quiet = t;
      lastStep = t;
      count = 0;
      sample(x, t);
    },
    drag(x, t) {
      if (!dragging) return 0;
      const d = (x - lastX) * YAW_PER_PX;
      lastX = x;
      quiet = t;
      sample(x, t);
      return d;
    },
    release(t) {
      if (!dragging) return;
      dragging = false;
      spin = releaseSpeed(t);
      quiet = t;
      lastStep = t;
    },
    hold(on, t) {
      held = on;
      quiet = t;
    },
    step(t) {
      const dt = Math.max(0, Math.min(0.25, (t - lastStep) / 1000));
      lastStep = t;
      if (dragging) return 0;
      if (held) quiet = t;
      // Inertia: the exact integral of an exponential decay over dt.
      const k = Math.exp(-dt / TURN.inertiaTau);
      let d = spin * TURN.inertiaTau * (1 - k);
      spin *= k;
      if (Math.abs(spin) < TURN.minSpin) spin = 0;
      const want = t - quiet >= TURN.idleDelay ? TURN.idleSpeed : 0;
      const before = idle;
      idle = want + (idle - want) * Math.exp(-dt / TURN.idleTau);
      d += ((before + idle) / 2) * dt;
      return d;
    },
    stop(t) {
      spin = 0;
      idle = 0;
      quiet = t;
      lastStep = t;
    },
    get dragging() {
      return dragging;
    },
    get speed() {
      return spin + idle;
    },
  };
}
