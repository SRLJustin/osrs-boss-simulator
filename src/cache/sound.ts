// Synth sound effects, index 4 file 0 (docs/cache.md 11): decoder plus the synthesis that turns one into
// 22050 Hz s16 PCM. Format from RuneLite loaders/sound/SoundEffect*Loader; the synthesis maths are the game
// client's behaviour (oscillators, envelopes, gate, echo, IIR filter), written here in integer maths that
// wraps exactly like the client's 32-bit ints.

import type { SoundPcm } from '../shared/audio';
import { Reader } from './reader';

export const SYNTH_RATE = 22050;

/** A stepped envelope: segment durations are 1/65536 of the length, levels are u16. */
export interface SoundEnvelope {
  /** Wave form: 1 square, 2 sine, 3 saw, 4 noise, else silent. */
  form: number;
  start: number;
  end: number;
  durations: number[];
  levels: number[];
}

/** One pole/zero filter: [direction][from/to][pair] frequencies and magnitudes, plus the unity gain pair. */
export interface SoundFilter {
  pairs: [number, number];
  unity: [number, number];
  freq: number[][][];
  mag: number[][][];
}

export interface SoundInstrument {
  pitch: SoundEnvelope;
  volume: SoundEnvelope;
  pitchLfo?: { rate: SoundEnvelope; depth: SoundEnvelope };
  volumeLfo?: { rate: SoundEnvelope; depth: SoundEnvelope };
  gate?: { off: SoundEnvelope; on: SoundEnvelope };
  /** Up to 5 oscillators: volume %, pitch in 1/1.0057929 steps, delay ms. */
  oscillators: { volume: number; pitch: number; delay: number }[];
  echoDelay: number;
  echoDecay: number;
  /** ms. */
  duration: number;
  /** ms from the effect's start. */
  offset: number;
  filter: SoundFilter;
  filterEnvelope: SoundEnvelope;
}

export interface SoundEffectDef {
  instruments: SoundInstrument[];
  /** Loop range in ms. */
  loopStart: number;
  loopEnd: number;
}

function defaultEnvelope(): SoundEnvelope {
  return { form: 0, start: 0, end: 0, durations: [0, 65535], levels: [0, 65535] };
}

function readSegments(r: Reader, e: SoundEnvelope): void {
  const n = r.u8();
  e.durations = [];
  e.levels = [];
  for (let i = 0; i < n; i++) {
    e.durations.push(r.u16());
    e.levels.push(r.u16());
  }
}

function readEnvelope(r: Reader): SoundEnvelope {
  const e = defaultEnvelope();
  e.form = r.u8();
  e.start = r.i32();
  e.end = r.i32();
  readSegments(r, e);
  return e;
}

function readPair(r: Reader): { a: SoundEnvelope; b: SoundEnvelope } | undefined {
  if (r.peek() === 0) {
    r.u8();
    return undefined;
  }
  return { a: readEnvelope(r), b: readEnvelope(r) };
}

function readFilter(r: Reader, env: SoundEnvelope): SoundFilter {
  const grid = (): number[][][] => [[[0, 0, 0, 0], [0, 0, 0, 0]], [[0, 0, 0, 0], [0, 0, 0, 0]]];
  const f: SoundFilter = { pairs: [0, 0], unity: [0, 0], freq: grid(), mag: grid() };
  const head = r.u8();
  f.pairs = [head >> 4, head & 15];
  if (head === 0) return f;
  f.unity = [r.u16(), r.u16()];
  const mask = r.u8();
  for (let d = 0; d < 2; d++) {
    for (let p = 0; p < f.pairs[d]!; p++) {
      f.freq[d]![0]![p] = r.u16();
      f.mag[d]![0]![p] = r.u16();
    }
  }
  for (let d = 0; d < 2; d++) {
    for (let p = 0; p < f.pairs[d]!; p++) {
      if (mask & ((1 << (d * 4)) << p)) {
        f.freq[d]![1]![p] = r.u16();
        f.mag[d]![1]![p] = r.u16();
      } else {
        f.freq[d]![1]![p] = f.freq[d]![0]![p]!;
        f.mag[d]![1]![p] = f.mag[d]![0]![p]!;
      }
    }
  }
  if (mask !== 0 || f.unity[1] !== f.unity[0]) readSegments(r, env);
  return f;
}

