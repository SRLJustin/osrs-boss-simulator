// OSRS text: the cache's bitmap fonts (glyph per Latin-1 code, advance table), tinted per colour, with the
// client's 1 px black shadow and its text tags (tags.ts). Falls back to a canvas font until the font is decoded.

import type { Assets, BitmapFont } from '../../shared';
import { FONT, type FontName } from './ids';
import { rgbaCanvas } from './sprites';
import { parseTags, stripTags } from './tags';

const FALLBACK: Readonly<Record<FontName, string>> = {
  p11: '11px Tahoma, Verdana, sans-serif',
  p12: '12px Tahoma, Verdana, sans-serif',
  b12: 'bold 12px Tahoma, Verdana, sans-serif',
  q8: 'bold 16px Georgia, serif',
};

export interface TextOptions {
  readonly font?: FontName;
  readonly shadow?: boolean;
  readonly align?: 'left' | 'center' | 'right';
  /** Whole-string alpha 0..1 (mouse-over text). */
  readonly alpha?: number;
  /** Extra x offset per drawn character (mouse-over jitter). */
  readonly offsets?: readonly number[];
}

export interface TextRenderer {
  /** Advance width of the text with its tags removed. */
  width(text: string, font?: FontName): number;
  /** Draw at a baseline, rendering tags (tags.ts) on top of `color`; returns the advance width. */
  draw(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, opts?: TextOptions): number;
  /** One line in a widget box with the client's alignment (0 left/top, 1 centre, 2 right/bottom); returns the width. */
  drawInBox(ctx: CanvasRenderingContext2D, text: string, box: BoxRect, color: string, xAlign: number, yAlign: number, opts?: TextOptions): number;
}

export interface BoxRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Tallest glyph above and below the baseline. */
export function fontExtent(font: Pick<BitmapFont, 'ascent' | 'glyphs'>): { up: number; down: number } {
  let up = 0, down = 0;
  for (const g of font.glyphs.frames) {
    if (!g || !g.height) continue;
    up = Math.max(up, font.ascent - g.offsetY);
    down = Math.max(down, g.offsetY + g.height - font.ascent);
  }
  return { up, down };
}

/**
 * Left x and baseline of one line in a box, as the client's widget text:
 * x = left + (w - width) / 2 when centred, baseline = top + up + (h - up - down) / 2 when centred,
 * both with integer division.
 */
export function boxTextOrigin(box: BoxRect, width: number, extent: { up: number; down: number }, xAlign: number, yAlign: number): { x: number; y: number } {
  const x = xAlign === 1 ? box.x + Math.trunc((box.w - width) / 2) : xAlign === 2 ? box.x + box.w - width : box.x;
  const y = yAlign === 1 ? box.y + extent.up + Math.trunc((box.h - extent.up - extent.down) / 2) : yAlign === 2 ? box.y + box.h - extent.down : box.y + extent.up;
  return { x, y };
}

/** Advance of a string in a bitmap font (codes outside 0..255 use '?'); tags are not measured. */
export function bitmapWidth(font: Pick<BitmapFont, 'advances'>, tagged: string): number {
  const text = tagged.includes('<') ? stripTags(tagged) : tagged;
  let w = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    w += font.advances[c < 256 ? c : 63] ?? 0;
  }
  return w;
}

