// Stage embed boss arenas (docs/embed.md "Arenas"): where each boss stands in its own fight, worked out from the
// encounter itself (its regions, planes and the npcs its create() spawns), and the patch of that map round it.

import { createCollisionMap, createEngine, createItemTables } from '../engine';
import { NO_ASSETS } from '../engine/state';
import { REGION_SIZE, regionIdOf, startOptions, tileIndex, type Encounter, type MapSquare, type PlaceRect, type Tile } from '../shared';

/** Tiles of arena drawn past the boss's footprint on each side (own value: a room round it, cheap to build and draw). */
export const ARENA_REACH = 7;
/** Ticks a fight is run (no input) waiting for its boss to come up. */
const ARENA_TICKS = 20;
/** Largest patch side, tiles (the scene ground's limit). */
const ARENA_MAX = 48;

/** A boss's arena: the patch to draw (a real place round it) and the boss's own footprint there. */
export interface StageArena {
  readonly place: PlaceRect;
  readonly tile: Tile;
  readonly size: number;
  /** The room's side the viewer looks from (0 south, 1 west, 2 north, 3 east): the players' side of the boss. */
  readonly view: number;
}

/**
 * The side of a footprint (SW `boss`, `size`) a tile stands on: 0 south, 1 west, 2 north, 3 east, by the larger of
 * its two offsets from the footprint's centre; south when it stands on the centre.
 */
export function sideOf(boss: Tile, size: number, p: Tile): number {
  const dx = p.x + 0.5 - (boss.x + size / 2), dy = p.y + 0.5 - (boss.y + size / 2);
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 3 : 1;
  return dy > 0 ? 2 : 0;
}

/** Map tiles from the boss's footprint centre to the patch's centre (0, 0 unless a region edge cut the patch). */
export function arenaOffset(a: StageArena): [number, number] {
  return [a.place.from.x + a.place.w / 2 - (a.tile.x + a.size / 2), a.place.from.y + a.place.h / 2 - (a.tile.y + a.size / 2)];
}

/**
 * The boss's place in its fight: the encounter started with its default options and first preset on an open map,
 * no game data, run up to ARENA_TICKS ticks: the boss-flagged npc, else the lobby npc, else its camera target (the
 * Great Olm), else the middle of the npcs up by the last tick. The viewer looks from the side of it the fight puts
 * the player on at the start (`view`). Null when the fight cannot start like that or has no regions.
 */
export function arenaOf(enc: Encounter): StageArena | null {
  const info = enc.info;
  const options = startOptions(info, null);
  const regions = enc.regions(options);
  const loadout = info.presets[0];
  if (!regions.length || !loadout) return null;
  const xs = regions.map((r) => (r >> 8) * REGION_SIZE), ys = regions.map((r) => (r & 255) * REGION_SIZE);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const collision = createCollisionMap(x0, y0, Math.max(...xs) - x0 + REGION_SIZE, Math.max(...ys) - y0 + REGION_SIZE);
  let found: { tile: Tile; size: number } | null = null;
  let start: Tile = { x: 0, y: 0, plane: 0 };
  try {
    const engine = createEngine();
    engine.start({ encounter: enc, options, loadout, collision, items: createItemTables(), assets: NO_ASSETS, seed: 1 });
    start = engine.world.player.tile;
    for (let t = 0; t <= ARENA_TICKS && !found; t++) {
      if (t > 0) engine.runTick([]);
      const live = engine.world.npcs.filter((n) => !n.dead);
      const boss = live.find((n) => n.spawn.boss) ?? live.find((n) => n.spawn.npcId === info.lobbyNpcId);
      const c = boss ? null : engine.cameraTarget();
      if (boss) found = { tile: boss.tile, size: boss.spawn.size };
      else if (c) found = { tile: c.tile, size: c.size };
      else if (t === ARENA_TICKS && live.length) {
        // Not up yet (the Nylocas boss comes after its waves): the middle of what is up (its pillars).
        const mx = live.reduce((v, n) => v + n.tile.x + n.spawn.size / 2, 0) / live.length;
        const my = live.reduce((v, n) => v + n.tile.y + n.spawn.size / 2, 0) / live.length;
        found = { tile: { x: Math.floor(mx), y: Math.floor(my), plane: live[0]!.tile.plane }, size: 1 };
      }
    }
  } catch {
    return null;
  }
  if (!found) return null;
  const planes = enc.planes?.(options) ?? [0];
  const side = Math.min(ARENA_MAX, found.size + 2 * ARENA_REACH);
  const reach = Math.floor((side - found.size) / 2);
  // Every plane the fight draws and every plane under them: the game draws each one under the player's, so a floor
  // can be locs of a lower plane (the Wardens' room, Phosani's), and a bridge column's plane above the boss's is
  // the players' floor (Zebak's platform is plane 1 over his plane-0 pool).
  const plane = Math.max(found.tile.plane, ...planes);
  const under = Array.from({ length: plane + 1 }, (_, p) => p);
  // Kept inside the fight's own regions (the map past them may not exist): then the boss is off the patch's centre.
  const x1 = Math.max(...xs) + REGION_SIZE, y1 = Math.max(...ys) + REGION_SIZE;
  const fx = Math.max(x0, found.tile.x - reach), fy = Math.max(y0, found.tile.y - reach);
  const w = Math.min(x1, found.tile.x - reach + side) - fx, h = Math.min(y1, found.tile.y - reach + side) - fy;
  return {
    place: { from: { x: fx, y: fy, plane }, w, h, planes: under },
    tile: found.tile, size: found.size,
    view: sideOf(found.tile, found.size, start),
  };
}

