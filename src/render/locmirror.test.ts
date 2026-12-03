// Loc op 62 (mirror): decode and the client's model-data rule.

import { describe, expect, it } from 'vitest';
import type { Assets, LocDef } from '../shared';
import { decodeLoc } from '../cache/config/loc';
import { ModelStore, locMirrored, mirrorModel } from './models';
import { testModel } from './testModel';

const base = (models: LocDef['models'], mirror?: boolean): LocDef => ({
  ...decodeLoc(1, Uint8Array.of(0)),
  models,
  ...(mirror ? { mirror } : {}),
});

describe('loc mirror (op 62)', () => {
  it('decodes op 62 as mirror, absent otherwise', () => {
    // Old code skipped op 62.
    expect(decodeLoc(1, Uint8Array.of(62, 0)).mirror).toBe(true);
    expect(decodeLoc(1, Uint8Array.of(0)).mirror).toBeUndefined();
  });

  it('typed models mirror on op 62 XOR rotation > 3; the shape-agnostic list only flips for shape 2', () => {
    const typed = (m?: boolean) => base([{ model: 5, shape: 10 }], m);
    expect([0, 3, 4, 7].map((r) => locMirrored(typed(true), 10, r))).toEqual([true, true, false, false]);
    expect([0, 3, 4, 7].map((r) => locMirrored(typed(), 10, r))).toEqual([false, false, true, true]);
    const any = base([{ model: 5, shape: -1 }], true);
    expect([locMirrored(any, 10, 0), locMirrored(any, 10, 5), locMirrored(any, 2, 5), locMirrored(any, 2, 1)]).toEqual([true, true, false, true]);
  });

  it('negates z and swaps the first and third vertex of each face', () => {
    const m = mirrorModel(testModel({ verts: [[1, 2, 3], [4, 5, -6], [7, 8, 9]], faces: [[0, 1, 2]] }));
    expect([...m.vertexZ]).toEqual([-3, 6, -9]);
    expect([...m.vertexX]).toEqual([1, 4, 7]);
    expect([m.faceA[0], m.faceB[0], m.faceC[0]]).toEqual([2, 1, 0]);
  });

  it('ModelStore draws a mirrored loc with z negated before the turn', () => {
    const model = testModel({ verts: [[10, 0, 40], [20, 0, 50], [30, 0, 60]], faces: [[0, 1, 2]] });
    const defs = new Map<number, LocDef>([[1, base([{ model: 9, shape: 10 }])], [2, base([{ model: 9, shape: 10 }], true)]]);
    const assets = { loc: (id: number) => defs.get(id), model: () => model } as unknown as Assets;
    const store = new ModelStore(assets);
    const plain = store.loc(1, 10, 0)!;
    // Old code: op 62 ignored, both alike.
    const mirrored = store.loc(2, 10, 0)!;
    expect([...mirrored.vz]).toEqual([...plain.vz].map((z) => -z));
    expect([...mirrored.vx]).toEqual([...plain.vx]);
    // One quarter turn (x' = z, z' = -x) after the mirror: x takes the mirrored z.
    expect([...store.loc(2, 10, 1)!.vx]).toEqual([-40, -50, -60]);
  });
});
