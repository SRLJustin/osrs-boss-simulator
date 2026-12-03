// Models, archive 7 (RuneLite ModelLoader: decodeType3/2/1/old + ModelDefinition computeNormals,
// computeTextureUVCoordinates, computeAnimationTables). The trailer's last two bytes pick the variant.

import type { ModelData } from '../shared';
import { Reader } from './reader';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
export type ModelFormat = 'type3' | 'type2' | 'type1' | 'old';

export function modelFormat(b: Uint8Array): ModelFormat {
  const a = b[b.length - 2];
  const z = b[b.length - 1];
  if (a === 0xff && z === 0xfd) return 'type3';
  if (a === 0xff && z === 0xfe) return 'type2';
  if (a === 0xff && z === 0xff) return 'type1';
  return 'old';
}

/** Raw fields shared by all variants before post-processing. */
interface Raw {
  vertexCount: number;
  faceCount: number;
  vx: Int32Array;
  vy: Int32Array;
  vz: Int32Array;
  fa: Int32Array;
  fb: Int32Array;
  fc: Int32Array;
  colors: Uint16Array;
  renderTypes: Int8Array | null;
  priorities: Int8Array | null;
  priority: number;
  alphas: Uint8Array | null;
  faceSkins: Int32Array | null;
  textures: Int16Array | null;
  texCoords: Int8Array | null;
  texTypes: Int8Array | null;
  texP: Int32Array | null;
  texM: Int32Array | null;
  texN: Int32Array | null;
  vertexSkins: Int32Array | null;
  bones: { bone: number; scale: number }[][] | null;
  bias: Int8Array | null;
}

function emptyRaw(vertexCount: number, faceCount: number): Raw {
  return {
    vertexCount,
    faceCount,
    vx: new Int32Array(vertexCount),
    vy: new Int32Array(vertexCount),
    vz: new Int32Array(vertexCount),
    fa: new Int32Array(faceCount),
    fb: new Int32Array(faceCount),
    fc: new Int32Array(faceCount),
    colors: new Uint16Array(faceCount),
    renderTypes: null,
    priorities: null,
    priority: 0,
    alphas: null,
    faceSkins: null,
    textures: null,
    texCoords: null,
    texTypes: null,
    texP: null,
    texM: null,
    texN: null,
    vertexSkins: null,
    bones: null,
    bias: null,
  };
}

/** Vertex deltas: one flag byte per vertex from flags, short-smart x/y/z from three streams. */
function readVertices(m: Raw, flags: Reader, xs: Reader, ys: Reader, zs: Reader, skins: Reader | null): void {
  let x = 0;
  let y = 0;
  let z = 0;
  for (let v = 0; v < m.vertexCount; v++) {
    const f = flags.u8();
    x += f & 1 ? xs.shortSmart() : 0;
    y += f & 2 ? ys.shortSmart() : 0;
    z += f & 4 ? zs.shortSmart() : 0;
    m.vx[v] = x;
    m.vy[v] = y;
    m.vz[v] = z;
    if (skins) m.vertexSkins![v] = skins.u8();
  }
}

function readBones(m: Raw, r: Reader): void {
  const bones: { bone: number; scale: number }[][] = [];
  for (let v = 0; v < m.vertexCount; v++) {
    const n = r.u8();
    const list: { bone: number; scale: number }[] = [];
    for (let i = 0; i < n; i++) list.push({ bone: r.u8(), scale: r.u8() });
    bones.push(list);
  }
  m.bones = bones;
}

/** Strip-coded face indices: type byte per face from types, short-smart deltas from idx. */
function readFaces(m: Raw, idx: Reader, types: Reader): void {
  let a = 0;
  let b = 0;
  let c = 0;
  let last = 0;
  for (let f = 0; f < m.faceCount; f++) {
    const t = types.u8();
    if (t === 1) {
      a = idx.shortSmart() + last;
      b = idx.shortSmart() + a;
      c = idx.shortSmart() + b;
      last = c;
    } else if (t === 2) {
      b = c;
      c = idx.shortSmart() + last;
      last = c;
    } else if (t === 3) {
      a = c;
      c = idx.shortSmart() + last;
      last = c;
    } else if (t === 4) {
      const swap = a;
      a = b;
      b = swap;
      c = idx.shortSmart() + last;
      last = c;
    }
    m.fa[f] = a;
    m.fb[f] = b;
    m.fc[f] = c;
  }
}

