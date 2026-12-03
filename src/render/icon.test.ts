import { describe, expect, it } from 'vitest';
import type { ModelData, ObjDef } from '../shared';
import { ICON_H, ICON_SHADOW, ICON_W, drawShadow, fillTriangle, rasterIcon, stackDef, type IconDefs } from './icon';
import { createPalette } from './palette';
import { testModel } from './testModel';

// A 40x40 square in the x/y plane facing the icon camera (flat shaded), drawn at zoom2d 1024: screen = v / 2 + 16.
const square = testModel({
  verts: [[-20, -20, 0], [20, -20, 0], [20, 20, 0], [-20, 20, 0]],
  faces: [[0, 2, 1], [0, 3, 2]],
  renderTypes: [1, 1],
  colors: [(10 << 10) | (5 << 7) | 60, (10 << 10) | (5 << 7) | 60],
});

function obj(over: Partial<ObjDef> = {}): ObjDef {
  return {
    id: 1, name: 'x', inventoryModel: 50, zoom2d: 1024, xan2d: 0, yan2d: 0, zan2d: 0, offsetX2d: 0, offsetY2d: 0,
    stackable: false, members: false, iops: [], ops: [], wearPos1: -1, wearPos2: -1, wearPos3: -1,
    male: { models: [] } as unknown as ObjDef['male'], female: { models: [] } as unknown as ObjDef['female'],
    maleHead: [], femaleHead: [], recolor: null, retexture: null, countObj: [], countCo: [],
    resizeX: 128, resizeY: 128, resizeZ: 128, ambient: 0, contrast: 0, notedTemplate: -1, notedId: -1,
    params: {} as ObjDef['params'], ...over,
  };
}

const palette = createPalette(0.6);
const defs = (objs: ObjDef[], models: Record<number, ModelData>): IconDefs => ({
  obj: (id) => objs.find((o) => o.id === id),
  model: (id) => models[id],
  texture: () => undefined,
});
const at = (px: Uint32Array, x: number, y: number): number => px[y * ICON_W + x]!;

describe('rasterIcon', () => {
  it('projects at zoom 512 about (16, 16) with a 1-px border and the inventory shadow', () => {
    const px = rasterIcon(defs([], { 50: square }), obj(), palette)!;
    expect(px.length).toBe(ICON_W * ICON_H);
    // Square spans x 6..26, y 11..31 (yOffset = modelHeight / 2 = 10).
    const fill = at(px, 16, 20);
    expect(fill).not.toBe(0);
    expect(fill).not.toBe(1);
    expect(at(px, 6, 11)).toBe(fill);
    expect(at(px, 25, 30)).toBe(fill);
    expect(at(px, 5, 20)).toBe(1);
    expect(at(px, 26, 20)).toBe(1);
    expect(at(px, 16, 10)).toBe(1);
    expect(at(px, 27, 20)).toBe(ICON_SHADOW);
    expect(at(px, 2, 2)).toBe(0);
  });

  it('culls the back of the model (reversed winding draws nothing)', () => {
    const back = testModel({ verts: [[-20, -20, 0], [20, -20, 0], [20, 20, 0]], faces: [[0, 1, 2]], renderTypes: [1] });
    const px = rasterIcon(defs([], { 50: back }), obj(), palette, 0, 0)!;
    expect(px.every((p) => p === 0)).toBe(true);
  });

  it('is null until the inventory model is loaded', () => {
    expect(rasterIcon(defs([], {}), obj(), palette)).toBeNull();
  });
});

describe('stackDef', () => {
  const coins = obj({ id: 995, countObj: [996, 997, 0, 0, 0, 0, 0, 0, 0, 0], countCo: [2, 100, 0, 0, 0, 0, 0, 0, 0, 0] });
  const d = defs([coins, obj({ id: 996 }), obj({ id: 997 })], {});

  it('picks the highest countCo the quantity reaches', () => {
    expect(stackDef(d, coins, 1).id).toBe(995);
    expect(stackDef(d, coins, 2).id).toBe(996);
    expect(stackDef(d, coins, 99).id).toBe(996);
    expect(stackDef(d, coins, 5000).id).toBe(997);
  });

  it('falls back to the base def while the stack def is not loaded', () => {
    expect(stackDef(defs([coins], {}), coins, 5000).id).toBe(995);
  });
});

describe('icon pixels', () => {
  it('blends a transparent face over what is below (alpha = weight of the old pixel)', () => {
    const px = new Uint32Array(ICON_W * ICON_H);
    const white = palette[127]!;
    fillTriangle(px, palette, 0, 0, 0, 10, 10, 0, 0, 0, 0, 0);
    const below = px[1 * ICON_W + 1]!;
    fillTriangle(px, palette, 0, 0, 0, 10, 10, 0, 127, 127, 127, 128);
    const mixed = px[1 * ICON_W + 1]!;
    const ch = (c: number, s: number): number => (c >> s) & 255;
    expect(ch(mixed, 16)).toBe(((ch(white, 16) * 128) >> 8) + ((ch(below, 16) * 128) >> 8));
  });

  it('shadow fills empty pixels south-east of filled ones', () => {
    const px = new Uint32Array(ICON_W * ICON_H);
    px[5 * ICON_W + 5] = 0xffffff;
    drawShadow(px, ICON_SHADOW);
    expect(px[6 * ICON_W + 6]).toBe(ICON_SHADOW);
    expect(px[6 * ICON_W + 5]).toBe(0);
  });
});
