// Shared pieces of the config opcode streams (archive 2).

import type { Recolor } from '../../shared';
import type { Reader } from '../reader';

/** Thrown for an opcode the decoder does not know, so a format change fails loudly. */
export class UnknownOpcode extends Error {
  constructor(kind: string, id: number, opcode: number) {
    super(`${kind} ${id}: unknown opcode ${opcode}`);
  }
}

/**
 * u8 n, n * (u16 find, u16 replace). Always u16, even where RuneLite reads s16 (loc, kit): faceColors is a
 * Uint16Array, so a signed find (hue >= 32) would never match.
 */
export function readRecolor(r: Reader): Recolor {
  const n = r.u8();
  const find: number[] = [];
  const replace: number[] = [];
  for (let i = 0; i < n; i++) {
    find.push(r.u16());
    replace.push(r.u16());
  }
  return { find, replace };
}

/** u16 id where 0xffff = none (-1). */
export function readId16(r: Reader): number {
  const v = r.u16();
  return v === 0xffff ? -1 : v;
}

/** Op string 30-34 style: "Hidden" (any case) = no op. */
export function readOp(r: Reader): string | null {
  const s = r.string();
  return s.toLowerCase() === 'hidden' ? null : s;
}

/** EntityOpsLoader sub/conditional ops (251-253): read and dropped, the sim has no varps. */
export function skipEntityOp(r: Reader, opcode: number): void {
  if (opcode === 251) {
    r.u8();
    r.u8();
    r.string();
  } else if (opcode === 252) {
    r.u8();
    r.u16();
    r.u16();
    r.i32();
    r.i32();
    r.string();
  } else {
    r.u8();
    r.u16();
    r.u16();
    r.u16();
    r.i32();
    r.i32();
    r.string();
  }
}

/** n * u16 or n * i32 model ids after a u8 count. */
export function readIds(r: Reader, wide: boolean): number[] {
  const n = r.u8();
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(wide ? r.i32() : r.u16());
  return out;
}

/** Varbit/varp morph table (npc 106/118, loc 77/92): u16 varbit, u16 varp, [u16 default], u8 n, (n+1) u16 ids. */
export function readMorph(
  r: Reader,
  withDefault: boolean,
): { varbit: number; varp: number; ids: number[] } {
  const none = (v: number): number => (v === 0xffff ? -1 : v);
  const varbit = none(r.u16());
  const varp = none(r.u16());
  const def = withDefault ? none(r.u16()) : -1;
  const n = r.u8();
  const ids: number[] = [];
  for (let i = 0; i <= n; i++) ids.push(none(r.u16()));
  ids.push(def);
  return { varbit, varp, ids };
}