export function createTextRenderer(assets: Pick<Assets, 'font'>, measureCtx: CanvasRenderingContext2D | null): TextRenderer {
  const tinted = new Map<string, (HTMLCanvasElement | null | undefined)[]>();

  /** Tinted glyph canvases per font and colour, each made on first draw (a whole font per colour stalls a frame). */
  const glyphs = (font: BitmapFont, color: string): (HTMLCanvasElement | null | undefined)[] => {
    const key = `${font.id}:${color}`;
    let set = tinted.get(key);
    if (!set) {
      set = new Array<HTMLCanvasElement | null | undefined>(font.glyphs.frames.length);
      tinted.set(key, set);
    }
    return set;
  };
  const glyph = (font: BitmapFont, set: (HTMLCanvasElement | null | undefined)[], c: number, color: string): HTMLCanvasElement | null => {
    const hit = set[c];
    if (hit !== undefined) return hit;
    const f = font.glyphs.frames[c];
    if (!f || f.width === 0 || f.height === 0) return (set[c] = null);
    const [r, g, b] = hexRgb(color);
    const px = new Uint8ClampedArray(f.rgba);
    for (let i = 0; i < px.length; i += 4) {
      px[i] = r;
      px[i + 1] = g;
      px[i + 2] = b;
    }
    return (set[c] = rgbaCanvas(f.width, f.height, px));
  };

  const fontOf = (name: FontName): BitmapFont | undefined => assets.font(FONT[name]);

  const plainWidth = (text: string, name: FontName): number => {
    const f = fontOf(name);
    if (f) return bitmapWidth(f, text);
    if (!measureCtx) return text.length * 6;
    measureCtx.font = FALLBACK[name];
    return measureCtx.measureText(text).width;
  };
  const width = (text: string, name: FontName = 'p12'): number => plainWidth(text.includes('<') ? stripTags(text) : text, name);

  /** One run's glyphs from x; `k` is the index of its first character in the whole string (offsets). */
  const drawRun = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, name: FontName, offsets: readonly number[] | undefined, k: number): void => {
    const f = fontOf(name);
    if (!f) {
      ctx.font = FALLBACK[name];
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = color;
      ctx.fillText(text, x + (offsets?.[k] ?? 0), y);
      return;
    }
    const set = glyphs(f, color);
    let cx = x;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i) < 256 ? text.charCodeAt(i) : 63;
      const g = glyph(f, set, c, color);
      const fr = f.glyphs.frames[c];
      if (g && fr) ctx.drawImage(g, Math.round(cx + fr.offsetX + (offsets?.[k + i] ?? 0)), Math.round(y - f.ascent + fr.offsetY));
      cx += f.advances[c] ?? 0;
    }
  };

  const extents = new Map<FontName, { up: number; down: number }>();
  const extentOf = (name: FontName): { up: number; down: number } => {
    const hit = extents.get(name);
    if (hit) return hit;
    const f = fontOf(name);
    if (!f) return { up: 10, down: 2 };
    const e = fontExtent(f);
    extents.set(name, e);
    return e;
  };

  const renderer: TextRenderer = {
    width,
    drawInBox(ctx, text, box, color, xAlign, yAlign, opts = {}) {
      const name = opts.font ?? 'p12';
      const at = boxTextOrigin(box, width(text, name), extentOf(name), xAlign, yAlign);
      return renderer.draw(ctx, text, at.x, at.y, color, { ...opts, align: 'left' });
    },
    draw(ctx, text, x, y, color, opts = {}) {
      const name = opts.font ?? 'p12';
      const runs = parseTags(text, color, opts.shadow === false ? null : '#000000');
      const w = runs.reduce((s, r) => s + plainWidth(r.text, name), 0);
      const left = Math.round(opts.align === 'center' ? x - w / 2 : opts.align === 'right' ? x - w : x);
      const by = Math.round(y);
      const alpha = ctx.globalAlpha;
      if (opts.alpha !== undefined) ctx.globalAlpha = alpha * opts.alpha;
      let cx = left, k = 0;
      for (const r of runs) {
        const rw = plainWidth(r.text, name);
        // Shadow then glyph, run by run: the client draws each glyph's shadow just before it.
        if (r.shadow) drawRun(ctx, r.text, cx + 1, by + 1, r.shadow, name, opts.offsets, k);
        drawRun(ctx, r.text, cx, by, r.color, name, opts.offsets, k);
        const ascent = fontOf(name)?.ascent ?? 10;
        if (r.strike) {
          ctx.fillStyle = r.strike;
          ctx.fillRect(cx, by - ascent + Math.trunc(ascent * 0.7), rw, 1);
        }
        if (r.underline) {
          ctx.fillStyle = r.underline;
          ctx.fillRect(cx, by + 1, rw, 1);
        }
        cx += rw;
        k += r.text.length;
      }
      ctx.globalAlpha = alpha;
      return w;
    },
  };
  return renderer;
}

export function hexRgb(color: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(color.trim());
  const n = m?.[1] ? parseInt(m[1], 16) : 0xffffff;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
