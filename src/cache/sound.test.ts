import { describe, expect, it } from 'vitest';
import { decodeSoundEffect, synthesizeEffect, synthesizeSound, SYNTH_RATE } from './sound';

// Builds synth bytes in the index 4 format (no game data in the repo).
class W {
  b: number[] = [];
  u8(v: number): this {
    this.b.push(v & 255);
    return this;
  }
  u16(v: number): this {
    return this.u8(v >> 8).u8(v);
  }
  i32(v: number): this {
    return this.u16(v >>> 16).u16(v & 0xffff);
  }
  usmart(v: number): this {
    return v < 128 ? this.u8(v) : this.u16(v + 0x8000);
  }
  ssmart(v: number): this {
    return v >= -64 && v < 64 ? this.u8(v + 64) : this.u16(v + 0xc000);
  }
  env(form: number, start: number, end: number, segs: [number, number][]): this {
    this.u8(form).i32(start).i32(end).u8(segs.length);
    for (const [d, l] of segs) this.u16(d).u16(l);
    return this;
  }
  bytes(): Uint8Array {
    return Uint8Array.from(this.b);
  }
}

/** One square-wave instrument: pitch 441, full volume, one oscillator at 100%. */
function squareEffect(opts: { durationMs?: number; offsetMs?: number; echo?: [number, number]; loop?: [number, number] } = {}): Uint8Array {
  const w = new W();
  w.env(1, 441, 441, [[0, 0], [65535, 0]]); // pitch: form square, flat
  w.env(0, 0, 0, [[0, 65535], [65535, 65535]]); // volume: flat full
  w.u8(0).u8(0).u8(0); // no pitch lfo, volume lfo, gate
  w.usmart(100).ssmart(0).usmart(0).usmart(0); // one oscillator, then terminator
  w.usmart(opts.echo?.[0] ?? 0).usmart(opts.echo?.[1] ?? 100);
  w.u16(opts.durationMs ?? 100).u16(opts.offsetMs ?? 0);
  w.u8(0); // no filter
  for (let i = 1; i < 10; i++) w.u8(0);
  w.u16(opts.loop?.[0] ?? 0).u16(opts.loop?.[1] ?? 0);
  return w.bytes();
}

describe('synth sound effects', () => {
  it('decodes every byte of a built effect', () => {
    const def = decodeSoundEffect(squareEffect({ loop: [20, 60] }));
    expect(def.instruments).toHaveLength(1);
    expect(def.instruments[0]!.oscillators).toEqual([{ volume: 100, pitch: 0, delay: 0 }]);
    expect(def.instruments[0]!.duration).toBe(100);
    expect([def.loopStart, def.loopEnd]).toEqual([20, 60]);
  });

  it('renders a 441 Hz full-scale square wave of the right length', () => {
    const pcm = synthesizeSound(squareEffect())!;
    expect(pcm.sampleRate).toBe(SYNTH_RATE);
    expect(pcm.samples.length).toBe(2205);
    let max = 0;
    let flips = 0;
    for (let i = 0; i < pcm.samples.length; i++) {
      max = Math.max(max, Math.abs(pcm.samples[i]!));
      if (i > 0 && Math.sign(pcm.samples[i]!) !== Math.sign(pcm.samples[i - 1]!)) flips++;
    }
    expect(max).toBe(32767);
    // 441 Hz over 0.1 s = 44 periods, 2 flips each (phase step 655 of 32768 per sample -> ~50 samples).
    expect(flips).toBeGreaterThanOrEqual(86);
    expect(flips).toBeLessThanOrEqual(90);
  });

  it('is deterministic and silent before an instrument offset', () => {
    const a = synthesizeSound(squareEffect({ offsetMs: 50 }))!;
    const b = synthesizeSound(squareEffect({ offsetMs: 50 }))!;
    expect(Array.from(a.samples)).toEqual(Array.from(b.samples));
    expect(a.samples.length).toBe(((150 * SYNTH_RATE) / 1000) | 0);
    expect(a.samples.subarray(0, 1102).every((s) => s === 0)).toBe(true);
    expect(a.samples.subarray(1103).some((s) => s !== 0)).toBe(true);
  });

  it('echo adds the decayed signal and clamps to s16', () => {
    const dry = synthesizeSound(squareEffect())!;
    const wet = synthesizeSound(squareEffect({ echo: [1, 50] }))!;
    expect(Array.from(wet.samples)).not.toEqual(Array.from(dry.samples));
    expect(Math.max(...wet.samples)).toBeLessThanOrEqual(32767);
  });

  it('converts the loop range to samples', () => {
    const pcm = synthesizeEffect(decodeSoundEffect(squareEffect({ loop: [20, 60] })));
    expect([pcm.loopStart, pcm.loopEnd]).toEqual([441, 1323]);
  });

  it('returns undefined for missing or truncated bytes', () => {
    expect(synthesizeSound(undefined)).toBeUndefined();
    expect(synthesizeSound(squareEffect().subarray(0, 12))).toBeUndefined();
  });
});

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};

describe.skipIf(env.SIM_NET !== '1')('Jad synth sounds from OpenRS2 cache 2746', () => {
  it('159, 162 and 163 render audible PCM of the expected length', async () => {
    const net = (await import('node:' + 'net')) as { setDefaultAutoSelectFamilyAttemptTimeout(ms: number): void };
    net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
    const { CacheAssetsImpl } = await import('./assets');
    const { DEFAULT_CACHE_ID, DEFAULT_OPENRS2_BASE } = await import('../shared');
    const assets = new CacheAssetsImpl({ cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: 4, useIndexedDb: false });
    await assets.require({ sounds: [159, 162, 163] });
    for (const [id, ms] of [[159, 2050], [162, 1520], [163, 1300]] as const) {
      const pcm = synthesizeSound(assets.soundBytes(id))!;
      expect(pcm.samples.length).toBe(((ms * SYNTH_RATE) / 1000) | 0);
      let sq = 0;
      for (const s of pcm.samples) sq += s * s;
      expect(Math.sqrt(sq / pcm.samples.length)).toBeGreaterThan(100);
    }
  }, 120_000);

  it('leaves a Vorbis-only group (file 1, Archive Guardian wake seq 14755) unloaded and fetches no bytes for it', async () => {
    const { CacheAssetsImpl } = await import('./assets');
    const { DEFAULT_CACHE_ID, DEFAULT_OPENRS2_BASE } = await import('../shared');
    const assets = new CacheAssetsImpl({ cacheId: DEFAULT_CACHE_ID, baseUrl: DEFAULT_OPENRS2_BASE, concurrency: 4, useIndexedDb: false });
    await assets.require({ textures: false });
    expect([...assets.archives.table(4)!.groups.get(12739)!.fileIds]).toEqual([1]);
    const before = assets.stats.requests;
    await assets.require({ sounds: [12739], textures: false });
    expect(assets.soundBytes(12739)).toBeUndefined();
    expect(assets.stats.requests).toBe(before);
  }, 120_000);
});