function readInstrument(r: Reader): SoundInstrument {
  const pitch = readEnvelope(r);
  const volume = readEnvelope(r);
  const pl = readPair(r);
  const vl = readPair(r);
  const gt = readPair(r);
  const oscillators: SoundInstrument['oscillators'] = [];
  for (let i = 0; i < 10; i++) {
    const v = r.ushortSmart();
    if (v === 0) break;
    oscillators.push({ volume: v, pitch: r.shortSmart(), delay: r.ushortSmart() });
  }
  const echoDelay = r.ushortSmart();
  const echoDecay = r.ushortSmart();
  const duration = r.u16();
  const offset = r.u16();
  const filterEnvelope = defaultEnvelope();
  const filter = readFilter(r, filterEnvelope);
  const ins: SoundInstrument = { pitch, volume, oscillators, echoDelay, echoDecay, duration, offset, filter, filterEnvelope };
  if (pl) ins.pitchLfo = { rate: pl.a, depth: pl.b };
  if (vl) ins.volumeLfo = { rate: vl.a, depth: vl.b };
  if (gt) ins.gate = { off: gt.a, on: gt.b };
  return ins;
}

/** Decode one synth file (file 0 of a sound group). Throws on truncated data. */
export function decodeSoundEffect(bytes: Uint8Array): SoundEffectDef {
  const r = new Reader(bytes);
  const instruments: SoundInstrument[] = [];
  for (let i = 0; i < 10; i++) {
    if (r.peek() === 0) {
      r.u8();
      continue;
    }
    instruments.push(readInstrument(r));
  }
  return { instruments, loopStart: r.u16(), loopEnd: r.u16() };
}

// ---- synthesis ----

const NOISE = new Int32Array(32768);
const SINE = new Int32Array(32768);
{
  // java.util.Random(0).nextInt() & 2, minus 1: a fixed +-1 noise table.
  const mul = 0x5deece66dn;
  const mask = (1n << 48n) - 1n;
  let seed = (0n ^ mul) & mask;
  for (let i = 0; i < 32768; i++) {
    seed = (seed * mul + 0xbn) & mask;
    const next = Number(BigInt.asIntN(32, seed >> 16n));
    NOISE[i] = (next & 2) - 1;
  }
  for (let i = 0; i < 32768; i++) SINE[i] = Math.trunc(Math.sin(i / 5215.1903) * 16384);
}

/** Envelope stepper state over a length of n steps. */
class Stepper {
  private ticks = 0;
  private index = 0;
  private step = 0;
  private amp = 0;
  private pos = 0;
  constructor(private readonly e: SoundEnvelope) {}
  next(n: number): number {
    const e = this.e;
    if (this.pos >= this.ticks) {
      this.amp = (e.levels[this.index++] ?? 0) << 15;
      if (this.index >= e.levels.length) this.index = e.levels.length - 1;
      this.ticks = Math.trunc(((e.durations[this.index] ?? 0) / 65536) * n);
      if (this.ticks > this.pos) this.step = (((((e.levels[this.index] ?? 0) << 15) - this.amp) / (this.ticks - this.pos)) | 0);
    }
    this.amp = (this.amp + this.step) | 0;
    this.pos++;
    return (this.amp - this.step) >> 15;
  }
}

function wave(phase: number, amp: number, form: number): number {
  switch (form) {
    case 1:
      return (phase & 32767) < 16384 ? amp : -amp;
    case 2:
      return Math.imul(SINE[phase & 32767]!, amp) >> 14;
    case 3:
      return (Math.imul(amp, phase & 32767) >> 14) - amp;
    case 4:
      return Math.imul(amp, NOISE[((phase / 2607) | 0) & 32767]!);
    default:
      return 0;
  }
}

/** (int)((long)a * b >> 16) for a, b well inside 2^26. */
function mulShr16(a: number, b: number): number {
  return Math.floor((a * b) / 65536) | 0;
}

const f32 = Math.fround;

/** The filter's unity gain as a float and as 16.16 fixed point. */
interface FilterGain {
  fg: number;
  g: number;
}

