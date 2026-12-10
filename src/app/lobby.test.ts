import { describe, expect, it } from 'vitest';
import { regionIdOf, tileIndex, type EncounterInfo, type NpcDef } from '../shared';
import { jadEncounter } from '../content/jad';
import { OrbitCamera, PITCH_MAX, PITCH_MIN, projectPoint } from '../render/camera';
import { ENCOUNTERS } from '../content';
import { buildLobbyFx } from '../render/renderer';
import { FX_FLOATS } from '../render/fx';
import { dockLayout, estimateLabel, stageLayout } from '../ui/screens/bossSelectLayout';
import {
  FLOOR_CENTRE, FLOOR_OVERLAY, FLOOR_RADIUS, FLOOR_TILE, LOBBY_BASE, LOBBY_GROUPS, LOBBY_ORDER, LOBBY_REGIONS, LOBBY_START, MORE,
  PORTRAIT_FILL, SHOWCASE, SHOWCASE_FILL, SHOWCASE_ZOOM, boxExtent, lobbyLoc, lobbySquares, selectGroups, showcaseBox, showcaseCentre, showcaseEncounter,
  showcaseFit, showcaseModels, showcaseScene, showcaseShift, type LobbyExtent, type Rect,
} from './lobby';

const info = (id: string, npc: number): EncounterInfo => ({ ...jadEncounter.info, id, lobbyNpcId: npc });
const def = (size: number): NpcDef => ({ size, standSeq: 100 + size, walkSeq: -1, name: `n${size}`, combatLevel: 7 }) as unknown as NpcDef;
/**
 * Every registered boss's lobby npc size (cache, each boss's data.ts). A new boss fails the registry test until
 * its size is listed.
 */
const SIZE: Record<number, number> = {
  7706: 7, 3127: 5, 16674: 3, 12821: 5, 8340: 5, 8374: 7, 7554: 5, 12191: 7, 12214: 7, 12204: 3, 12223: 2, 14176: 5, 11762: 5,
  16652: 3, 16659: 5, 12812: 3, 9416: 5, 9036: 5, 2042: 5, 8615: 6, 13668: 7, 2215: 4, 7222: 3, 14707: 5, 15742: 5, 16305: 3, 2668: 1,
  11730: 9, 8061: 7,
};
/**
 * The same npcs posed (render standingExtent over cache 2746: every frame of the stand seq, drawn faces only, at
 * the def's widthScale / heightScale; the Olm with its head loc 29881 on its anim): farthest vertex along x or z
 * and top, units.
 */
const EXTENT: Record<number, { reach: number; top: number }> = {
  7706: { reach: 420, top: 595 }, 3127: { reach: 309, top: 530 }, 16674: { reach: 189, top: 325 }, 12821: { reach: 427, top: 787 },
  8340: { reach: 332, top: 607 }, 8374: { reach: 402, top: 556 }, 7554: { reach: 512, top: 705 }, 12191: { reach: 457, top: 928 },
  12214: { reach: 451, top: 531 }, 12204: { reach: 201, top: 495 }, 12223: { reach: 129, top: 237 }, 14176: { reach: 474, top: 720 },
  11762: { reach: 228, top: 523 }, 16652: { reach: 191, top: 287 }, 16659: { reach: 247, top: 752 }, 12812: { reach: 171, top: 496 },
  9416: { reach: 332, top: 725 }, 9036: { reach: 437, top: 339 }, 2042: { reach: 388, top: 513 }, 8615: { reach: 356, top: 544 },
  13668: { reach: 385, top: 375 }, 2215: { reach: 212, top: 458 }, 7222: { reach: 244, top: 331 }, 14707: { reach: 261, top: 293 },
  15742: { reach: 340, top: 425 }, 16305: { reach: 123, top: 446 }, 2668: { reach: 64, top: 212 },
  11730: { reach: 578, top: 453 }, 8061: { reach: 584, top: 439 },
};
const registered = () => showcaseModels(ENCOUNTERS.map((e) => e.info), (id) => def(SIZE[id]!), (i) => {
  const e = EXTENT[i.lobbyNpcId];
  return e && boxExtent(e.reach, e.top);
});
const fromCentre = (x: number, y: number): number => Math.hypot(x - FLOOR_CENTRE.x, y - FLOOR_CENTRE.y);
/** The stage at a window size, as the select screen lays it out. */
const stageAt = (w: number, h: number): Rect => {
  const groups = selectGroups(ENCOUNTERS.map((e) => e.info)).map((g) => ({ count: g.items.length, label: estimateLabel(g.name) }));
  return stageLayout(w, h, dockLayout(w, h, groups).view).stage;
};
const SIZES: readonly (readonly [number, number])[] = [[1000, 720], [1280, 720], [1600, 900], [1920, 1080]];

