// The boss select screen's showcase (docs/ux.md 2): one boss at a time on a dark round floor in a black void,
// under its spotlight (the hero stage), and the same scene framed on each boss for the dock's portraits. The floor
// is one map square built here and drawn by the normal region pipeline; the renderer's black floor mask cuts its
// tiles to a round edge (LobbyDecor.disc). The boss is its npc def as in the fight (size, and the renderer's def
// scale): the showcase never scales a model, the camera is fitted to its posed extent instead (showcaseFit).

import {
  INVENTORY_SIZE, REGION_SIZE, TILE_UNITS, regionIdOf, tileIndex,
  type DynamicLoc, type Encounter, type EncounterInfo, type Loadout, type LocDef, type MapSquare, type NpcCombat,
  type NpcDef, type NpcSpawn, type Tile,
} from '../shared';
import type { LobbyDecor, SimSceneSpec } from '../render';
import { OrbitCamera, SCALE_REFERENCE_HEIGHT, toView, zoomFov } from '../render/camera';

/** SW tile of the showcase's code-built map square: off the game map, so no cache region exists there. */
export const LOBBY_BASE = { x: 6400, y: 6400 } as const;
/** Region id of that square. */
export const LOBBY_REGIONS: readonly number[] = [regionIdOf(LOBBY_BASE.x, LOBBY_BASE.y)];
/** The floor's centre tile (the disc centres on this tile's middle). */
export const FLOOR_TILE = { x: LOBBY_BASE.x + REGION_SIZE / 2, y: LOBBY_BASE.y + REGION_SIZE / 2 } as const;
/** Floor radius in tiles, from the centre of FLOOR_TILE to the round edge (the widest boss reaches about 5). */
export const FLOOR_RADIUS = 14;
/** Floor overlay (config id, textured), picked from the cache by look; only the floor's look, not a game place. */
export const FLOOR_OVERLAY = 338;
/** Floor centre in world tiles (the centre of FLOOR_TILE). */
export const FLOOR_CENTRE = { x: FLOOR_TILE.x + 0.5, y: FLOOR_TILE.y + 0.5 } as const;

/** A group of the boss select dock: its name and its bosses, in dock order. */
export interface LobbyGroup {
  readonly name: string;
  readonly ids: readonly string[];
}
/** The dock's groups, in order: the single source of grouping. An encounter in no group goes in MORE, last. */
export const LOBBY_GROUPS: readonly LobbyGroup[] = [
  { name: 'Theatre of Blood', ids: ['xarpus', 'verzik'] },
  { name: 'Chambers of Xeric', ids: ['olm'] },
  { name: 'Tombs of Amascut', ids: ['wardens', 'zebak'] },
  { name: 'The Fractured Archive', ids: ['ezekiel', 'ocellus', 'archive-guardian'] },
  { name: 'Desert Treasure II', ids: ['whisperer', 'vardorvis', 'duke', 'leviathan'] },
  { name: 'Endgame bosses', ids: ['doom', 'hunllef', 'phosani', 'yama'] },
  { name: 'Slayer bosses', ids: ['araxxor', 'hydra'] },
  { name: 'Other bosses', ids: ['sandbox', 'scurrius', 'mad-angel', 'maggot-king'] },
  { name: 'Classic bosses', ids: ['graardor', 'zulrah', 'vorkath'] },
  { name: 'Fortis Colosseum', ids: ['colosseum', 'sol'] },
  { name: 'Inferno and Fight Caves', ids: ['jad', 'zuk'] },
];
/** Name of the group holding encounters in no group. */
export const MORE = 'More bosses';
/** Every grouped encounter, in dock order. */
export const LOBBY_ORDER: readonly string[] = LOBBY_GROUPS.flatMap((g) => g.ids);

/**
 * Showcase camera (JAU14): the yaw the hero starts at and every portrait is drawn from (a 3/4 view of a boss facing
 * south), and the pitch (low, inside the vanilla limits; dragging turns the yaw only). Our choice.
 */
