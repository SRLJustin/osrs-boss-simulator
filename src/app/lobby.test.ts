import { describe, expect, it } from 'vitest';
import { Collision, angleTo, regionIdOf, tileIndex, type EncounterInfo, type NpcDef } from '../shared';
import { buildCollision } from '../engine';
import { jadEncounter } from '../content/jad';
import { LOBBY_FLOOR } from '../ui/hud/minimap';
import { PITCH_MAX, PITCH_MIN, ZOOM_MAX, ZOOM_MIN, projectPoint } from '../render/camera';
import { ENCOUNTERS } from '../content';
import {
  BLOCK_GAP, BOSS_INSET, FAR_GAP, FAR_SKIP, LOBBY_FAR, FLOOR_CENTRE, FLOOR_OVERLAY, FLOOR_RADIUS, FLOOR_TILE, GAP, LOBBY_BASE, LOBBY_CAMERA,
  LOBBY_GROUPS, LOBBY_ORDER, LOBBY_REGIONS, LOBBY_START, LOBBY_VIEWS, NEAR, ROW_GAP, depthOf, freeView,
  lobbyCollision, lobbyEncounter, lobbyLayout, lobbyLoc, lobbyLook, lobbyScene, lobbySquares, startView,
  type LobbyExtent, type LobbyLook, type LobbyModel,
} from './lobby';

const info = (id: string, npc: number): EncounterInfo => ({ ...jadEncounter.info, id, lobbyNpcId: npc });
const def = (size: number): NpcDef => ({ size, standSeq: 100 + size, walkSeq: -1, name: `n${size}`, combatLevel: 1 }) as unknown as NpcDef;
/** Four of today's bosses with their lobby npcs' cache sizes. */
const FOUR = [info('zuk', 1), info('jad', 2), info('ocellus', 3), info('sol', 4)];
const SIZES: Record<number, number> = { 1: 7, 2: 5, 3: 3, 4: 5 };
/**
 * Every registered boss's lobby npc size (cache, each boss's data.ts): Zuk 7, Jad 5, Ocellus 3, Sol 5, Xarpus 5,
 * Verzik P3 7, Olm head 5, Duke 7, Leviathan 7, Whisperer 3, Vardorvis 2, Yama 5. A new boss fails the registry
 * test until its size is listed.
 */
const SIZE: Record<number, number> = {
  7706: 7, 3127: 5, 16674: 3, 12821: 5, 8340: 5, 8374: 7, 7554: 5, 12191: 7, 12214: 7, 12204: 3, 12223: 2, 14176: 5, 11762: 5,
  16652: 3, 16659: 5, 12812: 3, 9416: 5, 9036: 5, 2042: 5, 8615: 6, 13668: 7, 2215: 4, 7222: 3, 14707: 5, 15742: 5, 16305: 3, 2668: 1,
  11730: 9, 8061: 7,
};
/**
 * The same npcs posed (render standingExtent over cache 2746: every frame of the stand seq, drawn faces only, at
 * the def's widthScale / heightScale; the Olm with its head loc 29881 on its anim): farthest vertex along x or z
 * and top, units. The Duke's ice sheet and the Olm's 5x8 loc reach past their footprints; the Whisperer's stand
 * pose folds its tentacles in.
 */
const EXTENT: Record<number, LobbyExtent> = {
  7706: { reach: 420, top: 595 }, 3127: { reach: 309, top: 530 }, 16674: { reach: 189, top: 325 }, 12821: { reach: 427, top: 787 },
  8340: { reach: 332, top: 607 }, 8374: { reach: 402, top: 556 }, 7554: { reach: 512, top: 705 }, 12191: { reach: 457, top: 928 },
  12214: { reach: 451, top: 531 }, 12204: { reach: 201, top: 495 }, 12223: { reach: 129, top: 237 }, 14176: { reach: 474, top: 720 },
  11762: { reach: 228, top: 523 }, 16652: { reach: 191, top: 287 }, 16659: { reach: 247, top: 752 }, 12812: { reach: 171, top: 496 },
  9416: { reach: 332, top: 725 }, 9036: { reach: 437, top: 339 }, 2042: { reach: 388, top: 513 }, 8615: { reach: 356, top: 544 },
  13668: { reach: 385, top: 375 }, 2215: { reach: 212, top: 458 }, 7222: { reach: 244, top: 331 }, 14707: { reach: 261, top: 293 },
  15742: { reach: 340, top: 425 }, 16305: { reach: 123, top: 446 }, 2668: { reach: 64, top: 212 },
  11730: { reach: 578, top: 453 }, 8061: { reach: 584, top: 439 },
};
const registered = (): LobbyModel[] => lobbyLayout(ENCOUNTERS.map((e) => e.info), (id) => def(SIZE[id]!), (i) => EXTENT[i.lobbyNpcId]);
const lookOf = (m: LobbyModel, extent?: LobbyExtent): LobbyLook => lobbyLook(m.spawn.size, extent);
/** A boss's room: `look.span` tiles square, the footprint centred in it as lobbyLayout places it. */
const roomOf = (m: LobbyModel, look: LobbyLook) => {
  const off = Math.floor((look.span - look.size) / 2);
  return { x: m.spawn.tile.x - off, y: m.spawn.tile.y - off, size: look.span };
};

