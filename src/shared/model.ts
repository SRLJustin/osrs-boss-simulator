// Decoded geometry and animation data (docs/cache.md 8-10). Arrays are raw cache values, unlit and unposed.

/** A model from archive 7 after ModelLoader post-processing (normals, UVs, animation tables). */
export interface ModelData {
  readonly id: number;
  readonly vertexCount: number;
  readonly faceCount: number;
  readonly vertexX: Int32Array;
  readonly vertexY: Int32Array;
  readonly vertexZ: Int32Array;
  readonly faceA: Int32Array;
  readonly faceB: Int32Array;
  readonly faceC: Int32Array;
  /** Packed HSL per face (6 hue, 3 sat, 7 lum). */
  readonly faceColors: Uint16Array;
  /** 0 smooth, 1 flat, 2 never drawn, 3 flat at colour 128 (the client's lighting rule; old-format texture flags are moved out on decode); null = all 0. */
  readonly faceRenderTypes: Int8Array | null;
  /** 0..11 per face; null = use modelPriority for all. */
  readonly facePriorities: Int8Array | null;
  readonly modelPriority: number;
  /** 0 = opaque, 254/255 special (docs/render.md 4.2); null = all 0. */
  readonly faceAlphas: Uint8Array | null;
  /** Texture id per face, -1 none; null = untextured model. */
  readonly faceTextures: Int16Array | null;
  /** Texture triangle per face, -1 = map the face's own vertices. */
  readonly faceTextureCoords: Int8Array | null;
  readonly texTriangleP: Int32Array | null;
  readonly texTriangleM: Int32Array | null;
  readonly texTriangleN: Int32Array | null;
  readonly texRenderTypes: Int8Array | null;
  /** Vertex group label per vertex (frame transforms address these); null = not animatable. */
  readonly vertexSkins: Int32Array | null;
  /** Transparency group label per face (alpha transforms). */
  readonly faceSkins: Int32Array | null;
  /** Depth bias per face (type3 faceZOffsets). */
  readonly faceBias: Int8Array | null;
  /** Skeletal (animaya) weights: per vertex a list of (bone, scale). */
  readonly boneWeights: readonly (readonly { readonly bone: number; readonly scale: number }[])[] | null;
  /** computeNormals: per vertex x, y, z, magnitude (smooth faces). */
  readonly vertexNormals: Int32Array | null;
  /** computeNormals: per face x, y, z (flat faces), 0 where smooth. */
  readonly faceNormals: Int32Array | null;
  /** computeTextureUVCoordinates: per face 6 floats (u,v for a,b,c); null when untextured. */
  readonly faceUVs: Float32Array | null;
  /** computeAnimationTables: label -> vertex indices. */
  readonly vertexGroups: readonly Int32Array[] | null;
  /** label -> face indices for alpha transforms. */
  readonly faceGroups: readonly Int32Array[] | null;
}

/** Framemap transform types. */
export const TransformType = { Origin: 0, Translate: 1, Rotate: 2, Scale: 3, Alpha: 5 } as const;
export type TransformType = (typeof TransformType)[keyof typeof TransformType];

/** One skeletal bone (docs/skeletal.md 3): parent index (-1 = root) and its local bind matrix per pose. */
export interface SkeletalBone {
  readonly parent: number;
  /** Per pose 16 floats, column-major, column-vector maths (translation in 12..14), parent space. */
  readonly poses: readonly Float32Array[];
}

/** Framemap (skeleton), archive 1 (FramemapLoader + the skeletal bone block, docs/skeletal.md 3). */
export interface Framemap {
  readonly id: number;
  /** Transform type per label. */
  readonly types: Uint8Array;
  /** Per label, the vertex-group labels it moves. */
  readonly labels: readonly Uint8Array[];
  /** Skeletal bone count (0 for classic framemaps). */
  readonly boneCount: number;
  /** Skeletal bones, null for classic framemaps. */
  readonly bones: readonly SkeletalBone[] | null;
}

/** One animation frame, archive 0 file (FrameLoader). */
export interface FrameData {
  readonly id: number;
  readonly framemapId: number;
  /** Framemap label per transform, after the loader's origin insertion. */
  readonly labels: Int32Array;
  readonly dx: Int32Array;
  readonly dy: Int32Array;
  readonly dz: Int32Array;
  /** True when a label has an alpha transform. */
  readonly showing: boolean;
}

/** Skeletal anim header (archive 22, docs/skeletal.md 4). */
export interface SkeletalAnimHeader {
  readonly id: number;
  readonly version: number;
  readonly skeletonId: number;
  readonly start: number;
  readonly end: number;
}

/** One curve key: time in cycles, value, in/out tangents (x = time, y = value). */
export interface SkeletalKey {
  readonly time: number;
  readonly value: number;
  readonly inX: number;
  readonly inY: number;
  readonly outX: number;
  readonly outY: number;
}

/** One animation curve (docs/skeletal.md 4-5). */
export interface SkeletalCurve {
  /** 1 bone, 4 label alpha, 3 label colour. */
  readonly kind: number;
  /** Bone index (kind 1) or framemap label index. */
  readonly target: number;
  /** Kind 1: 1-3 rotate x/y/z (radians), 4-6 translate, 7-9 scale; kind 4: 16; kind 3: 10-12. */
  readonly channel: number;
  /** Maya infinity: 0 constant, 1 linear, 2 cycle, 3 cycle + offset, 4 oscillate. */
  readonly preInfinity: number;
  readonly postInfinity: number;
  /** Weighted (Bezier) tangents. */
  readonly weighted: boolean;
  readonly keys: readonly SkeletalKey[];
}

/** A whole skeletal animation: header, bind pose index and curves. */
export interface SkeletalAnim extends SkeletalAnimHeader {
  readonly pose: number;
  readonly curves: readonly SkeletalCurve[];
}
