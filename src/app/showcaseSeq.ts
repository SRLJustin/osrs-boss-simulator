// Boss select showcase sequencer (docs/ux.md 2): the front boss idles, then every few seconds plays the next of
// its showcase seqs once (in list order, looping), back to idle between them. Pure and allocation free: the
// stage's encounter asks it once per engine tick with the engine's time (tick * 600 ms), so a seq starts and
// ends on the timeline it is drawn on. A seq whose data is not loaded yet is waited for (the boss idles).

import { CYCLE_MS } from '../shared';
import type { SeqDef } from '../shared';

export const SHOWCASE_SEQ = {
  /** From the boss being selected to its first seq, ms: none, it performs at once. */
  leadMs: 0,
  /** Idle time between two seqs, ms. Own value. */
  gapMs: 2400,
} as const;

/** step(): nothing to do. */
export const CUE_NONE = -1;
/** step(): the seq played has ended - back to idle (a loc needs its idle re-sent; an npc returns by itself). */
export const CUE_IDLE = -2;

/** Length of a seq played once, ms (frame lengths in cycles; a skeletal seq is one frame per cycle). */
export function seqMs(seq: Pick<SeqDef, 'animMayaId' | 'mayaStart' | 'mayaEnd' | 'frameLengths'>): number {
  if (seq.animMayaId >= 0) return Math.max(1, seq.mayaEnd - seq.mayaStart) * CYCLE_MS;
  let c = 0;
  for (let i = 0; i < seq.frameLengths.length; i++) c += Math.max(1, seq.frameLengths[i]!);
  return Math.max(1, c) * CYCLE_MS;
}

export interface ShowcaseSequencer {
  /** A new boss (or none): cancel any seq, the first one SHOWCASE_SEQ.leadMs after `now`. */
  reset(seqs: readonly number[], now: number): void;
  /** Play `seqId` at the next step (cuts the one playing), then carry on with the list. */
  play(seqId: number, now: number): void;
  /**
   * Advance to `now`: the seq to start now, CUE_IDLE when the one playing has ended, or CUE_NONE. `durationMs`
   * gives a seq's length, undefined while it is not loaded (then nothing starts and it is asked again later).
   */
  step(now: number, durationMs: (seqId: number) => number | undefined): number;
  /** The seq playing, -1 = idle. */
  readonly playing: number;
  /** The seq that plays next (a forced one first), -1 = none. */
  readonly next: number;
  /** When the next seq is due, ms. */
  readonly dueAt: number;
}

export function createShowcaseSequencer(): ShowcaseSequencer {
  let list: readonly number[] = [];
  let index = 0, forced = -1, playing = -1, endAt = 0, dueAt = 0;
  return {
    reset(seqs, now) {
      list = seqs;
      index = 0;
      forced = -1;
      playing = -1;
      dueAt = now + SHOWCASE_SEQ.leadMs;
    },
    play(seqId, now) {
      forced = seqId;
      playing = -1;
      dueAt = now;
    },
    step(now, durationMs) {
      if (playing >= 0) {
        if (now < endAt) return CUE_NONE;
        playing = -1;
        dueAt = endAt + SHOWCASE_SEQ.gapMs;
        return CUE_IDLE;
      }
      if (now < dueAt) return CUE_NONE;
      const id = forced >= 0 ? forced : list.length ? list[index % list.length]! : -1;
      if (id < 0) return CUE_NONE;
      const d = durationMs(id);
      if (d === undefined) return CUE_NONE;
      if (forced >= 0) forced = -1;
      else index = (index + 1) % list.length;
      playing = id;
      endAt = now + d;
      return id;
    },
    get playing() {
      return playing;
    },
    get next() {
      return forced >= 0 ? forced : list.length ? list[index % list.length]! : -1;
    },
    get dueAt() {
      return dueAt;
    },
  };
}
