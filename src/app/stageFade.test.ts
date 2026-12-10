import { describe, expect, it } from 'vitest';
import { FADE, createStageFade, ease } from './stageFade';

/** Step every `ms` until `until`, collecting opacities and swaps. */
function run(f: ReturnType<typeof createStageFade>, from: number, until: number, ms = 16): { o: number[]; swaps: [number, string][] } {
  const o: number[] = [], swaps: [number, string][] = [];
  for (let t = from + ms; t <= until + 1e-9; t += ms) {
    const s = f.step(t);
    o.push(s.opacity);
    if (s.swap) swaps.push([t, s.swap]);
  }
  return { o, swaps };
}

describe('stage fade', () => {
  it('eases with smoothstep', () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.5)).toBe(0.5);
    expect(ease(0.1)).toBeLessThan(0.1);
    expect(ease(-1)).toBe(0);
    expect(ease(2)).toBe(1);
  });

  it('fades out in FADE.outMs, swaps once while hidden, fades in over FADE.inMs', () => {
    const f = createStageFade('a', 0);
    expect(f.step(10)).toEqual({ opacity: 1, swap: null });
    f.request('b');
    expect(f.shown).toBe('a');
    const { o, swaps } = run(f, 10, 1000, 10);
    expect(swaps).toEqual([[10 + FADE.outMs, 'b']]);
    expect(f.shown).toBe('b');
    // Falls to 0 on the swap frame, never rises before it, reaches 1 FADE.inMs after it.
    const at = (t: number): number => o[(t - 10) / 10 - 1]!;
    expect(at(10 + FADE.outMs)).toBe(0);
    for (let t = 20; t < 10 + FADE.outMs; t += 10) expect(at(t + 10)).toBeLessThanOrEqual(at(t));
    expect(at(10 + FADE.outMs + FADE.inMs - 10)).toBeLessThan(1);
    expect(at(10 + FADE.outMs + FADE.inMs)).toBe(1);
    expect(o.at(-1)).toBe(1);
  });

  it('lets the latest ask win: rapid hovers during a fade never queue, one swap to the last', () => {
    const f = createStageFade('a', 0);
    f.request('b');
    f.step(40);
    f.request('c');
    f.step(80);
    f.request('d');
    const { swaps } = run(f, 80, 1000, 8);
    expect(swaps).toHaveLength(1);
    expect(swaps[0]![1]).toBe('d');
    // The out fade ran from the first ask: the swap comes FADE.outMs after it, not after the last.
    expect(swaps[0]![0]).toBeLessThanOrEqual(FADE.outMs + 8);
    expect(f.target).toBe('d');
  });

  it('turns round when the shown boss is asked for again mid fade-out, and retargets mid fade-in', () => {
    const f = createStageFade('a', 0);
    f.request('b');
    const half = f.step(FADE.outMs / 2).opacity;
    expect(half).toBeGreaterThan(0);
    f.request('a');
    const { o, swaps } = run(f, FADE.outMs / 2, 1000, 10);
    expect(swaps).toEqual([]);
    expect(o[0]).toBeGreaterThan(half);
    expect(o.at(-1)).toBe(1);
    // Mid fade-in to b, ask for c: it fades out from where it is and swaps to c.
    f.request('b');
    run(f, 1000, 1000 + FADE.outMs, 10);
    const mid = f.step(1000 + FADE.outMs + FADE.inMs / 2).opacity;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    f.request('c');
    const r = run(f, 1000 + FADE.outMs + FADE.inMs / 2, 3000, 10);
    expect(r.swaps.map((s) => s[1])).toEqual(['c']);
    expect(r.swaps[0]![0] - (1000 + FADE.outMs + FADE.inMs / 2)).toBeLessThan(FADE.outMs);
  });

  it('resets to a boss at a level (0 = fade in from hidden) without a swap', () => {
    const f = createStageFade('a', 0);
    f.reset('z', 100, 0);
    expect(f.shown).toBe('z');
    const { o, swaps } = run(f, 100, 100 + FADE.inMs, 10);
    expect(swaps).toEqual([]);
    expect(o[0]).toBeGreaterThan(0);
    expect(o.at(-1)).toBe(1);
  });
});
