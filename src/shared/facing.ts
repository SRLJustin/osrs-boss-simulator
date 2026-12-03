// Orientation maths shared by engine and render (docs/facing.md 1). JAU11: 0..2047, 0 = south, 512 = west,
// 1024 = north, 1536 = east. Behaviour is the game client's.

import type { Tile } from './types';

/** Fine units per tile (the client's local coordinates). */
export const FINE_PER_TILE = 128;

/** Direction of a one-tile step (dx, dy in -1..1), from the client's 8-way table; (0, 0) = fallback. */
export function stepDirection(dx: number, dy: number, fallback: number): number {
  const sx = Math.sign(dx), sy = Math.sign(dy);
  if (sy < 0) return sx < 0 ? 256 : sx > 0 ? 1792 : 0;
  if (sy > 0) return sx < 0 ? 768 : sx > 0 ? 1280 : 1024;
  return sx < 0 ? 512 : sx > 0 ? 1536 : fallback;
}

/** Direction of the step from one SW tile to the next (`ActorView.steps`). */
export function stepOrientation(from: Tile, to: Tile, fallback = 0): number {
  return stepDirection(to.x - from.x, to.y - from.y, fallback);
}

/**
 * Angle from a fine point to another: (int)(atan2(self.x - pt.x, self.y - pt.y) * 2048 / 2pi) & 2047,
 * truncated toward zero as the client does (matches recorded fallbackangle values). Same point = fallback.
 */
export function angleTo(selfX: number, selfY: number, ptX: number, ptY: number, fallback = 0): number {
  const dx = selfX - ptX, dy = selfY - ptY;
  if (dx === 0 && dy === 0) return fallback;
  return Math.trunc((Math.atan2(dx, dy) * 2048) / (2 * Math.PI)) & 2047;
}

/** Fine-unit centre of a size x size footprint whose SW tile is `t`. */
export function fineCentre(t: Tile, size: number): { x: number; y: number } {
  return { x: t.x * FINE_PER_TILE + size * 64, y: t.y * FINE_PER_TILE + size * 64 };
}

/** Orientation for an actor (SW tile, size) facing the centre of another footprint (docs/facing.md 6). */
export function faceToward(from: Tile, fromSize: number, to: Tile, toSize: number, fallback = 0): number {
  const a = fineCentre(from, fromSize), b = fineCentre(to, toSize);
  return angleTo(a.x, a.y, b.x, b.y, fallback);
}
