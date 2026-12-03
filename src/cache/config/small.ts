// The short config types: spotanim 13, identkit 3, underlay 1, overlay 4, param 11, hitsplat 32, health bar 33
// (RuneLite SpotAnimLoader, KitLoader, UnderlayLoader/Definition, OverlayLoader/Definition, ParamLoader,
// HitSplatLoader, HealthBarLoader).

import type { HealthbarDef, HitsplatDef, KitDef, OverlayDef, SpotAnimDef, UnderlayDef } from '../../shared';
import { Reader } from '../reader';
import { UnknownOpcode, readId16, readIds, readRecolor } from './common';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

export function decodeSpotAnim(id: number, data: Uint8Array): SpotAnimDef {
  const r = new Reader(data);
  const d: Mutable<SpotAnimDef> = {
    id,
    model: -1,
    seq: -1,
    scaleXZ: 128,
    scaleY: 128,
    rotation: 0,
    ambient: 0,
    contrast: 0,
    recolor: null,
    retexture: null,
  };
  for (;;) {
    const op = r.u8();
    if (op === 0) break;
    if (op === 1) d.model = r.u16();
    else if (op === 2) d.seq = readId16(r);
    else if (op === 3) d.model = r.i32();
    else if (op === 4) d.scaleXZ = r.u16();
    else if (op === 5) d.scaleY = r.u16();
    else if (op === 6) d.rotation = r.u16();
    else if (op === 7) d.ambient = r.u8();
    else if (op === 8) d.contrast = r.u8();
    else if (op === 9) r.string();
    else if (op === 10) {
      // not clickable
    } else if (op === 40) d.recolor = readRecolor(r);
    else if (op === 41) d.retexture = readRecolor(r);
    else if (op === 42) r.u16();
    else throw new UnknownOpcode('spotanim', id, op);
  }
  return d;
}

export function decodeKit(id: number, data: Uint8Array): KitDef {
  const r = new Reader(data);
  const chathead = new Array<number>(10).fill(-1);
  const d: Mutable<KitDef> = {
    id,
    bodyPart: -1,
    models: [],
    chatheadModels: chathead,
    recolor: null,
    retexture: null,
    selectable: true,
  };
  for (;;) {
    const op = r.u8();
    if (op === 0) break;
    if (op === 1) d.bodyPart = r.u8();
    else if (op === 2) d.models = readIds(r, false);
    else if (op === 3) d.selectable = false;
    else if (op === 5) d.models = readIds(r, true);
    else if (op === 40) d.recolor = readRecolor(r);
    else if (op === 41) d.retexture = readRecolor(r);
    else if (op >= 60 && op < 70) chathead[op - 60] = r.u16();
    else if (op >= 70 && op < 80) chathead[op - 70] = r.i32();
    else throw new UnknownOpcode('kit', id, op);
  }
  return d;
}

/** RGB -> (hue, sat, light) as UnderlayDefinition/OverlayDefinition.calculateHsl; hue in 0..1 unscaled. */
function rgbToHsl(rgb: number): { h: number; s: number; l: number } {
  const r = ((rgb >> 16) & 255) / 256;
  const g = ((rgb >> 8) & 255) / 256;
  const b = (rgb & 255) / 256;
  const min = Math.min(r, g, b);
  const max = Math.max(r, g, b);
  let h = 0;
  let s = 0;
  const l = (min + max) / 2;
  if (min !== max) {
    if (l < 0.5) s = (max - min) / (max + min);
    if (l >= 0.5) s = (max - min) / (2 - max - min);
    if (r === max) h = (g - b) / (max - min);
    else if (g === max) h = 2 + (b - r) / (max - min);
    else if (b === max) h = 4 + (r - g) / (max - min);
  }
  return { h: h / 6, s, l };
}

const clamp255 = (v: number): number => Math.min(255, Math.max(0, v));

/** Underlay hue/saturation/lightness/hueMultiplier, exactly UnderlayDefinition.calculateHsl. */
export function underlayHsl(rgb: number): { hue: number; saturation: number; lightness: number; hueMultiplier: number } {
  const { h, s, l } = rgbToHsl(rgb);
  const saturation = clamp255(Math.trunc(s * 256));
  const lightness = clamp255(Math.trunc(l * 256));
  let hueMultiplier = Math.trunc(l > 0.5 ? s * (1 - l) * 512 : s * l * 512);
  if (hueMultiplier < 1) hueMultiplier = 1;
  return { hue: Math.trunc(hueMultiplier * h), saturation, lightness, hueMultiplier };
}

/** Overlay hue/saturation/lightness, exactly OverlayDefinition.calculateHsl(int). */
export function overlayHsl(rgb: number): { hue: number; saturation: number; lightness: number } {
  const { h, s, l } = rgbToHsl(rgb);
  return { hue: Math.trunc(256 * h), saturation: clamp255(Math.trunc(s * 256)), lightness: clamp255(Math.trunc(l * 256)) };
}

export function decodeUnderlay(id: number, data: Uint8Array): UnderlayDef {
  const r = new Reader(data);
  let rgb = 0;
  for (;;) {
    const op = r.u8();
    if (op === 0) break;
    if (op === 1) rgb = r.u24();
    else throw new UnknownOpcode('underlay', id, op);
  }
  return { id, rgb, ...underlayHsl(rgb) };
}

