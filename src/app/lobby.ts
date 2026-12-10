// The lobby (docs/ux.md 2): a dark room - one round floor of a cache floor texture in a black void, the bosses
// ahead of the spawn in three 2x2 blocks left to right (raids, DT2, the rest; LOBBY_GROUPS), each block's back
// pair behind its front pair and showing above it from the start camera, then two far rows spread across the view
// behind them (LOBBY_FAR), each boss under a soft spotlight. The floor is four map squares built here and drawn,
// collided and shown on the minimap by the normal region pipeline;
// the renderer's black floor mask cuts its tiles to a round edge
// (LobbyDecor.disc). Clicking a boss opens its encounter modal at once (no walk); the bosses face the spawn and
// keep that orientation. Each boss is its npc def as in the fight (size, and the renderer's def scale): the
// lobby scales nothing.

import {
  Collision, INVENTORY_SIZE, REGION_SIZE, TILE_UNITS, angleTo, regionIdOf, tileIndex,
  type CollisionMap, type DynamicLoc, type Encounter, type EncounterInfo, type Loadout, type LocDef, type MapSquare,
  type NpcCombat, type NpcDef, type NpcSpawn, type Tile,
} from '../shared';
import { createCollisionMap } from '../engine';
import type { LobbyDecor, SimSceneSpec } from '../render';
import { OrbitCamera, projectPoint, type ViewState } from '../render/camera';
import { HUD_PARTS, TOP_BAR_H, computeLayout, inside, partBounds } from '../ui/hud/layout';

/** SW tile of the lobby's code-built map squares (2x2): off the game map, so no cache region exists there. */
export const LOBBY_BASE = { x: 6400, y: 6400 } as const;
/** Map squares along each side of the lobby floor. */
const LOBBY_SIDE = 2;
/** Region ids of those squares, west to east then south to north. */
export const LOBBY_REGIONS: readonly number[] = Array.from({ length: LOBBY_SIDE * LOBBY_SIDE }, (_, i) =>
  regionIdOf(LOBBY_BASE.x + (i % LOBBY_SIDE) * REGION_SIZE, LOBBY_BASE.y + Math.floor(i / LOBBY_SIDE) * REGION_SIZE));
/** The floor's centre tile, where the four squares meet (the disc centres on this tile's middle). */
export const FLOOR_TILE = { x: LOBBY_BASE.x + REGION_SIZE, y: LOBBY_BASE.y + REGION_SIZE } as const;
/**
 * Floor radius in tiles, from the centre of FLOOR_TILE to the round edge (at most 63.5: the squares end 63.5 tiles
 * east and north of it). ui/hud/minimap.ts LOBBY_FLOOR mirrors it (lobby.test.ts checks).
 */
export const FLOOR_RADIUS = 62;
/** Spawn tiles south of the floor centre: the blocks and far rows spread round the centre. */
const SPAWN_SOUTH = 22;
/** Spawn tiles east of the floor centre: the grid (centred on the floor) shows left of the player, off the minimap. */
const SPAWN_EAST = 3;
/** Player start (home teleport and the Lobby button land here), NEAR free tiles short of the front row. */
export const LOBBY_START: Tile = { x: FLOOR_TILE.x + SPAWN_EAST, y: FLOOR_TILE.y - SPAWN_SOUTH, plane: 0 };
/** Free floor tiles kept between the spawn tile and every boss's room (each as wide as its posed model). */
export const NEAR = 3;
/** Free tiles between the two rooms of a pair. */
export const GAP = 1;
/** Free tiles between the deepest front room and the back row's rooms. */
export const ROW_GAP = 4;
/** Free tiles between two blocks. */
export const BLOCK_GAP = 4;
/** Viewport (CSS px) the layout measures the start camera's picture at (it scales with the viewport height). */
export const SCREEN_REF = { w: 1280, h: 720 } as const;
/** A tile is walkable when its centre is this far inside the edge, so the player stays on the floor. */
const WALK_INSET = 0.75;
/** Floor kept beyond a boss's outer corners (tiles): its footprint and spotlight pool stay on the disc. */
export const BOSS_INSET = 1.5;
/** Floor overlay (config id, textured), picked from the cache by look; only the floor's look, not a game place. */
export const FLOOR_OVERLAY = 338;
/**
 * Lobby blocks, left to right as seen from the start camera: raids, DT2, the rest. Each is [back pair, front
 * pair], each pair west to east. An encounter in no block stands at the east end of the front row.
 */
