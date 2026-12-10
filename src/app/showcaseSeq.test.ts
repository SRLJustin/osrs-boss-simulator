import { describe, expect, it } from 'vitest';
import { TICK_MS } from '../shared';
import { CUE_IDLE, CUE_NONE, SHOWCASE_SEQ, createShowcaseSequencer, seqMs } from './showcaseSeq';

const LEN: Record<number, number> = { 10: 1200, 20: 1800, 30: 600 };
const loaded = (id: number): number | undefined => LEN[id];

/** Steps once per engine tick from tick 1 through `ticks`, logging each cue that is not CUE_NONE as [ms, cue]. */
function run(s: ReturnType<typeof createShowcaseSequencer>, ticks: number, dur = loaded, from = 1): [number, number][] {
  const out: [number, number][] = [];
  for (let t = from; t <= ticks; t++) {
    const c = s.step(t * TICK_MS, dur);
    if (c !== CUE_NONE) out.push([t * TICK_MS, c]);
  }
  return out;
}

describe('showcase sequencer', () => {
  it('plays at once, then each seq once in list order with idle between, looping', () => {
    const s = createShowcaseSequencer();
    s.reset([10, 20, 30], 0);
    expect(SHOWCASE_SEQ.leadMs).toBe(0);
    const log = run(s, 40);
    // No lead: the first step (one tick in) starts it.
    const first = Math.max(TICK_MS, Math.ceil(SHOWCASE_SEQ.leadMs / TICK_MS) * TICK_MS);
    expect(log[0]).toEqual([first, 10]);
    // Each seq ends on the tick its length reaches, then idles gapMs before the next.
    const cycle = [10, CUE_IDLE, 20, CUE_IDLE, 30, CUE_IDLE];
    expect(log.map((x) => x[1])).toEqual(log.map((_, i) => cycle[i % cycle.length]));
    expect(log.length).toBeGreaterThanOrEqual(8);
    for (let i = 0; i + 1 < log.length; i += 2) {
      const [start, seq] = log[i]!, [end, cue] = log[i + 1]!;
      expect(cue).toBe(CUE_IDLE);
      expect(end - start).toBe(Math.ceil(LEN[seq]! / TICK_MS) * TICK_MS);
      const next = log[i + 2];
      if (next) expect(next[0] - end).toBeGreaterThanOrEqual(SHOWCASE_SEQ.gapMs);
      if (next) expect(next[0] - end).toBeLessThan(SHOWCASE_SEQ.gapMs + TICK_MS);
    }
    expect(s.playing === -1 || [10, 20, 30].includes(s.playing)).toBe(true);
  });

  it('idles while the seq is not loaded and plays it once it is', () => {
    const s = createShowcaseSequencer();
    s.reset([10, 20], 0);
    let ready = false;
    const dur = (id: number): number | undefined => (ready ? LEN[id] : undefined);
    expect(run(s, 10, dur)).toEqual([]);
    expect([s.playing, s.next]).toEqual([-1, 10]);
    ready = true;
    expect(run(s, 11, dur, 11)).toEqual([[11 * TICK_MS, 10]]);
  });

  it('cancels on a new boss: the seq playing stops and the new list starts at the next step', () => {
    const s = createShowcaseSequencer();
    s.reset([10, 20], 0);
    run(s, 2);
    expect(s.playing).toBe(10);
    s.reset([30], 0);
    expect([s.playing, s.next, s.dueAt]).toEqual([-1, 30, SHOWCASE_SEQ.leadMs]);
    expect(run(s, 1)).toEqual([[TICK_MS, 30]]);
    // No seqs: idles for good.
    s.reset([], 0);
    expect(run(s, 30)).toEqual([]);
    expect(s.next).toBe(-1);
  });

  it('plays a forced seq at the next step, then goes on with the list', () => {
    const s = createShowcaseSequencer();
    s.reset([10, 20], 0);
    run(s, 2);
    expect(s.playing).toBe(10);
    s.play(30, 2 * TICK_MS);
    expect(s.step(3 * TICK_MS, loaded)).toBe(30);
    expect(s.step(4 * TICK_MS, loaded)).toBe(CUE_IDLE);
    // The list resumes where it was (10 was already started).
    const log = run(s, 20, loaded, 5);
    expect(log[0]![1]).toBe(20);
  });

  it('measures a seq played once in ms: frame lengths in cycles, a skeletal seq one cycle a frame', () => {
    expect(seqMs({ animMayaId: -1, mayaStart: 0, mayaEnd: 0, frameLengths: Uint16Array.of(3, 4, 5) })).toBe(12 * 20);
    expect(seqMs({ animMayaId: 7, mayaStart: 0, mayaEnd: 90, frameLengths: new Uint16Array(0) })).toBe(90 * 20);
  });

  it('allocates nothing per step', () => {
    const src = import.meta.glob<string>('./showcaseSeq.ts', { query: '?raw', import: 'default', eager: true })['./showcaseSeq.ts']!;
    const step = src.slice(src.indexOf('step(now, durationMs)'), src.indexOf('get playing'));
    expect(step).not.toMatch(/\[\]|\{\s*\w+:|new |=>/);
  });
});
