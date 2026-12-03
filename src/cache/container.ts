// JS5 container (RuneLite fs/Container.decompress): u8 compression, i32 clen, [i32 ulen], payload, [version].
// No XTEA: no group the sim reads is encrypted since rev 237 (docs/cache.md 6).

import { bunzip2 } from './bzip2';

export const Compression = { None: 0, Bzip2: 1, Gzip: 2 } as const;

/** Inflate a gzip member with the platform DecompressionStream (browsers and Node 18+). */
export async function gunzip(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function header(b: Uint8Array): { compression: number; clen: number; ulen: number } {
  if (b.length < 5) throw new Error('container: too short');
  const compression = b[0]!;
  const clen = ((b[1]! << 24) | (b[2]! << 16) | (b[3]! << 8) | b[4]!) | 0;
  if (clen < 0) throw new Error('container: bad length');
  if (compression === Compression.None) {
    if (5 + clen > b.length) throw new Error('container: truncated');
    return { compression, clen, ulen: clen };
  }
  if (compression !== Compression.Bzip2 && compression !== Compression.Gzip)
    throw new Error(`container: unknown compression ${compression}`);
  if (9 + clen > b.length) throw new Error('container: truncated');
  const ulen = ((b[5]! << 24) | (b[6]! << 16) | (b[7]! << 8) | b[8]!) >>> 0;
  return { compression, clen, ulen };
}

/** Decompress one container to its payload bytes. */
export async function decompress(b: Uint8Array): Promise<Uint8Array> {
  const { compression, clen, ulen } = header(b);
  if (compression === Compression.None) return b.subarray(5, 5 + clen);
  const payload = b.subarray(9, 9 + clen);
  const out = compression === Compression.Bzip2 ? bunzip2(payload, ulen) : await gunzip(payload);
  if (out.length !== ulen) throw new Error(`container: size ${out.length} != ${ulen}`);
  return out;
}
