// Seq frame sounds (seq op 14), played by the client itself as each frame is entered. The client's rules:
//   a sound fires on entering frame f >= 1 (and on the frame a
//     frameStep loop steps back to, while loops < maxLoops); frame 0 never sounds at the seq's start. Frame f of a
//     classic seq is entered sum(lengths[0..f-1]) cycles after the start, a skeletal seq's after f cycles.
//   several sounds on one frame = one picked by weight (roll 1..100, none past the sum);
//     range 0 = a local sound, played only for the local player's own seqs; else an area sound at the actor's
//     tile with that range and size.
//   Actors (movement seq, spotanims, action seq), mapanims and projectiles all play them.
// The engine adds them to each tick's snapshot for the cycles [from, to) the tick covers.

import { CYCLES_PER_TICK, type Assets, type SeqDef, type SeqSound, type SoundView, type Tile, type WorldSnapshot } from '../shared';
import type { AreaSoundExtras } from '../shared/audio';

/** A frame entered at an absolute cycle. */
export interface FrameEntry {
  readonly frame: number;
  readonly cycle: number;
}

const frameLen = (seq: SeqDef, i: number): number => Math.max(1, seq.frameLengths[i] ?? 1);
const lengthOf = (seq: SeqDef): number => (seq.animMayaId >= 0 ? Math.max(1, seq.mayaEnd - seq.mayaStart) : seq.frameLengths.length);
const cyclesOf = (seq: SeqDef, f: number): number => (seq.animMayaId >= 0 ? 1 : frameLen(seq, f));
/** Iteration guard (a 99-loop seq of hundreds of frames stays far below it). */
const MAX_STEPS = 200_000;

/** Frames a seq played once from `start` (action seq, spotanim) enters in [from, to). */
export function playedEntries(seq: SeqDef, start: number, from: number, to: number): FrameEntry[] {
  const n = lengthOf(seq);
  const out: FrameEntry[] = [];
  if (n === 0 || (seq.animMayaId < 0 && seq.frameLengths.length === 0)) return out;
  const step = seq.frameStep;
  let f = 0;
  let c = start;
  let loops = 0;
  for (let i = 0; i < MAX_STEPS && c < to; i++) {
    c += cyclesOf(seq, f);
    f++;
    if (f >= n) {
      loops++;
      f -= step;
      if (loops >= Math.max(1, seq.maxLoops) || step <= 0 || f < 0 || f >= n) return out;
    }
    if (c >= from && c < to) out.push({ frame: f, cycle: c });
  }
  return out;
}

/** Frames a movement seq enters in [from, to): looped from cycle 0 as the renderer draws it, frame 0 silent. */
export function loopedEntries(seq: SeqDef, from: number, to: number): FrameEntry[] {
  const n = lengthOf(seq);
  const out: FrameEntry[] = [];
  if (n <= 1 || (seq.animMayaId < 0 && seq.frameLengths.length === 0)) return out;
  const starts: number[] = [];
  let total = 0;
  for (let f = 0; f < n; f++) {
    starts.push(total);
    total += cyclesOf(seq, f);
  }
  for (let base = Math.floor(from / total) * total; base < to; base += total) {
    for (let f = 1; f < n; f++) {
      const c = base + starts[f]!;
      if (c >= from && c < to) out.push({ frame: f, cycle: c });
    }
  }
  return out;
}

/** Deterministic 1..100 roll (the client uses Math.random; replays must not depend on it). */
function roll(seed: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return 1 + ((h >>> 0) % 100);
}

/** The sound a frame plays, if any. */
export function pickSound(seq: SeqDef, frame: number, seed: number): SeqSound | undefined {
  const at = seq.sounds.filter((s) => s.frame === frame);
  if (at.length <= 1) return at[0];
  const r = roll(seed);
  let sum = 0;
  for (const s of at) {
    const lo = sum;
    sum += s.weight;
    if (lo <= r && r < sum) return s;
  }
  return undefined;
}

type Sound = SoundView & AreaSoundExtras;

function emit(out: Sound[], seq: SeqDef, entries: readonly FrameEntry[], tile: Tile, local: boolean, salt: number): void {
  for (const e of entries) {
    const s = pickSound(seq, e.frame, (e.cycle * 31 + seq.id) * 31 + salt);
    if (!s) continue;
    if (s.range === 0) {
      if (local) out.push({ soundId: s.soundId, startCycle: e.cycle, loops: s.loops, tile: null });
    } else {
      out.push({ soundId: s.soundId, startCycle: e.cycle, loops: s.loops, tile, range: s.range, size: s.size });
    }
  }
}

/** The tile the client places an actor's sounds on: (centre - 64) >> 7 in local units. */
const soundTile = (t: Tile, size: number): Tile => ({ x: t.x + ((size - 1) >> 1), y: t.y + ((size - 1) >> 1), plane: t.plane });

/**
 * Frame sounds of every seq in a snapshot for [from, to) (default: the tick's own 30 cycles): actor action and
 * movement seqs, actor spotanims, mapanims and projectiles.
 */
export function frameSounds(
  snap: Pick<WorldSnapshot, 'actors' | 'mapAnims' | 'projectiles' | 'localPlayer' | 'cycleBase'>,
  assets: Pick<Assets, 'seq' | 'spotAnim'>,
  from = snap.cycleBase,
  to = snap.cycleBase + CYCLES_PER_TICK,
): Sound[] {
  const out: Sound[] = [];
  const voiced = (id: number): SeqDef | undefined => {
    const s = id >= 0 ? assets.seq(id) : undefined;
    return s && s.sounds.length > 0 ? s : undefined;
  };
  const spotSeq = (id: number): SeqDef | undefined => voiced(assets.spotAnim(id)?.seq ?? -1);
  for (const [i, a] of snap.actors.entries()) {
    const local = a.key === snap.localPlayer;
    const tile = soundTile(a.tile, a.size);
    const base = voiced(a.baseSeq);
    if (base) emit(out, base, loopedEntries(base, from, to), tile, local, i);
    for (const sp of a.spotAnims) {
      const s = spotSeq(sp.spotAnimId);
      if (s) emit(out, s, playedEntries(s, sp.startCycle, from, to), tile, local, i);
    }
    const act = a.actionSeq ? voiced(a.actionSeq.seqId) : undefined;
    if (act) emit(out, act, playedEntries(act, a.actionSeq!.startCycle, from, to), tile, local, i);
  }
  for (const m of snap.mapAnims) {
    const s = spotSeq(m.spotAnimId);
    if (s) emit(out, s, playedEntries(s, m.startCycle, from, to), m.tile, false, m.id);
  }
  for (const p of snap.projectiles) {
    const s = spotSeq(p.spotAnimId);
    if (!s) continue;
    const span = Math.max(1, p.endCycle - p.startCycle);
    for (const e of playedEntries(s, p.startCycle, from, Math.min(to, p.endCycle))) {
      const k = Math.min(1, Math.max(0, (e.cycle - p.startCycle) / span));
      const tile = {
        x: Math.round(p.sourceTile.x + (p.targetTile.x - p.sourceTile.x) * k),
        y: Math.round(p.sourceTile.y + (p.targetTile.y - p.sourceTile.y) * k),
        plane: p.sourceTile.plane,
      };
      emit(out, s, [e], tile, false, p.id);
    }
  }
  return out;
}
