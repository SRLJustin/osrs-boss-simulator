// Decoded sprites, archive 8 (SpriteLoader) and fonts, archive 13.

/** One sprite frame as RGBA pixels (alpha 0 = transparent palette index 0). */
export interface SpriteFrame {
  readonly width: number;
  readonly height: number;
  readonly offsetX: number;
  readonly offsetY: number;
  /** width * height * 4 bytes, row-major RGBA. */
  readonly rgba: Uint8ClampedArray;
}

/** A sprite group: all frames share one max size. */
export interface Sprite {
  readonly id: number;
  readonly maxWidth: number;
  readonly maxHeight: number;
  readonly frames: readonly SpriteFrame[];
}

/** A bitmap font from archive 13 (glyph sprites plus advance widths). */
export interface BitmapFont {
  readonly id: number;
  readonly glyphs: Sprite;
  readonly advances: Uint8Array;
  readonly ascent: number;
}
