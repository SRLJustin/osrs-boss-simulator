// The lobby (docs/ux.md 2): a dark room - one round floor of a cache floor texture in a black void, the player
// spawning on its centre and the bosses in a ring of themed wedges round them (LOBBY_GROUPS, clockwise, the
// Chambers of Xeric due north), each wedge a front row and an optional back row behind it (the taller bosses,
// showing over the front from the start pitch), a name on the ground in front of it (lobbyLabels), each boss under
// a soft spotlight. The floor is four map squares built here and drawn, collided and shown on the minimap by the
// normal region pipeline; the renderer's black floor mask cuts its tiles to a round edge (LobbyDecor.disc).
// Clicking a boss opens its encounter modal at once (no walk); the bosses face the spawn and keep that orientation.
// Each boss is its npc def as in the fight (size, and the renderer's def scale): the lobby scales nothing.

import {
  Collision, INVENTORY_SIZE, REGION_SIZE, TILE_UNITS, angleTo, regionIdOf, tileIndex,
  type CollisionMap, type DynamicLoc, type Encounter, type EncounterInfo, type Loadout, type LocDef, type MapSquare,
  type NpcCombat, type NpcDef, type NpcSpawn, type Tile,
} from '../shared';
import { createCollisionMap } from '../engine';
import type { LobbyDecor, SimSceneSpec } from '../render';
import { OrbitCamera, type ViewState } from '../render/camera';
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
/** Player start (home teleport and the Lobby button land here): the floor's centre, the wedges all round it. */
export const LOBBY_START: Tile = { x: FLOOR_TILE.x, y: FLOOR_TILE.y, plane: 0 };
/** Least free tiles from the spawn tile's centre to the front rows' rooms (each as wide as its posed model). */
export const NEAR = 8;
/** Free tiles between neighbouring rooms of a row (exact layout, before snapping to whole tiles). */
export const GAP = 1.5;
/** Free tiles between a wedge's deepest front room and its back row's rooms. */
export const ROW_GAP = 4;
/** Least free tiles between rooms of two neighbouring wedges (exact layout): what makes a group read as one. */
export const WEDGE_GAP = 3.5;
/** Group labels stand this many tiles inside the front rows' inner edge, on the wedge's bisector. */
const LABEL_IN = 2;
/** A tile is walkable when its centre is this far inside the edge, so the player stays on the floor. */
const WALK_INSET = 0.75;
/** Floor kept beyond a boss's outer corners (tiles): its footprint and spotlight pool stay on the disc. */
export const BOSS_INSET = 1.5;
/** Floor overlay (config id, textured), picked from the cache by look; only the floor's look, not a game place. */
export const FLOOR_OVERLAY = 338;
/** A wedge of the lobby ring: its name and its rows, [front, back?], each left to right as seen from the spawn. */
export interface LobbyGroup {
  readonly name: string;
  readonly rows: readonly (readonly string[])[];
}
/**
 * The lobby's wedges, clockwise; the second (Chambers of Xeric) is centred on due north, so the start camera
 * faces the three raids. An encounter in no group gets a wedge of its own after the last.
 */
export const LOBBY_GROUPS: readonly LobbyGroup[] = [
  { name: 'Theatre of Blood', rows: [['xarpus'], ['verzik']] },
  { name: 'Chambers of Xeric', rows: [['olm']] },
  { name: 'Tombs of Amascut', rows: [['wardens'], ['zebak']] },
  { name: 'The Fractured Archive', rows: [['ezekiel', 'ocellus'], ['archive-guardian']] },
  { name: 'Desert Treasure II', rows: [['whisperer', 'vardorvis'], ['duke', 'leviathan']] },
  { name: 'Endgame bosses', rows: [['doom', 'hunllef'], ['phosani', 'yama']] },
  { name: 'Slayer bosses', rows: [['araxxor'], ['hydra']] },
  { name: 'Other bosses', rows: [['sandbox', 'scurrius', 'mad-angel'], ['maggot-king']] },
  { name: 'Classic bosses', rows: [['graardor', 'zulrah'], ['vorkath']] },
  { name: 'Fortis Colosseum', rows: [['colosseum'], ['sol']] },
  { name: 'Inferno and Fight Caves', rows: [['jad'], ['zuk']] },
];
/** Name of the wedge holding encounters in no group. */
const MORE = 'More bosses';
/** Every grouped encounter, wedge by wedge, front row then back row (lobbyOrder). */
export const LOBBY_ORDER: readonly string[] = LOBBY_GROUPS.flatMap((g) => g.rows.flat());
/**
 * Start camera (faces north; zoom = clientscript value, pitch JAU14, both inside the vanilla limits): the three
 * north wedges (ToB, CoX, ToA) and their labels whole, clear of the HUD (lobby.test.ts projects them); the other
 * wedges need a camera turn.
 */