export const LOBBY_GROUPS: readonly (readonly [readonly string[], readonly string[]])[] = [
  [['olm', 'verzik'], ['wardens', 'xarpus', 'ocellus']],
  [['duke', 'leviathan'], ['whisperer', 'vardorvis']],
  [['zuk', 'yama'], ['jad', 'sol']],
];
/**
 * Far rows behind the blocks' back row, nearest first, each west to east, spread evenly across the start view's
 * width at its depth (farRange). A null is FAR_SKIP empty tiles: on screen it lies behind the Duke's ice sheet,
 * which hides anything there. The tallest stand in the first far row: further back their tops leave the view.
 */
export const LOBBY_FAR: readonly (readonly (string | null)[])[] = [
  ['graardor', 'zulrah', 'hydra', null, 'araxxor', 'phosani', 'hunllef', 'archive-guardian'],
  ['vorkath', 'zebak', 'scurrius', null, 'maggot-king', 'mad-angel', 'doom', 'ezekiel', 'colosseum', 'sandbox'],
];
/** Tiles a null in LOBBY_FAR keeps empty. */
export const FAR_SKIP = 10;
/** Free tiles between the back row's rooms and the first far row, and between far rows. */
export const FAR_GAP = 2;
/** Every grouped encounter: block by block, back pair then front pair, then the far rows (lobbyOrder). */
export const LOBBY_ORDER: readonly string[] = [...LOBBY_GROUPS.flat(2), ...LOBBY_FAR.flat().filter((id) => id !== null)];
/**
 * Start camera (faces north; zoom = clientscript value, pitch JAU14, both inside the vanilla limits): behind the
 * player, every boss in view above the chatbox and clear of the minimap and side panel, the back row standing
 * clear above the front row (lobby.test.ts projects each boss).
 */
export const LOBBY_CAMERA = { zoom: 128, pitch: 2200 } as const;
/** Light colour (rgb 0..1, warm) and cone height in tiles. */
const LIGHT_COLOR: readonly [number, number, number] = [210 / 255, 170 / 255, 120 / 255];
const LIGHT_HEIGHT = 14;
/** Rim glow colour (rgb 0..1, the lights' warm tint). */
const RIM_COLOR: readonly [number, number, number] = [210 / 255, 170 / 255, 120 / 255];

export const LOBBY_LOADOUT: Loadout = {
  name: 'Lobby',
  equipment: {},
  inventory: new Array(INVENTORY_SIZE).fill(null),
  stats: { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 },
  unlocks: { deadeyeMysticVigour: false },
};

/** Lobby models never fight; the engine still wants numbers. */
const IDLE_COMBAT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
};

/** One boss in the lobby. */
export interface LobbyModel {
  readonly info: EncounterInfo;
  readonly spawn: NpcSpawn;
}

/** Sort encounters into LOBBY_ORDER; ungrouped ones after, in input order. */
export function lobbyOrder(infos: readonly EncounterInfo[]): EncounterInfo[] {
  const rank = (id: string): number => {
    const i = LOBBY_ORDER.indexOf(id);
    return i < 0 ? LOBBY_ORDER.length : i;
  };
  return [...infos].sort((a, b) => rank(a.id) - rank(b.id));
}

/** A posed model's extent (render standingExtent): farthest drawn vertex along x or z, and its top (units). */
export interface LobbyExtent {
  readonly reach: number;
  readonly top: number;
}

/** How big a boss stands: footprint (tiles), room across its posed model (tiles, >= size) and height (units). */
export interface LobbyLook {
  readonly size: number;
  readonly span: number;
  readonly height: number;
}