const at = (b: Uint8Array, pos: number): Reader => {
  const r = new Reader(b);
  r.pos = pos;
  return r;
};

/** type3 (FF FD) and type1 (FF FF): textured triangles with render types 0-3. */
function decodeNew(b: Uint8Array, type3: boolean): Raw {
  const h = at(b, b.length - (type3 ? 26 : 23));
  const vertexCount = h.u16();
  const faceCount = h.u16();
  const texCount = h.u8();
  const hasRenderTypes = h.u8() === 1;
  const priority = h.u8();
  const hasAlpha = h.u8() === 1;
  const hasFaceSkins = h.u8() === 1;
  const hasTextures = h.u8() === 1;
  const hasVertexSkins = h.u8() === 1;
  const hasBones = type3 && h.u8() === 1;
  const vxLen = h.u16();
  const vyLen = h.u16();
  const vzLen = h.u16();
  const faceIdxLen = h.u16();
  const texCoordLen = h.u16();
  const skinLen = type3 ? h.u16() : 0;

  const m = emptyRaw(vertexCount, faceCount);
  let simple = 0;
  let complex = 0;
  let cube = 0;
  if (texCount > 0) {
    m.texTypes = new Int8Array(texCount);
    const t = at(b, 0);
    for (let i = 0; i < texCount; i++) {
      const v = t.s8();
      m.texTypes[i] = v;
      if (v === 0) simple++;
      if (v >= 1 && v <= 3) complex++;
      if (v === 2) cube++;
    }
  }
  let p = texCount + vertexCount;
  const oRenderTypes = p;
  if (hasRenderTypes) p += faceCount;
  const oFaceTypes = p;
  p += faceCount;
  const oPriorities = p;
  if (priority === 255) p += faceCount;
  const oFaceSkins = p;
  if (hasFaceSkins) p += faceCount;
  const oVertexSkins = p;
  if (type3) p += skinLen;
  else if (hasVertexSkins) p += vertexCount;
  const oAlpha = p;
  if (hasAlpha) p += faceCount;
  const oFaceIdx = p;
  p += faceIdxLen;
  const oTextures = p;
  if (hasTextures) p += faceCount * 2;
  const oTexCoords = p;
  p += texCoordLen;
  const oColors = p;
  p += faceCount * 2;
  const oVx = p;
  p += vxLen;
  const oVy = p;
  p += vyLen;
  const oVz = p;
  p += vzLen;
  const oSimple = p;
  p += simple * 6;
  p += complex * 6 + complex * 6 + complex * 2 + complex; // scale, rotation, direction, speed blocks (unused)
  p += complex * 2 + cube * 2;
  const oTrailer = p;

  if (hasVertexSkins) m.vertexSkins = new Int32Array(vertexCount);
  if (hasRenderTypes) m.renderTypes = new Int8Array(faceCount);
  if (priority === 255) m.priorities = new Int8Array(faceCount);
  else m.priority = (priority << 24) >> 24;
  if (hasAlpha) m.alphas = new Uint8Array(faceCount);
  if (hasFaceSkins) m.faceSkins = new Int32Array(faceCount);
  if (hasTextures) m.textures = new Int16Array(faceCount);
  if (hasTextures && texCount > 0) m.texCoords = new Int8Array(faceCount);
  if (texCount > 0) {
    m.texP = new Int32Array(texCount);
    m.texM = new Int32Array(texCount);
    m.texN = new Int32Array(texCount);
  }

  const skins = at(b, oVertexSkins);
  readVertices(m, at(b, texCount), at(b, oVx), at(b, oVy), at(b, oVz), hasVertexSkins ? skins : null);
  if (hasBones) readBones(m, skins);

  const colors = at(b, oColors);
  const rt = at(b, oRenderTypes);
  const pr = at(b, oPriorities);
  const al = at(b, oAlpha);
  const fs = at(b, oFaceSkins);
  const tx = at(b, oTextures);
  const tc = at(b, oTexCoords);
  for (let f = 0; f < faceCount; f++) {
    m.colors[f] = colors.u16();
    if (m.renderTypes) m.renderTypes[f] = rt.s8();
    if (m.priorities) m.priorities[f] = pr.s8();
    if (m.alphas) m.alphas[f] = al.u8();
    if (m.faceSkins) m.faceSkins[f] = fs.u8();
    if (m.textures) {
      m.textures[f] = tx.u16() - 1;
      if (m.texCoords && m.textures[f] !== -1) m.texCoords[f] = tc.u8() - 1;
    }
  }
  readFaces(m, at(b, oFaceIdx), at(b, oFaceTypes));

  const ti = at(b, oSimple);
  for (let i = 0; i < texCount; i++) {
    if ((m.texTypes![i]! & 0xff) === 0) {
      m.texP![i] = ti.s16();
      m.texM![i] = ti.s16();
      m.texN![i] = ti.s16();
    }
  }
  const tr = at(b, oTrailer);
  if (tr.u8() !== 0) tr.skip(10); // 3 x u16 + i32, unused
  if (type3 && tr.u8() === 1) {
    m.bias = new Int8Array(faceCount);
    for (let f = 0; f < faceCount; f++) m.bias[f] = tr.s8();
  }
  return m;
}

