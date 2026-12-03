// npc, config group 9 (RuneLite NpcLoader, rev >= 233 branch with rev210 head icons).

import type { NpcDef } from '../../shared';
import { Reader } from '../reader';
import { UnknownOpcode, readId16, readIds, readMorph, readOp, readRecolor, skipEntityOp } from './common';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

export function decodeNpc(id: number, data: Uint8Array): NpcDef {
  const r = new Reader(data);
  const stats: [number, number, number, number, number, number] = [1, 1, 1, 1, 1, 1];
  const ops: (string | null)[] = [null, null, null, null, null];
  const d: Mutable<NpcDef> = {
    id,
    name: 'null',
    models: [],
    chatheadModels: [],
    size: 1,
    standSeq: -1,
    walkSeq: -1,
    walkBackSeq: -1,
    walkLeftSeq: -1,
    walkRightSeq: -1,
    runSeq: -1,
    idleRotateLeftSeq: -1,
    idleRotateRightSeq: -1,
    ops,
    recolor: null,
    retexture: null,
    stats,
    combatLevel: -1,
    widthScale: 128,
    heightScale: 128,
    ambient: 0,
    contrast: 0,
    rotationSpeed: 32,
    interactable: true,
    minimapVisible: true,
    morph: null,
    params: new Map(),
  };
  for (;;) {
    const op = r.u8();
    if (op === 0) break;
    if (op === 1) d.models = readIds(r, false);
    else if (op === 2) d.name = r.string();
    else if (op === 12) d.size = r.u8();
    else if (op === 13) d.standSeq = readId16(r);
    else if (op === 14) d.walkSeq = readId16(r);
    else if (op === 15) d.idleRotateLeftSeq = readId16(r);
    else if (op === 16) d.idleRotateRightSeq = readId16(r);
    else if (op === 17) {
      d.walkSeq = readId16(r);
      d.walkBackSeq = readId16(r);
      d.walkLeftSeq = readId16(r);
      d.walkRightSeq = readId16(r);
    } else if (op === 18) r.u16(); // category
    else if (op >= 30 && op < 35) ops[op - 30] = readOp(r);
    else if (op === 40) d.recolor = readRecolor(r);
    else if (op === 41) d.retexture = readRecolor(r);
    else if (op === 42) r.u16(); // full recolour
    else if (op === 60) d.chatheadModels = readIds(r, false);
    else if (op === 61) d.models = readIds(r, true);
    else if (op === 62) d.chatheadModels = readIds(r, true);
    else if (op >= 74 && op <= 79) stats[op - 74] = r.u16();
    else if (op === 93) d.minimapVisible = false;
    else if (op === 95) d.combatLevel = r.u16();
    else if (op === 97) d.widthScale = r.u16();
    else if (op === 98) d.heightScale = r.u16();
    else if (op === 99 || op === 111) {
      // render priority 1 / 2
    } else if (op === 100) d.ambient = r.s8();
    else if (op === 101) d.contrast = r.s8();
    else if (op === 102) {
      // head icons: per set bit a bigsmart2 archive + ushortsmart-1 sprite
      const bits = r.u8();
      for (let b = bits, i = 0; b !== 0; b >>= 1, i++) {
        if (bits & (1 << i)) {
          r.bigSmart2();
          r.ushortSmartMinusOne();
        }
      }
    } else if (op === 103) d.rotationSpeed = r.u16();
    else if (op === 106 || op === 118) d.morph = readMorph(r, op === 118);
    else if (op === 107) d.interactable = false;
    else if (op === 109 || op === 122 || op === 123 || op === 129 || op === 130 || op === 145 || op === 147) {
      // flags the sim does not use
    } else if (op === 114) d.runSeq = readId16(r);
    else if (op === 115) {
      d.runSeq = readId16(r);
      r.skip(6);
    } else if (op === 116) r.u16();
    else if (op === 117) r.skip(8);
    else if (op === 124 || op === 126 || op === 146) r.u16();
    else if (op === 249) d.params = r.params();
    else if (op >= 251 && op <= 253) skipEntityOp(r, op);
    else throw new UnknownOpcode('npc', id, op);
  }
  return d;
}