export const SHOWCASE = { yaw: 2048, pitch: 1408 } as const;
/** Share of the stage's limiting dimension the posed boss fills (the other one fills less). */
export const SHOWCASE_FILL = 0.8;
/** The same for a dock portrait (the square card). */
export const PORTRAIT_FILL = 0.85;
/** Zoom range the showcase camera may use (the expanded inner limit; the vanilla outer one). */
export const SHOWCASE_ZOOM = { min: 128, max: 1400 } as const;
/** Light colour (rgb 0..1, warm) and cone height in tiles. */
const LIGHT_COLOR: readonly [number, number, number] = [210 / 255, 170 / 255, 120 / 255];
const LIGHT_HEIGHT = 14;
/**
 * Floor shade: alpha of black over the floor under the boss, and how far past the spotlight pool (tiles) it reaches
 * full black, so the floor shows faintly in the pool and falls to black well inside the disc. Own values.
 */
const SHADE_CENTRE = 0.55;
const SHADE_BEYOND_POOL = 1.5;

export const LOBBY_LOADOUT: Loadout = {
  name: 'Lobby',
  equipment: {},
  inventory: new Array(INVENTORY_SIZE).fill(null),
  stats: { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 },
  unlocks: { deadeyeMysticVigour: false },
};

/** Showcase models never fight; the engine still wants numbers. */
const IDLE_COMBAT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
};

/**
 * A posed model's box (render standingExtent): x / z in model space (at orientation 0 these are the world's east
 * and north) and its top above the feet, units.
 */
export interface LobbyExtent {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly top: number;
}

/** A box `reach` out each way from the origin and `top` high. */
export const boxExtent = (reach: number, top: number): LobbyExtent => ({ minX: -reach, maxX: reach, minZ: -reach, maxZ: reach, top });

/** One selectable boss: its encounter, dock group, the npc stood on the stage and its posed extent. */
export interface ShowcaseModel {
  readonly info: EncounterInfo;
  readonly group: string;
  readonly spawn: NpcSpawn;
  readonly extent: LobbyExtent;
}

/** The dock's groups for these encounters: LOBBY_GROUPS order, empty groups dropped, ungrouped ones in MORE. */
export function selectGroups<T extends { readonly id: string }>(infos: readonly T[]): { name: string; items: T[] }[] {
  const byId = new Map(infos.map((i) => [i.id, i]));
  const out = LOBBY_GROUPS.map((g) => ({ name: g.name, items: g.ids.flatMap((id) => byId.get(id) ?? []) })).filter((g) => g.items.length);
  const extra = infos.filter((i) => !LOBBY_ORDER.includes(i.id));
  if (extra.length) out.push({ name: MORE, items: extra });
  return out;
}

/**
 * One model per encounter, in dock order: its lobbyNpcId at the def's size and stand seq, the footprint centred on
 * the floor, facing south (orientation 0); `extent` is the posed model and any lobby loc over it (render
 * standingExtent; left out, a box on its footprint). Missing defs fall back to size 1.
 */
export function showcaseModels(
  infos: readonly EncounterInfo[], npc: (id: number) => NpcDef | undefined, extent?: (info: EncounterInfo) => LobbyExtent | undefined,
): ShowcaseModel[] {
  return selectGroups(infos).flatMap((g) => g.items.map((info) => {
    const def = npc(info.lobbyNpcId);
    const size = Math.max(1, def?.size ?? 1);
    const off = Math.floor((size - 1) / 2);
    const spawn: NpcSpawn = {
      npcId: info.lobbyNpcId, name: def?.name ?? info.name, combatLevel: def?.combatLevel ?? 0,
      tile: { x: FLOOR_TILE.x - off, y: FLOOR_TILE.y - off, plane: 0 }, size,
      standSeq: def?.standSeq ?? -1, walkSeq: def?.walkSeq ?? -1, orientation: 0, combat: IDLE_COMBAT, boss: false,
    };
    return { info, group: g.name, spawn, extent: extent?.(info) ?? boxExtent(size * 64, size * TILE_UNITS) };
  }));
}