/** type2 (FF FE) and the old format: texture flag byte per face (bit 0 flat, bit 1 textured, >>2 tex face). */
function decodeOldStyle(b: Uint8Array, type2: boolean): Raw {
  const h = at(b, b.length - (type2 ? 23 : 18));
  const vertexCount = h.u16();
  const faceCount = h.u16();
  const texCount = h.u8();
  const isTextured = h.u8() === 1;
  const priority = h.u8();
  const hasAlpha = h.u8() === 1;
  const hasFaceSkins = h.u8() === 1;
  const hasVertexSkins = h.u8() === 1;
  const hasBones = type2 && h.u8() === 1;
  const vxLen = h.u16();
  const vyLen = h.u16();
  const vzLen = h.u16();
  const faceIdxLen = h.u16();
  const skinLen = type2 ? h.u16() : 0;

  let p = vertexCount;
  const oFaceTypes = p;
  p += faceCount;
  const oPriorities = p;
  if (priority === 255) p += faceCount;
  const oFaceSkins = p;
  if (hasFaceSkins) p += faceCount;
  const oTexFlags = p;
  if (isTextured) p += faceCount;
  const oVertexSkins = p;
  if (type2) p += skinLen;
  else if (hasVertexSkins) p += vertexCount;
  const oAlpha = p;
  if (hasAlpha) p += faceCount;
  const oFaceIdx = p;
  p += faceIdxLen;
  const oColors = p;
  p += faceCount * 2;
  const oTexIdx = p;
  p += texCount * 6;
  const oVx = p;
  p += vxLen;
  const oVy = p;
  p += vyLen;
  const oVz = p;
  p += vzLen;
  const oTrailer = p;

  const m = emptyRaw(vertexCount, faceCount);
  if (texCount > 0) {
    m.texTypes = new Int8Array(texCount);
    m.texP = new Int32Array(texCount);
    m.texM = new Int32Array(texCount);
    m.texN = new Int32Array(texCount);
  }
  if (hasVertexSkins) m.vertexSkins = new Int32Array(vertexCount);
  if (isTextured) {
    m.renderTypes = new Int8Array(faceCount);
    m.texCoords = new Int8Array(faceCount);
    m.textures = new Int16Array(faceCount);
  }
  if (priority === 255) m.priorities = new Int8Array(faceCount);
  else m.priority = (priority << 24) >> 24;
  if (hasAlpha) m.alphas = new Uint8Array(faceCount);
  if (hasFaceSkins) m.faceSkins = new Int32Array(faceCount);

  const skins = at(b, oVertexSkins);
  readVertices(m, at(b, 0), at(b, oVx), at(b, oVy), at(b, oVz), hasVertexSkins ? skins : null);
  if (hasBones) readBones(m, skins);

  let usesRenderTypes = false;
  let usesTextures = false;
  const colors = at(b, oColors);
  const tf = at(b, oTexFlags);
  const pr = at(b, oPriorities);
  const al = at(b, oAlpha);
  const fs = at(b, oFaceSkins);
  for (let f = 0; f < faceCount; f++) {
    m.colors[f] = colors.u16();
    if (isTextured) {
      const flags = tf.u8();
      if (flags & 1) {
        m.renderTypes![f] = 1;
        usesRenderTypes = true;
      } else m.renderTypes![f] = 0;
      if (flags & 2) {
        m.texCoords![f] = flags >> 2;
        m.textures![f] = m.colors[f]!; // Int16Array wraps 0xffff to -1 like the Java (short) cast
        m.colors[f] = 127;
        if (m.textures![f] !== -1) usesTextures = true;
      } else {
        m.texCoords![f] = -1;
        m.textures![f] = -1;
      }
    }
    if (m.priorities) m.priorities[f] = pr.s8();
    if (m.alphas) m.alphas[f] = al.u8();
    if (m.faceSkins) m.faceSkins[f] = fs.u8();
  }
  readFaces(m, at(b, oFaceIdx), at(b, oFaceTypes));

  const ti = at(b, oTexIdx);
  for (let i = 0; i < texCount; i++) {
    m.texTypes![i] = 0;
    m.texP![i] = ti.u16();
    m.texM![i] = ti.u16();
    m.texN![i] = ti.u16();
  }
  if (type2) {
    const tr = at(b, oTrailer);
    if (tr.u8() === 1) {
      m.bias = new Int8Array(faceCount);
      for (let f = 0; f < faceCount; f++) m.bias[f] = tr.s8();
    }
  }
  // A face whose texture triangle is its own vertices maps like an untextured-coords face.
  if (m.texCoords) {
    let usesCoords = false;
    for (let f = 0; f < faceCount; f++) {
      const t = m.texCoords[f]! & 0xff;
      if (t === 255) continue;
      if (m.fa[f] === m.texP![t] && m.fb[f] === m.texM![t] && m.fc[f] === m.texN![t]) m.texCoords[f] = -1;
      else usesCoords = true;
    }
    if (!usesCoords) m.texCoords = null;
  }
  if (!usesTextures) m.textures = null;
  if (!usesRenderTypes) m.renderTypes = null;
  return m;
}