export function decodeOverlay(id: number, data: Uint8Array): OverlayDef {
  const r = new Reader(data);
  let rgb = 0;
  let texture = -1;
  let hideUnderlay = true;
  let secondaryRgb = -1;
  for (;;) {
    const op = r.u8();
    if (op === 0) break;
    if (op === 1) rgb = r.u24();
    else if (op === 2) texture = r.u8();
    else if (op === 5) hideUnderlay = false;
    else if (op === 7) secondaryRgb = r.u24();
    else throw new UnknownOpcode('overlay', id, op);
  }
  const other = secondaryRgb !== -1 ? overlayHsl(secondaryRgb) : { hue: 0, saturation: 0, lightness: 0 };
  const main = overlayHsl(rgb);
  return {
    id,
    rgb,
    texture,
    hideUnderlay,
    secondaryRgb,
    ...main,
    otherHue: other.hue,
    otherSaturation: other.saturation,
    otherLightness: other.lightness,
  };
}

/** param, config group 11. type is the char key (op 1) or type id (op 8). */
export interface ParamDef {
  readonly id: number;
  readonly type: number;
  readonly defaultInt: number;
  readonly defaultString: string | null;
  readonly members: boolean;
}

export function decodeParam(id: number, data: Uint8Array): ParamDef {
  const r = new Reader(data);
  const d: Mutable<ParamDef> = { id, type: -1, defaultInt: 0, defaultString: null, members: true };
  for (;;) {
    const op = r.u8();
    if (op === 0) break;
    if (op === 1 || op === 8) d.type = r.u8();
    else if (op === 2) d.defaultInt = r.i32();
    else if (op === 4) d.members = false;
    else if (op === 5) d.defaultString = r.string();
    else if (op === 7) d.defaultInt = r.i64();
    else throw new UnknownOpcode('param', id, op);
  }
  return d;
}

export function decodeHitsplat(id: number, data: Uint8Array): HitsplatDef {
  const r = new Reader(data);
  const d: Mutable<HitsplatDef> = {
    id,
    font: -1,
    textColor: 0xffffff,
    leftSprite: -1,
    leftSprite2: -1,
    backgroundSprite: -1,
    rightSprite: -1,
    scrollToOffsetX: 0,
    scrollToOffsetY: 0,
    format: '',
    displayCycles: 70,
    fadeStartCycle: -1,
    useDamage: -1,
    textOffsetY: 0,
    multi: null,
  };
  for (;;) {
    const op = r.u8();
    if (op === 0) break;
    if (op === 1) d.font = r.bigSmart2();
    else if (op === 2) d.textColor = r.u24();
    else if (op === 3) d.leftSprite = r.bigSmart2();
    else if (op === 4) d.leftSprite2 = r.bigSmart2();
    else if (op === 5) d.backgroundSprite = r.bigSmart2();
    else if (op === 6) d.rightSprite = r.bigSmart2();
    else if (op === 7) d.scrollToOffsetX = r.s16();
    else if (op === 8) {
      if (r.u8() !== 0) throw new Error(`hitsplat ${id}: bad string2`);
      d.format = r.string();
    } else if (op === 9) d.displayCycles = r.u16();
    else if (op === 10) d.scrollToOffsetY = r.s16();
    else if (op === 11) d.fadeStartCycle = 0;
    else if (op === 12) d.useDamage = r.u8();
    else if (op === 13) d.textOffsetY = r.s16();
    else if (op === 14) d.fadeStartCycle = r.u16();
    else if (op === 17 || op === 18) {
      const none = (v: number): number => (v === 0xffff ? -1 : v);
      const varbit = none(r.u16());
      const varp = none(r.u16());
      const def = op === 18 ? none(r.u16()) : -1;
      const n = r.u8();
      const ids: number[] = [];
      for (let i = 0; i <= n; i++) ids.push(none(r.u16()));
      ids.push(def);
      d.multi = { varbit, varp, ids };
    } else throw new UnknownOpcode('hitsplat', id, op);
  }
  return d;
}

export function decodeHealthbar(id: number, data: Uint8Array): HealthbarDef {
  const r = new Reader(data);
  const d: Mutable<HealthbarDef> = {
    id,
    frontSprite: -1,
    backSprite: -1,
    width: 30,
    padding: 0,
    displayCycles: 70,
    fadeCycles: -1,
    int2: 255,
    int3: 255,
  };
  for (;;) {
    const op = r.u8();
    if (op === 0) break;
    if (op === 1) r.u16();
    else if (op === 2) d.int2 = r.u8();
    else if (op === 3) d.int3 = r.u8();
    else if (op === 4) d.fadeCycles = 0;
    else if (op === 5) d.displayCycles = r.u16();
    else if (op === 6) r.u8();
    else if (op === 7) d.frontSprite = r.bigSmart2();
    else if (op === 8) d.backSprite = r.bigSmart2();
    else if (op === 11) d.fadeCycles = r.u16();
    else if (op === 14) d.width = r.u8();
    else if (op === 15) d.padding = r.u8();
    else throw new UnknownOpcode('healthbar', id, op);
  }
  return d;
}
