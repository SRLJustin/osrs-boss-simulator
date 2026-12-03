// bzip2 decoder written from the format description (Huffman + MTF + RLE2, inverse BWT, RLE1).
// JS5 strips the 4-byte "BZh1" header; pass the payload as stored and headerless = true.

const BLOCK_MAGIC_HI = 0x314159;
const BLOCK_MAGIC_LO = 0x265359;
const END_MAGIC_HI = 0x177245;
const END_MAGIC_LO = 0x385090;
const MAX_GROUPS = 6;
const GROUP_SIZE = 50;
const MAX_CODE_LEN = 20;

class Bits {
  private pos = 0; // bit position
  constructor(private readonly buf: Uint8Array) {}
  bit(): number {
    const byte = this.buf[this.pos >>> 3];
    if (byte === undefined) throw new RangeError('bzip2: unexpected end of data');
    const b = (byte >>> (7 - (this.pos & 7))) & 1;
    this.pos++;
    return b;
  }
  bits(n: number): number {
    let v = 0;
    for (let i = 0; i < n; i++) v = (v << 1) | this.bit();
    return v >>> 0;
  }
}

interface Table {
  minLen: number;
  maxLen: number;
  limit: Int32Array;
  firstCode: Int32Array;
  firstIdx: Int32Array;
  perm: Int32Array;
}

function buildTable(lengths: Uint8Array, alphaSize: number): Table {
  let minLen = 32;
  let maxLen = 0;
  for (let i = 0; i < alphaSize; i++) {
    minLen = Math.min(minLen, lengths[i]!);
    maxLen = Math.max(maxLen, lengths[i]!);
  }
  const perm = new Int32Array(alphaSize);
  let p = 0;
  for (let len = minLen; len <= maxLen; len++)
    for (let s = 0; s < alphaSize; s++) if (lengths[s] === len) perm[p++] = s;
  const limit = new Int32Array(MAX_CODE_LEN + 2);
  const firstCode = new Int32Array(MAX_CODE_LEN + 2);
  const firstIdx = new Int32Array(MAX_CODE_LEN + 2);
  let code = 0;
  let idx = 0;
  for (let len = minLen; len <= maxLen; len++) {
    let count = 0;
    for (let s = 0; s < alphaSize; s++) if (lengths[s] === len) count++;
    firstCode[len] = code;
    firstIdx[len] = idx;
    code += count;
    idx += count;
    limit[len] = code - 1;
    code <<= 1;
  }
  return { minLen, maxLen, limit, firstCode, firstIdx, perm };
}

function decodeSymbol(bits: Bits, t: Table): number {
  let len = t.minLen;
  let code = bits.bits(len);
  while (code > t.limit[len]!) {
    if (++len > t.maxLen) throw new Error('bzip2: bad huffman code');
    code = (code << 1) | bits.bit();
  }
  return t.perm[t.firstIdx[len]! + code - t.firstCode[len]!]!;
}

class Output {
  buf: Uint8Array;
  len = 0;
  constructor(size: number) {
    this.buf = new Uint8Array(Math.max(size, 1024));
  }
  push(b: number): void {
    if (this.len === this.buf.length) {
      const next = new Uint8Array(this.buf.length * 2);
      next.set(this.buf);
      this.buf = next;
    }
    this.buf[this.len++] = b;
  }
}