describe('boss select floor', () => {
  it('is one code-built map square off the game map, a disc on its centre tile', () => {
    expect(LOBBY_BASE).toEqual({ x: 6400, y: 6400 });
    expect(LOBBY_REGIONS).toEqual([regionIdOf(6400, 6400)]);
    expect(FLOOR_TILE).toEqual({ x: 6432, y: 6432 });
    expect(FLOOR_CENTRE).toEqual({ x: FLOOR_TILE.x + 0.5, y: FLOOR_TILE.y + 0.5 });
    // The disc fits the square, and the widest boss (reach 584 units) stands well inside it.
    expect(FLOOR_RADIUS).toBeLessThanOrEqual(31.5);
    expect(FLOOR_RADIUS * 128).toBeGreaterThan(2 * Math.max(...Object.values(EXTENT).map((e) => e.reach)));
    const spec = showcaseScene(null);
    expect(spec.regions).toEqual(LOBBY_REGIONS);
    expect([spec.baseX, spec.baseY]).toEqual([LOBBY_BASE.x, LOBBY_BASE.y]);
  });

  it('paves every tile reaching into the disc with the floor overlay, nothing beyond, on flat open ground', () => {
    const [sq] = lobbySquares();
    expect(sq!.regionId).toBe(LOBBY_REGIONS[0]);
    expect(sq!.locs).toEqual([]);
    let paved = 0;
    for (let lx = 0; lx < 64; lx++) {
      for (let ly = 0; ly < 64; ly++) {
        const x = sq!.baseX + lx, y = sq!.baseY + ly, i = tileIndex(0, lx, ly);
        const near = fromCentre(Math.max(x, Math.min(FLOOR_CENTRE.x, x + 1)), Math.max(y, Math.min(FLOOR_CENTRE.y, y + 1)));
        const far = Math.max(fromCentre(x, y), fromCentre(x + 1, y), fromCentre(x, y + 1), fromCentre(x + 1, y + 1));
        if (far <= FLOOR_RADIUS) expect(sq!.overlays[i]).toBe(FLOOR_OVERLAY + 1);
        if (near >= FLOOR_RADIUS) expect(sq!.overlays[i]).toBe(0);
        if (sq!.overlays[i]) paved++;
        expect(sq!.heights[i]).toBe(0);
        expect(sq!.settings[i]).toBe(0);
      }
    }
    expect(paved).toBeGreaterThan(Math.PI * FLOOR_RADIUS ** 2);
    expect(paved).toBeLessThan(Math.PI * (FLOOR_RADIUS + 1.5) ** 2);
  });
});

describe('boss select groups', () => {
  it('puts every registered encounter in a group of LOBBY_GROUPS (a new boss fails until it has one)', () => {
    for (const e of ENCOUNTERS) {
      expect(LOBBY_ORDER, `${e.info.id} has a boss select group`).toContain(e.info.id);
      expect(SIZE[e.info.lobbyNpcId], `${e.info.id} lobby npc ${e.info.lobbyNpcId} size`).toBeDefined();
      expect(EXTENT[e.info.lobbyNpcId], `${e.info.id} lobby npc posed extent`).toBeDefined();
    }
    expect(LOBBY_GROUPS.map((g) => g.name)).toEqual([
      'Theatre of Blood', 'Chambers of Xeric', 'Tombs of Amascut', 'The Fractured Archive', 'Desert Treasure II', 'Endgame bosses',
      'Slayer bosses', 'Other bosses', 'Classic bosses', 'Fortis Colosseum', 'Inferno and Fight Caves',
    ]);
    expect(new Set(LOBBY_ORDER).size).toBe(LOBBY_ORDER.length);
    // Every grouped id is a registered encounter: no stale ids.
    for (const id of LOBBY_ORDER) expect(ENCOUNTERS.some((e) => e.info.id === id), id).toBe(true);
  });

  it('keeps the table order, drops empty groups and puts ungrouped encounters in a last group', () => {
    const groups = selectGroups([{ id: 'other' }, { id: 'zuk' }, { id: 'jad' }, { id: 'sol' }]);
    expect(groups.map((g) => [g.name, g.items.map((i) => i.id)])).toEqual([
      ['Fortis Colosseum', ['sol']],
      ['Inferno and Fight Caves', ['jad', 'zuk']],
      [MORE, ['other']],
    ]);
  });
});

