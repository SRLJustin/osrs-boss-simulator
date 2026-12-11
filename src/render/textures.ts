// Model textures (docs/render.md 6): sprite pixels scaled to 128x128 layers of one TEXTURE_2D_ARRAY, uploaded
// on first use. WebGL1 (render.md 12.6): the layers are cells of one 8x8 TEXTURE_2D atlas. Brightness is applied in the shader; RGB 0 / palette index 0 texels are transparent unless the
// texture is flagged opaque (215 is: its sprite is near-black throughout).

import type { Assets, TextureDef } from '../shared';

export const TEXTURE_SIZE = 128;
/** Layers; the main shader's uTexAnim array has this many entries. */
export const MAX_LAYERS = 64;
const MIP_LEVELS = 8;
/** WebGL1 atlas cells per row (8 x 8 = MAX_LAYERS). */
export const ATLAS_COLUMNS = 8;

/** RGBA 128x128 of a texture's sprite (frame 0 placed at its offset in the max size, nearest scaled). */
export function texturePixels(assets: Assets, textureId: number): Uint8Array | null {
  const def = assets.texture(textureId);
  const sprite = def ? assets.sprite(def.spriteId) : undefined;
  const frame = sprite?.frames[0];
  if (!sprite || !frame) return null;
  const w = Math.max(1, sprite.maxWidth), h = Math.max(1, sprite.maxHeight);
  const out = new Uint8Array(TEXTURE_SIZE * TEXTURE_SIZE * 4);
  for (let y = 0; y < TEXTURE_SIZE; y++) {
    const sy = Math.floor((y * h) / TEXTURE_SIZE) - frame.offsetY;
    if (sy < 0 || sy >= frame.height) continue;
    for (let x = 0; x < TEXTURE_SIZE; x++) {
      const sx = Math.floor((x * w) / TEXTURE_SIZE) - frame.offsetX;
      if (sx < 0 || sx >= frame.width) continue;
      const s = (sy * frame.width + sx) * 4, d = (y * TEXTURE_SIZE + x) * 4;
      const black = frame.rgba[s] === 0 && frame.rgba[s + 1] === 0 && frame.rgba[s + 2] === 0;
      out[d] = frame.rgba[s]!;
      out[d + 1] = frame.rgba[s + 1]!;
      out[d + 2] = frame.rgba[s + 2]!;
      out[d + 3] = def!.opaque || (!black && frame.rgba[s + 3]! > 0) ? 255 : 0;
    }
  }
  return out;
}

/**
 * A texture's uv motion per client cycle in 1/128ths of a repeat (render.md 6, as RuneLite's TextureManager):
 * direction 1 = v down, 2 = u down, 3 = v up, 4 = u up, times the speed; anything else is still.
 */
export function textureAnimation(def: Pick<TextureDef, 'animDirection' | 'animSpeed'>): [number, number] {
  const s = def.animSpeed;
  switch (def.animDirection) {
    case 1: return [0, -s];
    case 2: return [-s, 0];
    case 3: return [0, s];
    case 4: return [s, 0];
    default: return [0, 0];
  }
}

/** Top-left texel of a layer's WebGL1 atlas cell (shaders/main.ts layerTexel reads the same cell). */
export function atlasCell(layer: number): [number, number] {
  return [(layer % ATLAS_COLUMNS) * TEXTURE_SIZE, Math.floor(layer / ATLAS_COLUMNS) * TEXTURE_SIZE];
}

/** Texture id -> array layer, uploading each texture once its sprite is loaded. */
export class TextureArray {
  readonly tex: WebGLTexture;
  /** Bind target: TEXTURE_2D_ARRAY, or TEXTURE_2D for the WebGL1 atlas. */
  readonly target: number;
  private readonly layers = new Map<number, number>();
  private readonly missing = new Set<number>();
  /** Per layer the uv moved per client cycle in 1/128ths of a repeat (u, v): textureAnimation. */
  readonly anim = new Float32Array(MAX_LAYERS * 2);

  /** `gl2` null = WebGL1 (atlas). */
  constructor(
    private readonly gl: WebGLRenderingContext, private readonly gl2: WebGL2RenderingContext | null, private readonly assets: Assets,
  ) {
    this.tex = gl.createTexture()!;
    if (gl2) {
      this.target = gl2.TEXTURE_2D_ARRAY;
      this.initArray(gl2);
      return;
    }
    // Atlas: no mips (they would bleed across cells), so distant textures alias.
    this.target = gl.TEXTURE_2D;
    const side = TEXTURE_SIZE * ATLAS_COLUMNS;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, side, side, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  private initArray(gl: WebGL2RenderingContext): void {
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex);
    // 8 mips, NEAREST_MIPMAP_LINEAR min + anisotropy as RuneLite's TextureManager: without mips the floor
    // textures shimmer into moire at range.
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, MIP_LEVELS, gl.RGBA8, TEXTURE_SIZE, TEXTURE_SIZE, MAX_LAYERS);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) {
      const max = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number;
      gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, max));
    }
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
  }

  /** Layer of a texture, -1 until its pixels exist (or the array is full). */
  layer(id: number): number {
    const hit = this.layers.get(id);
    if (hit !== undefined) return hit;
    if (this.layers.size >= MAX_LAYERS || this.missing.has(id)) return -1;
    const px = texturePixels(this.assets, id);
    if (!px) {
      // No def: never; no sprite yet: retried on later frames.
      if (this.assets.texture(id) === undefined) this.missing.add(id);
      return -1;
    }
    const layer = this.layers.size;
    const gl = this.gl2;
    if (gl) {
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, TEXTURE_SIZE, TEXTURE_SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    } else {
      const g = this.gl;
      const [x, y] = atlasCell(layer);
      g.bindTexture(g.TEXTURE_2D, this.tex);
      g.texSubImage2D(g.TEXTURE_2D, 0, x, y, TEXTURE_SIZE, TEXTURE_SIZE, g.RGBA, g.UNSIGNED_BYTE, px);
    }
    this.layers.set(id, layer);
    [this.anim[layer * 2], this.anim[layer * 2 + 1]] = textureAnimation(this.assets.texture(id)!);
    return layer;
  }

  dispose(): void {
    this.gl.deleteTexture(this.tex);
  }
}