/** Decode one block's symbols into tt (BWT input bytes); returns the block length. */
function readBlock(bits: Bits, tt: Int32Array): { length: number; origPtr: number } {
  bits.bits(32); // block CRC: the container CRC already covers the bytes
  if (bits.bit()) throw new Error('bzip2: randomised blocks are not supported');
  const origPtr = bits.bits(24);

  // Symbol map: which byte values appear.
  const seqToUnseq: number[] = [];
  const used16 = bits.bits(16);
  for (let i = 0; i < 16; i++) {
    if (used16 & (0x8000 >>> i)) {
      const row = bits.bits(16);
      for (let j = 0; j < 16; j++) if (row & (0x8000 >>> j)) seqToUnseq.push(i * 16 + j);
    }
  }
  if (seqToUnseq.length === 0) throw new Error('bzip2: empty symbol map');
  const alphaSize = seqToUnseq.length + 2;

  const nGroups = bits.bits(3);
  if (nGroups < 2 || nGroups > MAX_GROUPS) throw new Error('bzip2: bad group count');
  const nSelectors = bits.bits(15);
  if (nSelectors < 1) throw new Error('bzip2: no selectors');
  const groupMtf = Array.from({ length: nGroups }, (_, i) => i);
  const selectors = new Uint8Array(nSelectors);
  for (let i = 0; i < nSelectors; i++) {
    let j = 0;
    while (bits.bit()) if (++j >= nGroups) throw new Error('bzip2: bad selector');
    const g = groupMtf[j]!;
    groupMtf.splice(j, 1);
    groupMtf.unshift(g);
    selectors[i] = g;
  }

  const tables: Table[] = [];
  for (let g = 0; g < nGroups; g++) {
    const lengths = new Uint8Array(alphaSize);
    let len = bits.bits(5);
    for (let s = 0; s < alphaSize; s++) {
      for (;;) {
        if (len < 1 || len > MAX_CODE_LEN) throw new Error('bzip2: bad code length');
        if (!bits.bit()) break;
        len += bits.bit() ? -1 : 1;
      }
      lengths[s] = len;
    }
    tables.push(buildTable(lengths, alphaSize));
  }

  // Huffman -> RLE2 runs + MTF indices -> bytes into tt.
  const eob = alphaSize - 1;
  const mtf = Array.from({ length: seqToUnseq.length }, (_, i) => i);
  let n = 0;
  let selector = 0;
  let left = 0;
  let table = tables[0]!;
  let run = 0;
  let runBit = 1;
  const flushRun = (): void => {
    if (run === 0) return;
    const b = seqToUnseq[mtf[0]!]!;
    if (n + run > tt.length) throw new Error('bzip2: block too large');
    for (let i = 0; i < run; i++) tt[n++] = b;
    run = 0;
    runBit = 1;
  };
  for (;;) {
    if (left === 0) {
      if (selector >= nSelectors) throw new Error('bzip2: ran out of selectors');
      table = tables[selectors[selector++]!]!;
      left = GROUP_SIZE;
    }
    left--;
    const sym = decodeSymbol(bits, table);
    if (sym <= 1) {
      run += runBit << sym; // RUNA adds 1 * runBit, RUNB 2 * runBit
      runBit <<= 1;
      continue;
    }
    flushRun();
    if (sym === eob) break;
    const idx = sym - 1;
    const v = mtf[idx]!;
    mtf.splice(idx, 1);
    mtf.unshift(v);
    if (n >= tt.length) throw new Error('bzip2: block too large');
    tt[n++] = seqToUnseq[v]!;
  }
  if (origPtr >= n) throw new Error('bzip2: bad origPtr');
  return { length: n, origPtr };
}

/** Inverse BWT on tt[0..length) (low byte = data), then undo RLE1 into out. */
function emitBlock(tt: Int32Array, length: number, origPtr: number, out: Output): void {
  const counts = new Int32Array(256);
  for (let i = 0; i < length; i++) {
    const b = tt[i]! & 0xff;
    counts[b] = counts[b]! + 1;
  }
  const start = new Int32Array(256);
  for (let i = 1; i < 256; i++) start[i] = start[i - 1]! + counts[i - 1]!;
  for (let i = 0; i < length; i++) {
    const b = tt[i]! & 0xff;
    const j = start[b]!;
    start[b] = j + 1;
    tt[j] = tt[j]! | (i << 8);
  }
  let pos = tt[origPtr]! >>> 8;
  let last = -1;
  let same = 0;
  for (let i = 0; i < length; i++) {
    const entry = tt[pos]!;
    const b = entry & 0xff;
    pos = entry >>> 8;
    if (same === 4) {
      for (let k = 0; k < b; k++) out.push(last);
      same = 0;
      last = -1;
      continue;
    }
    if (b === last) same++;
    else {
      last = b;
      same = 1;
    }
    out.push(b);
  }
}

/**
 * Decompress a bzip2 stream. headerless = the JS5 form without "BZh1"; expectedSize sizes the output buffer.
 */
export function bunzip2(data: Uint8Array, expectedSize = 0, headerless = true): Uint8Array {
  let level = 1;
  let body = data;
  if (!headerless) {
    if (data[0] !== 0x42 || data[1] !== 0x5a || data[2] !== 0x68) throw new Error('bzip2: bad header');
    level = data[3]! - 0x30;
    body = data.subarray(4);
  }
  if (level < 1 || level > 9) throw new Error('bzip2: bad block size');
  const bits = new Bits(body);
  const tt = new Int32Array(level * 100000);
  const out = new Output(expectedSize);
  for (;;) {
    const hi = bits.bits(24);
    const lo = bits.bits(24);
    if (hi === END_MAGIC_HI && lo === END_MAGIC_LO) break;
    if (hi !== BLOCK_MAGIC_HI || lo !== BLOCK_MAGIC_LO) throw new Error('bzip2: bad block magic');
    tt.fill(0);
    const { length, origPtr } = readBlock(bits, tt);
    emitBlock(tt, length, origPtr, out);
  }
  return out.buf.subarray(0, out.len);
}