export const LOBBY_CAMERA = { zoom: 240, pitch: 1792 } as const;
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
  /** The look its room was sized by. */
  readonly look: LobbyLook;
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

/** Viewports the start camera keeps the north wedges in view at (CSS px, the default modern HUD). */
export const LOBBY_VIEWS: readonly (readonly [number, number])[] = [[1280, 720], [1920, 1080]];

/** Free view at the default HUD: below the top bar, inside the viewport, off the side panel, chatbox and minimap. */
export function freeView(w: number, h: number): (x: number, y: number) => boolean {
  const L = computeLayout('resizable-modern', w, h, 1);
  const hud = HUD_PARTS.map((part) => partBounds(L, part));
  return (x, y) => x >= 8 && x <= w - 8 && y >= TOP_BAR_H + 8 && y <= h - 8 && hud.every((r) => !inside(r, x, y));
}

/** One wedge of the ring: bearings are radians clockwise from north, radii tiles from the spawn tile's centre. */
export interface LobbyWedge {
  readonly name: string;
  /** Its present rows, [front, back?], each left to right as seen from the spawn. */
  readonly rows: readonly (readonly string[])[];
  /** Bearing of its bisector. */
  readonly bearing: number;
  /** Angle its widest row takes. */
  readonly width: number;
  /** Each row's centre radius. */
  readonly radii: readonly number[];
  /** Each room centre's bearing, per row. */
  readonly bearings: readonly (readonly number[])[];
}

/** The ring: every front row's inner edge `r0` tiles out, the wedges clockwise. */
export interface LobbyRing {
  readonly r0: number;
  readonly wedges: readonly LobbyWedge[];
}

/** Angle subtended by a chord of length `c` at radius `r` (NaN when it cannot fit). */
const chord = (c: number, r: number): number => 2 * Math.asin(c / (2 * r));

/** A row of rooms (spans, left to right) at radius r: each room's offset from the row's centre bearing, and its width. */
function rowAngles(spans: readonly number[], r: number): { at: number[]; width: number } {
  const at = [0];
  for (let i = 1; i < spans.length; i++) at.push(at[i - 1]! + chord((spans[i - 1]! + spans[i]!) / 2 + GAP, r));
  const lo = -chord(spans[0]!, r) / 2, hi = at[at.length - 1]! + chord(spans[spans.length - 1]!, r) / 2;
  return { at: at.map((a) => a - (lo + hi) / 2), width: hi - lo };
}

/** A room on the ring: radius, bearing off its wedge's bisector, span. */
interface Seat {
  readonly r: number;
  readonly off: number;
  readonly span: number;
}

/**
 * Least turn from wedge a's bisector to the next wedge b's that keeps every room of b WEDGE_GAP clear of every
 * room of a (circles, exact) and no centre of b anticlockwise of one of a.
 */
function wedgeStep(a: readonly Seat[], b: readonly Seat[]): number {
  let need = 0;
  for (const p of a) {
    for (const q of b) {
      const d = (p.span + q.span) / 2 + WEDGE_GAP;
      const cos = (p.r * p.r + q.r * q.r - d * d) / (2 * p.r * q.r);
      need = Math.max(need, (cos >= 1 ? 0 : Math.acos(Math.max(-1, cos))) + p.off - q.off);
    }
  }
  return need;
}

/**
 * The ring for these bosses (`ids[i]` stands in a room `looks[i].span` tiles across, a circle): r0 is the
 * smallest whole number of tiles, at least NEAR, at which the wedges fit in a turn, each neighbour turned just far
 * enough that its rooms stay WEDGE_GAP clear (wedgeStep); the leftover angle is spread evenly over the steps. A
 * front row's centre radius is r0 + its deepest span / 2, its back row ROW_GAP behind its deepest front room; rooms
 * of a row stand GAP apart along the arc, the row centred on the wedge's bisector. Wedge index 1 is centred on
 * north.
 */
