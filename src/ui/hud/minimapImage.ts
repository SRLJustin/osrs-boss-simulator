// Minimap terrain: one image per map square, 4 px per tile, built once from the tile underlay / overlay
// colours and the wall locs (white lines, doors red), as the client's minimap shows them. Mapscene sprites
// (rocks, trees) are not drawn: LocDef carries no mapscene id yet. Overlay shapes fill the whole tile.
// Walls that contour to the ground (the Fight Caves cliff edges) get no line, as in game.

import { tileIndex, type MapSquare, type OverlayDef, type TextureDef, type UnderlayDef, type LocDef } from '../../shared';

export const MINIMAP_PX_PER_TILE = 4;
export const REGION_PX = 64 * MINIMAP_PX_PER_TILE;

const WALL = 0xeeeeee;
const DOOR = 0xee0000;
/** Overlay rgb that means "no colour" (client skips it). */
const NO_COLOUR = 0xff00ff;

export interface MinimapDefs {
  underlay(id: number): UnderlayDef | undefined;
  overlay(id: number): OverlayDef | undefined;
  texture(id: number): TextureDef | undefined;
  loc(id: number): LocDef | undefined;
}

/** Packed HSL16 (6-bit hue, 3-bit saturation, 7-bit lightness) to 0xRRGGBB. */
export function hsl16ToRgb(hsl: number): number {
  const h = ((hsl >> 10) & 63) / 64 + 1 / 128;
  const s = ((hsl >> 7) & 7) / 8 + 1 / 16;
  const l = (hsl & 127) / 128;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const ch = (t: number): number => {
    const x = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    const v = x < 1 / 6 ? p + (q - p) * 6 * x : x < 0.5 ? q : x < 2 / 3 ? p + (q - p) * (2 / 3 - x) * 6 : p;
    return Math.max(0, Math.min(255, Math.round(v * 256)));
  };
  return (ch(h + 1 / 3) << 16) | (ch(h) << 8) | ch(h - 1 / 3);
}

/** Colour of one tile on the minimap, null = nothing drawn. */
export function tileColour(sq: MapSquare, plane: number, x: number, y: number, defs: MinimapDefs): number | null {
  const i = tileIndex(plane, x, y);
  const ov = sq.overlays[i]! > 0 ? defs.overlay(sq.overlays[i]! - 1) : undefined;
  if (ov) {
    // The secondary colour is the minimap's: the Inferno floor is hidden in 3D (primary 0xFF00FF) but has one.
    if (ov.secondaryRgb >= 0) return ov.secondaryRgb;
    if (ov.texture >= 0) {
      const t = defs.texture(ov.texture);
      if (t) return hsl16ToRgb(t.averageHsl);
    }
    if (ov.rgb !== NO_COLOUR) return ov.rgb;
  }
  const un = sq.underlays[i]! > 0 ? defs.underlay(sq.underlays[i]! - 1) : undefined;
  return un ? un.rgb : null;
}

/** Whether a wall loc draws a minimap line: not for ground-contoured cliff edges. */
export function wallLine(def: LocDef | undefined): boolean {
  return !def || def.contouredGround < 0;
}

/** RGBA pixels (REGION_PX square, north up) of one map square's plane. */
export function minimapPixels(sq: MapSquare, plane: number, defs: MinimapDefs): Uint8ClampedArray {
  const px = new Uint8ClampedArray(REGION_PX * REGION_PX * 4);
  const put = (x: number, y: number, rgb: number): void => {
    if (x < 0 || y < 0 || x >= REGION_PX || y >= REGION_PX) return;
    const o = (y * REGION_PX + x) * 4;
    px[o] = (rgb >> 16) & 255;
    px[o + 1] = (rgb >> 8) & 255;
    px[o + 2] = rgb & 255;
    px[o + 3] = 255;
  };
  const S = MINIMAP_PX_PER_TILE;
  for (let x = 0; x < 64; x++) {
    for (let y = 0; y < 64; y++) {
      const c = tileColour(sq, plane, x, y, defs);
      if (c === null) continue;
      const top = (63 - y) * S;
      for (let dx = 0; dx < S; dx++) for (let dy = 0; dy < S; dy++) put(x * S + dx, top + dy, c);
    }
  }
  for (const l of sq.locs) {
    if (l.plane !== plane || ![0, 2, 3, 9].includes(l.shape)) continue;
    const def = defs.loc(l.id);
    if (!wallLine(def)) continue;
    const colour = def && def.ops.some((o) => o === 'Open' || o === 'Close') ? DOOR : WALL;
    const x0 = (l.x - sq.baseX) * S;
    const y0 = (63 - (l.y - sq.baseY)) * S;
    const side = (r: number): void => {
      for (let k = 0; k < S; k++) {
        if (r === 0) put(x0, y0 + k, colour); // west
        else if (r === 1) put(x0 + k, y0, colour); // north
        else if (r === 2) put(x0 + S - 1, y0 + k, colour); // east
        else put(x0 + k, y0 + S - 1, colour); // south
      }
    };
    const r = l.rotation & 3;
    if (l.shape === 0) side(r);
    else if (l.shape === 2) (side(r), side((r + 1) & 3));
    else if (l.shape === 3) put(x0 + (r === 1 || r === 2 ? S - 1 : 0), y0 + (r >= 2 ? S - 1 : 0), colour);
    else for (let k = 0; k < S; k++) put(x0 + k, r % 2 === 0 ? y0 + S - 1 - k : y0 + k, colour);
  }
  return px;
}

/**
 * Top-left of a square's image in unrotated minimap px, relative to the player's tile centre (north up).
 * A tile (dx, dy) from the player has its centre at (dx * 4, -dy * 4), the same as tileToMinimap at yaw 0.
 */
export function regionOrigin(baseX: number, baseY: number, player: { readonly x: number; readonly y: number }): { u: number; v: number } {
  const S = MINIMAP_PX_PER_TILE;
  return { u: (baseX - player.x) * S - S / 2, v: -(baseY + 63 - player.y) * S - S / 2 };
}
