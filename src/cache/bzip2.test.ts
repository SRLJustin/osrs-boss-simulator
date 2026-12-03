import { describe, expect, it } from 'vitest';
import { bunzip2 } from './bzip2';

function hex(s: string): Uint8Array {
  return Uint8Array.from(s.match(/../g)!.map((h) => parseInt(h, 16)));
}

// Python bz2.compress(data, 1) of the test text below (our own data, no game bytes).
const SAMPLE =
  '425a6831314159265359ff692ee40000577fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffb000e822a91309802300230269a6980002604c4c4c2343231300008c00864c00988c981302323264c4c9a68d3269a6464d34c2031a188d34d32301184260d4a8098268610068346993628d31184c40d1934c46236808c02647a86010d32626234d91a0431310c469826980026981311881931304313264d34c9a3204980026000260000000000000000000000000000000000000000000000000000000005d1d2d30c1c46a6a89d65315ae2f600306ec836870f010224804ca6d8370a960173133bbe108001981b026f7f3fb064ff6d134a152db5db276dd3d41446e372a414d51546e9595c2c6ef7837bbedf859e07042d2dabf09738698babcbfc4e2b030b171b8ec65c3232b306768691c8e4b506b6c56201ab23686e6f36471068803939f2cfc0071cc31cde74690c90042200eaecee744023c8f2f4f65c9d0e8f49f3a68e47d7eea3f88081ea88283841d6ebc28ec4314064d181b087882a6e262b651718931bd92bdaedc7479690ee4889293ee8ef77e504acb7807865fc426266684dce78e77c93d3f41434547494b4d4f515355e5abf3560adaeaf16163e716567683d1e9b516d6fea1ebf67f7fd9d9fa017474b4c30711a9aa275856b8bd800c1bb20da1c3c04089201329b60dc2a5805cc6eef6ffff83845dc914e14243fda4bb90';

function expected(): Uint8Array {
  const text = new TextEncoder().encode('hello hello hello ' + 'a'.repeat(40) + ' world ');
  const out = new Uint8Array(text.length * 3 + 300);
  for (let r = 0; r < 3; r++) out.set(text, r * text.length);
  for (let i = 0; i < 300; i++) out[text.length * 3 + i] = (i * 37 + 11) % 256;
  return out;
}

describe('bzip2', () => {
  it('decodes a stream with its BZh1 header', () => {
    expect(bunzip2(hex(SAMPLE), 0, false)).toEqual(expected());
  });
  it('decodes the JS5 headerless form', () => {
    expect(bunzip2(hex(SAMPLE).subarray(4), 495)).toEqual(expected());
  });
  it('rejects garbage', () => {
    expect(() => bunzip2(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))).toThrow();
  });
});