const fromCentre = (x: number, y: number): number => Math.hypot(x - FLOOR_CENTRE.x, y - FLOOR_CENTRE.y);
type Foot = { tile: { x: number; y: number }; size: number };
const corners = (s: Foot): [number, number][] =>
  [[s.tile.x, s.tile.y], [s.tile.x + s.size, s.tile.y], [s.tile.x, s.tile.y + s.size], [s.tile.x + s.size, s.tile.y + s.size]];
/** Free tiles between two footprints (the larger of the x and y gaps; negative = overlapping). */
const freeBetween = (a: Foot, b: Foot): number =>
  Math.max(b.tile.x - (a.tile.x + a.size), a.tile.x - (b.tile.x + b.size), b.tile.y - (a.tile.y + a.size), a.tile.y - (b.tile.y + b.size));
/** Free tiles between the spawn tile and a footprint. */
const fromSpawn = (s: Foot): number => freeBetween(s, { tile: LOBBY_START, size: 1 });
const site = () => buildCollision(lobbySquares(), () => undefined);
/** Every tile of the lobby squares. */
const SIDE = 128;

/** Screen point of a footprint's centre at a height (units) from the start camera at w x h. */
const screenAt = (w: number, h: number, s: Foot, height: number) => {
  const p = projectPoint(startView(w, h), (s.tile.x - LOBBY_BASE.x) * 128 + s.size * 64, -height, (s.tile.y - LOBBY_BASE.y) * 128 + s.size * 64);
  expect(p, `in front of the camera at ${w}x${h}`).toBeTruthy();
  return p!;
};

/**
 * The checks every layout passes (`looks` = each model's look, as lobbyLayout got it): on the floor, north of the
 * spawn, rooms GAP apart, the nearest NEAR from the spawn; from the start camera at 1280x720 and 1920x1080 each
 * boss's feet and top (its footprint's centre, on the ground and at its posed height) are clear of the HUD.
 */
function checkLayout(models: readonly LobbyModel[], looks: readonly LobbyLook[], what: string): void {
  for (const m of models) {
    const s = m.spawn;
    // Footprint and spotlight pool on the floor.
    for (const [x, y] of corners(s)) expect(fromCentre(x, y), `${what}: ${m.info.id} on the floor`).toBeLessThanOrEqual(FLOOR_RADIUS - BOSS_INSET);
    // In front of the spawn (none level with or behind the player, so none behind the camera).
    expect(s.tile.y + s.size / 2, `${what}: ${m.info.id} north`).toBeGreaterThan(LOBBY_START.y + 0.5);
    expect(fromSpawn(s), `${what}: ${m.info.id} off the spawn`).toBeGreaterThanOrEqual(NEAR);
    expect(s.orientation).toBe(angleTo(s.tile.x * 128 + s.size * 64, s.tile.y * 128 + s.size * 64, LOBBY_START.x * 128 + 64, LOBBY_START.y * 128 + 64));
  }
  for (let i = 0; i < models.length; i++) {
    for (let j = i + 1; j < models.length; j++) {
      const ra = roomOf(models[i]!, looks[i]!), rb = roomOf(models[j]!, looks[j]!);
      expect(freeBetween({ tile: ra, size: ra.size }, { tile: rb, size: rb.size }), `${what}: ${models[i]!.info.id} / ${models[j]!.info.id}`).toBeGreaterThanOrEqual(GAP);
    }
  }
  // Close: the nearest boss is a few tiles from the spawn.
  expect(Math.min(...models.map((m) => fromSpawn(m.spawn))), `${what}: nearest`).toBeLessThanOrEqual(NEAR + 2);
  for (const [w, h] of LOBBY_VIEWS) {
    const ok = freeView(w, h);
    models.forEach((m, i) => {
      for (const height of [0, looks[i]!.height]) {
        const p = screenAt(w, h, m.spawn, height);
        expect(ok(p.x, p.y), `${what}: ${m.info.id} in view at ${w}x${h} (height ${height}): ${JSON.stringify(p)}`).toBe(true);
      }
    });
  }
}