describe('showcaseModels', () => {
  it('stands each boss alone on the floor centre at its def size, idling and facing south', () => {
    const [m] = showcaseModels([jadEncounter.info], () => def(5), () => boxExtent(300, 500));
    expect(m!.spawn).toMatchObject({ npcId: jadEncounter.info.lobbyNpcId, size: 5, standSeq: 105, orientation: 0, boss: false, combatLevel: 7 });
    expect(m!.spawn.tile).toEqual({ x: FLOOR_TILE.x - 2, y: FLOOR_TILE.y - 2, plane: 0 });
    expect(showcaseCentre(m!)).toEqual(FLOOR_CENTRE);
    expect(m!.extent).toEqual(boxExtent(300, 500));
    // No extent: a box on its footprint.
    expect(showcaseModels([jadEncounter.info], () => def(3))[0]!.extent).toEqual(boxExtent(192, 384));
  });

  it('lists the registered bosses in dock order, each in its group, every footprint on the floor', () => {
    const models = registered();
    expect(models.map((m) => m.info.id)).toEqual(LOBBY_ORDER.filter((id) => ENCOUNTERS.some((e) => e.info.id === id)));
    for (const m of models) {
      expect(LOBBY_GROUPS.find((g) => g.ids.includes(m.info.id))?.name).toBe(m.group);
      expect(m.spawn.size, m.info.id).toBe(SIZE[m.info.lobbyNpcId]);
      const c = showcaseCentre(m);
      expect(fromCentre(c.x, c.y), m.info.id).toBeLessThanOrEqual(Math.SQRT1_2);
    }
  });

  it('never scales a model: the renderer draws every npc at its def scale and the showcase fits the camera', () => {
    const src = import.meta.glob<string>(['../render/renderer.ts', './lobby.ts'], { query: '?raw', import: 'default', eager: true });
    expect(src['../render/renderer.ts']).toContain('scaleXZ: def?.widthScale ?? 128, scaleY: def?.heightScale ?? 128');
    expect(src['./lobby.ts']).not.toMatch(/scaleXZ|scaleY|heightScale/);
  });

  it('draws the Great Olm as its head loc over the pick box npc, facing south and centred on it', () => {
    const olm = ENCOUNTERS.find((e) => e.info.id === 'olm')!.info;
    expect([olm.lobbyNpcId, olm.lobbyLocId]).toEqual([7554, 29881]);
    const m = registered().find((x) => x.info.id === 'olm')!;
    const loc = lobbyLoc(m.spawn, 29881, { sizeX: 5, sizeY: 8 });
    expect(loc).toMatchObject({ id: 29881, shape: 10, rotation: 0 });
    expect(Math.abs(loc.tile.x + 2.5 - (m.spawn.tile.x + 2.5))).toBeLessThanOrEqual(0.5);
    expect(Math.abs(loc.tile.y + 4 - (m.spawn.tile.y + 2.5))).toBeLessThanOrEqual(0.5);
  });
});