/** computeNormals: smooth faces add into their vertices, flat faces keep a face normal. */
function computeNormals(m: Raw): { vertexNormals: Int32Array; faceNormals: Int32Array | null } {
  const vn = new Int32Array(m.vertexCount * 4);
  let fn: Int32Array | null = null;
  for (let f = 0; f < m.faceCount; f++) {
    const a = m.fa[f]!;
    const b = m.fb[f]!;
    const c = m.fc[f]!;
    const xA = m.vx[b]! - m.vx[a]!;
    const yA = m.vy[b]! - m.vy[a]!;
    const zA = m.vz[b]! - m.vz[a]!;
    const xB = m.vx[c]! - m.vx[a]!;
    const yB = m.vy[c]! - m.vy[a]!;
    const zB = m.vz[c]! - m.vz[a]!;
    let nx = (Math.imul(yA, zB) - Math.imul(yB, zA)) | 0;
    let ny = (Math.imul(zA, xB) - Math.imul(zB, xA)) | 0;
    let nz = (Math.imul(xA, yB) - Math.imul(xB, yA)) | 0;
    while (nx > 8192 || ny > 8192 || nz > 8192 || nx < -8192 || ny < -8192 || nz < -8192) {
      nx >>= 1;
      ny >>= 1;
      nz >>= 1;
    }
    let len = Math.trunc(Math.sqrt(nx * nx + ny * ny + nz * nz));
    if (len <= 0) len = 1;
    nx = Math.trunc((nx * 256) / len);
    ny = Math.trunc((ny * 256) / len);
    nz = Math.trunc((nz * 256) / len);
    const type = m.renderTypes ? m.renderTypes[f]! : 0;
    if (type === 0) {
      for (const v of [a, b, c]) {
        vn[v * 4] = vn[v * 4]! + nx;
        vn[v * 4 + 1] = vn[v * 4 + 1]! + ny;
        vn[v * 4 + 2] = vn[v * 4 + 2]! + nz;
        vn[v * 4 + 3] = vn[v * 4 + 3]! + 1;
      }
    } else if (type === 1) {
      fn ??= new Int32Array(m.faceCount * 3);
      fn[f * 3] = nx;
      fn[f * 3 + 1] = ny;
      fn[f * 3 + 2] = nz;
    }
  }
  return { vertexNormals: vn, faceNormals: fn };
}

