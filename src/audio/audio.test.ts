import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../shared/settings';
import type { AudioSnapshot, SoundPcm } from '../shared/audio';
import type { ActorView, SoundView } from '../shared/scene';
import { areaAttenuation, channelGain, clientVolume, createAudio, startDelaySec, unrollPcm } from './index';

const tile = (x: number, y: number) => ({ x, y, plane: 0 });

describe('startDelaySec', () => {
  it('schedules from the snapshot cycleBase in 20 ms cycles', () => {
    expect(startDelaySec(300, 300, 300)).toBe(0);
    expect(startDelaySec(342, 300, 300)).toBeCloseTo(0.84);
    // 10 cycles into the tick already: 32 left.
    expect(startDelaySec(342, 300, 310)).toBeCloseTo(0.64);
    // A clock 90 cycles ahead of the engine loses at most one tick, not the whole delay.
    expect(startDelaySec(342, 300, 390)).toBeCloseTo(0.24);
    expect(startDelaySec(305, 300, 390)).toBe(0);
    expect(startDelaySec(342, 300, 300, 2)).toBeCloseTo(0.42);
  });
});

describe('volumes', () => {
  const audio = DEFAULT_SETTINGS.audio;
  it('defaults to the client levels: effects and area at 127 of 127, master at half', () => {
    expect(audio).toMatchObject({ master: 0.5, soundEffects: 1, areaSounds: 1 });
    expect(channelGain(audio, false)).toBe(0.5);
    expect(channelGain(audio, true)).toBe(0.5);
  });
  it('maps a channel slider as the client: round(pct * 127 / 100) of 127, linear', () => {
    expect(clientVolume(0.5)).toBe(64 / 127);
    expect(clientVolume(0.25)).toBe(32 / 127);
    expect(clientVolume(0.01)).toBe(1 / 127);
    expect(clientVolume(1)).toBe(1);
    expect(clientVolume(0)).toBe(0);
  });
  it('multiplies master by the channel', () => {
    expect(channelGain({ ...audio, master: 1, soundEffects: 0.5, areaSounds: 0.25 }, false)).toBe(64 / 127);
    expect(channelGain({ ...audio, master: 0.5, soundEffects: 0.5, areaSounds: 0.25 }, true)).toBe(16 / 127);
    expect(channelGain({ ...audio, master: 2, soundEffects: -1 }, false)).toBe(0);
  });
  it('mutes when unfocused only when the setting asks', () => {
    expect(channelGain({ ...audio, master: 1, soundEffects: 1 }, false, false)).toBe(0);
    expect(channelGain({ ...audio, master: 1, soundEffects: 1, muteWhenUnfocused: false }, false, false)).toBe(1);
  });
});

describe('areaAttenuation', () => {
  const at = (x: number, extras: { range?: number; size?: number } = {}) =>
    areaAttenuation({ soundId: 1, startCycle: 0, loops: 1, tile: tile(x, 0), ...extras }, tile(0, 0));
  it('is 1 for local sounds', () => {
    expect(areaAttenuation({ soundId: 1, startCycle: 0, loops: 1, tile: null }, null)).toBe(1);
  });
  it('fades linearly to 0 at the range and drops past it', () => {
    expect(at(0, { range: 10 })).toBe(1);
    expect(at(1, { range: 10 })).toBe(1); // the first tile is free (dist - 128)
    expect(at(6, { range: 10 })).toBeCloseTo(0.5);
    expect(at(11, { range: 10 })).toBe(0);
    expect(at(20, { range: 10 })).toBe(0);
  });
  it('keeps full volume inside (size & 31) - 1 tiles', () => {
    expect(at(4, { range: 10, size: 5 })).toBe(1);
    expect(at(8, { range: 10, size: 5 })).toBeCloseTo((10 - 7) / (10 - 4));
  });
  it('defaults to a 10 tile range', () => {
    expect(at(11)).toBe(0);
    expect(at(6)).toBeCloseTo(0.5);
  });
});

describe('unrollPcm', () => {
  const pcm: SoundPcm = { sampleRate: 22050, samples: Int16Array.from([1, 2, 3, 4, 5]), loopStart: 1, loopEnd: 3 };
  it('repeats only the loop range', () => {
    expect(Array.from(unrollPcm(pcm, 3), (v) => Math.round(v * 32768))).toEqual([1, 2, 3, 2, 3, 2, 3, 4, 5]);
  });
  it('plays once without a range', () => {
    expect(unrollPcm({ ...pcm, loopStart: 0, loopEnd: 0 }, 4)).toHaveLength(5);
  });
});

// ---- a fake AudioContext that records the graph ----

interface Started {
  buffer: FakeBuffer;
  when: number;
  dest: FakeNode;
}
class FakeNode {
  out: FakeNode[] = [];
  gain = { value: 1 };
  connect(n: FakeNode): FakeNode {
    this.out.push(n);
    return n;
  }
  disconnect(): void {
    this.out = [];
  }
}
class FakeBuffer {
  data: Float32Array = new Float32Array(0);
  constructor(readonly length: number, readonly sampleRate: number) {}
  copyToChannel(d: Float32Array): void {
    this.data = d;
  }
}
class FakeCtx {
  state = 'suspended';
  currentTime = 5;
  destination = new FakeNode();
  started: Started[] = [];
  buffers = 0;
  createGain(): FakeNode {
    return new FakeNode();
  }
  createBuffer(_c: number, len: number, rate: number): FakeBuffer {
    this.buffers++;
    return new FakeBuffer(len, rate);
  }
  createBufferSource() {
    const node = new FakeNode() as FakeNode & { buffer?: FakeBuffer; start(w: number): void; stop(): void; onended: null | (() => void) };
    node.onended = null;
    node.start = (when: number) => this.started.push({ buffer: node.buffer!, when, dest: node.out[0]! });
    node.stop = () => undefined;
    return node;
  }
  async resume(): Promise<void> {
    this.state = 'running';
  }
  async close(): Promise<void> {}
}

