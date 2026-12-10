import { describe, expect, it } from 'vitest';
import { Collision, angleTo, regionIdOf, tileIndex, type EncounterInfo, type NpcDef } from '../shared';
import { buildCollision } from '../engine';
import { jadEncounter } from '../content/jad';
import { LOBBY_FLOOR } from '../ui/hud/minimap';
import { PITCH_MAX, PITCH_MIN, ZOOM_MAX, ZOOM_MIN, projectPoint } from '../render/camera';
import { ENCOUNTERS } from '../content';
import {
  BOSS_INSET, FLOOR_CENTRE, FLOOR_OVERLAY, FLOOR_RADIUS, FLOOR_TILE, GAP, LOBBY_BASE, LOBBY_CAMERA,
  LOBBY_GROUPS, LOBBY_ORDER, LOBBY_REGIONS, LOBBY_START, LOBBY_VIEWS, NEAR, ROW_GAP, WEDGE_GAP, freeView,
  lobbyCollision, lobbyEncounter, lobbyLabels, lobbyLayout, lobbyLoc, lobbyLook, lobbyRing, lobbyScene, lobbySquares, startView,
  type LobbyExtent, type LobbyModel, type LobbyRing,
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
const ringOf = (models: readonly LobbyModel[]): LobbyRing => lobbyRing(models.map((m) => m.info.id), models.map((m) => m.look));
/** A boss's room: `look.span` tiles square, the footprint centred in it as lobbyLayout places it. */
const roomOf = (m: LobbyModel) => {
  const off = Math.floor((m.look.span - m.look.size) / 2);
  return { x: m.spawn.tile.x - off, y: m.spawn.tile.y - off, size: m.look.span };
};
/** Room centre in world tiles. */
const centreOf = (m: LobbyModel) => {
  const r = roomOf(m);
  return { x: r.x + r.size / 2, y: r.y + r.size / 2 };
};
/** The spawn tile's centre: the ring's centre. */
const SPAWN = { x: LOBBY_START.x + 0.5, y: LOBBY_START.y + 0.5 };
/** Free tiles between two snapped rooms taken as circles (diameter = span). */
const between = (a: LobbyModel, b: LobbyModel): number =>
  Math.hypot(centreOf(a).x - centreOf(b).x, centreOf(a).y - centreOf(b).y) - (a.look.span + b.look.span) / 2;
/** Bearing clockwise from north, in [0, 2 pi). */
const bearingOf = (x: number, y: number): number => (Math.atan2(x - SPAWN.x, y - SPAWN.y) + 2 * Math.PI) % (2 * Math.PI);
const norm = (a: number): number => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
/** Signed difference of two bearings, in (-pi, pi]. */
const turn = (a: number, b: number): number => {
  const d = norm(a - b);
  return d > Math.PI ? d - 2 * Math.PI : d;
};

const fromCentre = (x: number, y: number): number => Math.hypot(x - FLOOR_CENTRE.x, y - FLOOR_CENTRE.y);
type Foot = { tile: { x: number; y: number }; size: number };
const corners = (s: Foot): [number, number][] =>
  [[s.tile.x, s.tile.y], [s.tile.x + s.size, s.tile.y], [s.tile.x, s.tile.y + s.size], [s.tile.x + s.size, s.tile.y + s.size]];
const site = () => buildCollision(lobbySquares(), () => undefined);
/** Every tile of the lobby squares. */
const SIDE = 128;

/** Screen point of a footprint's centre at a height (units) from the start camera at w x h. */
const screenAt = (w: number, h: number, s: Foot, height: number) => {
  const p = projectPoint(startView(w, h), (s.tile.x - LOBBY_BASE.x) * 128 + s.size * 64, -height, (s.tile.y - LOBBY_BASE.y) * 128 + s.size * 64);
  expect(p, `in front of the camera at ${w}x${h}`).toBeTruthy();
  return p!;
};

/** Exact (unsnapped) room centres of a ring, by id, with the wedge index. */
function exactRooms(ring: LobbyRing): Map<string, { x: number; y: number; wedge: number }> {
  const out = new Map<string, { x: number; y: number; wedge: number }>();
  ring.wedges.forEach((w, k) => w.rows.forEach((row, r) => row.forEach((id, i) => {
    const b = w.bearings[r]![i]!;
    out.set(id, { x: SPAWN.x + w.radii[r]! * Math.sin(b), y: SPAWN.y + w.radii[r]! * Math.cos(b), wedge: k });
  })));
  return out;
}
/** Snapped groups stay at least this many free tiles apart. */
const SNAPPED_WEDGE_GAP = 2;
const EPS = 1e-9;

/**
 * The checks every layout passes: footprints on the floor, each boss facing the spawn; exact layout: rooms (as
 * circles) of a wedge at least GAP apart, neighbours in a row exactly GAP, rooms of two wedges at least WEDGE_GAP;
 * snapped: no two rooms overlap, groups at least SNAPPED_WEDGE_GAP apart, every room within half a tile of its
 * exact place.
 */
function checkRing(models: readonly LobbyModel[], what: string): LobbyRing {
  const ring = ringOf(models);
  const byId = new Map(models.map((m) => [m.info.id, m]));
  const exact = exactRooms(ring);
  for (const m of models) {
    const s = m.spawn;
    // Footprint and spotlight pool on the floor.
    for (const [x, y] of corners(s)) expect(fromCentre(x, y), `${what}: ${m.info.id} on the floor`).toBeLessThanOrEqual(FLOOR_RADIUS - BOSS_INSET);
    expect(s.orientation, `${what}: ${m.info.id} faces the spawn`)
      .toBe(angleTo(s.tile.x * 128 + s.size * 64, s.tile.y * 128 + s.size * 64, LOBBY_START.x * 128 + 64, LOBBY_START.y * 128 + 64));
    const c = centreOf(m), e = exact.get(m.info.id)!;
    expect(Math.max(Math.abs(c.x - e.x), Math.abs(c.y - e.y)), `${what}: ${m.info.id} on the ring`).toBeLessThanOrEqual(0.5);
  }
  for (let i = 0; i < models.length; i++) {
    for (let j = i + 1; j < models.length; j++) {
      const a = models[i]!, b = models[j]!, ea = exact.get(a.info.id)!, eb = exact.get(b.info.id)!;
      const free = Math.hypot(ea.x - eb.x, ea.y - eb.y) - (a.look.span + b.look.span) / 2;
      const pair = `${what}: ${a.info.id} / ${b.info.id}`;
      const same = ea.wedge === eb.wedge;
      expect(free, `${pair} exact`).toBeGreaterThanOrEqual((same ? GAP : WEDGE_GAP) - EPS);
      expect(between(a, b), `${pair} snapped`).toBeGreaterThanOrEqual(same ? 0 : SNAPPED_WEDGE_GAP);
    }
  }
  // Neighbours in a row: exactly GAP apart along the arc.
  for (const w of ring.wedges) {
    for (const row of w.rows) {
      for (let i = 1; i < row.length; i++) {
        const a = exact.get(row[i - 1]!)!, b = exact.get(row[i]!)!;
        const free = Math.hypot(a.x - b.x, a.y - b.y) - (byId.get(row[i - 1]!)!.look.span + byId.get(row[i]!)!.look.span) / 2;
        expect(free, `${what}: ${row[i - 1]} / ${row[i]} in a row`).toBeCloseTo(GAP, 9);
      }
    }
  }
  return ring;
}

/** Ids in the ring's first three wedges (the north ones). */
const north = (ring: LobbyRing): string[] => ring.wedges.slice(0, 3).flatMap((w) => w.rows.flat());

describe('lobby floor', () => {
  it('is four code-built map squares off the game map, centred where they meet, the player spawning on its centre', () => {
    expect(LOBBY_BASE).toEqual({ x: 6400, y: 6400 });
    expect(LOBBY_REGIONS).toEqual([[6400, 6400], [6464, 6400], [6400, 6464], [6464, 6464]].map(([x, y]) => regionIdOf(x!, y!)));
    expect(LOBBY_REGIONS).toContain(regionIdOf(LOBBY_START.x, LOBBY_START.y));
    expect(FLOOR_TILE).toEqual({ x: 6464, y: 6464 });
    expect(FLOOR_CENTRE).toEqual({ x: FLOOR_TILE.x + 0.5, y: FLOOR_TILE.y + 0.5 });
    expect(LOBBY_START).toEqual({ x: FLOOR_TILE.x, y: FLOOR_TILE.y, plane: 0 });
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
  it('stands the lobby npc of one encounter due north, its room NEAR tiles off the spawn, facing it', () => {
    const models = lobbyLayout([jadEncounter.info], () => def(5));
    expect(models).toHaveLength(1);
    const m = models[0]!;
    expect(m.spawn.npcId).toBe(jadEncounter.info.lobbyNpcId);
    expect(m.spawn.boss).toBe(false);
    expect(m.spawn.standSeq).toBe(105);
    const ring = checkRing(models, 'one');
    expect(ring.r0).toBe(NEAR);
    expect(ring.wedges[0]!.bearing).toBe(0);
    expect(ring.wedges[0]!.radii[0]! - m.look.span / 2).toBe(NEAR);
  });

  it('groups every registered encounter into the themed wedges', () => {
    for (const e of ENCOUNTERS) {
      expect(SIZE[e.info.lobbyNpcId], `${e.info.id} lobby npc ${e.info.lobbyNpcId} size`).toBeDefined();
      expect(EXTENT[e.info.lobbyNpcId], `${e.info.id} lobby npc posed extent`).toBeDefined();
      expect(LOBBY_ORDER, `${e.info.id} has a lobby group`).toContain(e.info.id);
    }
    expect(LOBBY_GROUPS).toEqual([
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
    ]);
    expect(LOBBY_ORDER).toEqual(LOBBY_GROUPS.flatMap((g) => g.rows.flat()));
    expect(new Set(LOBBY_ORDER).size).toBe(LOBBY_ORDER.length);
  });

  it('lays out any part of the registered set, and an ungrouped boss in a wedge of its own after the last', () => {
    const SPANS: Record<string, number> = { olm: 5, verzik: 7, xarpus: 5, ocellus: 3, duke: 7, leviathan: 7, whisperer: 3, vardorvis: 2, zuk: 7, yama: 5, jad: 5, sol: 5,
      zulrah: 5, hydra: 6, hunllef: 5, 'archive-guardian': 5, araxxor: 7, phosani: 5, 'maggot-king': 5, graardor: 4, ezekiel: 3, colosseum: 3,
      sandbox: 1, 'mad-angel': 3, scurrius: 3, doom: 5, zebak: 9, vorkath: 7 };
    for (let n = 1; n <= LOBBY_ORDER.length; n++) {
      const ids = LOBBY_ORDER.slice(0, n);
      checkRing(lobbyLayout(ids.map((id, i) => info(id, 1000 + i)), (id) => def(SPANS[ids[id - 1000]!]!)), `${n} bosses`);
    }
    const ids = ['jad', 'sol', 'other'];
    const models = lobbyLayout(ids.map((id, i) => info(id, 1000 + i)), () => def(5));
    const ring = checkRing(models, 'ungrouped');
    expect(models.map((m) => m.info.id)).toEqual(['sol', 'jad', 'other']);
    expect(ring.wedges.map((w) => w.rows)).toEqual([[['sol']], [['jad']], [['other']]]);
    expect(ring.wedges.map((w) => w.name)).toEqual(['Fortis Colosseum', 'Inferno and Fight Caves', 'More bosses']);
  });

  it('draws each registered boss as its lobby npc at the def size, and the renderer scales every npc by its def alone', () => {
    const models = registered();
    for (const m of models) {
      expect(m.spawn.npcId).toBe(m.info.lobbyNpcId);
      expect(m.spawn.size, m.info.id).toBe(SIZE[m.info.lobbyNpcId]);
      expect(m.look).toEqual(lobbyLook(m.spawn.size, EXTENT[m.info.lobbyNpcId]));
    }
    // The lobby has no scale of its own: the renderer draws every npc (lobby and fight alike) at its def's
    // widthScale / heightScale (cache ops 97 / 98); the lobby reads posed extents only to space the models.
    const src = import.meta.glob<string>(['../render/renderer.ts', './lobby.ts'], { query: '?raw', import: 'default', eager: true });
    expect(src['../render/renderer.ts']).toContain('scaleXZ: def?.widthScale ?? 128, scaleY: def?.heightScale ?? 128');
    expect(src['./lobby.ts']).not.toMatch(/scaleXZ|scaleY|heightScale/);
  });

  it('stands the registered bosses in a ring of wedges round the spawn, clockwise in table order, CoX due north', () => {
    const models = registered();
    expect(models.map((m) => m.info.id)).toEqual(LOBBY_ORDER.filter((id) => ENCOUNTERS.some((e) => e.info.id === id)));
    const ring = checkRing(models, 'registered');
    const byId = new Map(models.map((m) => [m.info.id, m]));
    const span = (id: string): number => byId.get(id)!.look.span;
    expect(ring.wedges.map((w) => w.name)).toEqual(LOBBY_GROUPS.map((g) => g.name));
    expect(ring.r0).toBeGreaterThanOrEqual(NEAR);
    // Clearly wider between groups than within one.
    expect(WEDGE_GAP).toBeGreaterThanOrEqual(2 * GAP);
    // CoX due north; the rest clockwise, each bisector a little further round, the whole ring one turn.
    expect(ring.wedges[1]!.name).toBe('Chambers of Xeric');
    expect(ring.wedges[1]!.bearing).toBe(0);
    const steps = ring.wedges.map((w, k) => norm(ring.wedges[(k + 1) % ring.wedges.length]!.bearing - w.bearing));
    for (const s of steps) expect(s).toBeGreaterThan(0);
    expect(steps.reduce((a, b) => a + b)).toBeCloseTo(2 * Math.PI, 9);
    for (const w of ring.wedges) {
      const [front, back] = w.rows;
      const deep = w.rows.map((row) => Math.max(...row.map(span)));
      // Every front row's inner edge r0 out; the back row ROW_GAP behind the deepest front room.
      expect(w.radii[0]! - deep[0]! / 2, `${w.name} front edge`).toBe(ring.r0);
      if (back) expect(w.radii[1]! - deep[1]! / 2 - (w.radii[0]! + deep[0]! / 2), `${w.name} back row`).toBe(ROW_GAP);
      expect(front!.length).toBeGreaterThan(0);
      // Left to right as seen from the spawn = clockwise, centred on the bisector, inside the wedge's width.
      w.bearings.forEach((row, k) => {
        for (let i = 1; i < row.length; i++) expect(turn(row[i]!, row[i - 1]!)).toBeGreaterThan(0);
        const lo = row[0]! - Math.asin(span(w.rows[k]![0]!) / 2 / w.radii[k]!);
        const hi = row[row.length - 1]! + Math.asin(span(w.rows[k]![row.length - 1]!) / 2 / w.radii[k]!);
        expect(turn((lo + hi) / 2, w.bearing)).toBeCloseTo(0, 9);
        expect(hi - lo).toBeLessThanOrEqual(w.width + 1e-9);
      });
    }
    // The start camera is inside the vanilla limits, so it holds with the Camera plugin off.
    expect(LOBBY_CAMERA.zoom).toBeGreaterThanOrEqual(ZOOM_MIN);
    expect(LOBBY_CAMERA.zoom).toBeLessThanOrEqual(ZOOM_MAX);
    expect(LOBBY_CAMERA.pitch).toBeGreaterThanOrEqual(PITCH_MIN);
    expect(LOBBY_CAMERA.pitch).toBeLessThanOrEqual(PITCH_MAX);
  });

  it('shows the three north wedges whole from the start camera, clear of the HUD, back rows above front, with labels', () => {
    const models = registered();
    const ring = ringOf(models);
    expect(ring.wedges.slice(0, 3).map((w) => w.name)).toEqual(['Theatre of Blood', 'Chambers of Xeric', 'Tombs of Amascut']);
    const labels = lobbyLabels(models).slice(0, 3);
    const top = (w: number, h: number, id: string): number => {
      const m = models.find((x) => x.info.id === id)!;
      return screenAt(w, h, m.spawn, m.look.height).y;
    };
    for (const [w, h] of LOBBY_VIEWS) {
      const ok = freeView(w, h);
      // Each back boss's top at least 20 px (at 720 high) above its front row's tops, so it shows over them.
      for (const g of ring.wedges.slice(0, 3)) {
        const [front, back] = g.rows;
        const frontTop = Math.min(...front!.map((id) => top(w, h, id)));
        for (const id of back ?? []) expect(top(w, h, id), `${id} above ${front} at ${w}x${h}`).toBeLessThanOrEqual(frontTop - (20 * h) / 720);
      }
      for (const id of north(ring)) {
        const m = models.find((x) => x.info.id === id)!;
        for (const height of [0, m.look.height]) {
          const p = screenAt(w, h, m.spawn, height);
          expect(ok(p.x, p.y), `${id} in view at ${w}x${h} (height ${height}): ${JSON.stringify(p)}`).toBe(true);
        }
      }
      for (const l of labels) {
        const p = screenAt(w, h, { tile: l.tile, size: 1 }, 0);
        expect(ok(p.x, p.y), `${l.text} label in view at ${w}x${h}`).toBe(true);
      }
    }
  });

  it('names each wedge once, on its bisector between the spawn and its front row', () => {
    const models = registered();
    const ring = ringOf(models);
    const labels = lobbyLabels(models);
    expect(labels.map((l) => l.text)).toEqual(ring.wedges.map((w) => w.name));
    labels.forEach((l, k) => {
      const w = ring.wedges[k]!;
      const x = l.tile.x + 0.5, y = l.tile.y + 0.5, r = Math.hypot(x - SPAWN.x, y - SPAWN.y);
      expect(l.tile.plane).toBe(LOBBY_START.plane);
      expect(r, `${l.text} off the spawn`).toBeGreaterThan(NEAR / 2);
      expect(r, `${l.text} inside the front row`).toBeLessThan(ring.r0);
      expect(Math.abs(turn(bearingOf(x, y), w.bearing)), `${l.text} on the bisector`).toBeLessThan(1 / r);
    });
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
    const room = roomOf(m);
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