/** computeTextureUVCoordinates: plane solve against the texture triangle, or (0,0),(1,0),(0,1). */
function computeUVs(m: Raw): Float32Array | null {
  if (!m.textures) return null;
  const uv = new Float32Array(m.faceCount * 6);
  for (let f = 0; f < m.faceCount; f++) {
    if (m.textures[f] === -1) continue;
    const o = f * 6;
    const t = m.texCoords ? m.texCoords[f]! : -1;
    if (t === -1) {
      uv[o + 2] = 1; // u1
      uv[o + 5] = 1; // v2
      continue;
    }
    const ti = t & 0xff;
    const pA = m.texP![ti]!;
    const pB = m.texM![ti]!;
    const pC = m.texN![ti]!;
    const v1x = m.vx[pA]!;
    const v1y = m.vy[pA]!;
    const v1z = m.vz[pA]!;
    const v2x = m.vx[pB]! - v1x;
    const v2y = m.vy[pB]! - v1y;
    const v2z = m.vz[pB]! - v1z;
    const v3x = m.vx[pC]! - v1x;
    const v3y = m.vy[pC]! - v1y;
    const v3z = m.vz[pC]! - v1z;
    const verts = [m.fa[f]!, m.fb[f]!, m.fc[f]!];
    const v7x = v2y * v3z - v2z * v3y;
    const v7y = v2z * v3x - v2x * v3z;
    const v7z = v2x * v3y - v2y * v3x;
    let v8x = v3y * v7z - v3z * v7y;
    let v8y = v3z * v7x - v3x * v7z;
    let v8z = v3x * v7y - v3y * v7x;
    let k = 1 / (v8x * v2x + v8y * v2y + v8z * v2z);
    for (let i = 0; i < 3; i++) {
      const v = verts[i]!;
      uv[o + i * 2] = (v8x * (m.vx[v]! - v1x) + v8y * (m.vy[v]! - v1y) + v8z * (m.vz[v]! - v1z)) * k;
    }
    v8x = v2y * v7z - v2z * v7y;
    v8y = v2z * v7x - v2x * v7z;
    v8z = v2x * v7y - v2y * v7x;
    k = 1 / (v8x * v3x + v8y * v3y + v8z * v3z);
    for (let i = 0; i < 3; i++) {
      const v = verts[i]!;
      uv[o + i * 2 + 1] = (v8x * (m.vx[v]! - v1x) + v8y * (m.vy[v]! - v1y) + v8z * (m.vz[v]! - v1z)) * k;
    }
  }
  return uv;
}

/** computeAnimationTables: label -> member indices (vertices for frames, faces for alpha). */
function groupTable(labels: Int32Array | null): Int32Array[] | null {
  if (!labels) return null;
  let max = 0;
  const counts = new Int32Array(256);
  for (const l of labels) {
    counts[l] = counts[l]! + 1;
    if (l > max) max = l;
  }
  const groups = Array.from({ length: max + 1 }, (_, i) => new Int32Array(counts[i]!));
  counts.fill(0);
  for (let i = 0; i < labels.length; i++) {
    const l = labels[i]!;
    groups[l]![counts[l]!] = i;
    counts[l] = counts[l]! + 1;
  }
  return groups;
}

export function decodeModel(id: number, b: Uint8Array): ModelData {
  const format = modelFormat(b);
  const m =
    format === 'type3' ? decodeNew(b, true) : format === 'type1' ? decodeNew(b, false) : decodeOldStyle(b, format === 'type2');
  const { vertexNormals, faceNormals } = computeNormals(m);
  const out: Mutable<ModelData> = {
    id,
    vertexCount: m.vertexCount,
    faceCount: m.faceCount,
    vertexX: m.vx,
    vertexY: m.vy,
    vertexZ: m.vz,
    faceA: m.fa,
    faceB: m.fb,
    faceC: m.fc,
    faceColors: m.colors,
    faceRenderTypes: m.renderTypes,
    facePriorities: m.priorities,
    modelPriority: m.priority,
    faceAlphas: m.alphas,
    faceTextures: m.textures,
    faceTextureCoords: m.texCoords,
    texTriangleP: m.texP,
    texTriangleM: m.texM,
    texTriangleN: m.texN,
    texRenderTypes: m.texTypes,
    vertexSkins: m.vertexSkins,
    faceSkins: m.faceSkins,
    faceBias: m.bias,
    boneWeights: m.bones,
    vertexNormals,
    faceNormals,
    faceUVs: computeUVs(m),
    vertexGroups: groupTable(m.vertexSkins),
    faceGroups: groupTable(m.faceSkins),
  };
  return out;
}
