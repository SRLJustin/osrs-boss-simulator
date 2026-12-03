import { describe, expect, it } from 'vitest';
import { createPalette, hslToRgb, interpolateHsl, packHsl, paletteRgba, unpackHsl } from './palette';

describe('palette (JagexColor)', () => {
  it('packs and unpacks 6/3/7 bits', () => {
    expect(packHsl(63, 7, 127)).toBe(0xffff);
    expect(unpackHsl(960)).toEqual([0, 7, 64]);
  });

  it('maps black to 1, never 0', () => {
    expect(hslToRgb(0, 1)).toBe(1);
    expect(hslToRgb(0, 0.6)).toBe(1);
  });

  it('matches hand-computed values with the hue/sat offsets', () => {
    // hue 0, sat 7, lum 64: r .96875, g .0752, b .03125
    expect(hslToRgb(960, 1)).toBe(0xf81308);
    // near white: truncation per channel then brightness
    expect(hslToRgb(127, 1)).toBe(0xfefdfd);
    expect(hslToRgb(127, 0.6)).toBe(0xfefefe);
  });

  it('lower brightness value is brighter', () => {
    const g = (c: number): number => (c >> 8) & 255;
    const hsl = packHsl(20, 4, 50);
    expect(g(hslToRgb(hsl, 0.6))).toBeGreaterThan(g(hslToRgb(hsl, 0.9)));
  });

  it('builds all 65536 entries and an RGBA image', () => {
    const p = createPalette(0.8);
    expect(p.length).toBe(65536);
    expect(p[960]).toBe(hslToRgb(960, 0.8));
    const img = paletteRgba(p);
    expect(img.length).toBe(65536 * 4);
    expect([img[960 * 4], img[960 * 4 + 3]]).toEqual([(p[960]! >> 16) & 255, 255]);
  });

  it('interpolates a tint per channel (ModelUploader.interpolateHSL)', () => {
    const c = packHsl(10, 2, 40);
    expect(interpolateHsl(c, -1, -1, -1, 255)).toBe(c);
    // full amount (128 = 1.0 after >> 7) reaches the target
    expect(unpackHsl(interpolateHsl(c, 50, 6, 100, 128))).toEqual([50, 6, 100]);
    // half way on lum only
    expect(unpackHsl(interpolateHsl(c, -1, -1, 100, 64))).toEqual([10, 2, 70]);
  });
});