describe('showcase camera', () => {
  /** Share of the stage's limiting dimension a box fills. */
  const fillOf = (box: Rect, stage: Rect): number => Math.max(box.w / stage.w, box.h / stage.h);
  const S = SHOWCASE;

  it('projects the posed box corners: the box is projectPoint of the eight corners at that zoom', () => {
    const e: LobbyExtent = { minX: -300, maxX: 120, minZ: -80, maxZ: 200, top: 640 };
    const cam = new OrbitCamera();
    cam.yaw = S.yaw;
    cam.pitch = S.pitch;
    cam.zoom = 700;
    cam.setFocus({ x: 0, y: -50, z: 0 });
    const v = cam.view(1280, 720);
    const pts = [e.minX, e.maxX].flatMap((x) => [0, -e.top].flatMap((y) => [e.minZ, e.maxZ].map((z) => projectPoint(v, x, y, z)!)));
    const box = showcaseBox(e, 1280, 720, S.yaw, S.pitch, 700);
    expect(box.x).toBeCloseTo(Math.min(...pts.map((p) => p.x)), 6);
    expect(box.y).toBeCloseTo(Math.min(...pts.map((p) => p.y)), 6);
    expect(box.x + box.w).toBeCloseTo(Math.max(...pts.map((p) => p.x)), 6);
    expect(box.y + box.h).toBeCloseTo(Math.max(...pts.map((p) => p.y)), 6);
  });

  it('lands a wide flat boss and a tall thin one both at the target fill of the limiting dimension', () => {
    const flat: LobbyExtent = { minX: -900, maxX: 900, minZ: -120, maxZ: 120, top: 100 };
    const thin: LobbyExtent = { minX: -60, maxX: 60, minZ: -60, maxZ: 60, top: 700 };
    for (const [w, h] of SIZES) {
      const stage = stageAt(w, h);
      for (const e of [flat, thin]) {
        const f = fillOf(showcaseBox(e, w, h, S.yaw, S.pitch, showcaseFit(e, h, stage)), stage);
        expect(f, `${w}x${h}`).toBeLessThanOrEqual(SHOWCASE_FILL + 1e-9);
        expect(f, `${w}x${h}`).toBeGreaterThan(SHOWCASE_FILL - 0.01);
      }
    }
    // Height limits the thin one on every stage.
    const stage = stageAt(1280, 720);
    const thinBox = showcaseBox(thin, 1280, 720, S.yaw, S.pitch, showcaseFit(thin, 720, stage));
    expect(thinBox.h / stage.h).toBeGreaterThan(thinBox.w / stage.w);
  });

  it('fills every registered boss to the target share of the stage at each window size', () => {
    expect(S.pitch).toBeGreaterThanOrEqual(PITCH_MIN);
    expect(S.pitch).toBeLessThanOrEqual(PITCH_MAX);
    for (const [w, h] of SIZES) {
      const stage = stageAt(w, h);
      for (const m of registered()) {
        const zoom = showcaseFit(m.extent, h, stage);
        expect(zoom).toBeGreaterThan(SHOWCASE_ZOOM.min);
        expect(zoom).toBeLessThan(SHOWCASE_ZOOM.max);
        const f = fillOf(showcaseBox(m.extent, w, h, S.yaw, S.pitch, zoom), stage);
        expect(f, `${m.info.id} at ${w}x${h}`).toBeLessThanOrEqual(SHOWCASE_FILL + 1e-9);
        expect(f, `${m.info.id} at ${w}x${h}`).toBeGreaterThan(SHOWCASE_FILL - 0.01);
      }
    }
  });

  it('fills a square portrait card to PORTRAIT_FILL', () => {
    const card: Rect = { x: 0, y: 0, w: 192, h: 192 };
    for (const m of registered()) {
      const f = fillOf(showcaseBox(m.extent, 192, 192, S.yaw, S.pitch, showcaseFit(m.extent, 192, card, PORTRAIT_FILL)), card);
      expect(f, m.info.id).toBeLessThanOrEqual(PORTRAIT_FILL + 1e-9);
      expect(f, m.info.id).toBeGreaterThan(PORTRAIT_FILL - 0.02);
    }
  });

  it('centres the projected box on the stage with the lens shift, the projection moved and not turned', () => {
    const e = boxExtent(584, 439);
    const stage = stageAt(1280, 720);
    const zoom = showcaseFit(e, 720, stage);
    const box = showcaseBox(e, 1280, 720, S.yaw, S.pitch, zoom);
    const s = showcaseShift(box, stage);
    const cam = new OrbitCamera();
    cam.yaw = S.yaw;
    cam.pitch = SHOWCASE.pitch;
    cam.zoom = zoom;
    cam.setFocus({ x: 0, y: -50, z: 0 });
    const plain = cam.view(1280, 720);
    cam.setShift(s.x, s.y);
    const moved = cam.view(1280, 720);
    for (const [x, y, z] of [[0, 0, 0], [300, -400, 100], [-584, -439, 584]] as const) {
      const a = projectPoint(plain, x, y, z)!, b = projectPoint(moved, x, y, z)!;
      expect(b.x - a.x).toBeCloseTo(s.x, 9);
      expect(b.y - a.y).toBeCloseTo(s.y, 9);
    }
    expect(box.x + s.x + box.w / 2).toBeCloseTo(stage.x + stage.w / 2, 9);
    expect(box.y + s.y + box.h / 2).toBeCloseTo(stage.y + stage.h / 2, 9);
  });
});