describe('lobby floor', () => {
  it('is four code-built map squares off the game map, centred where they meet, the player spawning south of it', () => {
    expect(LOBBY_BASE).toEqual({ x: 6400, y: 6400 });
    expect(LOBBY_REGIONS).toEqual([[6400, 6400], [6464, 6400], [6400, 6464], [6464, 6464]].map(([x, y]) => regionIdOf(x!, y!)));
    expect(LOBBY_REGIONS).toContain(regionIdOf(LOBBY_START.x, LOBBY_START.y));
    expect(FLOOR_TILE).toEqual({ x: 6464, y: 6464 });
    expect(FLOOR_CENTRE).toEqual({ x: FLOOR_TILE.x + 0.5, y: FLOOR_TILE.y + 0.5 });
    expect(LOBBY_START.plane).toBe(0);
    // East of the centre (the grid shows left of the player, clear of the minimap and side panel).
    expect(LOBBY_START.x).toBeGreaterThanOrEqual(FLOOR_TILE.x);
    expect(LOBBY_START.y).toBeLessThan(FLOOR_TILE.y);
    // The disc fits the squares (they end 63.5 tiles east and north of the centre).
    expect(FLOOR_RADIUS).toBeLessThanOrEqual(63.5);
    // The minimap's copy of the disc.
    expect(LOBBY_FLOOR).toEqual({ x: FLOOR_TILE.x, y: FLOOR_TILE.y, radius: FLOOR_RADIUS });
    const spec = lobbyScene([]);
    expect(spec.regions).toEqual(LOBBY_REGIONS);
    expect(spec.baseX).toBe(LOBBY_BASE.x);
    expect(spec.baseY).toBe(LOBBY_BASE.y);
    // Nothing to fetch for the floor: the square is served from the manifest's squares.
    expect(lobbyEncounter([]).assets({})).toEqual({ npcs: [], regions: [] });
  });

  it('paves every tile reaching into the disc with the floor overlay, nothing beyond, on flat ground', () => {
    const squares = lobbySquares();
    expect(squares.map((sq) => sq.regionId)).toEqual(LOBBY_REGIONS);
    let paved = 0;
    for (const sq of squares) {
      expect(sq.locs).toEqual([]);
      expect([sq.baseX, sq.baseY]).toEqual([(sq.regionId >> 8) * 64, (sq.regionId & 255) * 64]);
      for (let lx = 0; lx < 64; lx++) {
        for (let ly = 0; ly < 64; ly++) {
          const x = sq.baseX + lx, y = sq.baseY + ly, i = tileIndex(0, lx, ly);
          const near = fromCentre(Math.max(x, Math.min(FLOOR_CENTRE.x, x + 1)), Math.max(y, Math.min(FLOOR_CENTRE.y, y + 1)));
          const far = Math.max(...corners({ tile: { x, y }, size: 1 }).map(([cx, cy]) => fromCentre(cx, cy)));
          if (far <= FLOOR_RADIUS) expect(sq.overlays[i]).toBe(FLOOR_OVERLAY + 1);
          if (near >= FLOOR_RADIUS) expect(sq.overlays[i]).toBe(0);
          if (sq.overlays[i]) paved++;
          expect(sq.heights[i]).toBe(0);
          expect(sq.underlays[i]).toBe(0);
        }
      }
    }
    // About the disc's area.
    expect(paved).toBeGreaterThan(Math.PI * FLOOR_RADIUS ** 2);
    expect(paved).toBeLessThan(Math.PI * (FLOOR_RADIUS + 1.5) ** 2);
  });

  it('blocks walking off the disc: only tiles with their centre well inside the edge are walkable', () => {
    const map = site();
    expect(map.flags(LOBBY_START.x, LOBBY_START.y, 0)).toBe(0);
    for (let x = LOBBY_BASE.x; x < LOBBY_BASE.x + SIDE; x++) {
      for (let y = LOBBY_BASE.y; y < LOBBY_BASE.y + SIDE; y++) {
        const d = fromCentre(x + 0.5, y + 0.5);
        if (d <= FLOOR_RADIUS - 1) expect(map.flags(x, y, 0)).toBe(0);
        if (d > FLOOR_RADIUS - 0.5) expect(map.flags(x, y, 0)).not.toBe(0);
      }
    }
    // Straight out east from the centre: FLOOR_RADIUS - 1 tiles is the last walkable one.
    expect(map.flags(FLOOR_TILE.x + FLOOR_RADIUS - 1, FLOOR_TILE.y, 0)).toBe(0);
    expect(map.flags(FLOOR_TILE.x + FLOOR_RADIUS, FLOOR_TILE.y, 0)).not.toBe(0);
  });
});