/** A ring slot's footprint and facing (the world the arena is drawn into). */
export interface ArenaSlot {
  readonly tile: Tile;
  readonly size: number;
  /** JAU11, the slot's own facing (the room is turned by it less `view` quarter turns). */
  readonly orientation: number;
}

/**
 * The map point (fractional tiles) of the arena under a world point of the stage, as the patch is drawn in main.ts
 * (`ringSnapshot`): the boss's footprint centre on the slot's, the room turned by the slot's facing less `view`.
 */
export function arenaMapPoint(a: StageArena, slot: ArenaSlot, x: number, y: number): { x: number; y: number } {
  const o = (slot.orientation - a.view * 512) & 2047, ang = (o * Math.PI) / 1024, s = Math.sin(ang), c = Math.cos(ang);
  const X = x - (slot.tile.x + slot.size / 2), Y = y - (slot.tile.y + slot.size / 2);
  return { x: a.tile.x + a.size / 2 + X * c - Y * s, y: a.tile.y + a.size / 2 + X * s + Y * c };
}

/** Map ground higher than the boss's by more than this (units) stands up from the stage floor: not floor to drop on. */
const RAISED = 40;
/** Points of a world tile tested against the map: its centre and four inner corners this far from it (tiles). */
const PROBE = 0.35;

/**
 * Whether a world tile of the stage is open arena floor: every probe point of it on a map tile of the patch with
 * no collision on the boss's plane (no wall, object or blocked floor), drawn floor (terrain or a loc on it) and not
 * raised over the boss's ground. A scene's `floor` props stand only on such tiles (docs/embed.md "Arenas").
 */
export function arenaFloor(
  a: StageArena, slot: ArenaSlot, squares: readonly MapSquare[], flags: (x: number, y: number, plane: number) => number,
): (t: Tile) => boolean {
  const byRegion = new Map(squares.map((q) => [q.regionId, q]));
  const at = (x: number, y: number): { q: MapSquare; lx: number; ly: number } | null => {
    const q = byRegion.get(regionIdOf(x, y));
    return q ? { q, lx: x - q.baseX, ly: y - q.baseY } : null;
  };
  const top = Math.max(...(a.place.planes ?? [a.place.from.plane]), a.tile.plane);
  const located = new Set<string>();
  for (const q of squares) for (const l of q.locs) if (l.plane <= top + 1) located.add(`${l.x},${l.y}`);
  // The drawn plane of a tile: a bridge column's data is a plane up.
  const planeOf = (m: { q: MapSquare; lx: number; ly: number }, p: number): number =>
    p < 3 && (m.q.settings[tileIndex(1, m.lx, m.ly)]! & 2) === 2 ? p + 1 : p;
  const heightAt = (x: number, y: number): number | null => {
    const m = at(x, y);
    return m ? m.q.heights[tileIndex(planeOf(m, a.tile.plane), m.lx, m.ly)]! : null;
  };
  const ref = heightAt(a.tile.x + (a.size >> 1), a.tile.y + (a.size >> 1)) ?? 0;
  const p = a.place;
  const open = (x: number, y: number): boolean => {
    if (x < p.from.x || y < p.from.y || x >= p.from.x + p.w || y >= p.from.y + p.h) return false;
    if (flags(x, y, a.tile.plane) !== 0) return false;
    const m = at(x, y);
    if (!m) return false;
    let drawn = located.has(`${x},${y}`);
    for (let z = 0; z <= top && !drawn; z++) {
      const i = tileIndex(z, m.lx, m.ly);
      drawn = m.q.underlays[i]! > 0 || m.q.overlays[i]! !== 0;
    }
    if (!drawn) return false;
    const h = heightAt(x, y);
    return h !== null && h >= ref - RAISED;
  };
  const probes = [[0, 0], [-PROBE, -PROBE], [PROBE, -PROBE], [-PROBE, PROBE], [PROBE, PROBE]] as const;
  return (t) => probes.every(([dx, dy]) => {
    const m = arenaMapPoint(a, slot, t.x + 0.5 + dx, t.y + 0.5 + dy);
    return open(Math.floor(m.x), Math.floor(m.y));
  });
}
