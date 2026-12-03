// The tile safespots and the line-of-sight rule they use (the server's Bresenham ray on full LOS blockers only, a melee range of
// cardinal edges, one predicted step for "can move to attack"). Pure: reads the world, returns overlay items.

import { Collision, type Area, type OverlayItem, type Tile, type World } from '../../shared';

/** Default attack and range of the npcs the safespots count. */
export interface SafespotNpc {
  readonly area: Area;
  /** UNKNOWN = JalTok-Jad (melee tiles only) and the Jad healers (range 0: never mark, only open the map). */
  readonly attack: 'melee' | 'ranged' | 'magic' | 'unknown';
  readonly range: number;
  /** Type.JAD: marks melee where it can reach in melee distance. */
  readonly jad: boolean;
}

/** InfernoConfig safespotsCheckSize 6: the player's tile +-3 each way. */
export const CHECK_HALF = 3;
/** Attack ranges. */
export const RANGE = { jad: 99, ranger: 98, mager: 98, healer: 0 } as const;

type Flags = (x: number, y: number) => number;
const MOVE_BLOCK = Collision.BlockMovementFull;

/** LOS.hasLineOfSight(flags, x1, y1, x2, y2): false when either end or a tile on the ray blocks LOS fully. */
export function losRay(flags: Flags, x1: number, y1: number, x2: number, y2: number): boolean {
  const blocks = (x: number, y: number): boolean => (flags(x, y) & Collision.LosFull) !== 0;
  if (blocks(x1, y1) || blocks(x2, y2)) return false;
  const dx = x2 - x1, dy = y2 - y1;
  const ax = Math.abs(dx), ay = Math.abs(dy);
  // The fixed-point coordinate is unsigned-shifted (>>> 16) in the original; tile coordinates here are positive.
  if (ax > ay) {
    const step = dx > 0 ? 1 : -1;
    let yf = y1 * 65536 + 0x8000 - (dy < 0 ? 1 : 0);
    const slope = Math.trunc((dy * 65536) / ax);
    for (let cx = x1; cx !== x2; ) {
      cx += step;
      const prev = Math.floor(yf / 65536);
      yf += slope;
      const cur = Math.floor(yf / 65536);
      if (blocks(cx, cur)) return false;
      if (cur !== prev && blocks(cx, prev)) return false;
    }
  } else if (ay > 0) {
    const step = dy > 0 ? 1 : -1;
    let xf = x1 * 65536 + 0x8000 - (dx < 0 ? 1 : 0);
    const slope = Math.trunc((dx * 65536) / ay);
    for (let cy = y1; cy !== y2; ) {
      cy += step;
      const prev = Math.floor(xf / 65536);
      xf += slope;
      const cur = Math.floor(xf / 65536);
      if (blocks(cur, cy)) return false;
      if (cur !== prev && blocks(prev, cy)) return false;
    }
  }
  return true;
}

/** LOS.canAttackInternal for a one-tile target. */
export function canAttack(flags: Flags, src: Area, target: Tile, range: number): boolean {
  if (range <= 0) return false;
  const x0 = src.x, y0 = src.y, x1 = src.x + src.size - 1, y1 = src.y + src.size - 1;
  const tx = target.x, ty = target.y;
  if (range === 1) {
    const ns = tx >= x0 && tx <= x1 && (ty === y1 + 1 || ty === y0 - 1);
    const ew = ty >= y0 && ty <= y1 && (tx === x1 + 1 || tx === x0 - 1);
    return ns || ew;
  }
  const dist = Math.max(Math.max(0, x0 - tx, tx - x1), Math.max(0, y0 - ty, ty - y1));
  if (dist > range || dist === 0) return false;
  return losRay(flags, tx, ty, Math.max(x0, Math.min(x1, tx)), Math.max(y0, Math.min(y1, ty)));
}

const overlaps = (a: Area, t: Tile): boolean => t.x >= a.x && t.x < a.x + a.size && t.y >= a.y && t.y < a.y + a.size;

function legal(flags: Flags, a: Area, obstacles: readonly Tile[]): boolean {
  for (let x = a.x; x < a.x + a.size; x++) for (let y = a.y; y < a.y + a.size; y++) if (flags(x, y) & MOVE_BLOCK) return false;
  return !obstacles.some((o) => overlaps(a, o));
}

/** LOS.predictMoveInternal: one naive step toward the target, diagonal first, then x, then y. */
function step(flags: Flags, n: Area, target: Tile, range: number, obstacles: readonly Tile[]): Area {
  if (canAttack(flags, n, target, range)) return n;
  let dx = Math.sign(target.x - n.x), dy = Math.sign(target.y - n.y);
  if (dx === 0 && dy === 0) return n;
  const at = (ddx: number, ddy: number): Area => ({ x: n.x + ddx, y: n.y + ddy, plane: n.plane, size: n.size });
  if (overlaps(at(dx, dy), target)) {
    dy = 0;
    if (dx === 0) return n;
  }
  if (dx !== 0 && dy !== 0) {
    const d = at(dx, dy);
    if (legal(flags, d, obstacles) && (n.size > 1 || (legal(flags, at(dx, 0), obstacles) && legal(flags, at(0, dy), obstacles)))) return d;
  }
  if (dx !== 0 && legal(flags, at(dx, 0), obstacles)) return at(dx, 0);
  if (dy !== 0 && legal(flags, at(0, dy), obstacles)) return at(0, dy);
  return n;
}

