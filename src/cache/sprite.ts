// Sprites, archive 8 (RuneLite SpriteLoader) and texture records, archive 9 group 0 (TextureLoader rev233).

import type { Sprite, SpriteFrame, TextureDef } from '../shared';
import { Reader } from './reader';

const FLAG_VERTICAL = 1;
const FLAG_ALPHA = 2;

export function decodeSprite(id: number, b: Uint8Array): Sprite {
  const r = new Reader(b);
  r.pos = b.length - 2;
  const count = r.u16();
  r.pos = b.length - 7 - count * 8;
  const maxWidth = r.u16();
  const maxHeight = r.u16();
  const paletteLength = r.u8() + 1;
  const offX: number[] = [];
  const offY: number[] = [];
  const widths: number[] = [];
  const heights: number[] = [];
  for (let i = 0; i < count; i++) offX.push(r.u16());
  for (let i = 0; i < count; i++) offY.push(r.u16());
  for (let i = 0; i < count; i++) widths.push(r.u16());
  for (let i = 0; i < count; i++) heights.push(r.u16());
  r.pos = b.length - 7 - count * 8 - (paletteLength - 1) * 3;
  const palette = new Int32Array(paletteLength);
  for (let i = 1; i < paletteLength; i++) palette[i] = r.u24() || 1; // 0 is reserved for transparent

  r.pos = 0;
  const frames: SpriteFrame[] = [];
  for (let i = 0; i < count; i++) {
    const w = widths[i]!;
    const h = heights[i]!;
    const n = w * h;
    const flags = r.u8();
    const order = (plane: Uint8Array): void => {
      if (flags & FLAG_VERTICAL) {
        for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) plane[y * w + x] = r.u8();
      } else plane.set(r.bytes(n));
    };
    const idx = new Uint8Array(n);
    order(idx);
    let alpha: Uint8Array | null = null;
    if (flags & FLAG_ALPHA) {
      alpha = new Uint8Array(n);
      order(alpha);
    }
    const rgba = new Uint8ClampedArray(n * 4);
    for (let p = 0; p < n; p++) {
      const k = idx[p]!;
      const c = palette[k]!;
      rgba[p * 4] = (c >> 16) & 255;
      rgba[p * 4 + 1] = (c >> 8) & 255;
      rgba[p * 4 + 2] = c & 255;
      // As SpriteLoader: any palette colour is opaque; index 0 (black) takes the alpha plane, else 0.
      rgba[p * 4 + 3] = k !== 0 ? 255 : alpha ? alpha[p]! : 0;
    }
    frames.push({ width: w, height: h, offsetX: offX[i]!, offsetY: offY[i]!, rgba });
  }
  return { id, maxWidth, maxHeight, frames };
}

/** One 7-byte texture record: u16 sprite, u16 average HSL, u8 opaque, u8 anim direction, u8 anim speed. */
export function decodeTexture(id: number, b: Uint8Array): TextureDef {
  const r = new Reader(b);
  return {
    id,
    spriteId: r.u16(),
    averageHsl: r.u16(),
    opaque: r.u8() === 1,
    animDirection: r.u8(),
    animSpeed: r.u8(),
  };
}