/** The boss's footprint centre in world tiles: the camera's focus. */
export function showcaseCentre(m: ShowcaseModel): { x: number; y: number } {
  return { x: m.spawn.tile.x + m.spawn.size / 2, y: m.spawn.tile.y + m.spawn.size / 2 };
}

/** A screen rectangle, CSS px. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Screen bounds per unit of screen scale, relative to the view centre. */
export interface ScaledBounds {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

/**
 * The posed box's eight corners projected at a yaw and pitch, the focus the renderer's (50 units above the feet),
 * per unit of screen scale. Zoom only scales it: the eye stays ORBIT_DISTANCE from the focus whatever the zoom.
 */
export function showcaseBounds(e: LobbyExtent, yaw: number, pitch: number): ScaledBounds {
  const cam = new OrbitCamera();
  cam.yaw = yaw;
  cam.pitch = pitch;
  cam.setFocus({ x: 0, y: -50, z: 0 });
  const v = cam.view(1, 1);
  const t = new Float64Array(3);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const x of [e.minX, e.maxX]) {
    for (const y of [0, -e.top]) {
      for (const z of [e.minZ, e.maxZ]) {
        toView(v, x, y, z, t);
        const px = t[0]! / t[2]!, py = t[1]! / t[2]!;
        x0 = Math.min(x0, px), y0 = Math.min(y0, py), x1 = Math.max(x1, px), y1 = Math.max(y1, py);
      }
    }
  }
  return { x0, y0, x1, y1 };
}

/** Screen scale (CSS px per view unit at unit depth) of a zoom at a viewport height, as OrbitCamera.view. */
export const zoomScale = (zoom: number, h: number): number => (zoomFov(zoom) * h) / SCALE_REFERENCE_HEIGHT;

/** Screen box (no lens shift) of the posed box at a viewport (CSS px), yaw, pitch and zoom. */
export function showcaseBox(e: LobbyExtent, w: number, h: number, yaw: number, pitch: number, zoom: number): Rect {
  const b = showcaseBounds(e, yaw, pitch), k = zoomScale(zoom, h);
  return { x: w / 2 + b.x0 * k, y: h / 2 + b.y0 * k, w: (b.x1 - b.x0) * k, h: (b.y1 - b.y0) * k };
}

/**
 * Largest zoom in SHOWCASE_ZOOM at which the posed box, seen from the SHOWCASE angle, fills at most `fill` of the
 * stage both ways: the limiting dimension lands at `fill` (to a zoom step) unless the zoom range ends first.
 */