/** InfernoNPC.canAttack || canMoveToAttack(ticksAhead 1): obstacles exclude the npc's own tiles. */
export function threatens(flags: Flags, n: SafespotNpc, target: Tile, obstacles: readonly Tile[]): boolean {
  if (canAttack(flags, n.area, target, n.range)) return true;
  const others = obstacles.filter((o) => !overlaps(n.area, o));
  const next = step(flags, n.area, target, n.range, others);
  return (next.x !== n.area.x || next.y !== n.area.y) && canAttack(flags, next, target, n.range);
}

/** WorldArea.isInMeleeDistance: edge distances summing to 1 (no diagonals). */
function inMeleeDistance(a: Area, t: Tile): boolean {
  const ax = Math.max(0, a.x - t.x, t.x - (a.x + a.size - 1));
  const ay = Math.max(0, a.y - t.y, t.y - (a.y + a.size - 1));
  return ax + ay === 1;
}

// Colour id bits as the helper: melee 1, ranged 2, magic 3; pairs 4 (melee+ranged), 5 (melee+magic),
// 6 (ranged+magic), 7 all three (not drawn).
const ADD: Record<'melee' | 'ranged' | 'magic', Record<number, number>> = {
  melee: { 0: 1, 2: 4, 3: 5, 6: 7 },
  magic: { 0: 3, 1: 5, 2: 6, 5: 7 },
  ranged: { 0: 2, 1: 4, 3: 6, 4: 7 },
};

/** Safespot colour id per tile around the player (InfernoPlugin.calculateSafespots, wave < 69 branch). */
export function safespotMap(world: World, npcs: readonly SafespotNpc[]): Map<string, { tile: Tile; id: number }> {
  const out = new Map<string, { tile: Tile; id: number }>();
  if (npcs.length === 0) return out;
  const p = world.player.tile;
  const flags: Flags = (x, y) => world.collision.flags(x, y, p.plane);
  // Every npc's footprint is an obstacle (calculateObstacles).
  const obstacles: Tile[] = [];
  for (const n of world.npcs) {
    if (n.dead) continue;
    for (let x = 0; x < n.spawn.size; x++) for (let y = 0; y < n.spawn.size; y++) obstacles.push({ x: n.tile.x + x, y: n.tile.y + y, plane: n.tile.plane });
  }
  const blocked = new Set(obstacles.map((o) => `${o.x},${o.y}`));
  for (let dx = -CHECK_HALF; dx <= CHECK_HALF; dx++) {
    for (let dy = -CHECK_HALF; dy <= CHECK_HALF; dy++) {
      const tile: Tile = { x: p.x + dx, y: p.y + dy, plane: p.plane };
      const key = `${tile.x},${tile.y}`;
      if (blocked.has(key)) continue;
      let id = 0;
      for (const n of npcs) {
        if (!threatens(flags, n, tile, obstacles)) continue;
        if (n.attack !== 'unknown') id = ADD[n.attack][id] ?? id;
        if (n.jad && inMeleeDistance(n.area, tile)) id = ADD.melee[id] ?? id;
      }
      out.set(key, { tile, id });
    }
  }
  return out;
}

/** InfernoOverlay.renderAreaSafepots colours per id: edge, dashed second edge, fill. */
export const AREA_COLOURS: Readonly<Record<number, { edge: string; edge2: string | null; fill: string }>> = {
  0: { edge: '#ffffff', edge2: null, fill: '#ffffff' },
  1: { edge: '#ff0000', edge2: null, fill: '#ff0000' },
  2: { edge: '#00ff00', edge2: null, fill: '#00ff00' },
  3: { edge: '#0000ff', edge2: null, fill: '#0000ff' },
  4: { edge: '#ff0000', edge2: '#00ff00', fill: '#ffff00' },
  5: { edge: '#ff0000', edge2: '#0000ff', fill: '#ff00ff' },
  6: { edge: '#00ff00', edge2: '#0000ff', fill: '#00ffff' },
};

/** One safeArea item per colour id (calculateSafespotAreas); id 7 (all three styles) is not drawn. */
export function safespotAreas(world: World, npcs: readonly SafespotNpc[]): OverlayItem[] {
  const groups = new Map<number, Tile[]>();
  for (const { tile, id } of safespotMap(world, npcs).values()) {
    if (!AREA_COLOURS[id]) continue;
    let g = groups.get(id);
    if (!g) groups.set(id, (g = []));
    g.push(tile);
  }
  return [...groups].sort((a, b) => a[0] - b[0]).map(([id, tiles]) => ({ kind: 'safeArea', tiles, ...AREA_COLOURS[id]! }));
}
