// Reference tables (RuneLite index/IndexData.load) and group -> files splitting (fs/ArchiveFiles.loadContents).

import type { GroupInfo, ReferenceTable } from '../shared';
import { Reader } from './reader';

const NAMED = 1;
const DIGESTS = 2;
const SIZED = 4;
const UNCOMPRESSED_CRC = 8;

export function decodeReferenceTable(archive: number, data: Uint8Array): ReferenceTable {
  const r = new Reader(data);
  const proto = r.u8();
  if (proto < 5 || proto > 7) throw new Error(`reftable ${archive}: protocol ${proto}`);
  const revision = proto >= 6 ? r.i32() : 0;
  const flags = r.u8();
  const id = (): number => (proto >= 7 ? r.bigSmart() : r.u16());
  const count = id();
  const ids = new Int32Array(count);
  let last = 0;
  for (let i = 0; i < count; i++) ids[i] = last += id();
  const nameHash = new Int32Array(count);
  const crc = new Int32Array(count);
  const csize = new Int32Array(count);
  const usize = new Int32Array(count);
  const version = new Int32Array(count);
  if (flags & NAMED) for (let i = 0; i < count; i++) nameHash[i] = r.i32();
  for (let i = 0; i < count; i++) crc[i] = r.i32();
  if (flags & UNCOMPRESSED_CRC) r.skip(4 * count);
  if (flags & DIGESTS) r.skip(64 * count);
  if (flags & SIZED)
    for (let i = 0; i < count; i++) {
      csize[i] = r.i32();
      usize[i] = r.i32();
    }
  for (let i = 0; i < count; i++) version[i] = r.i32();
  const fileCounts = new Int32Array(count);
  for (let i = 0; i < count; i++) fileCounts[i] = id();
  const fileIds: Int32Array[] = [];
  for (let i = 0; i < count; i++) {
    const f = new Int32Array(fileCounts[i]!);
    let lastFile = 0;
    for (let j = 0; j < f.length; j++) f[j] = lastFile += id();
    fileIds.push(f);
  }
  if (flags & NAMED) for (let i = 0; i < count; i++) r.skip(4 * fileCounts[i]!);
  if (r.remaining !== 0) throw new Error(`reftable ${archive}: ${r.remaining} bytes left over`);

  const groups = new Map<number, GroupInfo>();
  for (let i = 0; i < count; i++) {
    groups.set(ids[i]!, {
      id: ids[i]!,
      crc: crc[i]!,
      version: version[i]!,
      nameHash: nameHash[i]!,
      compressedSize: csize[i]!,
      uncompressedSize: usize[i]!,
      fileIds: fileIds[i]!,
    });
  }
  return { archive, revision, groups };
}

/** Master index 255/255: per archive (crc, version); absent archives are (0, 0). */
export function decodeMasterIndex(data: Uint8Array): { crc: number; version: number }[] {
  const r = new Reader(data);
  const out: { crc: number; version: number }[] = [];
  while (r.remaining >= 8) out.push({ crc: r.i32(), version: r.i32() });
  return out;
}

/** Split a decompressed group into its files, in reference-table order. */
export function splitGroup(data: Uint8Array, fileIds: Int32Array): Map<number, Uint8Array> {
  const out = new Map<number, Uint8Array>();
  const n = fileIds.length;
  if (n === 1) {
    out.set(fileIds[0]!, data);
    return out;
  }
  const chunks = data[data.length - 1]!;
  const r = new Reader(data);
  r.pos = data.length - 1 - chunks * n * 4;
  if (r.pos < 0) throw new Error('group: bad chunk table');
  const sizes = new Int32Array(chunks * n);
  const totals = new Int32Array(n);
  for (let c = 0; c < chunks; c++) {
    let size = 0;
    for (let f = 0; f < n; f++) {
      size += r.i32();
      sizes[c * n + f] = size;
      totals[f] = totals[f]! + size;
    }
  }
  const files = Array.from(totals, (t) => new Uint8Array(t));
  const offsets = new Int32Array(n);
  let pos = 0;
  for (let c = 0; c < chunks; c++) {
    for (let f = 0; f < n; f++) {
      const size = sizes[c * n + f]!;
      files[f]!.set(data.subarray(pos, pos + size), offsets[f]);
      offsets[f] = offsets[f]! + size;
      pos += size;
    }
  }
  for (let f = 0; f < n; f++) out.set(fileIds[f]!, files[f]!);
  return out;
}

/** Name hash of a group or file: Java String.hashCode of the lowercased name. */
export function nameHash(name: string): number {
  let h = 0;
  const s = name.toLowerCase();
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return h;
}