export function lobbyRing(ids: readonly string[], looks: readonly LobbyLook[]): LobbyRing {
  const span = (id: string): number => looks[ids.indexOf(id)]!.span;
  const groups: LobbyGroup[] = LOBBY_GROUPS
    .map((g) => ({ name: g.name, rows: g.rows.map((row) => row.filter((id) => ids.includes(id))).filter((row) => row.length) }))
    .filter((g) => g.rows.length);
  const extra = ids.filter((id) => !LOBBY_ORDER.includes(id));
  if (extra.length) groups.push({ name: MORE, rows: [extra] });
  const n = groups.length;
  for (let r0 = NEAR; r0 < FLOOR_RADIUS; r0++) {
    const shapes = groups.map((g) => {
      const deep = g.rows.map((row) => Math.max(...row.map(span)));
      const radii = [r0 + deep[0]! / 2];
      if (deep[1] !== undefined) radii.push(radii[0]! + deep[0]! / 2 + ROW_GAP + deep[1] / 2);
      const rows = g.rows.map((row, k) => rowAngles(row.map(span), radii[k]!));
      const seats = g.rows.flatMap((row, k) => row.map((id, i): Seat => ({ r: radii[k]!, off: rows[k]!.at[i]!, span: span(id) })));
      return { radii, rows, seats, width: Math.max(...rows.map((r) => r.width)) };
    });
    if (shapes.some((s) => Number.isNaN(s.width))) continue;
    const steps = n > 1 ? shapes.map((s, k) => wedgeStep(s.seats, shapes[(k + 1) % n]!.seats)) : [];
    const used = steps.reduce((a, s) => a + s, 0);
    if (used > 2 * Math.PI) continue;
    const spare = n > 1 ? (2 * Math.PI - used) / n : 0;
    // Bisectors clockwise, then turned so wedge 1 (or the only one) faces north.
    const mids: number[] = [];
    shapes.forEach((_, k) => mids.push(k ? mids[k - 1]! + steps[k - 1]! + spare : 0));
    const turn = mids[Math.min(1, n - 1)] ?? 0;
    return {
      r0,
      wedges: groups.map((g, k) => {
        const bearing = mids[k]! - turn;
        return {
          name: g.name, rows: g.rows, bearing, width: shapes[k]!.width, radii: shapes[k]!.radii,
          bearings: shapes[k]!.rows.map((r) => r.at.map((a) => bearing + a)),
        };
      }),
    };
  }
  throw new Error('lobby: the wedges do not fit on the floor');
}

/** A point `r` tiles out on a bearing from the spawn tile's centre (world tiles). */
const polar = (r: number, bearing: number): { x: number; y: number } =>
  ({ x: LOBBY_START.x + 0.5 + r * Math.sin(bearing), y: LOBBY_START.y + 0.5 + r * Math.cos(bearing) });

/** Room boxes of the bosses on the ring (lobbyRing), snapped to whole tiles. */
function ringRooms(ids: readonly string[], looks: readonly LobbyLook[]): Box[] {
  const boxes: Box[] = new Array(ids.length);
  for (const w of lobbyRing(ids, looks).wedges) {
    w.rows.forEach((row, k) => row.forEach((id, i) => {
      const s = looks[ids.indexOf(id)]!.span, c = polar(w.radii[k]!, w.bearings[k]![i]!);
      boxes[ids.indexOf(id)] = { x: Math.round(c.x - s / 2), y: Math.round(c.y - s / 2), size: s };
    }));
  }
  return boxes;
}

/** A group name on the ground. */
export interface LobbyLabel {
  readonly text: string;
  readonly tile: Tile;
}

/** One label per wedge of the lobby's models: on its bisector, LABEL_IN tiles inside the front rows' inner edge. */
export function lobbyLabels(models: readonly LobbyModel[]): LobbyLabel[] {
  const ring = lobbyRing(models.map((m) => m.info.id), models.map((m) => m.look));
  return ring.wedges.map((w) => {
    const p = polar(ring.r0 - LABEL_IN, w.bearing);
    return { text: w.name, tile: { x: Math.floor(p.x), y: Math.floor(p.y), plane: LOBBY_START.plane } };
  });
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
  const rooms = ringRooms(ordered.map((info) => info.id), looks);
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
    return { info, spawn, look: looks[i]! };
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