export function showcaseFit(e: LobbyExtent, h: number, stage: Rect, fill = SHOWCASE_FILL): number {
  const b = showcaseBounds(e, SHOWCASE.yaw, SHOWCASE.pitch);
  const want = fill * Math.min(stage.w / (b.x1 - b.x0), stage.h / (b.y1 - b.y0));
  let lo: number = SHOWCASE_ZOOM.min, hi: number = SHOWCASE_ZOOM.max;
  if (zoomScale(lo, h) > want) return lo;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (zoomScale(mid, h) <= want) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** Lens shift (CSS px) that centres a box on the stage. */
export function showcaseShift(box: Rect, stage: Rect): { x: number; y: number } {
  return { x: stage.x + stage.w / 2 - (box.x + box.w / 2), y: stage.y + stage.h / 2 - (box.y + box.h / 2) };
}

const fromCentre = (x: number, y: number): number => Math.hypot(x - FLOOR_CENTRE.x, y - FLOOR_CENTRE.y);

/** The floor's map square: FLOOR_OVERLAY on every tile that reaches inside the disc (the renderer's mask cuts them round). */
export function lobbySquares(): MapSquare[] {
  return LOBBY_REGIONS.map((regionId) => {
    const baseX = (regionId >> 8) * REGION_SIZE, baseY = (regionId & 255) * REGION_SIZE;
    const n = 4 * REGION_SIZE * REGION_SIZE;
    const overlays = new Int16Array(n);
    for (let lx = 0; lx < REGION_SIZE; lx++) {
      for (let ly = 0; ly < REGION_SIZE; ly++) {
        const x = baseX + lx, y = baseY + ly;
        // Nearest point of the tile to the centre.
        const near = fromCentre(Math.max(x, Math.min(FLOOR_CENTRE.x, x + 1)), Math.max(y, Math.min(FLOOR_CENTRE.y, y + 1)));
        if (near < FLOOR_RADIUS) overlays[tileIndex(0, lx, ly)] = FLOOR_OVERLAY + 1;
      }
    }
    return {
      regionId, baseX, baseY,
      heights: new Int32Array(n), underlays: new Uint16Array(n), overlays,
      overlayPaths: new Uint8Array(n), overlayRotations: new Uint8Array(n), settings: new Uint8Array(n), locs: [],
    };
  });
}

const local = (world: number, base: number): number => (world - base) * TILE_UNITS;

/**
 * The showcase scene: a dark stage. The code-built square in a black void, cut round with no rim, shaded to black
 * a little past the boss's spotlight pool (the floor shows faintly only in the pool); one spotlight on the boss.
 */
export function showcaseScene(m: ShowcaseModel | null): SimSceneSpec {
  const black: readonly [number, number, number] = [0, 0, 0];
  const pool = ((m?.spawn.size ?? 1) / 2 + 1) * TILE_UNITS;
  const decor: LobbyDecor = {
    floorX: local(FLOOR_TILE.x, LOBBY_BASE.x) + TILE_UNITS / 2,
    floorZ: local(FLOOR_TILE.y, LOBBY_BASE.y) + TILE_UNITS / 2,
    top: black,
    horizon: black,
    disc: { radius: FLOOR_RADIUS * TILE_UNITS, shade: { centre: SHADE_CENTRE, black: pool + SHADE_BEYOND_POOL * TILE_UNITS } },
    lights: m
      ? [{
          x: local(m.spawn.tile.x, LOBBY_BASE.x) + (m.spawn.size * TILE_UNITS) / 2,
          z: local(m.spawn.tile.y, LOBBY_BASE.y) + (m.spawn.size * TILE_UNITS) / 2,
          radius: pool,
          height: LIGHT_HEIGHT * TILE_UNITS,
          color: LIGHT_COLOR,
        }]
      : [],
    embers: 0,
  };
  return { regions: LOBBY_REGIONS, planes: [0], baseX: LOBBY_BASE.x, baseY: LOBBY_BASE.y, terrainPaint: null, lobby: decor };
}

/**
 * A lobby loc (EncounterInfo.lobbyLocId) over its npc: shape 10, rotation 0 (faces south, like the npc), its
 * footprint centred on the npc's.
 */
export function lobbyLoc(spawn: NpcSpawn, id: number, def: Pick<LocDef, 'sizeX' | 'sizeY'>): DynamicLoc {
  const cx = spawn.tile.x + spawn.size / 2, cy = spawn.tile.y + spawn.size / 2;
  return { id, tile: { x: Math.round(cx - def.sizeX / 2), y: Math.round(cy - def.sizeY / 2), plane: spawn.tile.plane }, shape: 10, rotation: 0 };
}

/** Where the engine's player stands: the floor's south edge (the showcase never draws the player). */
export const LOBBY_START: Tile = { x: FLOOR_TILE.x, y: FLOOR_TILE.y - FLOOR_RADIUS + 2, plane: 0 };

/** An encounter with no controllers: the boss idles facing south. Npc index 0 is the boss; null = an empty floor. */
export function showcaseEncounter(m: ShowcaseModel | null): Encounter {
  return {
    info: { id: 'lobby', name: 'Boss select', subtitle: '', wikiUrl: '', tags: [], lobbyNpcId: -1, options: [], presets: [], practice: [] },
    regions: () => [...LOBBY_REGIONS],
    assets: () => ({ npcs: m ? [m.spawn.npcId] : [], regions: [] }),
    create(ctx) {
      ctx.placePlayer(LOBBY_START);
      if (m) {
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
