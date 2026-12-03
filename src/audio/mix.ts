// Pure audio maths: start offsets, volumes, area attenuation, loop unrolling.

import { CYCLE_MS, CYCLES_PER_TICK, TILE_UNITS } from '../shared/constants';
import type { Tile } from '../shared/types';
import type { SoundView } from '../shared/scene';
import { AREA_SOUND_DEFAULT_RANGE, type AreaSoundExtras, type SoundPcm } from '../shared/audio';
import type { Settings } from '../shared/settings';

/**
 * Seconds from now until a sound starts. startCycle is absolute; the delay is measured from the snapshot's
 * cycleBase, less the time already spent in the tick (clamped to one tick, so a clock running ahead of the
 * engine cannot swallow the delay). Never negative.
 */
export function startDelaySec(startCycle: number, cycleBase: number, cycleNow: number, speed = 1): number {
  const elapsed = Math.min(Math.max(cycleNow - cycleBase, 0), CYCLES_PER_TICK);
  const cycles = startCycle - cycleBase - elapsed;
  return cycles <= 0 ? 0 : (cycles * CYCLE_MS) / 1000 / (speed > 0 ? speed : 1);
}

/**
 * Gain of a sound effect / area sound slider (0..1) as the client maps it: the 0..100 slider is stored as
 * round(v * 127 / 100) on a 0..127 scale (default 127) and a stream's sample gain is linear in that value.
 */
export function clientVolume(v: number): number {
  return Math.round(clamp01(v) * 127) / 127;
}

/** Linear gain of the effects or area channel: our master (no client equivalent) times the client volume. */
export function channelGain(audio: Settings['audio'], area: boolean, focused = true): number {
  if (!focused && audio.muteWhenUnfocused) return 0;
  return clamp01(audio.master) * clientVolume(area ? audio.areaSounds : audio.soundEffects);
}

/**
 * Area sound attenuation 0..1 from the listener, as the client: distance in local units is
 * max(|dx| + |dy| - 128, 0); dropped (0) at or past range; full inside ((size & 31) - 1) tiles; linear between.
 */
export function areaAttenuation(sound: SoundView & AreaSoundExtras, listener: Tile | null): number {
  if (!sound.tile) return 1;
  if (!listener) return 0;
  const range = (sound.range ?? AREA_SOUND_DEFAULT_RANGE) * TILE_UNITS;
  const inner = Math.max(((sound.size ?? 1) & 31) - 1, 0) * TILE_UNITS;
  const d = Math.max(Math.abs(sound.tile.x - listener.x) * TILE_UNITS + Math.abs(sound.tile.y - listener.y) * TILE_UNITS - TILE_UNITS, 0);
  if (d >= range) return 0;
  if (inner >= range) return 1;
  return clamp01((range - d) / (range - inner));
}

/** Max total plays of one sound (guards a bad loops value). */
export const MAX_LOOPS = 50;

/**
 * Float samples for `loops` plays: the whole sound once with the loop range repeated loops - 1 extra times
 * (the client replays only the range; with no range it plays once).
 */
export function unrollPcm(pcm: SoundPcm, loops: number): Float32Array<ArrayBuffer> {
  const s = pcm.samples;
  const hasLoop = pcm.loopEnd > pcm.loopStart && pcm.loopEnd <= s.length && pcm.loopStart >= 0;
  const extra = hasLoop ? Math.min(Math.max(loops, 1), MAX_LOOPS) - 1 : 0;
  const span = pcm.loopEnd - pcm.loopStart;
  const out = new Float32Array(s.length + extra * span);
  let o = 0;
  const copy = (from: number, to: number): void => {
    for (let i = from; i < to; i++) out[o++] = s[i]! / 32768;
  };
  if (extra === 0) {
    copy(0, s.length);
    return out;
  }
  copy(0, pcm.loopEnd);
  for (let k = 0; k < extra; k++) copy(pcm.loopStart, pcm.loopEnd);
  copy(pcm.loopEnd, s.length);
  return out;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : Number.isFinite(v) ? v : 0;
}
