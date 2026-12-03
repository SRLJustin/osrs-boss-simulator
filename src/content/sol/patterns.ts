// Spear and shield hit tiles (docs/bosses/sol.md 4.2): pure functions of Sol's SW tile and the player's tile.

import type { Tile } from '../../shared';
import { ARENA, inArena } from './data';

export type Style = 'spear' | 'shield';
export type Variant = 1 | 2;
/** Side of the 5x5 footprint the player is on; 'under' = inside it. */
export type Dir = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW' | 'under';

const SIZE = 5;
const tileKey = (x: number, y: number): string => `${x},${y}`;
export const keyOf = (t: { x: number; y: number }): string => tileKey(t.x, t.y);

export function centreOf(sw: Tile): Tile {
  return { x: sw.x + 2, y: sw.y + 2, plane: sw.plane };
}

export function cheb(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

/** Level with the footprint on one axis = a straight side, beyond both = a diagonal. */
export function directionOf(sw: Tile, p: { x: number; y: number }): Dir {
  const ew = p.x < sw.x ? 'W' : p.x > sw.x + SIZE - 1 ? 'E' : '';
  const ns = p.y < sw.y ? 'S' : p.y > sw.y + SIZE - 1 ? 'N' : '';
  return ((ns + ew) || 'under') as Dir;
}

/** Unit vectors of a direction: forward, and for straight sides the lateral axis. */
const STRAIGHT: Readonly<Record<'N' | 'E' | 'S' | 'W', { f: [number, number]; l: [number, number] }>> = {
  N: { f: [0, 1], l: [1, 0] },
  S: { f: [0, -1], l: [1, 0] },
  E: { f: [1, 0], l: [0, 1] },
  W: { f: [-1, 0], l: [0, 1] },
};
const DIAG: Readonly<Record<'NE' | 'SE' | 'SW' | 'NW', [number, number]>> = { NE: [1, 1], SE: [1, -1], SW: [-1, -1], NW: [-1, 1] };

/** Spear diagonal tiles relative to the centre, for NE; other diagonals mirror the signs (sol.md 4.2). */
const SPEAR_DIAG: Readonly<Record<Variant, readonly (readonly [number, number])[]>> = {
  1: [[3, 2], [4, 3], [5, 4], [2, 3], [3, 4], [4, 5]],
  2: [[3, 3], [4, 4], [5, 5], [3, 0], [4, 1], [5, 2], [0, 3], [1, 4], [2, 5]],
};
/** Lateral offsets of the straight spear lines. */
const SPEAR_LINES: Readonly<Record<Variant, readonly number[]>> = { 1: [-1, 1], 2: [-2, 0, 2] };

/** Hit tiles of one regular attack, clipped to the 192 arena tiles. */
export function patternTiles(style: Style, variant: Variant, sw: Tile, dir: Dir): Tile[] {
  const c = centreOf(sw);
  const out = new Map<string, Tile>();
  const add = (x: number, y: number): void => {
    if (inArena(x, y)) out.set(tileKey(x, y), { x, y, plane: sw.plane });
  };
  if (style === 'shield') {
    // Shield n: hit cheb <= 2 + n, safe ring cheb 3 + n, hit beyond.
    const safe = 3 + variant;
    for (let y = ARENA.y0; y <= ARENA.y1; y++) for (let x = ARENA.x0; x <= ARENA.x1; x++) if (cheb({ x, y }, c) !== safe) add(x, y);
    return [...out.values()];
  }
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) add(c.x + dx, c.y + dy);
  if (dir === 'under') return [...out.values()];
  if (dir === 'N' || dir === 'E' || dir === 'S' || dir === 'W') {
    const { f, l } = STRAIGHT[dir];
    for (let k = -2; k <= 2; k++) add(c.x + 3 * f[0] + k * l[0], c.y + 3 * f[1] + k * l[1]);
    // Lines run from the front row to the arena edge (14 tiles reach any edge).
    for (const k of SPEAR_LINES[variant]) for (let d = 4; d <= 14; d++) add(c.x + d * f[0] + k * l[0], c.y + d * f[1] + k * l[1]);
    return [...out.values()];
  }
  const [sx, sy] = DIAG[dir];
  for (const [ox, oy] of SPEAR_DIAG[variant]) add(c.x + ox * sx, c.y + oy * sy);
  return [...out.values()];
}
