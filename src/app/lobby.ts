// The boss select screen's showcase (docs/ux.md 2): one boss at a time standing in a dark space - a backdrop
// with a soft haze behind it, a pool of light inside a faint turning sigil under it and motes rising round it,
// in its group's tint (the renderer's fx stage, LobbyDecor) - and the same stage framed on each boss for the
// dock's portraits. There is no floor. The boss is its npc def as in the fight (size, and the renderer's def
// scale): the showcase never scales a model, the camera is fitted to its posed bounding cylinder instead
// (showcaseFit), which looks the same from every yaw, so the framing holds still while the boss turns.

import {
  INVENTORY_SIZE, REGION_SIZE, TILE_UNITS, regionIdOf,
  type DynamicLoc, type Encounter, type EncounterInfo, type Loadout, type LocDef, type NpcCombat,
  type NpcDef, type NpcSpawn, type Tile,
} from '../shared';
import type { LobbyDecor, SimSceneSpec } from '../render';
import { sigilRadius } from '../render/fx';
import { OrbitCamera, SCALE_REFERENCE_HEIGHT, toView, zoomFov } from '../render/camera';

/** SW tile of the showcase's square: off the game map, so no cache region exists there. */
export const LOBBY_BASE = { x: 6400, y: 6400 } as const;
/** Region id of that square. */
export const LOBBY_REGIONS: readonly number[] = [regionIdOf(LOBBY_BASE.x, LOBBY_BASE.y)];
/** The stage's centre tile (the boss's footprint centres on this tile's middle). */
export const FLOOR_TILE = { x: LOBBY_BASE.x + REGION_SIZE / 2, y: LOBBY_BASE.y + REGION_SIZE / 2 } as const;
/** Stage centre in world tiles (the centre of FLOOR_TILE). */
export const FLOOR_CENTRE = { x: FLOOR_TILE.x + 0.5, y: FLOOR_TILE.y + 0.5 } as const;

/** An rgb colour, 0..1. */
export type Rgb = readonly [number, number, number];

/** A group of the boss select dock: its name, its bosses in dock order, and the stage's tint for them (muted). */
export interface LobbyGroup {
  readonly name: string;
  readonly ids: readonly string[];
  readonly tint: Rgb;
}
/** The dock's groups, in order: the single source of grouping. An encounter in no group goes in MORE, last. */
export const LOBBY_GROUPS: readonly LobbyGroup[] = [
  { name: 'Theatre of Blood', ids: ['xarpus', 'verzik'], tint: [0.66, 0.24, 0.22] },
  { name: 'Chambers of Xeric', ids: ['olm'], tint: [0.36, 0.56, 0.36] },
  { name: 'Tombs of Amascut', ids: ['wardens', 'zebak'], tint: [0.72, 0.58, 0.32] },
  { name: 'The Fractured Archive', ids: ['ezekiel', 'ocellus', 'archive-guardian'], tint: [0.42, 0.44, 0.72] },
  { name: 'Desert Treasure II', ids: ['whisperer', 'vardorvis', 'duke', 'leviathan'], tint: [0.56, 0.36, 0.66] },
  { name: 'Inferno and Fight Caves', ids: ['jad', 'zuk'], tint: [0.8, 0.42, 0.2] },
  { name: 'Fortis Colosseum', ids: ['colosseum', 'sol'], tint: [0.74, 0.52, 0.3] },
  { name: 'Slayer bosses', ids: ['araxxor', 'hydra'], tint: [0.3, 0.58, 0.56] },
  {
    name: 'Bosses',
    ids: ['zulrah', 'vorkath', 'graardor', 'phosani', 'hunllef', 'yama', 'doom', 'scurrius', 'maggot-king', 'mad-angel', 'sandbox'],
    tint: [0.68, 0.58, 0.44],
  },
];
/** Name and tint of the group holding encounters in no group. */
export const MORE = 'More bosses';
export const MORE_TINT: Rgb = [0.68, 0.58, 0.44];
/** Every grouped encounter, in dock order. */
export const LOBBY_ORDER: readonly string[] = LOBBY_GROUPS.flatMap((g) => g.ids);

