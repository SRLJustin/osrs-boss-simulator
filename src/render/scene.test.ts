import { describe, expect, it } from 'vitest';
import type { TextureDef } from '../shared';
import type { LitModel } from './lighting';
import { emitStatic } from './scene';
import { SceneGrid } from './terrain';
import { OVER_FLOOR_BIAS, VertexWriter, overFloor } from './vertices';

/** One textured face (texture 31, light 90) with plane-solve UVs 1.25..2.0 (whole repeats drop out). */
const face = {
  vertexCount: 3, faceCount: 1,
  vx: Int32Array.of(0, 128, 0), vy: Int32Array.of(0, 0, 0), vz: Int32Array.of(0, 0, 128),
  fa: Int32Array.of(0), fb: Int32Array.of(1), fc: Int32Array.of(2),
  color1: Int32Array.of(90), color2: Int32Array.of(90), color3: Int32Array.of(90),
  alphas: null, priorities: null, bias: null,
  textures: Int16Array.of(31), uvs: Float32Array.of(1.25, 1.5, 2, 1.5, 1.25, 2),
} as unknown as LitModel;
const assets = { texture: (id: number): TextureDef | undefined => (id === 31 ? { id, spriteId: 476, averageHsl: 6089, opaque: true, animDirection: 0, animSpeed: 0 } : undefined) };

describe('emitStatic textures', () => {
  it('draws a loaded texture with its UVs and the face light, not the average colour', () => {
    const op = new VertexWriter(), al = new VertexWriter();
    emitStatic(face, new SceneGrid(0, 0, 4, 4), 0, 64, 64, false, assets, op, al, 0, (id) => (id === 31 ? 2 : -1));
    expect(op.count).toBe(3);
    expect(op.tex(0)).toEqual([3, 64, 128]);
    expect(op.tex(1)).toEqual([3, 256, 128]);
    expect(op.abhsl(0) & 0xffff).toBe(90);
  });

  it('falls back to the shaded average colour until the texture uploads', () => {
    const op = new VertexWriter(), al = new VertexWriter();
    emitStatic(face, new SceneGrid(0, 0, 4, 4), 0, 64, 64, false, assets, op, al, 0, () => -1);
    expect(op.tex(0)[0]).toBe(0);
    expect(op.abhsl(0) & 0xffff).not.toBe(90);
  });
});

describe('emitStatic depth bias', () => {
  it('lifts every loc face over the floor, ground decoration a little more, and keeps a model bias', () => {
    const op = new VertexWriter(), al = new VertexWriter();
    const grid = new SceneGrid(0, 0, 4, 4);
    emitStatic(face, grid, 0, 64, 64, false, assets, op, al, 0, () => -1);
    emitStatic(face, grid, 0, 64, 64, false, assets, op, al, 2, () => -1);
    emitStatic({ ...face, bias: Int8Array.of(10) }, grid, 0, 64, 64, false, assets, op, al, 0, () => -1);
    expect([0, 3, 6].map((i) => (op.abhsl(i) >>> 16) & 255)).toEqual([OVER_FLOOR_BIAS, OVER_FLOOR_BIAS + 2, OVER_FLOOR_BIAS + 10]);
    expect(overFloor(200)).toBe(255);
  });
});