function snap(tick: number, sounds: SoundView[], player = tile(0, 0)): AudioSnapshot {
  return {
    tick,
    cycleBase: tick * 30,
    sounds,
    localPlayer: 'p1',
    actors: [{ key: 'p1', tile: player } as unknown as ActorView],
  };
}

describe('createAudio', () => {
  const pcm: SoundPcm = { sampleRate: 22050, samples: new Int16Array(100).fill(1000), loopStart: 0, loopEnd: 0 };
  const setup = () => {
    const ctx = new FakeCtx();
    const target = new EventTarget();
    const asked: number[] = [];
    const audio = createAudio(
      { pcm: (id) => (asked.push(id), id === 404 ? undefined : pcm), createContext: () => ctx as unknown as AudioContext, gestureTarget: target },
      { audio: { ...DEFAULT_SETTINGS.audio, master: 0.5, soundEffects: 0.8, areaSounds: 0.4 }, simulation: DEFAULT_SETTINGS.simulation },
    );
    return { ctx, target, audio, asked };
  };

  it('plays nothing before a gesture, then starts Jad sounds at their delays after one', async () => {
    const { ctx, target, audio } = setup();
    audio.play(snap(10, [{ soundId: 159, startCycle: 300, loops: 1, tile: null }]), 300);
    expect(ctx.started).toHaveLength(0);
    target.dispatchEvent(new Event('pointerdown'));
    await Promise.resolve();
    expect(ctx.state).toBe('running');
    audio.play(snap(11, [
      { soundId: 162, startCycle: 330, loops: 1, tile: null },
      { soundId: 163, startCycle: 372, loops: 1, tile: null },
    ]), 330);
    expect(ctx.started.map((s) => s.when)).toEqual([5, 5 + 42 * 0.02]);
    expect(audio.started).toBe(2);
  });

  it('routes through effects and master gains with the settings volumes', async () => {
    const { ctx, audio } = setup();
    audio.resume();
    await Promise.resolve();
    audio.play(snap(1, [{ soundId: 1, startCycle: 30, loops: 1, tile: null }]), 30);
    const effects = ctx.started[0]!.dest;
    expect(effects.gain.value).toBeCloseTo(0.8);
    const master = effects.out[0]!;
    expect(master.gain.value).toBeCloseTo(0.5);
    expect(master.out[0]).toBe(ctx.destination);
    audio.setFocused(false);
    expect(master.gain.value).toBe(0);
    audio.setFocused(true);
    expect(master.gain.value).toBeCloseTo(0.5);
  });

  it('attenuates area sounds by distance and drops them out of range', async () => {
    const { ctx, audio } = setup();
    audio.resume();
    await Promise.resolve();
    audio.play(snap(1, [
      { soundId: 1, startCycle: 30, loops: 1, tile: tile(6, 0) },
      { soundId: 1, startCycle: 30, loops: 1, tile: tile(30, 0) },
    ]), 30);
    expect(ctx.started).toHaveLength(1);
    const g = ctx.started[0]!.dest;
    expect(g.gain.value).toBeCloseTo(0.5);
    expect(g.out[0]!.gain.value).toBeCloseTo(0.4); // area channel
  });

  it('plays each tick once and caches buffers per sound', async () => {
    const { ctx, audio, asked } = setup();
    audio.resume();
    await Promise.resolve();
    const s = snap(3, [{ soundId: 7, startCycle: 90, loops: 1, tile: null }]);
    audio.play(s, 90);
    audio.play(s, 95);
    audio.play(snap(4, [{ soundId: 7, startCycle: 120, loops: 1, tile: null }]), 120);
    expect(ctx.started).toHaveLength(2);
    expect(ctx.buffers).toBe(1);
    expect(asked).toEqual([7]);
  });

  it('retries a sound that was not loaded yet', async () => {
    const { ctx, audio, asked } = setup();
    audio.resume();
    await Promise.resolve();
    audio.play(snap(1, [{ soundId: 404, startCycle: 30, loops: 1, tile: null }]), 30);
    audio.play(snap(2, [{ soundId: 404, startCycle: 60, loops: 1, tile: null }]), 60);
    expect(ctx.started).toHaveLength(0);
    expect(asked).toEqual([404, 404]);
  });

  it('synthesizes a prepared sound once, before any gesture, and its first play reuses it', async () => {
    const { ctx, audio, asked } = setup();
    audio.prepare(7);
    audio.prepare(7);
    expect(asked).toEqual([7]);
    audio.resume();
    await Promise.resolve();
    audio.play(snap(1, [{ soundId: 7, startCycle: 30, loops: 1, tile: null }]), 30);
    expect(ctx.started).toHaveLength(1);
    expect(asked).toEqual([7]);
  });
});