/**
 * Showcase camera (JAU14): the yaw a boss is first seen from and every portrait is drawn from (a 3/4 view of a boss
 * facing south), and the pitch (low, inside the vanilla limits; dragging turns the yaw only). Our choice.
 */
export const SHOWCASE = { yaw: 2048, pitch: 1408 } as const;
/** Share of the stage's limiting dimension the boss's bounding cylinder fills (the other one fills less). */
export const SHOWCASE_FILL = 0.8;
/** The same for a dock portrait (the square card). */
export const PORTRAIT_FILL = 0.85;
/** Zoom range the showcase camera may use (the expanded inner limit; the vanilla outer one). */
export const SHOWCASE_ZOOM = { min: 128, max: 1400 } as const;
/** Motes rising round the hero (portraits have none). Own value: sparse. */
export const MOTES = 26;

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
 * A posed boss's bounding cylinder about its vertical axis through the footprint centre (render standingExtent):
 * radius to the farthest drawn vertex and top above the feet, units.
 */
export interface LobbyExtent {
  readonly radius: number;
  readonly top: number;
}

/** The cylinder round a footprint `size` tiles wide and as tall: the fallback when the model is not measured. */
export const footprintExtent = (size: number): LobbyExtent => ({ radius: size * 64 * Math.SQRT2, top: size * TILE_UNITS });

/** One selectable boss: its encounter, dock group and tint, the npc stood on the stage and its posed extent. */
export interface ShowcaseModel {
  readonly info: EncounterInfo;
  readonly group: string;
  readonly tint: Rgb;
  readonly spawn: NpcSpawn;
  readonly extent: LobbyExtent;
}

/** The dock's groups for these encounters: LOBBY_GROUPS order, empty groups dropped, ungrouped ones in MORE. */
export function selectGroups<T extends { readonly id: string }>(infos: readonly T[]): { name: string; tint: Rgb; items: T[] }[] {
  const byId = new Map(infos.map((i) => [i.id, i]));
  const out = LOBBY_GROUPS.map((g) => ({ name: g.name, tint: g.tint, items: g.ids.flatMap((id) => byId.get(id) ?? []) })).filter((g) => g.items.length);
  const extra = infos.filter((i) => !LOBBY_ORDER.includes(i.id));
  if (extra.length) out.push({ name: MORE, tint: MORE_TINT, items: extra });
  return out;
}

/**
 * One model per encounter, in dock order: its lobbyNpcId at the def's size and stand seq, the footprint centred on
 * the stage, facing south (orientation 0); `extent` is the posed model and any lobby loc over it (render
 * standingExtent; left out, the footprint's cylinder). Missing defs fall back to size 1.
 */
export function showcaseModels(
  infos: readonly EncounterInfo[], npc: (id: number) => NpcDef | undefined,
  extent?: (info: EncounterInfo, spawn: NpcSpawn) => LobbyExtent | undefined,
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
    return { info, group: g.name, tint: g.tint, spawn, extent: extent?.(info, spawn) ?? footprintExtent(size) };
  }));
}

/** The boss's footprint centre in world tiles: the camera's focus and the cylinder's axis. */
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

/** Points per circle when projecting the cylinder (its polygon is widened to circumscribe the circle). */
export const CYLINDER_SEGMENTS = 96;

/**
 * The cylinder's bottom and top circles projected at a pitch, the focus the renderer's (50 units above the feet,
 * on the axis), per unit of screen scale. The camera orbits that axis, so this is the same at every yaw; zoom
 * only scales it (the eye stays ORBIT_DISTANCE from the focus whatever the zoom).
 */
export function showcaseBounds(e: LobbyExtent, pitch: number): ScaledBounds {
  const cam = new OrbitCamera();
  cam.yaw = 0;
  cam.pitch = pitch;
  cam.setFocus({ x: 0, y: -50, z: 0 });
  const v = cam.view(1, 1);
  const t = new Float64Array(3);
  const r = e.radius / Math.cos(Math.PI / CYLINDER_SEGMENTS);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < CYLINDER_SEGMENTS; i++) {
    const a = (i / CYLINDER_SEGMENTS) * 2 * Math.PI, x = Math.cos(a) * r, z = Math.sin(a) * r;
    for (const y of [0, -e.top]) {
      toView(v, x, y, z, t);
      const px = t[0]! / t[2]!, py = t[1]! / t[2]!;
      x0 = Math.min(x0, px), y0 = Math.min(y0, py), x1 = Math.max(x1, px), y1 = Math.max(y1, py);
    }
  }
  return { x0, y0, x1, y1 };
}

