import { describe, expect, it } from 'vitest';
import type { Assets, Sprite, TextureDef } from '../shared';
import { atlasCell, TEXTURE_SIZE, texturePixels } from './textures';

describe('atlasCell', () => {
  it('lays the 64 layers out 8 to a row of the WebGL1 atlas', () => {
    expect(atlasCell(0)).toEqual([0, 0]);
    expect(atlasCell(7)).toEqual([7 * TEXTURE_SIZE, 0]);
    expect(atlasCell(9)).toEqual([TEXTURE_SIZE, TEXTURE_SIZE]);
    expect(atlasCell(63)).toEqual([7 * TEXTURE_SIZE, 7 * TEXTURE_SIZE]);
  });
});

/** 2x2 sprite: black, red, green, palette index 0 (alpha 0). */
const sprite: Sprite = {
  id: 8803, maxWidth: 2, maxHeight: 2,
  frames: [{ width: 2, height: 2, offsetX: 0, offsetY: 0, rgba: Uint8ClampedArray.of(0, 0, 0, 255, 255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 0, 0) }],
};
const assets = (opaque: boolean): Assets =>
  ({
    texture: (id: number): TextureDef | undefined =>
      id === 215 ? { id, spriteId: 8803, averageHsl: 0, opaque, animDirection: 0, animSpeed: 0 } : undefined,
    sprite: (id: number) => (id === 8803 ? sprite : undefined),
  }) as unknown as Assets;

describe('texturePixels', () => {
  it('scales the sprite to 128x128 by nearest texel', () => {
    const px = texturePixels(assets(false), 215)!;
    expect(px.length).toBe(TEXTURE_SIZE * TEXTURE_SIZE * 4);
    const at = (x: number, y: number): number[] => [...px.subarray((y * TEXTURE_SIZE + x) * 4, (y * TEXTURE_SIZE + x) * 4 + 4)];
    expect(at(64, 0)).toEqual([255, 0, 0, 255]);
    expect(at(0, 127)).toEqual([0, 255, 0, 255]);
  });

  it('black texels are transparent unless the texture is opaque (215 is)', () => {
    const clear = texturePixels(assets(false), 215)!;
    const solid = texturePixels(assets(true), 215)!;
    expect(clear[3]).toBe(0);
    expect(solid[3]).toBe(255);
    expect(texturePixels(assets(true), 1)).toBeNull();
  });
});
