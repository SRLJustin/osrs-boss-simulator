// obj (item), config group 10 (RuneLite ItemLoader).

import type { ObjDef } from '../../shared';
import { Reader } from '../reader';
import { UnknownOpcode, readOp, readRecolor, skipEntityOp } from './common';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** ObjDef plus the fields the item database reads (docs/items.md 2); cache-side until src/shared has them. */
export interface CacheObjDef extends ObjDef {
  /** Grams (op 75, s16). */
  readonly weight: number;
  /** Item category (op 94), -1 = none. */
  readonly category: number;
  /** Placeholder link (op 148) and template (op 149, 14401 on every placeholder), -1 = none. */
  readonly placeholderId: number;
  readonly placeholderTemplate: number;
  /** Op 65 (RuneLite ItemLoader isTradeable). */
  readonly tradeable: boolean;
}

export function decodeObj(id: number, data: Uint8Array): CacheObjDef {
  const r = new Reader(data);
  const iops: (string | null)[] = [null, null, null, null, 'Drop'];
  const ops: (string | null)[] = [null, null, null, null, null];
  const male = [-1, -1, -1];
  const female = [-1, -1, -1];
  const maleHead = [-1, -1];
  const femaleHead = [-1, -1];
  let maleOffset = 0;
  let femaleOffset = 0;
  let countObj: number[] = [];
  let countCo: number[] = [];
  const d: Mutable<CacheObjDef> = {
    id,
    name: 'null',
    inventoryModel: 0,
    zoom2d: 2000,
    xan2d: 0,
    yan2d: 0,
    zan2d: 0,
    offsetX2d: 0,
    offsetY2d: 0,
    stackable: false,
    members: false,
    iops,
    ops,
    wearPos1: -1,
    wearPos2: -1,
    wearPos3: -1,
    male: { models: [], offset: 0 },
    female: { models: [], offset: 0 },
    maleHead: [],
    femaleHead: [],
    recolor: null,
    retexture: null,
    countObj,
    countCo,
    resizeX: 128,
    resizeY: 128,
    resizeZ: 128,
    ambient: 0,
    contrast: 0,
    notedTemplate: -1,
    notedId: -1,
    params: new Map(),
    weight: 0,
    category: -1,
    placeholderId: -1,
    placeholderTemplate: -1,
    tradeable: false,
  };
  for (;;) {
    const op = r.u8();
    if (op === 0) break;
    if (op === 1) d.inventoryModel = r.u16();
    else if (op === 2) d.name = r.string();
    else if (op === 3 || op === 9) r.string(); // examine, unknown
    else if (op === 4) d.zoom2d = r.u16();
    else if (op === 5) d.xan2d = r.u16();
    else if (op === 6) d.yan2d = r.u16();
    else if (op === 7) d.offsetX2d = r.s16();
    else if (op === 8) d.offsetY2d = r.s16();
    else if (op === 11) d.stackable = true;
    // 160 is stack type 2, not stackable (the client's isStackable is type == 1). Charged weapons carry
    // it (Obligator, Tonalztics of Ralos, Venator bow, blowpipe, tridents).
    else if (op === 160) d.stackable = false;
    else if (op === 12) r.i32(); // cost
    else if (op === 13) d.wearPos1 = r.u8();
    else if (op === 14) d.wearPos2 = r.u8();
    else if (op === 65) d.tradeable = true;
    else if (op === 15 || op === 251) {
      // other tradeable flags
    } else if (op === 16) d.members = true;
    else if (op === 23 || op === 45) {
      male[0] = op === 23 ? r.u16() : r.i32();
      maleOffset = r.u8();
    } else if (op === 24) male[1] = r.u16();
    else if (op === 25 || op === 48) {
      female[0] = op === 25 ? r.u16() : r.i32();
      femaleOffset = r.u8();
    } else if (op === 26) female[1] = r.u16();
    else if (op === 27) d.wearPos3 = r.u8();
    else if (op >= 30 && op < 35) ops[op - 30] = readOp(r);
    else if (op >= 35 && op < 40) iops[op - 35] = readOp(r);
    else if (op === 40) d.recolor = readRecolor(r);
    else if (op === 41) d.retexture = readRecolor(r);
    else if (op === 42) r.s8(); // shift-click drop index
    else if (op === 43) {
      r.u8();
      while (r.u8() !== 0) r.string(); // subops
    } else if (op === 44) d.inventoryModel = r.i32();
    else if (op === 46) male[1] = r.i32();
    else if (op === 47) male[2] = r.i32();
    else if (op === 49) female[1] = r.i32();
    else if (op === 50) female[2] = r.i32();
    else if (op === 51) maleHead[0] = r.i32();
    else if (op === 52) maleHead[1] = r.i32();
    else if (op === 53) femaleHead[0] = r.i32();
    else if (op === 54) femaleHead[1] = r.i32();
    else if (op === 75) d.weight = r.s16();
    else if (op === 78) male[2] = r.u16();
    else if (op === 79) female[2] = r.u16();
    else if (op === 90) maleHead[0] = r.u16();
    else if (op === 91) femaleHead[0] = r.u16();
    else if (op === 92) maleHead[1] = r.u16();
    else if (op === 93) femaleHead[1] = r.u16();
    else if (op === 94) d.category = r.u16();
    else if (op === 148) d.placeholderId = r.u16();
    else if (op === 149) d.placeholderTemplate = r.u16();
    else if (op === 99 || op === 139 || op === 140) r.u16();
    else if (op === 95) d.zan2d = r.u16();
    else if (op === 97) d.notedId = r.u16();
    else if (op === 98) d.notedTemplate = r.u16();
    else if (op >= 100 && op < 110) {
      if (countObj.length === 0) {
        countObj = new Array<number>(10).fill(0);
        countCo = new Array<number>(10).fill(0);
      }
      countObj[op - 100] = r.u16();
      countCo[op - 100] = r.u16();
    } else if (op === 110) d.resizeX = r.u16();
    else if (op === 111) d.resizeY = r.u16();
    else if (op === 112) d.resizeZ = r.u16();
    else if (op === 113) d.ambient = r.s8();
    else if (op === 114) d.contrast = r.s8() * 5; // the client scales on decode (ItemComposition)
    else if (op === 115) r.u8(); // team
    else if (op === 161) r.skip(r.u16() * 2);
    else if (op >= 200 && op <= 202) skipEntityOp(r, op + 51);
    else if (op === 249) d.params = r.params();
    else throw new UnknownOpcode('obj', id, op);
  }
  const present = (ids: number[]): number[] => ids.filter((m) => m !== -1);
  d.male = { models: present(male), offset: maleOffset };
  d.female = { models: present(female), offset: femaleOffset };
  d.maleHead = present(maleHead);
  d.femaleHead = present(femaleHead);
  d.countObj = countObj;
  d.countCo = countCo;
  return d;
}
