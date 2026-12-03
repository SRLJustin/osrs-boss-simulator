// Offline tests for the byte-level formats: reader smarts, CRC32, containers, reference tables, group split.

import { describe, expect, it } from 'vitest';
import { decompress } from './container';
import { crc32 } from './crc32';
import { Reader } from './reader';
import { decodeMasterIndex, decodeReferenceTable, nameHash, splitGroup } from './reftable';

/** Big-endian writer for building fixtures. */
class W {
  private b: number[] = [];
  u8(v: number): this {
    this.b.push(v & 255);
    return this;
  }
  u16(v: number): this {
    return this.u8(v >> 8).u8(v);
  }
  i32(v: number): this {
    return this.u16(v >>> 16).u16(v & 0xffff);
  }
  raw(a: ArrayLike<number>): this {
    for (let i = 0; i < a.length; i++) this.b.push(a[i]!);
    return this;
  }
  done(): Uint8Array {
    return Uint8Array.from(this.b);
  }
}

describe('Reader', () => {
  it('reads the fixed-width types big-endian and signed where asked', () => {
    const r = new Reader(Uint8Array.from([0xff, 0x80, 0x00, 0x00, 0xff, 0xfe, 0x01, 0x02, 0x03, 0xff, 0xff, 0xff, 0xfe]));
    expect(r.s8()).toBe(-1);
    expect(r.u16()).toBe(0x8000);
    expect(r.s16()).toBe(255);
    expect(r.u8()).toBe(0xfe);
    expect(r.u24()).toBe(0x010203);
    expect(r.i32()).toBe(-2);
    expect(() => r.u8()).toThrow(RangeError);
  });

  it('decodes the smarts like RuneLite InputStream', () => {
    expect(new Reader(Uint8Array.of(0)).shortSmart()).toBe(-64);
    expect(new Reader(Uint8Array.of(127)).shortSmart()).toBe(63);
    expect(new Reader(Uint8Array.of(0x80, 0x00)).shortSmart()).toBe(-16384);
    expect(new Reader(Uint8Array.of(0xff, 0xff)).shortSmart()).toBe(16383);
    expect(new Reader(Uint8Array.of(5)).ushortSmart()).toBe(5);
    expect(new Reader(Uint8Array.of(0x80, 0x80)).ushortSmart()).toBe(128);
    expect(new Reader(Uint8Array.of(0)).ushortSmartMinusOne()).toBe(-1);
    expect(new Reader(Uint8Array.of(0x7f, 0xff)).bigSmart()).toBe(32767);
    expect(new Reader(Uint8Array.of(0x7f, 0xff)).bigSmart2()).toBe(-1);
    expect(new Reader(Uint8Array.of(0x80, 0x01, 0x00, 0x00)).bigSmart()).toBe(65536);
    // 32767 + 32767 + 3 across three ushortsmarts
    expect(new Reader(Uint8Array.of(0xff, 0xff, 0xff, 0xff, 3)).uintSmartShortCompat()).toBe(65537);
  });

  it('reads cp1252 strings and params', () => {
    expect(new Reader(Uint8Array.of(0x41, 0x80, 0x42, 0)).string()).toBe('A' + String.fromCharCode(0x20ac) + 'B');
    const p = new Reader(new W().u8(2).u8(0).u8(0).u16(7).i32(-5).u8(1).u8(0).u16(9).raw([0x68, 0x69, 0]).done()).params();
    expect([...p]).toEqual([
      [7, -5],
      [9, 'hi'],
    ]);
  });
});

describe('crc32', () => {
  it('matches java.util.zip.CRC32 as a signed int', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926 | 0);
    expect(crc32(new TextEncoder().encode('hello'))).toBe(0x3610a686);
  });
});

