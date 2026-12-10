// Boss select fade (docs/ux.md 2): changing the boss fades the stage out (FADE.outMs), swaps it while it is
// hidden, and fades the new boss in (FADE.inMs), eased. Only the latest asked-for boss counts: asks during a fade
// retarget it and never queue (back to the shown boss mid fade-out turns it round). Pure: times in ms.

export const FADE = { outMs: 150, inMs: 250 } as const;
const EPS = 1e-9;

/** Smoothstep ease of a 0..1 level. */
export const ease = (t: number): number => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

export interface StageFade {
  /** The boss on the stage now. */
  readonly shown: string;
  /** The boss asked for last. */
  readonly target: string;
  /** Ask for a boss (the latest ask wins). */
  request(id: string): void;
  /**
   * Advance to `now`: the stage opacity (eased) and, on the frame the stage is fully hidden, the boss to swap in
   * (show it this frame; it fades in from the next).
   */
  step(now: number): { opacity: number; swap: string | null };
  /** Show a boss at once at `opacity` level (0 = fades in from hidden). */
  reset(id: string, now: number, level?: number): void;
}

export function createStageFade(id: string, now: number, level = 1): StageFade {
  let shown = id, target = id, lv = level, last = now;
  return {
    get shown() {
      return shown;
    },
    get target() {
      return target;
    },
    request(next) {
      target = next;
    },
    step(t) {
      const dt = Math.max(0, t - last);
      last = t;
      let swap: string | null = null;
      if (target !== shown) {
        lv -= dt / FADE.outMs;
        // EPS: whole-ms steps that add up to the duration land exactly on the end.
        if (lv <= EPS) {
          lv = 0;
          shown = target;
          swap = target;
        }
      } else lv = lv + dt / FADE.inMs >= 1 - EPS ? 1 : lv + dt / FADE.inMs;
      return { opacity: ease(lv), swap };
    },
    reset(next, t, l = 1) {
      shown = target = next;
      lv = l;
      last = t;
    },
  };
}