/** Filter coefficients for one direction at envelope position t (0..1); returns the tap count. */
function filterCoefs(f: SoundFilter, dir: 0 | 1, t: number, rate: number, out: Int32Array, gain: FilterGain): number {
  if (dir === 0) {
    const u = f32(f32(f.unity[0] + f32((f.unity[1] - f.unity[0]) * t)) * f32(0.0030517578));
    gain.fg = f32(Math.pow(0.1, f32(u / 20)));
    gain.g = Math.trunc(f32(gain.fg * 65536));
  }
  const pairs = f.pairs[dir];
  if (pairs === 0) return 0;
  const half = (rate / 2) | 0;
  const mag = (p: number): number => {
    const v = f32(f32(f.mag[dir]![0]![p]! + f32(t * (f.mag[dir]![1]![p]! - f.mag[dir]![0]![p]!))) * f32(0.0015258789));
    return f32(1 - f32(Math.pow(10, -f32(v / 20))));
  };
  const freq = (p: number): number => {
    const v = f32(f32(f.freq[dir]![0]![p]! + f32(t * (f.freq[dir]![1]![p]! - f.freq[dir]![0]![p]!))) * f32(1.2207031e-4));
    const hz = f32(f32(32.703197) * f32(Math.pow(2, v)));
    return f32(f32(hz * f32(3.1415927)) / half);
  };
  const c = new Float32Array(8);
  let m = mag(0);
  c[0] = f32(f32(-2 * m) * f32(Math.cos(freq(0))));
  c[1] = f32(m * m);
  for (let p = 1; p < pairs; p++) {
    m = mag(p);
    const a = f32(f32(-2 * m) * f32(Math.cos(freq(p))));
    const b = f32(m * m);
    c[p * 2 + 1] = f32(c[p * 2 - 1]! * b);
    c[p * 2] = f32(f32(c[p * 2 - 1]! * a) + f32(c[p * 2 - 2]! * b));
    for (let k = p * 2 - 1; k >= 2; k--) c[k] = f32(c[k]! + f32(f32(c[k - 1]! * a) + f32(c[k - 2]! * b)));
    c[1] = f32(c[1]! + f32(f32(c[0]! * a) + b));
    c[0] = f32(c[0]! + a);
  }
  if (dir === 0) for (let k = 0; k < pairs * 2; k++) c[k] = f32(c[k]! * gain.fg);
  for (let k = 0; k < pairs * 2; k++) out[k] = Math.trunc(f32(c[k]! * 65536));
  return pairs * 2;
}

/** Render one instrument into n samples (s32, clamped to s16 at the end). */
export function synthInstrument(ins: SoundInstrument, n: number, rate = SYNTH_RATE): Int32Array {
  const out = new Int32Array(n);
  if (ins.duration < 10) return out;
  const perMs = n / ins.duration;
  const pitch = new Stepper(ins.pitch);
  const volume = new Stepper(ins.volume);

  let plRate: Stepper | undefined, plDepth: Stepper | undefined, plSpan = 0, plBase = 0, plPhase = 0;
  if (ins.pitchLfo) {
    plRate = new Stepper(ins.pitchLfo.rate);
    plDepth = new Stepper(ins.pitchLfo.depth);
    plSpan = Math.trunc(((ins.pitchLfo.rate.end - ins.pitchLfo.rate.start) * 32.768) / perMs);
    plBase = Math.trunc((ins.pitchLfo.rate.start * 32.768) / perMs);
  }
  let vlRate: Stepper | undefined, vlDepth: Stepper | undefined, vlSpan = 0, vlBase = 0, vlPhase = 0;
  if (ins.volumeLfo) {
    vlRate = new Stepper(ins.volumeLfo.rate);
    vlDepth = new Stepper(ins.volumeLfo.depth);
    vlSpan = Math.trunc(((ins.volumeLfo.rate.end - ins.volumeLfo.rate.start) * 32.768) / perMs);
    vlBase = Math.trunc((ins.volumeLfo.rate.start * 32.768) / perMs);
  }

  const osc = ins.oscillators.slice(0, 5).filter((o) => o.volume !== 0);
  const phase = osc.map(() => 0);
  const delay = osc.map((o) => Math.trunc(o.delay * perMs));
  const volStep = osc.map((o) => ((o.volume << 14) / 100) | 0);
  const pitchStep = osc.map((o) =>
    Math.trunc(((ins.pitch.end - ins.pitch.start) * 32.768 * Math.pow(1.0057929410678534, o.pitch)) / perMs));
  const pitchBase = Math.trunc((ins.pitch.start * 32.768) / perMs);

  for (let i = 0; i < n; i++) {
    let p = pitch.next(n);
    let v = volume.next(n);
    if (plRate && plDepth) {
      const r = plRate.next(n);
      const d = plDepth.next(n);
      p = (p + (wave(plPhase, d, ins.pitchLfo!.rate.form) >> 1)) | 0;
      plPhase = (plPhase + plBase + (Math.imul(r, plSpan) >> 16)) | 0;
    }
    if (vlRate && vlDepth) {
      const r = vlRate.next(n);
      const d = vlDepth.next(n);
      v = Math.imul(v, (wave(vlPhase, d, ins.volumeLfo!.rate.form) >> 1) + 32768) >> 15;
      vlPhase = (vlPhase + vlBase + (Math.imul(r, vlSpan) >> 16)) | 0;
    }
    for (let k = 0; k < osc.length; k++) {
      const at = delay[k]! + i;
      if (at < n) {
        out[at] = (out[at]! + wave(phase[k]!, Math.imul(v, volStep[k]!) >> 15, ins.pitch.form)) | 0;
        phase[k] = (phase[k]! + (Math.imul(p, pitchStep[k]!) >> 16) + pitchBase) | 0;
      }
    }
  }

  if (ins.gate) {
    const off = new Stepper(ins.gate.off);
    const on = new Stepper(ins.gate.on);
    const span = ins.gate.off.end - ins.gate.off.start;
    let count = 0;
    let silent = true;
    for (let i = 0; i < n; i++) {
      const a = off.next(n);
      const b = on.next(n);
      const limit = ((Math.imul(silent ? a : b, span) >> 8) + ins.gate.off.start) | 0;
      count += 256;
      if (count >= limit) {
        count = 0;
        silent = !silent;
      }
      if (silent) out[i] = 0;
    }
  }

  if (ins.echoDelay > 0 && ins.echoDecay > 0) {
    const d = Math.trunc(ins.echoDelay * perMs);
    for (let i = d; i < n; i++) out[i] = (out[i]! + ((Math.imul(out[i - d]!, ins.echoDecay) / 100) | 0)) | 0;
  }

  const f = ins.filter;
  if (f.pairs[0] > 0 || f.pairs[1] > 0) {
    const env = new Stepper(ins.filterEnvelope);
    const ff = new Int32Array(8);
    const fb = new Int32Array(8);
    const gain: FilterGain = { fg: 0, g: 0 };
    let e = env.next(n + 1);
    let nf = filterCoefs(f, 0, e / 65536, rate, ff, gain);
    let nb = filterCoefs(f, 1, e / 65536, rate, fb, gain);
    if (n >= nf + nb) {
      let i = 0;
      // Warm-up: feedback only over the samples written so far.
      let end = Math.min(nb, n - nf);
      for (; i < end; i++) {
        let s = mulShr16(out[i + nf]!, gain.g);
        for (let k = 0; k < nf; k++) s = (s + mulShr16(out[i + nf - 1 - k]!, ff[k]!)) | 0;
        for (let k = 0; k < i; k++) s = (s - mulShr16(out[i - 1 - k]!, fb[k]!)) | 0;
        out[i] = s;
        e = env.next(n + 1);
      }
      // Coefficients follow the envelope every 128 samples.
      end = 128;
      for (;;) {
        if (end > n - nf) end = n - nf;
        for (; i < end; i++) {
          let s = mulShr16(out[i + nf]!, gain.g);
          for (let k = 0; k < nf; k++) s = (s + mulShr16(out[i + nf - 1 - k]!, ff[k]!)) | 0;
          for (let k = 0; k < nb; k++) s = (s - mulShr16(out[i - 1 - k]!, fb[k]!)) | 0;
          out[i] = s;
          e = env.next(n + 1);
        }
        if (i >= n - nf) {
          // Tail: the feed-forward window runs off the end.
          for (; i < n; i++) {
            let s = 0;
            for (let k = i + nf - n; k < nf; k++) s = (s + mulShr16(out[i + nf - 1 - k]!, ff[k]!)) | 0;
            for (let k = 0; k < nb; k++) s = (s - mulShr16(out[i - 1 - k]!, fb[k]!)) | 0;
            out[i] = s;
            env.next(n + 1);
          }
          break;
        }
        nf = filterCoefs(f, 0, e / 65536, rate, ff, gain);
        nb = filterCoefs(f, 1, e / 65536, rate, fb, gain);
        end += 128;
      }
    }
  }

  for (let i = 0; i < n; i++) {
    const s = out[i]!;
    out[i] = s < -32768 ? -32768 : s > 32767 ? 32767 : s;
  }
  return out;
}