describe('showcase scene', () => {
  it('puts one light on the boss inside a black void with a round floor mask', () => {
    const m = registered().find((x) => x.info.id === 'zuk')!;
    const d = showcaseScene(m).lobby!;
    expect(d.lights).toHaveLength(1);
    expect(d.embers).toBe(0);
    expect(d.top).toEqual([0, 0, 0]);
    expect(d.horizon).toEqual([0, 0, 0]);
    expect(d.floorX).toBe((FLOOR_TILE.x - LOBBY_BASE.x) * 128 + 64);
    expect(d.disc!.radius).toBe(FLOOR_RADIUS * 128);
    const l = d.lights[0]!;
    expect(l.x).toBe((m.spawn.tile.x - LOBBY_BASE.x) * 128 + m.spawn.size * 64);
    expect(l.z).toBe((m.spawn.tile.y - LOBBY_BASE.y) * 128 + m.spawn.size * 64);
    expect(Math.hypot(l.x - d.floorX, l.z - d.floorZ) + l.radius).toBeLessThan(d.disc!.radius);
    expect(showcaseScene(null).lobby!.lights).toEqual([]);
  });

  it('is a dark stage: no rim, the floor faint under the boss and black just past its pool, well inside the disc', () => {
    for (const m of registered()) {
      const d = showcaseScene(m).lobby!;
      const shade = d.disc!.shade!;
      expect(d.disc!.rim).toBeUndefined();
      expect(shade.centre).toBeGreaterThanOrEqual(0.4);
      expect(shade.centre).toBeLessThan(1);
      expect(shade.black).toBeGreaterThan(d.lights[0]!.radius);
      expect(shade.black, m.info.id).toBeLessThan(d.disc!.radius * 0.75);
    }
    // The fx: no rim vertices, and the shade ends solid black from `black` to the edge.
    const fx = buildLobbyFx(showcaseScene(registered()[0]!).lobby!);
    expect(fx.ranges.rim[1]).toBe(0);
    const last = fx.ranges.shade[0] + fx.ranges.shade[1] - 1;
    expect(fx.floats[last * FX_FLOATS + 9]).toBe(1);
  });

  it('spawns only the boss and the (never drawn) player, and never turns the boss', () => {
    const [m] = showcaseModels([jadEncounter.info], () => def(5));
    const spawned: unknown[] = [];
    const placed: unknown[] = [];
    let faced = 0;
    const ctx = { placePlayer: (t: unknown) => void placed.push(t), spawnNpc: (s: unknown) => (spawned.push(s), {}), face: () => void faced++, assets: { loc: () => undefined } };
    showcaseEncounter(m!).create(ctx as never);
    expect(spawned).toEqual([m!.spawn]);
    expect(placed).toEqual([LOBBY_START]);
    expect(faced).toBe(0);
    expect(fromCentre(LOBBY_START.x + 0.5, LOBBY_START.y + 0.5)).toBeLessThan(FLOOR_RADIUS);
    expect(showcaseEncounter(null).assets({})).toEqual({ npcs: [], regions: [] });
  });
});