/** A boss's look from its posed extent; without one, a cube on its footprint. */
export function lobbyLook(size: number, extent?: LobbyExtent): LobbyLook {
  if (!extent) return { size, span: size, height: size * TILE_UNITS };
  return { size, span: Math.max(size, Math.ceil((2 * extent.reach) / TILE_UNITS)), height: Math.ceil(extent.top) };
}

interface Box {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

/** The start camera's view at a viewport (CSS px), focused on the player like the renderer (ground - 50). */
export function startView(w: number, h: number): ViewState {
  const cam = new OrbitCamera();
  cam.zoomBy(LOBBY_CAMERA.zoom - cam.zoom);
  cam.rotate(0, LOBBY_CAMERA.pitch - cam.pitch);
  cam.setFocus({ x: local(LOBBY_START.x, LOBBY_BASE.x) + 64, y: -50, z: local(LOBBY_START.y, LOBBY_BASE.y) + 64 });
  return cam.view(w, h);
}

/** Floor centre in world tiles (the centre of FLOOR_TILE). */
export const FLOOR_CENTRE = { x: FLOOR_TILE.x + 0.5, y: FLOOR_TILE.y + 0.5 } as const;
const fromCentre = (x: number, y: number): number => Math.hypot(x - FLOOR_CENTRE.x, y - FLOOR_CENTRE.y);

/** SW tile of a look's footprint centred in its room. */
const footprintIn = (room: Box, look: LobbyLook): { x: number; y: number } => {
  const off = Math.floor((room.size - look.size) / 2);
  return { x: room.x + off, y: room.y + off };
};

/** Viewports the layout keeps every boss in view at (CSS px, the default modern HUD). */
export const LOBBY_VIEWS: readonly (readonly [number, number])[] = [[1280, 720], [1920, 1080]];

/** Free view at the default HUD: below the top bar, inside the viewport, off the side panel, chatbox and minimap. */
export function freeView(w: number, h: number): (x: number, y: number) => boolean {
  const L = computeLayout('resizable-modern', w, h, 1);
  const hud = HUD_PARTS.map((part) => partBounds(L, part));
  return (x, y) => x >= 8 && x <= w - 8 && y >= TOP_BAR_H + 8 && y <= h - 8 && hud.every((r) => !inside(r, x, y));
}

/** How far back a room stands: its centre's tile row (north = further from the camera). */
export const depthOf = (b: Box): number => b.y + b.size / 2;

/**
 * Room boxes of the bosses (`ids[i]` stands in a room `looks[i].span` tiles square): the LOBBY_GROUPS blocks
 * side by side on the back row, BLOCK_GAP apart and centred on the floor, each as wide as its wider pair, the
 * two rooms of a pair GAP apart. The front row's rooms are centred on one line, the deepest NEAR free tiles north
 * of the spawn; the back row's on a line ROW_GAP tiles behind the deepest front room. A front pair is centred on the
 * line from the start camera's eye to its block's centre, so on screen it stands in front of its back pair
 * (straight above it in tiles, the side blocks' front pairs would drift outward).
 */
export function gridLayout(ids: readonly string[], looks: readonly LobbyLook[]): Box[] {
  const span = (id: string): number => looks[ids.indexOf(id)]!.span;
  const blocks = LOBBY_GROUPS.map((rows) => rows.map((pair) => pair.filter((id) => ids.includes(id))));
  const far = LOBBY_FAR.map((row) => row.filter((id) => id === null || ids.includes(id))).filter((row) => row.some((id) => id !== null));
  const extra = ids.filter((id) => !LOBBY_ORDER.includes(id));
  if (extra.length) blocks.push([[], extra]);
  const used = blocks.filter((rows) => rows.some((pair) => pair.length));
  const rowWidth = (pair: readonly string[]): number => pair.reduce((w, id) => w + span(id), 0) + GAP * Math.max(0, pair.length - 1);
  const widths = used.map((rows) => Math.max(...rows.map(rowWidth)));
  const deepest = (row: number): number => Math.max(0, ...used.flatMap((rows) => rows[row]!.map(span)));
  const front = LOBBY_START.y + 1 + NEAR + deepest(1) / 2;
  // With no front row the back row stands where the front row would.
  const mids = [deepest(1) ? front + deepest(1) / 2 + ROW_GAP + deepest(0) / 2 : front + deepest(0) / 2, front];
  // Screen x scales with 1 / view depth: a tile off the spawn's column on the back row's line moves the picture
  // as far as `toFront` tiles on the front row's line.
  const v = startView(SCREEN_REF.w, SCREEN_REF.h), eyeX = LOBBY_START.x + 0.5;
  const shift = (y: number): number => {
    const z = local(y, LOBBY_BASE.y), x = local(eyeX, LOBBY_BASE.x);
    return projectPoint(v, x + TILE_UNITS, 0, z)!.x - projectPoint(v, x, 0, z)!.x;
  };
  const toFront = shift(mids[0]!) / shift(front);
  const boxes: Box[] = new Array(ids.length);
  let x = FLOOR_TILE.x - Math.floor((widths.reduce((a, w) => a + w, 0) + BLOCK_GAP * (used.length - 1)) / 2);
  used.forEach((rows, k) => {
    const centre = x + widths[k]! / 2;
    rows.forEach((pair, row) => {
      const c = row === 0 ? centre : eyeX + (centre - eyeX) * toFront;
      let px = Math.round(c - rowWidth(pair) / 2);
      for (const id of pair) {
        const s = span(id);
        boxes[ids.indexOf(id)] = { x: px, y: Math.floor(mids[row]! - s / 2), size: s };
        px += s + GAP;
      }
    });
    x += widths[k]! + BLOCK_GAP;
  });
  // Far rows: FAR_GAP behind the row before, the rooms spread with equal gaps (at least GAP) across the view.
  let edge = mids[0]! + deepest(0) / 2;
  for (const row of far) {
    const bosses = row.filter((id) => id !== null);
    const cell = (id: string | null): number => (id === null ? FAR_SKIP : span(id));
    const depth = Math.max(...bosses.map(span)), mid = edge + FAR_GAP + depth / 2;
    const [lo, hi] = farRange(mid, depth, Math.max(...bosses.map((id) => looks[ids.indexOf(id)]!.height)));
    const n = row.length, cells = row.reduce((w, id) => w + cell(id), 0);
    const gap = n > 1 ? Math.max(GAP, Math.floor((hi - lo - cells) / (n - 1))) : 0;
    let px = Math.round((lo + hi) / 2 - (cells + gap * (n - 1)) / 2);
    for (const id of row) {
      if (id !== null) boxes[ids.indexOf(id)] = { x: px, y: Math.floor(mid - span(id) / 2), size: span(id) };
      px += cell(id) + gap;
    }
    edge += FAR_GAP + depth;
  }
  return boxes;
}

/**
 * Tile columns [lo, hi) of a far row `depth` tiles deep on tile row `mid` that lie on the floor (BOSS_INSET in)
 * and whose ground and `top` (units) both stand clear of the HUD from the start camera at every LOBBY_VIEWS size:
 * its rooms stay inside, so whole models show.
 */
function farRange(mid: number, depth: number, top: number): [number, number] {
  const views = LOBBY_VIEWS.map(([w, h]) => ({ v: startView(w, h), ok: freeView(w, h) }));
  let lo = Infinity, hi = -Infinity;
  for (let x = FLOOR_TILE.x - REGION_SIZE; x < FLOOR_TILE.x + REGION_SIZE; x++) {
    const out = Math.max(Math.abs(x - FLOOR_CENTRE.x), Math.abs(x + 1 - FLOOR_CENTRE.x));
    if (Math.hypot(out, Math.abs(mid - FLOOR_CENTRE.y) + depth / 2) > FLOOR_RADIUS - BOSS_INSET) continue;
    const seen = views.every(({ v, ok }) => [0, -top].every((y) => {
      const p = projectPoint(v, local(x + 0.5, LOBBY_BASE.x), y, local(mid, LOBBY_BASE.y));
      return !!p && ok(p.x, p.y);
    }));
    if (seen) [lo, hi] = [Math.min(lo, x), Math.max(hi, x + 1)];
  }
  return [lo, hi];
}

/**
 * One boss per encounter, using each encounter's lobbyNpcId and that npc's size and stand seq, its footprint
 * centred in its room (`extent`: the posed model and any lobby loc over it, render standingExtent; left out, a
 * cube on its footprint); each boss faces the player's spawn. Missing defs fall back to size 1.
 */
export function lobbyLayout(
  infos: readonly EncounterInfo[], npc: (id: number) => NpcDef | undefined, extent?: (info: EncounterInfo) => LobbyExtent | undefined,
): LobbyModel[] {
  const ordered = lobbyOrder(infos);
  const defs = ordered.map((info) => npc(info.lobbyNpcId));
  const looks = ordered.map((info, i) => lobbyLook(Math.max(1, defs[i]?.size ?? 1), extent?.(info)));
  const rooms = gridLayout(ordered.map((info) => info.id), looks);
  return ordered.map((info, i) => {
    const def = defs[i];
    const size = looks[i]!.size;
    const sw: Tile = { ...footprintIn(rooms[i]!, looks[i]!), plane: LOBBY_START.plane };
    // Fine units (128 per tile): boss centre to the player's tile centre.
    const orientation = angleTo(sw.x * 128 + size * 64, sw.y * 128 + size * 64, LOBBY_START.x * 128 + 64, LOBBY_START.y * 128 + 64);
    const spawn: NpcSpawn = {
      npcId: info.lobbyNpcId, name: def?.name ?? info.name, combatLevel: def?.combatLevel ?? 0, tile: sw, size,
      standSeq: def?.standSeq ?? -1, walkSeq: def?.walkSeq ?? -1, orientation, combat: IDLE_COMBAT, boss: false,
    };
    return { info, spawn };
  });
}


/**
 * The lobby map squares (LOBBY_REGIONS): FLOOR_OVERLAY on every tile that reaches inside the disc (the renderer's
 * mask cuts them round), nothing beyond it; a tile whose centre is not WALK_INSET inside the edge is blocked (settings bit 1).
 */
export function lobbySquares(): MapSquare[] {
  return LOBBY_REGIONS.map(lobbySquare);
}

function lobbySquare(regionId: number): MapSquare {
  const baseX = (regionId >> 8) * REGION_SIZE, baseY = (regionId & 255) * REGION_SIZE;
  const n = 4 * REGION_SIZE * REGION_SIZE;
  const overlays = new Int16Array(n), settings = new Uint8Array(n);
  for (let lx = 0; lx < REGION_SIZE; lx++) {
    for (let ly = 0; ly < REGION_SIZE; ly++) {
      const x = baseX + lx, y = baseY + ly, i = tileIndex(0, lx, ly);
      // Nearest point of the tile to the centre.
      const near = fromCentre(Math.max(x, Math.min(FLOOR_CENTRE.x, x + 1)), Math.max(y, Math.min(FLOOR_CENTRE.y, y + 1)));
      if (near < FLOOR_RADIUS) overlays[i] = FLOOR_OVERLAY + 1;
      if (fromCentre(x + 0.5, y + 0.5) > FLOOR_RADIUS - WALK_INSET) settings[i] = 1;
    }
  }
  return {
    regionId, baseX, baseY,
    heights: new Int32Array(n), underlays: new Uint16Array(n), overlays,
    overlayPaths: new Uint8Array(n), overlayRotations: new Uint8Array(n), settings, locs: [],
  };
}

/** The floor's collision (copied so boss footprints can be added) plus every boss footprint. */
export function lobbyCollision(site: CollisionMap, models: readonly LobbyModel[]): CollisionMap {
  const map = createCollisionMap(site.baseX, site.baseY, site.width, site.height);
  for (let p = 0; p < 4; p++) {
    for (let x = site.baseX; x < site.baseX + site.width; x++) {
      for (let y = site.baseY; y < site.baseY + site.height; y++) {
        const f = site.flags(x, y, p);
        if (f) map.add(x, y, p, f);
      }
    }
  }
  for (const m of models) {
    const { tile, size } = m.spawn;
    for (let x = tile.x; x < tile.x + size; x++) for (let y = tile.y; y < tile.y + size; y++) map.add(x, y, tile.plane, Collision.Object);
  }
  return map;
}

const local = (world: number, base: number): number => (world - base) * TILE_UNITS;

/** The lobby scene: the code-built square in a black void, cut round with a faint rim, one spotlight per boss. */
export function lobbyScene(models: readonly LobbyModel[]): SimSceneSpec {
  const black: readonly [number, number, number] = [0, 0, 0];
  const decor: LobbyDecor = {
    floorX: local(FLOOR_TILE.x, LOBBY_BASE.x) + TILE_UNITS / 2,
    floorZ: local(FLOOR_TILE.y, LOBBY_BASE.y) + TILE_UNITS / 2,
    top: black,
    horizon: black,
    disc: { radius: FLOOR_RADIUS * TILE_UNITS, rim: RIM_COLOR },
    lights: models.map((m) => ({
      x: local(m.spawn.tile.x, LOBBY_BASE.x) + (m.spawn.size * TILE_UNITS) / 2,
      z: local(m.spawn.tile.y, LOBBY_BASE.y) + (m.spawn.size * TILE_UNITS) / 2,
      radius: (m.spawn.size / 2 + 1) * TILE_UNITS,
      height: LIGHT_HEIGHT * TILE_UNITS,
      color: LIGHT_COLOR,
    })),
    embers: 0,
  };
  return { regions: LOBBY_REGIONS, planes: [0], baseX: LOBBY_BASE.x, baseY: LOBBY_BASE.y, terrainPaint: null, lobby: decor };
}

/**
 * A lobby loc (EncounterInfo.lobbyLocId) over its npc: shape 10, turned to face the spawn (rotation 0 faces
 * south, 1 west, 2 north, 3 east: the Olm's west-wall head is rotation 3 and looks east), its footprint
 * centred on the npc's.
 */
export function lobbyLoc(spawn: NpcSpawn, id: number, def: Pick<LocDef, 'sizeX' | 'sizeY'>): DynamicLoc {
  const cx = spawn.tile.x + spawn.size / 2, cy = spawn.tile.y + spawn.size / 2;
  const dx = LOBBY_START.x + 0.5 - cx, dy = LOBBY_START.y + 0.5 - cy;
  const rotation = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 3) : dy < 0 ? 0 : 2;
  const w = rotation & 1 ? def.sizeY : def.sizeX, h = rotation & 1 ? def.sizeX : def.sizeY;
  return { id, tile: { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), plane: spawn.tile.plane }, shape: 10, rotation };
}

/** An encounter with no controllers: models idle facing the spawn, never turned to the player. Npc index i = models[i]. */
export function lobbyEncounter(models: readonly LobbyModel[]): Encounter {
  return {
    info: { id: 'lobby', name: 'Lobby', subtitle: '', wikiUrl: '', tags: [], lobbyNpcId: -1, options: [], presets: [], practice: [] },
    regions: () => [...LOBBY_REGIONS],
    assets: () => ({ npcs: models.map((m) => m.spawn.npcId), regions: [] }),
    create(ctx) {
      ctx.placePlayer(LOBBY_START);
      for (const m of models) {
        ctx.spawnNpc(m.spawn);
        const id = m.info.lobbyLocId;
        const def = id === undefined ? undefined : ctx.assets.loc(id);
        // The loc plays its def's anim (the renderer loops a runtime loc's def anim when no locAnim is set).
        if (id !== undefined && def) ctx.addLoc(lobbyLoc(m.spawn, id, def));
      }
      return { controller: () => undefined, status: () => 'running' };
    },
  };
}