/** Mix every instrument at its offset into 22050 Hz s16 PCM; loop range converted to samples. */
export function synthesizeEffect(def: SoundEffectDef, rate = SYNTH_RATE): SoundPcm {
  let lengthMs = 0;
  for (const ins of def.instruments) lengthMs = Math.max(lengthMs, ins.duration + ins.offset);
  const total = ((lengthMs * rate) / 1000) | 0;
  const samples = new Int16Array(total);
  for (const ins of def.instruments) {
    const n = ((ins.duration * rate) / 1000) | 0;
    const at = ((ins.offset * rate) / 1000) | 0;
    const pcm = synthInstrument(ins, n, rate);
    for (let i = 0; i < n && i + at < total; i++) {
      const s = pcm[i]! + samples[i + at]!;
      samples[i + at] = s < -32768 ? -32768 : s > 32767 ? 32767 : s;
    }
  }
  return {
    sampleRate: rate,
    samples,
    loopStart: ((rate * def.loopStart) / 1000) | 0,
    loopEnd: ((rate * def.loopEnd) / 1000) | 0,
  };
}

/** Raw sound group bytes -> PCM; undefined for an empty or undecodable group. */
export function synthesizeSound(bytes: Uint8Array | undefined): SoundPcm | undefined {
  if (!bytes || bytes.length === 0) return undefined;
  try {
    return synthesizeEffect(decodeSoundEffect(bytes));
  } catch {
    return undefined;
  }
}
