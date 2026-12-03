import { describe, expect, it } from 'vitest';
import { VERTEX_BYTES, VertexWriter, WORDS, packAbhsl } from './vertices';

describe('VertexWriter', () => {
  it('reserve hands out words for in-place writes that read back like push', () => {
    const a = new VertexWriter(1);
    a.push(1.5, -2, 3, packAbhsl(200, 3, 0x1234), 7, 256, 512);
    const b = new VertexWriter(1);
    const o = b.reserve(1);
    b.f32[o] = 1.5;
    b.f32[o + 1] = -2;
    b.f32[o + 2] = 3;
    b.i32[o + 3] = packAbhsl(200, 3, 0x1234);
    const h = o * 2 + 8;
    b.i16[h] = 7;
    b.i16[h + 1] = 256;
    b.i16[h + 2] = 512;
    b.i16[h + 3] = 0;
    expect([...b.bytes()]).toEqual([...a.bytes()]);
  });

  it('reserve grows the stream and counts the vertices', () => {
    const w = new VertexWriter(1);
    const o = w.reserve(5);
    expect(o).toBe(0);
    expect(w.count).toBe(5);
    expect(w.reserve(2)).toBe(5 * WORDS);
    expect(w.bytes().byteLength).toBe(7 * VERTEX_BYTES);
  });

  it('append puts the other stream after its own (one upload for opaque then alpha)', () => {
    const opaque = new VertexWriter(1);
    const alpha = new VertexWriter(1);
    opaque.push(1, 2, 3, 10);
    for (let i = 0; i < 4; i++) alpha.push(i, i, i, 20 + i, 1, i, i);
    opaque.append(alpha);
    expect(opaque.count).toBe(5);
    expect(opaque.pos(0)).toEqual([1, 2, 3]);
    expect(opaque.abhsl(0)).toBe(10);
    for (let i = 0; i < 4; i++) {
      expect(opaque.pos(1 + i)).toEqual([i, i, i]);
      expect(opaque.abhsl(1 + i)).toBe(20 + i);
      expect(opaque.tex(1 + i)).toEqual([1, i, i]);
    }
  });
});
