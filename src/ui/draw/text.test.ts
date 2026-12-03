import { afterEach, describe, expect, it } from 'vitest';
import type { BitmapFont } from '../../shared';
import { createTextRenderer } from './text';

const g = globalThis as Record<string, unknown>;
const saved = { document: g.document, ImageData: g.ImageData };
afterEach(() => {
  g.document = saved.document;
  g.ImageData = saved.ImageData;
});

describe('bitmap text', () => {
  it('tints only the glyphs it draws, once per colour', () => {
    let made = 0;
    g.document = { createElement: () => (made++, { width: 0, height: 0, getContext: () => ({ putImageData: () => undefined }) }) };
    g.ImageData = class { constructor(readonly data: Uint8ClampedArray) {} };
    const frame = { width: 2, height: 2, offsetX: 0, offsetY: 0, rgba: new Uint8ClampedArray(16).fill(255) };
    const font = {
      id: 495, ascent: 10, advances: new Uint8Array(256).fill(4),
      glyphs: { frames: Array.from({ length: 256 }, () => frame) },
    } as unknown as BitmapFont;
    let drawn = 0;
    const ctx = { globalAlpha: 1, drawImage: () => void drawn++, fillRect: () => undefined } as unknown as CanvasRenderingContext2D;
    const text = createTextRenderer({ font: () => font }, null);
    text.draw(ctx, 'abba', 0, 10, '#ffff00', { shadow: false });
    expect(made).toBe(2);
    expect(drawn).toBe(4);
    text.draw(ctx, 'ab', 0, 10, '#ffff00', { shadow: false });
    expect(made).toBe(2);
    text.draw(ctx, 'a', 0, 10, '#00ffff', { shadow: false });
    expect(made).toBe(3);
  });
});