/** Screen scale (CSS px per view unit at unit depth) of a zoom at a viewport height, as OrbitCamera.view. */
export const zoomScale = (zoom: number, h: number): number => (zoomFov(zoom) * h) / SCALE_REFERENCE_HEIGHT;

/** Screen box (no lens shift) of the cylinder at a viewport (CSS px), pitch and zoom; any yaw. */
export function showcaseBox(e: LobbyExtent, w: number, h: number, pitch: number, zoom: number): Rect {
  const b = showcaseBounds(e, pitch), k = zoomScale(zoom, h);
  return { x: w / 2 + b.x0 * k, y: h / 2 + b.y0 * k, w: (b.x1 - b.x0) * k, h: (b.y1 - b.y0) * k };
}

/**
 * Largest zoom in SHOWCASE_ZOOM at which the cylinder, seen at the SHOWCASE pitch, fills at most `fill` of the
 * stage both ways: the limiting dimension lands at `fill` (to a zoom step) unless the zoom range ends first.
 */
export function showcaseFit(e: LobbyExtent, h: number, stage: Rect, fill = SHOWCASE_FILL): number {
  const b = showcaseBounds(e, SHOWCASE.pitch);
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

const local = (world: number, base: number): number => (world - base) * TILE_UNITS;

/**
 * The showcase scene: no map (the renderer's flat empty grid) and the boss's stage - the sigil just outside its
 * cylinder, the pool inside it, `motes` motes rising to a little over its top, in its group's tint.
 */
export function showcaseScene(m: ShowcaseModel | null, motes = MOTES): SimSceneSpec {
  const size = m?.spawn.size ?? 1;
  const e = m?.extent ?? footprintExtent(size);
  const decor: LobbyDecor = {
    x: local(m ? m.spawn.tile.x : FLOOR_TILE.x, LOBBY_BASE.x) + (size * TILE_UNITS) / 2,
    z: local(m ? m.spawn.tile.y : FLOOR_TILE.y, LOBBY_BASE.y) + (size * TILE_UNITS) / 2,
    radius: sigilRadius(e.radius),
    top: e.top,
    tint: m?.tint ?? MORE_TINT,
    motes,
  };
  return { regions: [], planes: [0], baseX: LOBBY_BASE.x, baseY: LOBBY_BASE.y, terrainPaint: null, size: REGION_SIZE, lobby: decor };
}

/**
 * A lobby loc (EncounterInfo.lobbyLocId) over its npc: shape 10, rotation 0 (faces south, like the npc), its
 * footprint centred on the npc's.
 */
export function lobbyLoc(spawn: NpcSpawn, id: number, def: Pick<LocDef, 'sizeX' | 'sizeY'>): DynamicLoc {
  const cx = spawn.tile.x + spawn.size / 2, cy = spawn.tile.y + spawn.size / 2;
  return { id, tile: { x: Math.round(cx - def.sizeX / 2), y: Math.round(cy - def.sizeY / 2), plane: spawn.tile.plane }, shape: 10, rotation: 0 };
}

/** How far the lobby loc's centre sits from its npc's (units, x east, z north): rounding to whole tiles. */
export function lobbyLocOffset(spawn: NpcSpawn, def: Pick<LocDef, 'sizeX' | 'sizeY'>): { x: number; z: number } {
  const l = lobbyLoc(spawn, 0, def);
  return {
    x: (l.tile.x + def.sizeX / 2 - (spawn.tile.x + spawn.size / 2)) * TILE_UNITS,
    z: (l.tile.y + def.sizeY / 2 - (spawn.tile.y + spawn.size / 2)) * TILE_UNITS,
  };
}

/** Where the engine's player stands: south of the boss, never drawn. */
export const LOBBY_START: Tile = { x: FLOOR_TILE.x, y: FLOOR_TILE.y - 12, plane: 0 };

/** An encounter with no controllers: the boss idles facing south. Npc index 0 is the boss; null = an empty stage. */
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
