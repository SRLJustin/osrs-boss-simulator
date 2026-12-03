// Interleaved vertex stream, 24 bytes per vertex (RuneLite VAO layout, docs/render.md 12.2):
// f32 x, y, z | i32 abhsl (alpha << 24 | bias << 16 | hsl) | i16 texture id + 1, u, v (* 256), flags
// (flags 1 = smooth-only colour, used where corners carry different hues).

export const VERTEX_BYTES = 24;
export const WORDS = VERTEX_BYTES / 4;

export class VertexWriter {
  private buf: ArrayBuffer;
  /** Views over the stream; replaced when it grows, so read them after reserve(). */
  f32: Float32Array;
  i32: Int32Array;
  i16: Int16Array;
  /** Vertices written. */
  count = 0;

  constructor(initialVertices = 4096) {
    this.buf = new ArrayBuffer(initialVertices * VERTEX_BYTES);
    this.f32 = new Float32Array(this.buf);
    this.i32 = new Int32Array(this.buf);
    this.i16 = new Int16Array(this.buf);
  }

  reset(): void {
    this.count = 0;
  }

  private grow(): void {
    const next = new ArrayBuffer(this.buf.byteLength * 2);
    new Uint8Array(next).set(new Uint8Array(this.buf));
    this.buf = next;
    this.f32 = new Float32Array(next);
    this.i32 = new Int32Array(next);
    this.i16 = new Int16Array(next);
  }

  push(x: number, y: number, z: number, abhsl: number, tex = 0, u = 0, v = 0, flags = 0): void {
    if ((this.count + 1) * VERTEX_BYTES > this.buf.byteLength) this.grow();
    const w = this.count * WORDS;
    this.f32[w] = x;
    this.f32[w + 1] = y;
    this.f32[w + 2] = z;
    this.i32[w + 3] = abhsl;
    const h = w * 2 + 8;
    this.i16[h] = tex;
    this.i16[h + 1] = u;
    this.i16[h + 2] = v;
    this.i16[h + 3] = flags;
    this.count++;
  }

  /**
   * Room for `n` more vertices, counted as written; returns the f32/i32 word index of the first. The caller
   * writes every field (WORDS words per vertex, the i16 fields at word * 2 + 8). Hot loops use this instead of
   * push(): a call that is not inlined boxes its float arguments.
   */
  reserve(n: number): number {
    while ((this.count + n) * VERTEX_BYTES > this.buf.byteLength) this.grow();
    const w = this.count * WORDS;
    this.count += n;
    return w;
  }

  /** Append every vertex of `other` after this writer's own (one contiguous upload for two streams). */
  append(other: VertexWriter): void {
    while ((this.count + other.count) * VERTEX_BYTES > this.buf.byteLength) this.grow();
    new Uint8Array(this.buf, this.count * VERTEX_BYTES).set(other.bytes());
    this.count += other.count;
  }

  /** Bytes written so far (a view, valid until the next push). */
  bytes(): Uint8Array {
    return new Uint8Array(this.buf, 0, this.count * VERTEX_BYTES);
  }

  /** Position of vertex i (picking, tests). */
  pos(i: number): [number, number, number] {
    const w = i * WORDS;
    return [this.f32[w]!, this.f32[w + 1]!, this.f32[w + 2]!];
  }

  abhsl(i: number): number {
    return this.i32[i * WORDS + 3]!;
  }

  /** Texture layer + 1, u, v (* 256) of vertex i (tests). */
  tex(i: number): [number, number, number] {
    const h = i * WORDS * 2 + 8;
    return [this.i16[h]!, this.i16[h + 1]!, this.i16[h + 2]!];
  }
}

/**
 * Depth bias (vert shader: clip z += bias / 128) on every loc and dynamic model face. The client paints a tile's
 * floor before the locs and actors on it (as the client does, no depth test), so the floor never hides them;
 * with a depth buffer a model's faces at ground height (Verzik's and Xarpus' shadow discs, flat bases, ground
 * spotanims) fought the coplanar floor as speckle that moved with the npc. 128 = view depth d / (2 * NEAR + 1)
 * nearer, about 20 units at the orbit distance. Own value.
 */
export const OVER_FLOOR_BIAS = 128;

/** A model face's own bias (signed byte, read unsigned like the shader) plus the floor bias, clamped to the byte. */
export function overFloor(bias: number): number {
  return Math.min(255, (bias & 255) + OVER_FLOOR_BIAS);
}

export function packAbhsl(alpha: number, bias: number, hsl: number): number {
  return ((alpha & 255) << 24) | ((bias & 255) << 16) | (hsl & 0xffff);
}
