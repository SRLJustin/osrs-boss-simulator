import { describe, expect, it } from 'vitest';
import { CYCLES_PER_TICK, type MapSquare, type Tile } from '../shared';
import { DROP, dropPose } from '../render/drop';
import { arenaFloor, arenaMapPoint, type StageArena } from './stageArena';
import {
  DROP_DEFAULTS, FLOOR_REACH, createScenePlayer, floorSpot, parseScene, sceneManifest, sceneTile,
  type SceneAnchor, type SceneDefs, type StageScene,
} from './stageScene';

const C = CYCLES_PER_TICK;
const DEFS: SceneDefs = {
  obj: () => undefined,
  npc: (id) => (id === 12159 ? { size: 2, standSeq: 1, name: 'Baron' } : undefined),
  kits: [],
  kitWearPos: [],
};
/** A size 3 boss facing south (toward the viewer) at 100,100. */
const SOUTH: SceneAnchor = { tile: { x: 100, y: 100, plane: 0 }, size: 3, orientation: 0, key: 'n4', attackSeq: 555, scale: 1, top: 400 };

const DROP_SCENE: StageScene = {
  loop: 16,
  actors: [{ id: 'pet', npc: 12159, at: [2, 0], floor: true }],
  items: [{ id: 'unique', item: 26241, at: [-1, 1], height: 40, drop: { at: 2, beam: { colour: [180, 90, 255] }, spot: 1388 } }],
};

const error = (data: unknown): string => {
  const r = parseScene(data);
  return 'error' in r ? r.error : '';
};

