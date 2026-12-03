// Tiny synthetic ModelData for unit tests (no game data in the repo).

import type { ModelData } from '../shared';

export interface TestModelSpec {
  readonly verts: readonly (readonly [number, number, number])[];
  readonly faces: readonly (readonly [number, number, number])[];
  readonly colors?: readonly number[];
  readonly renderTypes?: readonly number[];
  readonly alphas?: readonly number[];
  readonly priorities?: readonly number[];
  readonly skins?: readonly number[];
  readonly faceSkins?: readonly number[];
}

export function testModel(s: TestModelSpec): ModelData {
  const col = (i: number): number[] => s.verts.map((v) => v[i]!);
  const fcol = (i: number): number[] => s.faces.map((f) => f[i]!);
  return {
    id: 0,
    vertexCount: s.verts.length,
    faceCount: s.faces.length,
    vertexX: Int32Array.from(col(0)),
    vertexY: Int32Array.from(col(1)),
    vertexZ: Int32Array.from(col(2)),
    faceA: Int32Array.from(fcol(0)),
    faceB: Int32Array.from(fcol(1)),
    faceC: Int32Array.from(fcol(2)),
    faceColors: Uint16Array.from(s.colors ?? s.faces.map(() => 100)),
    faceRenderTypes: s.renderTypes ? Int8Array.from(s.renderTypes) : null,
    facePriorities: s.priorities ? Int8Array.from(s.priorities) : null,
    modelPriority: 0,
    faceAlphas: s.alphas ? Uint8Array.from(s.alphas) : null,
    faceTextures: null,
    faceTextureCoords: null,
    texTriangleP: null,
    texTriangleM: null,
    texTriangleN: null,
    texRenderTypes: null,
    vertexSkins: s.skins ? Int32Array.from(s.skins) : null,
    faceSkins: s.faceSkins ? Int32Array.from(s.faceSkins) : null,
    faceBias: null,
    boneWeights: null,
    vertexNormals: null,
    faceNormals: null,
    faceUVs: null,
    vertexGroups: null,
    faceGroups: null,
  };
}
