// Cache sprites as canvases. Each frame is converted once on first use; callers draw a vector fallback
// when a sprite is not loaded (null), so the HUD works before or without the cache.

import type { Assets, Sprite } from '../../shared';

export interface SpriteCache {
  /** Frame canvas, null until the sprite is decoded. */
  frame(id: number, index?: number): HTMLCanvasElement | null;
  /** Sprite group (sizes, offsets). */
  sprite(id: number): Sprite | undefined;
  /** Draw a frame with its offsets inside the group's max box at (x, y); false when not loaded. */
  draw(ctx: CanvasRenderingContext2D, id: number, x: number, y: number, index?: number): boolean;
  /** Draw a frame scaled into a rect. */
  drawIn(ctx: CanvasRenderingContext2D, id: number, x: number, y: number, w: number, h: number, index?: number): boolean;
  /** Draw a frame tiled over a rect (clipped). */
  tile(ctx: CanvasRenderingContext2D, id: number, x: number, y: number, w: number, h: number): boolean;
  /** 9-slice box from sprites base+0..8 (TL, T, TR, L, C, R, BL, B, BR; corners fixed, the rest tiled). */
  nineSlice(ctx: CanvasRenderingContext2D, base: number, x: number, y: number, w: number, h: number): boolean;
}

export function rgbaCanvas(width: number, height: number, rgba: Uint8ClampedArray): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, width);
  c.height = Math.max(1, height);
  const g = c.getContext('2d');
  if (g && width > 0 && height > 0) g.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
  return c;
}

export function createSpriteCache(assets: Pick<Assets, 'sprite'>): SpriteCache {
  const frames = new Map<string, HTMLCanvasElement>();
  const frame = (id: number, index = 0): HTMLCanvasElement | null => {
    const key = `${id}:${index}`;
    const hit = frames.get(key);
    if (hit) return hit;
    const f = assets.sprite(id)?.frames[index];
    if (!f) return null;
    const c = rgbaCanvas(f.width, f.height, f.rgba);
    frames.set(key, c);
    return c;
  };
  const tile = (ctx: CanvasRenderingContext2D, id: number, x: number, y: number, w: number, h: number): boolean => {
    const c = frame(id);
    if (!c || w <= 0 || h <= 0) return !!c;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    for (let ty = y; ty < y + h; ty += c.height) for (let tx = x; tx < x + w; tx += c.width) ctx.drawImage(c, tx, ty);
    ctx.restore();
    return true;
  };
  return {
    frame,
    sprite: (id) => assets.sprite(id),
    draw(ctx, id, x, y, index = 0) {
      const c = frame(id, index);
      const f = assets.sprite(id)?.frames[index];
      if (!c || !f) return false;
      ctx.drawImage(c, Math.round(x + f.offsetX), Math.round(y + f.offsetY));
      return true;
    },
    drawIn(ctx, id, x, y, w, h, index = 0) {
      const c = frame(id, index);
      if (!c) return false;
      ctx.drawImage(c, x, y, w, h);
      return true;
    },
    tile,
    nineSlice(ctx, base, x, y, w, h) {
      const tl = frame(base);
      const br = frame(base + 8);
      if (!tl || !br) return false;
      const cw = tl.width;
      const ch = tl.height;
      const iw = w - cw - br.width;
      const ih = h - ch - br.height;
      tile(ctx, base + 4, x + cw, y + ch, iw, ih);
      tile(ctx, base + 1, x + cw, y, iw, ch);
      tile(ctx, base + 7, x + cw, y + h - br.height, iw, br.height);
      tile(ctx, base + 3, x, y + ch, cw, ih);
      tile(ctx, base + 5, x + w - br.width, y + ch, br.width, ih);
      ctx.drawImage(tl, x, y);
      const tr = frame(base + 2);
      const bl = frame(base + 6);
      if (tr) ctx.drawImage(tr, x + w - tr.width, y);
      if (bl) ctx.drawImage(bl, x, y + h - bl.height);
      ctx.drawImage(br, x + w - br.width, y + h - br.height);
      return true;
    },
  };
}