describe('stage scene drops', () => {
  it('parses a drop and refuses a bad one', () => {
    expect(error(DROP_SCENE)).toBe('');
    const item = (drop: unknown, extra = {}) => ({ loop: 16, items: [{ id: 'u', item: 1, at: [0, 0], drop, ...extra }] });
    expect(error(item({ at: 16 }))).toMatch(/drop.at/);
    expect(error(item({ at: 15 }))).toMatch(/lands after/);
    expect(error(item({ at: 0, from: 'sky' }))).toMatch(/drop.from/);
    expect(error(item({ at: 0, from: [1, 1], ticks: 3, hold: 4, fade: 1 }))).toBe('');
    expect(error(item({ at: 0, beam: { colour: [300, 0, 0] } }))).toMatch(/colour/);
    expect(error(item({ at: 0, beam: { colour: [1, 2, 3], height: 0 } }))).toMatch(/height/);
    expect(error(item({ at: 0 }, { floor: 1 }))).toMatch(/floor/);
    expect(error({ loop: 4, actors: [{ id: 'a', npc: 1, at: [0, 0], floor: true, beside: 'boss' }] })).toMatch(/floor/);
  });

  it('loads the landing spotanim', () => {
    expect(sceneManifest(DROP_SCENE, []).spotAnims).toContain(1388);
  });

  it('throws from the boss each loop, lands, holds to the loop end and fades', () => {
    const T0 = 40;
    const play = createScenePlayer(DROP_SCENE, SOUTH, DEFS, T0);
    // Before the throw: nothing.
    expect(play.frame(T0 + 1).objs).toHaveLength(0);
    const o = play.frame(T0 + 2).objs[0]!;
    expect(o.tile).toEqual(sceneTile(SOUTH, [-1, 1]));
    const t = T0 + 2;
    expect(o.drop).toEqual({
      from: { x: 101.5, y: 101.5 }, fromHeight: 200, startCycle: t * C, landCycle: (t + 2) * C,
      fadeCycle: (T0 + 14) * C, endCycle: (T0 + 16) * C, apex: DROP_DEFAULTS.apex, scale: 128,
      beam: { colour: [180, 90, 255], height: DROP_DEFAULTS.beamHeight },
    });
    // The landing burst from the landing tick.
    expect(play.frame(T0 + 3).mapAnims).toHaveLength(0);
    expect(play.frame(T0 + 4).mapAnims).toMatchObject([{ spotAnimId: 1388, tile: o.tile, startCycle: (T0 + 4) * C }]);
    // Next loop: thrown again.
    expect(play.frame(T0 + 17).objs).toHaveLength(0);
    expect(play.frame(T0 + 18).objs[0]!.drop!.startCycle).toBe((T0 + 18) * C);
  });

  it('keeps a long hold showing into the next loop until its throw', () => {
    const s: StageScene = { loop: 8, items: [{ id: 'u', item: 1, at: [0, 0], drop: { at: 4, hold: 6, fade: 1 } }] };
    const play = createScenePlayer(s, SOUTH, DEFS, 0);
    // Thrown at 4, lands 6, would fade 12..13: shown at 9 and 11 (the next loop), then the next throw at 12 takes over.
    expect(play.frame(9).objs[0]!.drop!.startCycle).toBe(4 * C);
    expect(play.frame(11).objs[0]!.drop!.startCycle).toBe(4 * C);
    expect(play.frame(12).objs[0]!.drop!.startCycle).toBe(12 * C);
    // A short one is gone after its fade until the next throw.
    const short = createScenePlayer({ loop: 8, items: [{ id: 'u', item: 1, at: [0, 0], drop: { at: 1, hold: 2, fade: 1 } }] }, SOUTH, DEFS, 0);
    expect(short.frame(5).objs).toHaveLength(1);
    expect(short.frame(6).objs).toHaveLength(0);
    expect(short.frame(9).objs).toHaveLength(1);
  });

  it('poses the arc, the bounce, the bob and the beam', () => {
    const d = {
      from: { x: 0, y: 0 }, fromHeight: 200, startCycle: 0, landCycle: 60, fadeCycle: 300, endCycle: 360, apex: 160, scale: 128,
      beam: { colour: [255, 200, 80] as const, height: 768 },
    };
    expect(dropPose(d, 40, -1)).toBeNull();
    expect(dropPose(d, 40, 360)).toBeNull();
    const start = dropPose(d, 40, 0)!;
    expect(start).toMatchObject({ along: 0, height: 200, beam: 0 });
    // Halfway: the straight line's middle plus the apex.
    expect(dropPose(d, 40, 30)!.height).toBeCloseTo(120 + 160);
    expect(dropPose(d, 40, 60)!.height).toBeCloseTo(40);
    // The bounce peaks over the rest height, then the bob never goes under it.
    expect(dropPose(d, 40, 60 + DROP.bounceCycles / 2)!.height).toBeGreaterThan(40 + 20);
    for (let c = 60 + DROP.bounceCycles; c < 300; c += 7) {
      const h = dropPose(d, 40, c)!.height;
      expect(h).toBeGreaterThanOrEqual(40);
      expect(h).toBeLessThanOrEqual(40 + DROP.bob + 1e-9);
    }
    // The beam rises after the landing, pulses gently, fades with the item.
    expect(dropPose(d, 40, 60)!.beam).toBe(0);
    const up = dropPose(d, 40, 60 + DROP.rise)!;
    expect(up.rise).toBe(1);
    const lit = [...Array(100).keys()].map((i) => dropPose(d, 40, 100 + i * 2)!.beam);
    expect(Math.min(...lit)).toBeGreaterThan(1 - DROP.pulse - 1e-9);
    expect(Math.max(...lit)).toBeLessThanOrEqual(1);
    expect(dropPose(d, 40, 330)!.transparency).toBeGreaterThan(100);
    expect(dropPose(d, 40, 359)!.beam).toBeLessThan(0.01);
    // No beam asked for: none.
    expect(dropPose({ ...d, beam: undefined }, 40, 200)!.beam).toBe(0);
  });
});