async function gzip(data: Uint8Array): Promise<Uint8Array> {
  const s = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

describe('container', () => {
  const payload = new TextEncoder().encode('the quick brown fox '.repeat(10));

  it('unwraps an uncompressed container and ignores the version trailer', async () => {
    const c = new W().u8(0).i32(payload.length).raw(payload).u16(7).done();
    expect(await decompress(c)).toEqual(payload);
  });

  it('inflates a gzip container and checks the stated size', async () => {
    const gz = await gzip(payload);
    const c = new W().u8(2).i32(gz.length).i32(payload.length).raw(gz).done();
    expect(await decompress(c)).toEqual(payload);
    const bad = new W().u8(2).i32(gz.length).i32(payload.length + 1).raw(gz).done();
    await expect(decompress(bad)).rejects.toThrow(/size/);
  });

  it('rejects unknown compression and truncation', async () => {
    await expect(decompress(Uint8Array.of(3, 0, 0, 0, 0, 0, 0, 0, 0))).rejects.toThrow(/compression/);
    await expect(decompress(Uint8Array.of(0, 0, 0, 0, 9, 1))).rejects.toThrow(/truncated/);
  });
});

describe('reference table', () => {
  it('decodes a protocol 7 named + sized table with delta-coded ids', () => {
    // groups 3 and 10; group 3 has files 0 and 2, group 10 has file 5
    const t = new W()
      .u8(7)
      .i32(42) // revision
      .u8(1 | 4) // named, sized
      .u16(2) // count (bigsmart < 0x8000)
      .u16(3)
      .u16(7) // ids 3, 10
      .i32(111)
      .i32(222) // name hashes
      .i32(-1)
      .i32(5) // crcs
      .i32(100)
      .i32(200)
      .i32(50)
      .i32(60) // csize, usize per group
      .i32(1)
      .i32(2) // versions
      .u16(2)
      .u16(1) // file counts
      .u16(0)
      .u16(2)
      .u16(5) // file ids
      .i32(0)
      .i32(0)
      .i32(0) // file name hashes
      .done();
    const table = decodeReferenceTable(8, t);
    expect(table.revision).toBe(42);
    const g3 = table.groups.get(3)!;
    expect([g3.crc, g3.nameHash, g3.compressedSize, g3.uncompressedSize, g3.version]).toEqual([-1, 111, 100, 200, 1]);
    expect([...g3.fileIds]).toEqual([0, 2]);
    expect([...table.groups.get(10)!.fileIds]).toEqual([5]);
    expect(() => decodeReferenceTable(8, new W().raw(t).u8(0).done())).toThrow(/left over/);
  });

  it('decodes the master index as (crc, version) pairs', () => {
    expect(decodeMasterIndex(new W().i32(-7).i32(3).i32(0).i32(0).done())).toEqual([
      { crc: -7, version: 3 },
      { crc: 0, version: 0 },
    ]);
  });

  it('name hashes are Java String.hashCode of the lowercased name', () => {
    expect(nameHash('a')).toBe(97);
    expect(nameHash('AB')).toBe(97 * 31 + 98);
    expect(nameHash('p12_full')).toBe(nameHash('P12_FULL'));
  });
});

describe('splitGroup', () => {
  it('returns a one-file group as is', () => {
    const d = Uint8Array.of(1, 2, 3);
    expect(splitGroup(d, Int32Array.of(4)).get(4)).toBe(d);
  });

  it('reassembles files stored chunk-major over two chunks', () => {
    // file A = [1,2,3], file B = [9]; chunk 0: A[0..2) B[0..1); chunk 1: A[2..3) B[] (size deltas per chunk)
    const data = new W()
      .raw([1, 2, 9, 3])
      .i32(2)
      .i32(-1) // chunk 0 sizes 2, 1
      .i32(1)
      .i32(-1) // chunk 1 sizes 1, 0
      .u8(2)
      .done();
    const files = splitGroup(data, Int32Array.of(0, 7));
    expect([...files.get(0)!]).toEqual([1, 2, 3]);
    expect([...files.get(7)!]).toEqual([9]);
  });
});
