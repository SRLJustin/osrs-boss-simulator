// Big-endian byte reader with the cache's smart and string encodings (RuneLite io/InputStream).

// cp1252 code points for bytes 128..159; 0 = undefined (read as '?').
const CP1252 = [
  0x20ac, 0, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0, 0x017d, 0,
  0, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0, 0x017e, 0x0178,
];

const F32 = new Float32Array(1);
const F32_BITS = new Int32Array(F32.buffer);

export class Reader {
  pos = 0;
  constructor(readonly buf: Uint8Array) {}

  get length(): number {
    return this.buf.length;
  }
  get remaining(): number {
    return this.buf.length - this.pos;
  }

  private at(i: number): number {
    const v = this.buf[i];
    if (v === undefined) throw new RangeError(`read past end (${i} >= ${this.buf.length})`);
    return v;
  }

  peek(): number {
    return this.at(this.pos);
  }
  u8(): number {
    return this.at(this.pos++);
  }
  s8(): number {
    return (this.u8() << 24) >> 24;
  }
  u16(): number {
    return (this.u8() << 8) | this.u8();
  }
  s16(): number {
    return (this.u16() << 16) >> 16;
  }
  u24(): number {
    return (this.u8() << 16) | (this.u8() << 8) | this.u8();
  }
  i32(): number {
    return ((this.u8() << 24) | (this.u8() << 16) | (this.u8() << 8) | this.u8()) | 0;
  }
  /** Big-endian IEEE float. */
  f32(): number {
    F32_BITS[0] = this.i32();
    return F32[0]!;
  }
  /** i64 as a JS number (precision lost above 2^53). */
  i64(): number {
    const hi = this.i32();
    const lo = this.i32() >>> 0;
    return hi * 4294967296 + lo;
  }
  skip(n: number): void {
    this.pos += n;
  }
  bytes(n: number): Uint8Array {
    if (this.pos + n > this.buf.length) throw new RangeError('read past end');
    const out = this.buf.subarray(this.pos, this.pos + n);
    this.pos += n;
    return out;
  }

  /** readBigSmart: top bit set -> i32 & 0x7fffffff, else u16. */
  bigSmart(): number {
    return this.peek() < 128 ? this.u16() : this.i32() & 0x7fffffff;
  }
  /** readBigSmart2: like bigSmart, but u16 32767 -> -1. */
  bigSmart2(): number {
    if (this.peek() >= 128) return this.i32() & 0x7fffffff;
    const v = this.u16();
    return v === 32767 ? -1 : v;
  }
  /** readShortSmart: -64..63 in one byte, else u16 - 0xc000. */
  shortSmart(): number {
    return this.peek() < 128 ? this.u8() - 64 : this.u16() - 0xc000;
  }
  /** readUnsignedShortSmart: 0..127 in one byte, else u16 - 0x8000. */
  ushortSmart(): number {
    return this.peek() < 128 ? this.u8() : this.u16() - 0x8000;
  }
  ushortSmartMinusOne(): number {
    return this.peek() < 128 ? this.u8() - 1 : this.u16() - 0x8001;
  }
  /** readUnsignedIntSmartShortCompat: ushortsmarts summed while each is 32767. */
  uintSmartShortCompat(): number {
    let total = 0;
    let v = this.ushortSmart();
    while (v === 32767) {
      total += 32767;
      v = this.ushortSmart();
    }
    return total + v;
  }
  /** 0-terminated cp1252 string. */
  string(): string {
    let s = '';
    for (;;) {
      let c = this.u8();
      if (c === 0) return s;
      if (c >= 128 && c < 160) c = CP1252[c - 128] || 0x3f;
      s += String.fromCharCode(c);
    }
  }
  /** readParams: u8 n; each u8 type, u24 key, type 1 string / 2 long / else i32. */
  params(): Map<number, number | string> {
    const out = new Map<number, number | string>();
    const n = this.u8();
    for (let i = 0; i < n; i++) {
      const type = this.u8();
      const key = this.u24();
      out.set(key, type === 1 ? this.string() : type === 2 ? this.i64() : this.i32());
    }
    return out;
  }
}