describe('stage scene floor props', () => {
  it('takes the nearest open tile, not behind the slot, right side on a tie', () => {
    expect(floorSpot([0, 1], () => true)).toEqual([0, 1]);
    // Column 0 blocked: the right-hand neighbour first.
    expect(floorSpot([0, 1], (a) => a[0] !== 0)).toEqual([1, 1]);
    // Nothing open in front: the wish itself, never a row behind the slot.
    expect(floorSpot([0, 0], (a) => a[1] < 0)).toEqual([0, 0]);
    expect(floorSpot([0, 0], (a) => Math.abs(a[0]) > FLOOR_REACH)).toEqual([0, 0]);
  });

  it('moves floor props off blocked tiles of the arena and keeps them apart', () => {
    // Everything within two tiles of the slot's front row and to the left blocked.
    const blocked = new Set<string>();
    for (let x = 90; x < 112; x++) for (let y = 103; y < 106; y++) blocked.add(`${x},${y}`);
    const floor = (t: Tile): boolean => !blocked.has(`${t.x},${t.y}`);
    const play = createScenePlayer(DROP_SCENE, { ...SOUTH, floor }, DEFS, 0);
    const f = play.frame(2);
    const item = f.objs[0]!.tile, pet = f.actors[0]!.tile;
    expect(floor(item)).toBe(true);
    expect(item.y).toBeLessThan(103);
    // The pet's 2x2 is clear of the blocked rows and of the item's tile.
    for (const dx of [0, 1]) for (const dy of [0, 1]) {
      expect(floor({ x: pet.x + dx, y: pet.y + dy, plane: 0 })).toBe(true);
      expect(pet.x + dx === item.x && pet.y + dy === item.y).toBe(false);
    }
    // Without an arena they keep their `at`.
    const plain = createScenePlayer(DROP_SCENE, SOUTH, DEFS, 0).frame(2);
    expect(plain.objs[0]!.tile).toEqual(sceneTile(SOUTH, [-1, 1]));
  });
});

describe('arena floor', () => {
  // A 3x3 boss at 20,20 of a one-region map, the viewer on the south: the room is not turned on a south-facing slot.
  const A: StageArena = { place: { from: { x: 13, y: 13, plane: 0 }, w: 17, h: 17, planes: [0] }, tile: { x: 20, y: 20, plane: 0 }, size: 3, view: 0 };
  const slot = { tile: { x: 100, y: 100, plane: 0 }, size: 3, orientation: 0 };
  const square = (): MapSquare => ({
    regionId: 0, baseX: 0, baseY: 0, heights: new Int32Array(4 * 64 * 64), underlays: new Uint16Array(4 * 64 * 64).fill(1),
    overlays: new Int16Array(4 * 64 * 64), overlayPaths: new Uint8Array(4 * 64 * 64), overlayRotations: new Uint8Array(4 * 64 * 64),
    settings: new Uint8Array(4 * 64 * 64), locs: [],
  });

  it('maps a stage point back onto the map, turned with the room', () => {
    expect(arenaMapPoint(A, slot, 101.5, 101.5)).toEqual({ x: 21.5, y: 21.5 });
    expect(arenaMapPoint(A, slot, 101.5, 99.5)).toEqual({ x: 21.5, y: 19.5 });
    // A slot facing west (512): the stage's south is the map's east.
    const p = arenaMapPoint(A, { ...slot, orientation: 512 }, 101.5, 99.5);
    expect(p.x).toBeCloseTo(23.5);
    expect(p.y).toBeCloseTo(21.5);
  });

  it('is open where the map has floor and no collision, inside the patch, not raised', () => {
    const q = square();
    q.heights[(0 << 12) | (22 << 6) | 16] = -200;
    const blocked = (x: number, y: number) => (x === 18 && y === 16 ? 0x100 : 0);
    const open = arenaFloor(A, slot, [q], blocked);
    // Stage tile (101, 97) is map (21, 17): open.
    expect(open({ x: 101, y: 97, plane: 0 })).toBe(true);
    expect(open({ x: 98, y: 96, plane: 0 })).toBe(false); // map 18,16: an object
    expect(open({ x: 102, y: 96, plane: 0 })).toBe(false); // map 22,16: raised ground
    expect(open({ x: 101, y: 85, plane: 0 })).toBe(false); // outside the patch
    q.underlays.fill(0);
    expect(open({ x: 101, y: 97, plane: 0 })).toBe(false); // a hole
  });
});