describe('lobbyLayout', () => {
  it('stands the lobby npc of one encounter NEAR free tiles off the spawn, facing it', () => {
    const models = lobbyLayout([jadEncounter.info], () => def(5));
    expect(models).toHaveLength(1);
    const m = models[0]!;
    expect(m.spawn.npcId).toBe(jadEncounter.info.lobbyNpcId);
    expect(m.spawn.boss).toBe(false);
    expect(m.spawn.standSeq).toBe(105);
    expect(fromSpawn(m.spawn)).toBe(NEAR);
    checkLayout(models, [lobbyLook(5)], 'one');
  });

  it('lays out any part of the registered set, and an ungrouped boss at the east end of the front row', () => {
    const SPANS: Record<string, number> = { olm: 5, verzik: 7, xarpus: 5, ocellus: 3, duke: 7, leviathan: 7, whisperer: 3, vardorvis: 2, zuk: 7, yama: 5, jad: 5, sol: 5,
      zulrah: 5, hydra: 6, hunllef: 5, 'archive-guardian': 5, araxxor: 7, phosani: 5, 'maggot-king': 5, graardor: 4, ezekiel: 3, colosseum: 3,
      sandbox: 1, 'mad-angel': 3, scurrius: 3, doom: 5, zebak: 9, vorkath: 7 };
    for (let n = 1; n <= LOBBY_GROUPS.flat(2).length; n++) {
      const ids = LOBBY_ORDER.slice(0, n);
      const models = lobbyLayout(ids.map((id, i) => info(id, 1000 + i)), (id) => def(SPANS[ids[id - 1000]!]!));
      checkLayout(models, models.map((m) => lookOf(m)), `${n} bosses`);
    }
    const ids = ['jad', 'sol', 'other'];
    const models = lobbyLayout(ids.map((id, i) => info(id, 1000 + i)), () => def(5));
    checkLayout(models, models.map((m) => lookOf(m)), 'ungrouped');
    expect(models.map((m) => m.info.id)).toEqual(ids);
    const [jad, sol, other] = models.map((m) => m.spawn);
    expect(other!.tile.x).toBeGreaterThan(sol!.tile.x);
    expect(depthOf({ ...other!.tile, size: 5 })).toBe(depthOf({ ...jad!.tile, size: 5 }));
  });

  it('draws each registered boss as its lobby npc at the def size, and the renderer scales every npc by its def alone', () => {
    const models = registered();
    for (const m of models) {
      expect(m.spawn.npcId).toBe(m.info.lobbyNpcId);
      expect(m.spawn.size, m.info.id).toBe(SIZE[m.info.lobbyNpcId]);
    }
    // The lobby has no scale of its own: the renderer draws every npc (lobby and fight alike) at its def's
    // widthScale / heightScale (cache ops 97 / 98); the lobby reads posed extents only to space the models.
    const src = import.meta.glob<string>(['../render/renderer.ts', './lobby.ts'], { query: '?raw', import: 'default', eager: true });
    expect(src['../render/renderer.ts']).toContain('scaleXZ: def?.widthScale ?? 128, scaleY: def?.heightScale ?? 128');
    expect(src['./lobby.ts']).not.toMatch(/scaleXZ|scaleY|heightScale/);
  });

  it('stands the registered bosses in three 2x2 blocks (raids, DT2, the rest) and two far rows behind them', () => {
    for (const e of ENCOUNTERS) {
      expect(SIZE[e.info.lobbyNpcId], `${e.info.id} lobby npc ${e.info.lobbyNpcId} size`).toBeDefined();
      expect(EXTENT[e.info.lobbyNpcId], `${e.info.id} lobby npc posed extent`).toBeDefined();
      expect(LOBBY_ORDER, `${e.info.id} has a lobby place`).toContain(e.info.id);
    }
    expect(LOBBY_GROUPS).toEqual([
      [['olm', 'verzik'], ['wardens', 'xarpus', 'ocellus']],
      [['duke', 'leviathan'], ['whisperer', 'vardorvis']],
      [['zuk', 'yama'], ['jad', 'sol']],
    ]);
    // The far rows: behind the blocks' back row, FAR_GAP apart in depth, west to east with equal gaps (a null
    // keeps FAR_SKIP tiles empty, behind the Duke's ice sheet).
    expect(LOBBY_FAR).toEqual([
      ['graardor', 'zulrah', 'hydra', null, 'araxxor', 'phosani', 'hunllef', 'archive-guardian'],
      ['vorkath', 'zebak', 'scurrius', null, 'maggot-king', 'mad-angel', 'doom', 'ezekiel', 'colosseum', 'sandbox'],
    ]);
    const models = registered();
    expect(models.map((m) => m.info.id)).toEqual(LOBBY_ORDER.filter((id) => ENCOUNTERS.some((e) => e.info.id === id)));
    const farRoom = (id: string) => {
      const i = models.findIndex((m) => m.info.id === id);
      return roomOf(models[i]!, lookOf(models[i]!, EXTENT[models[i]!.spawn.npcId]));
    };
    let behind = Math.max(...LOBBY_GROUPS.map((g) => g[0]!).flat().map((id) => farRoom(id).y + farRoom(id).size));
    for (const cells of LOBBY_FAR) {
      const row = cells.filter((id) => id !== null);
      expect(Math.min(...row.map((id) => farRoom(id).y)) - behind, `${row} behind the row before`).toBeGreaterThanOrEqual(FAR_GAP);
      behind = Math.max(...row.map((id) => farRoom(id).y + farRoom(id).size));
      // Free tiles from each boss to the next, less the skipped cells between them: one gap per step.
      const gaps = row.slice(1).map((id, k) => {
        const skips = cells.indexOf(id) - cells.indexOf(row[k]!) - 1;
        return (farRoom(id).x - (farRoom(row[k]!).x + farRoom(row[k]!).size) - FAR_SKIP * skips) / (skips + 1);
      });
      expect(new Set(gaps).size, `${row} evenly spread: ${gaps}`).toBe(1);
      expect(gaps[0], `${row} gaps`).toBeGreaterThanOrEqual(GAP);
    }
    const looks = models.map((m) => lookOf(m, EXTENT[m.spawn.npcId]));
    checkLayout(models, looks, 'registered');
    const at = (id: string) => {
      const i = models.findIndex((m) => m.info.id === id);
      return { room: roomOf(models[i]!, looks[i]!), spawn: models[i]!.spawn, height: looks[i]!.height };
    };
    const rows = [0, 1].map((r) => LOBBY_GROUPS.flatMap((g) => g[r]!));
    // One line per row (room centres within half a tile: rooms snap to whole tiles); the back row ROW_GAP behind.
    const line = (ids: readonly string[]) => ids.map((id) => depthOf(at(id).room));
    for (const ids of rows) expect(Math.max(...line(ids)) - Math.min(...line(ids)), `${ids} on one line`).toBeLessThanOrEqual(1);
    const frontNorth = Math.max(...rows[1]!.map((id) => at(id).room.y + at(id).room.size));
    for (const id of rows[0]!) expect(at(id).room.y - frontNorth, `${id} behind the front row`).toBeGreaterThanOrEqual(ROW_GAP);
    for (const [back, front] of LOBBY_GROUPS) {
      for (const pair of [back, front]) {
        // A pair: west to east, GAP apart.
        const [a, b] = pair.map((id) => at(id).room);
        expect(b!.x - (a!.x + a!.size), `${pair} next to each other`).toBe(GAP);
      }
    }
    // Blocks left to right, raids, DT2, the rest: BLOCK_GAP apart on the back row, apart on the front row too.
    for (let k = 0; k + 1 < LOBBY_GROUPS.length; k++) {
      for (const [r, gap] of [[0, BLOCK_GAP], [1, GAP]] as const) {
        const east = Math.max(...LOBBY_GROUPS[k]![r]!.map((id) => at(id).room.x + at(id).room.size));
        const west = Math.min(...LOBBY_GROUPS[k + 1]![r]!.map((id) => at(id).room.x));
        expect(west - east, `block ${k} before block ${k + 1}, row ${r}`).toBeGreaterThanOrEqual(gap);
      }
    }
    for (const [w, h] of LOBBY_VIEWS) {
      const px = h / 720;
      const mid = (ids: readonly string[]) => ids.map((id) => screenAt(w, h, at(id).spawn, 0).x).reduce((a, b) => a + b) / ids.length;
      for (const [back, front] of LOBBY_GROUPS) {
        // On screen each front pair stands in front of its back pair, and the back pair's tops stand above the front's.
        expect(Math.abs(mid(back) - mid(front)), `${front} in front of ${back} at ${w}x${h}`).toBeLessThanOrEqual(40 * px);
        const frontTop = Math.min(...front.map((id) => screenAt(w, h, at(id).spawn, at(id).height).y));
        for (const id of back) expect(screenAt(w, h, at(id).spawn, at(id).height).y, `${id} above the front at ${w}x${h}`).toBeLessThan(frontTop - 20 * px);
      }
      // No far boss stands behind the Duke's ice sheet (his room's width on screen).
      const duke = at('duke').room, v = startView(w, h);
      const edge = (x: number) => projectPoint(v, (x - LOBBY_BASE.x) * 128, 0, (duke.y + duke.size / 2 - LOBBY_BASE.y) * 128)!.x;
      for (const id of LOBBY_FAR.flat()) {
        if (id === null) continue;
        const x = screenAt(w, h, at(id).spawn, 0).x;
        expect(x < edge(duke.x) || x > edge(duke.x + duke.size), `${id} clear of the Duke at ${w}x${h}`).toBe(true);
      }
      // Blocks apart on screen: each block's feet all left of the next block's.
      for (let k = 0; k + 1 < LOBBY_GROUPS.length; k++) {
        const xs = (g: number) => LOBBY_GROUPS[g]!.flat().map((id) => screenAt(w, h, at(id).spawn, 0).x);
        expect(Math.max(...xs(k)), `block ${k} left of block ${k + 1} at ${w}x${h}`).toBeLessThan(Math.min(...xs(k + 1)));
      }
    }
    // The start camera is inside the vanilla limits, so it holds with the Camera plugin off.
    expect(LOBBY_CAMERA.zoom).toBeGreaterThanOrEqual(ZOOM_MIN);
    expect(LOBBY_CAMERA.zoom).toBeLessThanOrEqual(ZOOM_MAX);
    expect(LOBBY_CAMERA.pitch).toBeGreaterThanOrEqual(PITCH_MIN);
    expect(LOBBY_CAMERA.pitch).toBeLessThanOrEqual(PITCH_MAX);
  });

  it('sizes a room by the posed model: twice its reach in tiles, at least its footprint, and its top', () => {
    // 420 units out both ways = 840 units = 6.6 tiles -> 7.
    expect(lobbyLook(3, { reach: 420, top: 600.2 })).toEqual({ size: 3, span: 7, height: 601 });
    expect(lobbyLook(9, { reach: 420, top: 600 })).toEqual({ size: 9, span: 9, height: 600 });
    // No extent: a cube on the footprint.
    expect(lobbyLook(5)).toEqual({ size: 5, span: 5, height: 640 });
  });

  it('gives the Great Olm a room holding its whole head loc, turned to the spawn', () => {
    const olm = ENCOUNTERS.find((e) => e.info.id === 'olm')!.info;
    expect([olm.lobbyNpcId, olm.lobbyLocId]).toEqual([7554, 29881]);
    const m = registered().find((x) => x.info.id === 'olm')!;
    const room = roomOf(m, lookOf(m, EXTENT[7554]));
    // Loc 29881: sizeX 5, sizeY 8 (cache), centred on the head npc and turned to face the spawn.
    const loc = lobbyLoc(m.spawn, 29881, { sizeX: 5, sizeY: 8 });
    expect(loc).toMatchObject({ id: 29881, shape: 10 });
    const w = loc.rotation & 1 ? 8 : 5, d = loc.rotation & 1 ? 5 : 8;
    expect(Math.abs(loc.tile.x + w / 2 - (m.spawn.tile.x + 2.5))).toBeLessThanOrEqual(0.5);
    expect(Math.abs(loc.tile.y + d / 2 - (m.spawn.tile.y + 2.5))).toBeLessThanOrEqual(0.5);
    // Its room (8 tiles: the loc's 512-unit reach) holds the whole loc, so no other boss reaches into it.
    expect(room.size).toBe(8);
    expect(loc.tile.x).toBeGreaterThanOrEqual(room.x - 0.5);
    expect(loc.tile.y).toBeGreaterThanOrEqual(room.y - 0.5);
    expect(loc.tile.x + w).toBeLessThanOrEqual(room.x + room.size + 0.5);
    expect(loc.tile.y + d).toBeLessThanOrEqual(room.y + room.size + 0.5);
    for (const [x, y] of corners({ tile: loc.tile, size: Math.min(w, d) })) expect(fromCentre(x, y)).toBeLessThanOrEqual(FLOOR_RADIUS);
  });

  it('turns a lobby loc toward the spawn from each side: 0 faces south, 1 west, 2 north, 3 east', () => {
    const at = (dx: number, dy: number): number => lobbyLoc({ ...lobbyLayout([jadEncounter.info], () => def(5))[0]!.spawn, tile: { x: LOBBY_START.x + dx - 2, y: LOBBY_START.y + dy - 2, plane: 0 }, size: 5 }, 1, { sizeX: 5, sizeY: 8 }).rotation;
    expect([at(0, 10), at(10, 0), at(0, -10), at(-10, 0)]).toEqual([0, 1, 2, 3]);
  });
});

