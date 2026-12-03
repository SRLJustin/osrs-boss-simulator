import { describe, expect, it } from 'vitest';
import { javaRandom, mouseoverJitter, parseTags, stripTags } from './tags';
import { bitmapWidth, createTextRenderer } from './text';

describe('parseTags', () => {
  it('colours runs and </col> returns to the draw colour', () => {
    expect(parseTags('Wave: <col=ef1020>69</col> done', '#000000', null).map((r) => [r.text, r.color])).toEqual([
      ['Wave: ', '#000000'],
      ['69', '#ef1020'],
      [' done', '#000000'],
    ]);
  });

  it('handles shad, str, u, br, lt / gt and drops unknown tags and img', () => {
    const runs = parseTags('<shad=ff0000>a</shad><str>b</str><u>c<br>d<lt>e<gt><img=2><foo>f', '#ffffff', '#000000');
    expect(runs.map((r) => r.text).join('')).toBe('abcd<e>f');
    expect(runs[0]).toMatchObject({ text: 'a', shadow: '#ff0000' });
    expect(runs[1]).toMatchObject({ text: 'b', shadow: '#000000', strike: '#800000' });
    expect(runs[2]).toMatchObject({ text: 'c', underline: '#000000' });
    expect(runs[3]).toMatchObject({ text: 'd<e>', underline: null });
  });

  it('keeps a lone < as text', () => {
    expect(stripTags('a < b')).toBe('a < b');
  });
});

describe('text renderer', () => {
  it('never draws or measures the tags as text', () => {
    const font = { id: 1, ascent: 10, advances: new Uint8Array(256).fill(5), glyphs: { frames: [] } };
    expect(bitmapWidth(font, '<col=ff0000>abc</col>')).toBe(15);
    const filled: [string, string][] = [];
    const ctx = {
      globalAlpha: 1,
      set fillStyle(v: string) { filled.push(['style', v]); },
      fillText: (s: string) => void filled.push(['text', s]),
      fillRect: () => undefined,
      measureText: (s: string) => ({ width: s.length * 6 }),
    } as unknown as CanvasRenderingContext2D;
    createTextRenderer({ font: () => undefined }, ctx).draw(ctx, 'You see <col=ff0000>red</col>.', 0, 10, '#000000', { shadow: false });
    expect(filled.filter((f) => f[0] === 'text').map((f) => f[1])).toEqual(['You see ', 'red', '.']);
    expect(filled.filter((f) => f[0] === 'style').map((f) => f[1])).toEqual(['#000000', '#ff0000', '#000000']);
  });
});

describe('mouse-over jitter', () => {
  it('matches java.util.Random', () => {
    // new Random(0).nextInt() == -1155484576, then -723955400.
    const r = javaRandom(0);
    expect([r(), r()]).toEqual([-1155484576, -723955400]);
  });

  it('alpha 192..223 / 256 and offsets that never shrink', () => {
    const j = mouseoverJitter(3, 30);
    expect(j.alpha).toBeGreaterThanOrEqual(192 / 256);
    expect(j.alpha).toBeLessThan(224 / 256);
    expect(j.offsets[0]).toBe(0);
    for (let i = 1; i < 30; i++) expect(j.offsets[i]! - j.offsets[i - 1]!).toBeGreaterThanOrEqual(0);
  });
});
