// Test helpers (not shipped): the Fight Caves mask from docs/bosses/jad.md 8 and synthetic map squares.

import jadMd from '../../docs/bosses/jad.md?raw';
import type { LocDef, LocPlacement, MapSquare } from '../shared';
import { collisionFromMask, type MutableCollisionMap } from './collision';

/** Rows of the jad.md 8 walkability mask, top row y 5118, first column x 2370. */
export function fightCavesMask(): { rows: string[]; baseX: number; baseY: number } {
  const rows = [...jadMd.matchAll(/^(\d{4}) ([#.]{56})$/gm)].map((m) => m[2]!);
  return { rows, baseX: 2370, baseY: 5118 - rows.length + 1 };
}

export function fightCaves(): MutableCollisionMap {
  const { rows, baseX, baseY } = fightCavesMask();
  return collisionFromMask(rows, baseX, baseY);
}

export function emptySquare(regionId: number, locs: LocPlacement[] = []): MapSquare & { settings: Uint8Array } {
  const n = 4 * 4096;
  return {
    regionId,
    baseX: (regionId >> 8) << 6,
    baseY: (regionId & 0xff) << 6,
    heights: new Int32Array(n),
    underlays: new Uint16Array(n),
    overlays: new Int16Array(n),
    overlayPaths: new Uint8Array(n),
    overlayRotations: new Uint8Array(n),
    settings: new Uint8Array(n),
    locs,
  };
}

export function locDef(id: number, over: Partial<LocDef> = {}): LocDef {
  return {
    id,
    name: `loc ${id}`,
    models: [],
    sizeX: 1,
    sizeY: 1,
    interactType: 2,
    blocksProjectile: true,
    wallOrDoor: -1,
    contouredGround: -1,
    mergeNormals: false,
    anim: -1,
    decorDisplacement: 16,
    ambient: 0,
    contrast: 0,
    ops: [],
    recolor: null,
    retexture: null,
    modelSizeX: 128,
    modelSizeHeight: 128,
    modelSizeY: 128,
    offsetX: 0,
    offsetHeight: 0,
    offsetY: 0,
    params: new Map(),
    ...over,
  };
}
