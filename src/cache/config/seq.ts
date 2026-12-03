// seq, config group 12 (RuneLite SequenceLoader, rev226 opcode layout: 13 maya id, 14 sounds, 15 maya range).

import type { SeqDef } from '../../shared';
import { Reader } from '../reader';
import { UnknownOpcode, readId16 } from './common';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type Sound = SeqDef['sounds'][number];

export function decodeSeq(id: number, data: Uint8Array): SeqDef {
  const r = new Reader(data);
  const sounds: Sound[] = [];
  const d: Mutable<SeqDef> = {
    id,
    frameLengths: new Uint16Array(0),
    frameIds: new Int32Array(0),
    frameStep: -1,
    interleave: null,
    boneMask: null,
    forcedPriority: 5,
    leftHandItem: -1,
    rightHandItem: -1,
    maxLoops: 99,
    precedenceAnimating: -1,
    priority: -1,
    replyMode: 2,
    animMayaId: -1,
    mayaStart: 0,
    mayaEnd: 0,
    sounds,
  };
  for (;;) {
    const op = r.u8();
    if (op === 0) break;
    if (op === 1) {
      const n = r.u16();
      const lengths = new Uint16Array(n);
      const ids = new Int32Array(n);
      for (let i = 0; i < n; i++) lengths[i] = r.u16();
      for (let i = 0; i < n; i++) ids[i] = r.u16();
      for (let i = 0; i < n; i++) ids[i] = ids[i]! + (r.u16() << 16);
      d.frameLengths = lengths;
      d.frameIds = ids;
    } else if (op === 2) d.frameStep = r.u16();
    else if (op === 3) {
      const n = r.u8();
      d.interleave = r.bytes(n).slice();
    } else if (op === 4) {
      // stretches
    } else if (op === 5) d.forcedPriority = r.u8();
    else if (op === 6) d.leftHandItem = readId16(r);
    else if (op === 7) d.rightHandItem = readId16(r);
    else if (op === 8) d.maxLoops = r.u8();
    else if (op === 9) d.precedenceAnimating = r.u8();
    else if (op === 10) d.priority = r.u8();
    else if (op === 11) d.replyMode = r.u8();
    else if (op === 12) r.skip(r.u8() * 4); // chathead frames, lo then hi
    else if (op === 13) d.animMayaId = r.i32();
    else if (op === 14) {
      const n = r.u16();
      for (let i = 0; i < n; i++) {
        const frame = r.u16();
        const soundId = r.u16();
        const weight = r.u8();
        const loops = r.u8();
        const range = r.u8();
        const size = r.u8();
        // Field order and the filter as the game client decodes op 14.
        if (soundId >= 1 && loops >= 1) sounds.push({ frame, soundId, weight, loops, range, size });
      }
    } else if (op === 15) {
      d.mayaStart = r.u16();
      d.mayaEnd = r.u16();
    } else if (op === 16) r.s8(); // vertical offset
    else if (op === 17) d.boneMask = r.bytes(r.u8()).slice();
    else if (op === 18) r.string(); // debug name
    else if (op === 19) {
      // sounds cross world view
    } else throw new UnknownOpcode('seq', id, op);
  }
  return d;
}
