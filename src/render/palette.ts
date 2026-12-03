// Packed 16-bit HSL -> RGB, ported from RuneLite cache/models/JagexColor.java (BSD-2, see THIRD-PARTY-NOTICES).

/** Hue 0..63, saturation 0..7, lightness 0..127 of a packed colour. */
export function unpackHsl(hsl: number): [number, number, number] {
  return [(hsl >> 10) & 63, (hsl >> 7) & 7, hsl & 127];
}

export function packHsl(h: number, s: number, l: number): number {
  return ((h & 63) << 10) | ((s & 7) << 7) | (l & 127);
}

/** JagexColor.adjustForBrightness: per channel pow(c/256, brightness). */
export function adjustForBrightness(rgb: number, brightness: number): number {
  const r = Math.pow((rgb >> 16) / 256, brightness);
  const g = Math.pow(((rgb >> 8) & 255) / 256, brightness);
  const b = Math.pow((rgb & 255) / 256, brightness);
  return (Math.trunc(r * 256) << 16) | (Math.trunc(g * 256) << 8) | Math.trunc(b * 256);
}

/** JagexColor.HSLtoRGB(hsl, brightness): 0xRRGGBB, never 0 (0 maps to 1). */
export function hslToRgb(hsl: number, brightness: number): number {
  const hue = ((hsl >> 10) & 63) / 64 + 0.5 / 64;
  const sat = ((hsl >> 7) & 7) / 8 + 0.5 / 8;
  const lum = (hsl & 127) / 128;
  const chroma = (1 - Math.abs(2 * lum - 1)) * sat;
  const x = chroma * (1 - Math.abs(((hue * 6) % 2) - 1));
  const m = lum - chroma / 2;
  let r = m;
  let g = m;
  let b = m;
  switch (Math.trunc(hue * 6)) {
    case 0: r += chroma; g += x; break;
    case 1: g += chroma; r += x; break;
    case 2: g += chroma; b += x; break;
    case 3: b += chroma; g += x; break;
    case 4: b += chroma; r += x; break;
    default: r += chroma; b += x; break;
  }
  let rgb = (Math.trunc(r * 256) << 16) | (Math.trunc(g * 256) << 8) | Math.trunc(b * 256);
  rgb = adjustForBrightness(rgb, brightness);
  return rgb === 0 ? 1 : rgb;
}

/** JagexColor.createPalette: all 65536 entries. */
export function createPalette(brightness: number): Uint32Array {
  const p = new Uint32Array(65536);
  for (let i = 0; i < 65536; i++) p[i] = hslToRgb(i, brightness);
  return p;
}

/** Palette as a 256x256 RGBA8 image (texel (hsl & 255, hsl >> 8)) for the shader. */
export function paletteRgba(palette: Uint32Array): Uint8Array {
  const out = new Uint8Array(65536 * 4);
  for (let i = 0; i < 65536; i++) {
    const c = palette[i]!;
    out[i * 4] = (c >> 16) & 255;
    out[i * 4 + 1] = (c >> 8) & 255;
    out[i * 4 + 2] = c & 255;
    out[i * 4 + 3] = 255;
  }
  return out;
}

/**
 * ModelUploader.interpolateHSL: move a colour toward a tint; each target of -1 leaves that channel. amount 0..255.
 */
export function interpolateHsl(hsl: number, h2: number, s2: number, l2: number, amount: number): number {
  let h = (hsl >> 10) & 63;
  let s = (hsl >> 7) & 7;
  let l = hsl & 127;
  const a = amount & 255;
  if (h2 !== -1) h += (a * (h2 - h)) >> 7;
  if (s2 !== -1) s += (a * (s2 - s)) >> 7;
  if (l2 !== -1) l += (a * (l2 - l)) >> 7;
  return ((h << 10) | (s << 7) | l) & 65535;
}
