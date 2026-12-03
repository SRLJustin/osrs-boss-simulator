// The Ancestral Glyph's motion and cover rule (docs/bosses/zuk.md 4), as pure functions of the tick.
// It never turns while it slides: npc 7707 has op 103 rotationSpeed 0 (cache 2746), so orientation stays put.

import type { Tile } from '../../shared';
import { COVER_Y0, COVER_Y1, GLYPH_CORNER_STAND, GLYPH_EAST, GLYPH_FIRST_WALK, GLYPH_ROW, GLYPH_SPAWN, GLYPH_WEST } from './data';

export type Dir = 1 | -1;

/**
 * Glyph SW tile k ticks after S for a first direction (zuk.md 4.1): spawn row S..S+1, one step south on S+2..S+4,
 * stand S+4..S+8, then walk one tile per tick from S+9; on reaching a corner it stands the arrival tick plus
 * GLYPH_CORNER_STAND ticks, then reverses. Corner to corner = 26 steps + 4 = 30 ticks.
 */
export function glyphTileAt(k: number, dir: Dir): Tile {
  const plane = GLYPH_SPAWN.plane;
  if (k < 2) return GLYPH_SPAWN;
  if (k <= 4) return { x: GLYPH_SPAWN.x, y: GLYPH_SPAWN.y - (k - 1), plane };
  if (k < GLYPH_FIRST_WALK) return { x: GLYPH_SPAWN.x, y: GLYPH_ROW, plane };
  const first = dir > 0 ? GLYPH_EAST - GLYPH_SPAWN.x : GLYPH_SPAWN.x - GLYPH_WEST;
  const firstCorner = dir > 0 ? GLYPH_EAST : GLYPH_WEST;
  const steps = k - GLYPH_FIRST_WALK + 1;
  if (steps <= first) return { x: GLYPH_SPAWN.x + dir * steps, y: GLYPH_ROW, plane };
  const span = GLYPH_EAST - GLYPH_WEST;
  let rest = steps - first; // ticks since arriving on the first corner
  let x = firstCorner;
  let d: Dir = dir;
  for (;;) {
    if (rest <= GLYPH_CORNER_STAND) return { x, y: GLYPH_ROW, plane };
    rest -= GLYPH_CORNER_STAND;
    d = d > 0 ? -1 : 1;
    if (rest <= span) return { x: x + d * rest, y: GLYPH_ROW, plane };
    x += d * span;
    rest -= span;
  }
}

/** The player's tile is covered by a glyph whose SW x is gx (zuk.md 4.2): x gx-1..gx+3, y 5356..5358. */
export function covered(gx: number, p: Tile): boolean {
  return p.x >= gx - 1 && p.x <= gx + 3 && p.y >= COVER_Y0 && p.y <= COVER_Y1;
}

/** The 5x3 cover box tiles of a glyph SW x. */
export function coverTiles(gx: number): Tile[] {
  const out: Tile[] = [];
  for (let x = gx - 1; x <= gx + 3; x++) for (let y = COVER_Y0; y <= COVER_Y1; y++) out.push({ x, y, plane: 0 });
  return out;
}

/**
 * The wave 69 shield tracker,
 * fed the glyph's x once per tick. It learns the two corners from where the glyph stops, so prediction needs
 * one trip each way first, as the helper does.
 */
export class ShieldTracker {
  private lastX: number | null = null;
  negX = -1;
  posX = -1;
  private lastNonZero = 0;
  private lastDelta = 0;
  private ticksLeftInCorner = -1;

  update(x: number): void {
    if (this.lastX !== null) {
      const delta = x - this.lastX;
      if (delta !== 0) this.lastNonZero = delta;
      if (this.lastDelta === 0 && delta !== 0) this.ticksLeftInCorner = GLYPH_CORNER_STAND;
      if (delta === 0) {
        if (this.lastNonZero > 0) this.posX = x;
        else if (this.lastNonZero < 0) this.negX = x;
        if (this.ticksLeftInCorner > 0) this.ticksLeftInCorner--;
      }
      this.lastDelta = delta;
    }
    this.lastX = x;
  }

  /**
   * Glyph x after `steps` more ticks, reflected at the learned corner minus the stand ticks left; null until
   * both corners are known. The helper passes its attack counter minus 1 before the enrage; the sim passes
   * the exact number of glyph steps to Zuk's next decision (the glyph steps before Zuk on that tick).
   */
  predict(x: number, steps: number): number | null {
    if (this.posX === -1 || this.negX === -1) return null;
    let next = x;
    if (this.lastNonZero > 0) {
      next += steps;
      if (next > this.posX) {
        next -= this.ticksLeftInCorner;
        next = next <= this.posX ? this.posX : 2 * this.posX - next;
      }
    } else {
      next -= steps;
      if (next < this.negX) {
        next += this.ticksLeftInCorner;
        next = next >= this.negX ? this.negX : 2 * this.negX - next;
      }
    }
    return next;
  }
}
