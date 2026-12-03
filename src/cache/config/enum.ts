// enum, config group 8 (RuneLite EnumLoader).

import { Reader } from '../reader';
import { UnknownOpcode } from './common';

export const ENUM_GROUP = 8;

export interface EnumDef {
  readonly id: number;
  readonly keyType: number;
  readonly valType: number;
  readonly defaultInt: number;
  readonly defaultString: string;
  /** Int values (op 6) or string values (op 5) by key. */
  readonly ints: ReadonlyMap<number, number>;
  readonly strings: ReadonlyMap<number, string>;
}

export function decodeEnum(id: number, data: Uint8Array): EnumDef {
  const r = new Reader(data);
  let keyType = 0;
  let valType = 0;
  let defaultInt = 0;
  let defaultString = 'null';
  const ints = new Map<number, number>();
  const strings = new Map<number, string>();
  for (;;) {
    const op = r.u8();
    if (op === 0) break;
    if (op === 1) keyType = r.u8();
    else if (op === 2) valType = r.u8();
    else if (op === 3) defaultString = r.string();
    else if (op === 4) defaultInt = r.i32();
    else if (op === 5 || op === 6) {
      const n = r.u16();
      for (let i = 0; i < n; i++) {
        const k = r.i32();
        if (op === 5) strings.set(k, r.string());
        else ints.set(k, r.i32());
      }
    } else throw new UnknownOpcode('enum', id, op);
  }
  return { id, keyType, valType, defaultInt, defaultString, ints, strings };
}
