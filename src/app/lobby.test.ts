import { describe, expect, it } from 'vitest';
import { REGION_SIZE, type EncounterInfo, type NpcDef } from '../shared';
import { jadEncounter } from '../content/jad';
import { OrbitCamera, PITCH_MAX, PITCH_MIN, projectPoint } from '../render/camera';
import { ENCOUNTERS } from '../content';
import { buildLobbyFx } from '../render/renderer';
import { sigilRadius } from '../render/fx';
import { dockLayout, estimateLabel, stageLayout } from '../ui/screens/bossSelectLayout';
import {
  CYLINDER_SEGMENTS, FLOOR_CENTRE, FLOOR_TILE, LOBBY_BASE, LOBBY_GROUPS, LOBBY_ORDER, LOBBY_START, MORE, MORE_TINT, MOTES,
  PORTRAIT_FILL, SHOWCASE, SHOWCASE_FILL, SHOWCASE_ZOOM, footprintExtent, lobbyLoc, lobbyLocOffset, selectGroups, showcaseBounds, showcaseBox,
  showcaseCentre, showcaseEncounter, showcaseFit, showcaseModels, showcaseScene, showcaseShift, type LobbyExtent, type Rect,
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
 * The same npcs posed (render standingExtent over cache 2746: up to 40 frames of the stand seq, drawn faces only,
 * at the def's widthScale / heightScale; the Olm with its head loc 29881 on its anim, half a tile north of the
 * npc's centre): bounding cylinder about the footprint centre, radius and top, units.
 */
const EXTENT: Record<number, LobbyExtent> = {
  8340: { radius: 332, top: 607 }, 8374: { radius: 459, top: 556 }, 7554: { radius: 604, top: 705 }, 11762: { radius: 237, top: 523 },
  11730: { radius: 578, top: 453 }, 16652: { radius: 219, top: 287 }, 16674: { radius: 189, top: 324 }, 16659: { radius: 258, top: 752 },
  12204: { radius: 221, top: 495 }, 12223: { radius: 141, top: 236 }, 12191: { radius: 634, top: 928 }, 12214: { radius: 451, top: 531 },
  3127: { radius: 330, top: 530 }, 7706: { radius: 451, top: 595 }, 12812: { radius: 187, top: 496 }, 12821: { radius: 433, top: 786 },
  13668: { radius: 499, top: 375 }, 8615: { radius: 372, top: 544 }, 2042: { radius: 388, top: 513 }, 8061: { radius: 591, top: 439 },
  2215: { radius: 215, top: 458 }, 9416: { radius: 333, top: 725 }, 9036: { radius: 441, top: 339 }, 14176: { radius: 475, top: 719 },
  14707: { radius: 285, top: 293 }, 7222: { radius: 244, top: 331 }, 15742: { radius: 385, top: 425 }, 16305: { radius: 127, top: 446 },
  2668: { radius: 81, top: 212 },
};
const registered = () => showcaseModels(ENCOUNTERS.map((e) => e.info), (id) => def(SIZE[id]!), (i) => EXTENT[i.lobbyNpcId]);
const fromCentre = (x: number, y: number): number => Math.hypot(x - FLOOR_CENTRE.x, y - FLOOR_CENTRE.y);
/** The stage at a window size, as the select screen lays it out. */
const stageAt = (w: number, h: number): Rect => {
  const groups = selectGroups(ENCOUNTERS.map((e) => e.info)).map((g) => ({ count: g.items.length, label: estimateLabel(g.name) }));
  return stageLayout(w, h, dockLayout(w, h, groups).view).stage;
};
const SIZES: readonly (readonly [number, number])[] = [[1000, 720], [1280, 720], [1600, 900], [1920, 1080]];

describe('boss select groups', () => {
  it('puts every registered encounter in a group of LOBBY_GROUPS (a new boss fails until it has one)', () => {
    for (const e of ENCOUNTERS) {
      expect(LOBBY_ORDER, `${e.info.id} has a boss select group`).toContain(e.info.id);
      expect(SIZE[e.info.lobbyNpcId], `${e.info.id} lobby npc ${e.info.lobbyNpcId} size`).toBeDefined();
      expect(EXTENT[e.info.lobbyNpcId], `${e.info.id} lobby npc posed extent`).toBeDefined();
    }
    expect(LOBBY_GROUPS.map((g) => g.name)).toEqual([
      'Theatre of Blood', 'Chambers of Xeric', 'Tombs of Amascut', 'The Fractured Archive', 'Desert Treasure II', 'Inferno and Fight Caves',
      'Fortis Colosseum', 'Slayer bosses', 'Bosses',
    ]);
    expect(LOBBY_GROUPS.at(-1)!.ids).toEqual([
      'zulrah', 'vorkath', 'graardor', 'phosani', 'hunllef', 'yama', 'doom', 'scurrius', 'maggot-king', 'mad-angel', 'sandbox',
    ]);
    // The dock test (bossSelectLayout.test.ts) lays out these sizes.
    expect(LOBBY_GROUPS.map((g) => g.ids.length)).toEqual([2, 1, 2, 3, 4, 2, 2, 2, 11]);
    expect(new Set(LOBBY_ORDER).size).toBe(LOBBY_ORDER.length);
    // Every grouped id is a registered encounter: no stale ids.
    for (const id of LOBBY_ORDER) expect(ENCOUNTERS.some((e) => e.info.id === id), id).toBe(true);
  });

  it('gives each group one muted tint of its own', () => {
    const keys = LOBBY_GROUPS.map((g) => g.tint.join(','));
    expect(new Set(keys).size).toBe(LOBBY_GROUPS.length);
    for (const g of [...LOBBY_GROUPS.map((x) => x.tint), MORE_TINT]) {
      expect(g).toHaveLength(3);
      // Muted: no channel at full, none black, the channels not far apart.
      expect(Math.max(...g)).toBeLessThanOrEqual(0.85);
      expect(Math.min(...g)).toBeGreaterThanOrEqual(0.18);
      expect(Math.max(...g) - Math.min(...g)).toBeLessThan(0.65);
    }
  });

  it('keeps the table order, drops empty groups and puts ungrouped encounters in a last group', () => {
    const groups = selectGroups([{ id: 'other' }, { id: 'zuk' }, { id: 'jad' }, { id: 'sol' }]);
    expect(groups.map((g) => [g.name, g.items.map((i) => i.id)])).toEqual([
      ['Inferno and Fight Caves', ['jad', 'zuk']],
      ['Fortis Colosseum', ['sol']],
      [MORE, ['other']],
    ]);
    expect(groups.at(-1)!.tint).toEqual(MORE_TINT);
  });
});

describe('showcaseModels', () => {
  it('stands each boss alone on the stage centre at its def size, idling and facing south', () => {
    const e: LobbyExtent = { radius: 300, top: 500 };
    const [m] = showcaseModels([jadEncounter.info], () => def(5), () => e);
    expect(m!.spawn).toMatchObject({ npcId: jadEncounter.info.lobbyNpcId, size: 5, standSeq: 105, orientation: 0, boss: false, combatLevel: 7 });
    expect(m!.spawn.tile).toEqual({ x: FLOOR_TILE.x - 2, y: FLOOR_TILE.y - 2, plane: 0 });
    expect(showcaseCentre(m!)).toEqual(FLOOR_CENTRE);
    expect(m!.extent).toEqual(e);
    expect(m!.tint).toEqual(LOBBY_GROUPS.find((g) => g.ids.includes('jad'))!.tint);
    // No extent: the cylinder round its footprint.
    expect(showcaseModels([jadEncounter.info], () => def(3))[0]!.extent).toEqual(footprintExtent(3));
    expect(footprintExtent(3).radius).toBeCloseTo(Math.hypot(192, 192), 9);
  });

  it('lists the registered bosses in dock order, each in its group, every footprint centred', () => {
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

  it('draws the Great Olm as its head loc over the pick box npc, facing south, and measures it from the npc axis', () => {
    const olm = ENCOUNTERS.find((e) => e.info.id === 'olm')!.info;
    expect([olm.lobbyNpcId, olm.lobbyLocId]).toEqual([7554, 29881]);
    const m = registered().find((x) => x.info.id === 'olm')!;
    const loc = lobbyLoc(m.spawn, 29881, { sizeX: 5, sizeY: 8 });
    expect(loc).toMatchObject({ id: 29881, shape: 10, rotation: 0 });
    expect(Math.abs(loc.tile.x + 2.5 - (m.spawn.tile.x + 2.5))).toBeLessThanOrEqual(0.5);
    expect(Math.abs(loc.tile.y + 4 - (m.spawn.tile.y + 2.5))).toBeLessThanOrEqual(0.5);
    // Rounding to whole tiles puts the 5x8 loc half a tile north of the npc's centre.
    expect(lobbyLocOffset(m.spawn, { sizeX: 5, sizeY: 8 })).toEqual({ x: 0, z: 64 });
    expect(lobbyLocOffset(m.spawn, { sizeX: 5, sizeY: 5 })).toEqual({ x: 0, z: 0 });
  });
});

describe('showcase camera', () => {
  /** Share of the stage's limiting dimension a box fills. */
  const fillOf = (box: Rect, stage: Rect): number => Math.max(box.w / stage.w, box.h / stage.h);
  const S = SHOWCASE;
  /** Screen box of a cylinder's points projected by a real camera at a yaw (no lens shift). */
  const cameraBox = (e: LobbyExtent, w: number, h: number, yaw: number, zoom: number): Rect => {
    const cam = new OrbitCamera();
    cam.yaw = yaw;
    cam.pitch = S.pitch;
    cam.zoom = zoom;
    cam.setFocus({ x: 0, y: -50, z: 0 });
    const v = cam.view(w, h);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < 720; i++) {
      const a = (i / 720) * 2 * Math.PI;
      for (const y of [0, -e.top]) {
        const p = projectPoint(v, Math.cos(a) * e.radius, y, Math.sin(a) * e.radius)!;
        x0 = Math.min(x0, p.x), y0 = Math.min(y0, p.y), x1 = Math.max(x1, p.x), y1 = Math.max(y1, p.y);
      }
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };

  it('boxes the projected cylinder the same at every yaw (the framing holds still while the boss turns)', () => {
    const e: LobbyExtent = { radius: 420, top: 640 };
    const box = showcaseBox(e, 1280, 720, S.pitch, 700);
    for (const yaw of [0, 1000, 2048, 5000, 8192, 12000, 16000]) {
      const b = cameraBox(e, 1280, 720, yaw, 700);
      // The polygon is widened to circumscribe: it holds the circle and is at most a hair larger.
      expect(box.x).toBeLessThanOrEqual(b.x + 1e-6);
      expect(box.y).toBeLessThanOrEqual(b.y + 1e-6);
      expect(box.x + box.w).toBeGreaterThanOrEqual(b.x + b.w - 1e-6);
      expect(box.y + box.h).toBeGreaterThanOrEqual(b.y + b.h - 1e-6);
      expect(box.w - b.w).toBeLessThan(1);
      expect(box.h - b.h).toBeLessThan(1);
    }
    expect(CYLINDER_SEGMENTS).toBeGreaterThanOrEqual(64);
    // Bounds do not take a yaw at all.
    expect(showcaseBounds.length).toBe(2);
  });

  it('lands a wide flat boss and a tall thin one both at the target fill of the limiting dimension', () => {
    const flat: LobbyExtent = { radius: 900, top: 100 };
    const thin: LobbyExtent = { radius: 60, top: 700 };
    for (const [w, h] of SIZES) {
      const stage = stageAt(w, h);
      for (const e of [flat, thin]) {
        const f = fillOf(showcaseBox(e, w, h, S.pitch, showcaseFit(e, h, stage)), stage);
        expect(f, `${w}x${h}`).toBeLessThanOrEqual(SHOWCASE_FILL + 1e-9);
        expect(f, `${w}x${h}`).toBeGreaterThan(SHOWCASE_FILL - 0.01);
      }
    }
    // Height limits the thin one.
    const stage = stageAt(1280, 720);
    const thinBox = showcaseBox(thin, 1280, 720, S.pitch, showcaseFit(thin, 720, stage));
    expect(thinBox.h / stage.h).toBeGreaterThan(thinBox.w / stage.w);
  });

  it('fills every registered boss\'s cylinder to the target share of the stage at each window size', () => {
    expect(S.pitch).toBeGreaterThanOrEqual(PITCH_MIN);
    expect(S.pitch).toBeLessThanOrEqual(PITCH_MAX);
    for (const [w, h] of SIZES) {
      const stage = stageAt(w, h);
      for (const m of registered()) {
        const zoom = showcaseFit(m.extent, h, stage);
        expect(zoom).toBeGreaterThan(SHOWCASE_ZOOM.min);
        expect(zoom).toBeLessThan(SHOWCASE_ZOOM.max);
        const f = fillOf(showcaseBox(m.extent, w, h, S.pitch, zoom), stage);
        expect(f, `${m.info.id} at ${w}x${h}`).toBeLessThanOrEqual(SHOWCASE_FILL + 1e-9);
        expect(f, `${m.info.id} at ${w}x${h}`).toBeGreaterThan(SHOWCASE_FILL - 0.01);
      }
    }
  });

  it('fills a square portrait card to PORTRAIT_FILL', () => {
    const card: Rect = { x: 0, y: 0, w: 192, h: 192 };
    for (const m of registered()) {
      const f = fillOf(showcaseBox(m.extent, 192, 192, S.pitch, showcaseFit(m.extent, 192, card, PORTRAIT_FILL)), card);
      expect(f, m.info.id).toBeLessThanOrEqual(PORTRAIT_FILL + 1e-9);
      expect(f, m.info.id).toBeGreaterThan(PORTRAIT_FILL - 0.02);
    }
  });

  it('centres the projected cylinder on the stage with the lens shift, the projection moved and not turned', () => {
    const e: LobbyExtent = { radius: 584, top: 439 };
    const stage = stageAt(1280, 720);
    const zoom = showcaseFit(e, 720, stage);
    const box = showcaseBox(e, 1280, 720, S.pitch, zoom);
    const s = showcaseShift(box, stage);
    const cam = new OrbitCamera();
    cam.yaw = S.yaw;
    cam.pitch = S.pitch;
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
  it('has no map, and puts the stage on the boss axis sized to its cylinder in its group tint', () => {
    const m = registered().find((x) => x.info.id === 'zuk')!;
    const spec = showcaseScene(m);
    expect(spec.regions).toEqual([]);
    expect([spec.baseX, spec.baseY, spec.size]).toEqual([LOBBY_BASE.x, LOBBY_BASE.y, REGION_SIZE]);
    const d = spec.lobby!;
    expect(d.x).toBe((m.spawn.tile.x - LOBBY_BASE.x) * 128 + m.spawn.size * 64);
    expect(d.z).toBe((m.spawn.tile.y - LOBBY_BASE.y) * 128 + m.spawn.size * 64);
    expect(d.radius).toBe(sigilRadius(m.extent.radius));
    expect(d.radius).toBeGreaterThan(m.extent.radius);
    expect(d.top).toBe(m.extent.top);
    expect(d.tint).toEqual(m.tint);
    expect(d.motes).toBe(MOTES);
    // Portraits: the same stage with no motes.
    expect(showcaseScene(m, 0).lobby).toEqual({ ...d, motes: 0 });
    // An empty stage still builds.
    expect(buildLobbyFx(showcaseScene(null).lobby!).ranges.sigil[1]).toBeGreaterThan(0);
  });

  it('spawns only the boss and the (never drawn) player, and never turns the boss', () => {
    const [m] = showcaseModels([info('jad', 3127)], () => def(5));
    const spawned: unknown[] = [];
    const placed: unknown[] = [];
    let faced = 0;
    const ctx = { placePlayer: (t: unknown) => void placed.push(t), spawnNpc: (s: unknown) => (spawned.push(s), {}), face: () => void faced++, assets: { loc: () => undefined } };
    showcaseEncounter(m!).create(ctx as never);
    expect(spawned).toEqual([m!.spawn]);
    expect(placed).toEqual([LOBBY_START]);
    expect(faced).toBe(0);
    expect(fromCentre(LOBBY_START.x + 0.5, LOBBY_START.y + 0.5)).toBeLessThan(REGION_SIZE / 2);
    expect(showcaseEncounter(null).assets({})).toEqual({ npcs: [], regions: [] });
  });
});
