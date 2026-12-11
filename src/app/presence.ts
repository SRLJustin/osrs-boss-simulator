// Stage embed spawn / despawn (docs/embed.md "Spawn and despawn"): each ring slot appears and leaves with its own
// seqs (EncounterInfo.showcase spawn / despawn) or, without one, rises out of the floor in a summoning ring / sinks
// into it in a puff of smoke. Pure: per-slot state on the engine's client cycles; main.ts turns a slot's look into its views.

import type { SeqPlay } from '../shared';

export const PRESENCE = {
  /** A despawn seq plays at most this many client cycles (1.5 s), the model fading out over the last `fadeOut`. */
  despawnMax: 75,
  fadeOut: 20,
  /** A spawn seq fades the model in over its first cycles (no pop on its first frame). */
  fadeIn: 8,
  /** No seq: the rise and the sink, cycles. */
  rise: 50,
  sink: 45,
  /** Extra depth below the floor a risen model starts from, units. */
  under: 24,
  /** Spotanims of a rise (cache SUMMON_FLOOR_SPOTANIM 481, a ring on the floor) and a sink (SMOKEPUFF_LARGE 188). */
  riseSpot: 481,
  sinkSpot: 188,
  /** Their drawn size per footprint tile (128 = 1x), at least 1x. */
  spotPerTile: 0.25,
} as const;

/** What a slot does: hidden, waiting for its seqs to load, spawning, shown or despawning. */
export type PresenceState = 'hidden' | 'waiting' | 'spawning' | 'shown' | 'despawning';

/** A slot's spawn / despawn seqs and their lengths in client cycles (known once loaded). */
export interface PresenceSeqs {
  readonly spawn?: { readonly id: number; readonly cycles: number };
  readonly despawn?: { readonly id: number; readonly cycles: number };
}

/** A slot's look at a cycle. */
export interface PresenceLook {
  readonly visible: boolean;
  /** The spawn / despawn seq playing, null = its usual pose. */
  readonly seq: SeqPlay | null;
  /** Whole-model opacity 0..1. */
  readonly opacity: number;
  /** Units below the floor (rise / sink), 0 = standing on it. */
  readonly lift: number;
  /** The spotanim of a rise or a sink on the slot's floor and its start cycle, null = none. */
  readonly spot: { readonly id: number; readonly startCycle: number } | null;
}

/** The look of a slot at rest on the stage (the same object every time). */
export const PRESENCE_SHOWN: PresenceLook = { visible: true, seq: null, opacity: 1, lift: 0, spot: null };
const HIDDEN: PresenceLook = { visible: false, seq: null, opacity: 0, lift: 0, spot: null };

interface Slot {
  state: PresenceState;
  seqs: PresenceSeqs | null;
  start: number;
  end: number;
  /** Generic rise / sink: lift and opacity it started from (a sink from a half-done rise starts where it was). */
  fromLift: number;
  fromOpacity: number;
}

export interface Presence {
  state(i: number): PresenceState;
  /** The slot's seqs are loaded (null = none): a waiting slot spawns on its next sync. */
  ready(i: number, seqs: PresenceSeqs): void;
  isReady(i: number): boolean;
  /**
   * Want the slot on the stage or not at `cycle`. Out of view (`inView` false) it appears or leaves at once; in
   * view it spawns or despawns. Returns true when its state changed.
   */
  sync(i: number, wanted: boolean, inView: boolean, cycle: number): boolean;
  look(i: number, cycle: number): PresenceLook;
}

/** `heights`: each slot's model height (units), how deep a rise starts and a sink ends. */
export function createPresence(heights: readonly number[]): Presence {
  const slots: Slot[] = heights.map(() => ({ state: 'hidden', seqs: null, start: 0, end: 0, fromLift: 0, fromOpacity: 0 }));
  const depth = (i: number): number => heights[i]! + PRESENCE.under;
  const k = (s: Slot, c: number): number => (s.end > s.start ? Math.min(1, Math.max(0, (c - s.start) / (s.end - s.start))) : 1);
  const look = (i: number, c: number): PresenceLook => {
    const s = slots[i]!;
    if (s.state === 'shown') return PRESENCE_SHOWN;
    if (s.state === 'hidden' || s.state === 'waiting') return HIDDEN;
    const seq = s.state === 'spawning' ? s.seqs?.spawn : s.seqs?.despawn;
    if (seq) {
      const opacity = s.state === 'spawning'
        ? Math.min(1, (c - s.start) / PRESENCE.fadeIn)
        : Math.min(1, (s.end - c) / PRESENCE.fadeOut);
      return { visible: true, seq: { seqId: seq.id, startCycle: s.start }, opacity: Math.max(0, opacity), lift: 0, spot: null };
    }
    const t = k(s, c);
    // Eased out on the rise, in on the sink: it slows as it reaches the floor, speeds up going under.
    const e = s.state === 'spawning' ? 1 - (1 - t) * (1 - t) : t * t;
    const rise = s.state === 'spawning';
    // Fades in over the first half of a rise, out over the second half of a sink.
    const opacity = rise ? s.fromOpacity + (1 - s.fromOpacity) * Math.min(1, t * 2) : s.fromOpacity * Math.min(1, 2 - t * 2);
    return {
      visible: true, seq: null, spot: { id: rise ? PRESENCE.riseSpot : PRESENCE.sinkSpot, startCycle: s.start },
      lift: s.fromLift + ((rise ? 0 : depth(i)) - s.fromLift) * e,
      opacity: Math.max(0, Math.min(1, opacity)),
    };
  };
  const settle = (s: Slot, c: number): boolean => {
    if (s.state === 'spawning' && c >= s.end) return (s.state = 'shown'), true;
    if (s.state === 'despawning' && c >= s.end) return (s.state = 'hidden'), true;
    return false;
  };
  return {
    state: (i) => slots[i]!.state,
    ready(i, seqs) {
      slots[i]!.seqs = seqs;
    },
    isReady: (i) => slots[i]!.seqs !== null,
    sync(i, wanted, inView, c) {
      const s = slots[i]!;
      const changed = settle(s, c);
      if (wanted) {
        if (s.state === 'shown' || s.state === 'spawning') return changed;
        if (!s.seqs) return s.state === 'waiting' ? changed : ((s.state = 'waiting'), true);
        if (!inView) return (s.state = 'shown'), true;
        const now = look(i, c);
        const from = s.state === 'despawning' && !s.seqs.despawn ? now : { lift: depth(i), opacity: 0 };
        const spawn = s.seqs.spawn;
        const len = spawn ? spawn.cycles : Math.round(PRESENCE.rise * (from.lift / depth(i)));
        Object.assign(s, { state: 'spawning', start: c, end: c + Math.max(1, len), fromLift: from.lift, fromOpacity: from.opacity });
        return true;
      }
      if (s.state === 'hidden' || s.state === 'despawning') return changed;
      if (s.state === 'waiting' || !inView || !s.seqs) return (s.state = 'hidden'), true;
      const now = look(i, c);
      const despawn = s.seqs.despawn;
      const len = despawn ? Math.min(despawn.cycles, PRESENCE.despawnMax) : PRESENCE.sink;
      const from = s.state === 'spawning' && !s.seqs.spawn ? now : { lift: 0, opacity: 1 };
      Object.assign(s, { state: 'despawning', start: c, end: c + Math.max(1, len), fromLift: from.lift, fromOpacity: from.opacity });
      return true;
    },
    look,
  };
}