describe('lobbyCollision', () => {
  it('keeps the floor collision and blocks every boss footprint', () => {
    const floor = site();
    const models = lobbyLayout(FOUR, (id) => def(SIZES[id]!));
    const map = lobbyCollision(floor, models);
    expect(map.flags(LOBBY_START.x, LOBBY_START.y, 0)).toBe(0);
    expect(map.flags(FLOOR_TILE.x + FLOOR_RADIUS, FLOOR_TILE.y, 0)).not.toBe(0);
    for (const m of models) expect(map.flags(m.spawn.tile.x, m.spawn.tile.y, 0) & Collision.Object).not.toBe(0);
    // Floor flags are copied, not shared: the floor map has no boss footprints.
    const s = models[1]!.spawn;
    expect(floor.flags(s.tile.x, s.tile.y, 0)).toBe(0);
  });
});

describe('lobbyScene', () => {
  it('puts one light on each boss, a round floor mask at the disc edge, black all round', () => {
    const models = registered();
    const spec = lobbyScene(models);
    const d = spec.lobby!;
    expect(d.lights).toHaveLength(models.length);
    expect(d.embers).toBe(0);
    expect(d.top).toEqual([0, 0, 0]);
    expect(d.horizon).toEqual([0, 0, 0]);
    expect(d.floorX).toBe((FLOOR_TILE.x - LOBBY_BASE.x) * 128 + 64);
    expect(d.floorZ).toBe((FLOOR_TILE.y - LOBBY_BASE.y) * 128 + 64);
    expect(d.disc!.radius).toBe(FLOOR_RADIUS * 128);
    for (const [i, m] of models.entries()) {
      const l = d.lights[i]!;
      expect(l.x).toBe((m.spawn.tile.x - LOBBY_BASE.x) * 128 + m.spawn.size * 64);
      expect(l.z).toBe((m.spawn.tile.y - LOBBY_BASE.y) * 128 + m.spawn.size * 64);
      // The pool stays on the floor.
      expect(Math.hypot(l.x - d.floorX, l.z - d.floorZ) + l.radius).toBeLessThan(d.disc!.radius);
    }
  });

  it('spawns the models with no boss bar, the player at the start, and never turns them to the player', () => {
    const models = lobbyLayout([jadEncounter.info], () => def(5));
    const spawned: unknown[] = [];
    const placed: unknown[] = [];
    let faced = 0;
    const ctx = {
      placePlayer: (t: unknown) => void placed.push(t),
      spawnNpc: (s: unknown) => (spawned.push(s), {}),
      face: () => void faced++,
    };
    lobbyEncounter(models).create(ctx as never);
    expect(spawned).toEqual([models[0]!.spawn]);
    expect(placed).toEqual([LOBBY_START]);
    expect(faced).toBe(0);
  });
});
