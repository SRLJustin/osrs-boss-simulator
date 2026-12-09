// User presets: loadouts imported on the setup screen, kept in localStorage under their own key. Only the gear
// is stored (plus rune pouch, spellbook, autocast); stats and unlocks come from the loadout on screen when one is loaded.

import type { Autocast, EquipSlot, ItemStack, Loadout, Spellbook } from '../../shared';

export const SAVED_LOADOUTS_KEY = 'sim.loadouts';
export const SAVED_LOADOUTS_MAX = 30;

export interface SavedLoadout {
  readonly name: string;
  readonly equipment: { readonly [K in EquipSlot]?: ItemStack };
  readonly inventory: readonly (ItemStack | null)[];
  readonly runePouch?: readonly ItemStack[];
  readonly spellbook?: Spellbook;
  readonly autocast?: Autocast;
}

/** The part of Storage this needs (window.localStorage in the app, a map in tests). */
export type KeyStore = Pick<Storage, 'getItem' | 'setItem'>;

const isStack = (v: unknown): v is ItemStack =>
  typeof v === 'object' && v !== null && typeof (v as ItemStack).id === 'number' && typeof (v as ItemStack).qty === 'number';

function valid(v: unknown): v is SavedLoadout {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  return typeof s.name === 'string' && typeof s.equipment === 'object' && s.equipment !== null && Array.isArray(s.inventory)
    && s.inventory.every((x) => x === null || isStack(x)) && (s.runePouch === undefined || (Array.isArray(s.runePouch) && s.runePouch.every(isStack)));
}

/** Saved loadouts, newest first; [] when storage is missing, refused or holds junk. */
export function readSaved(store: KeyStore | null): SavedLoadout[] {
  try {
    const raw = store?.getItem(SAVED_LOADOUTS_KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter(valid) : [];
  } catch {
    return [];
  }
}

function write(store: KeyStore | null, list: readonly SavedLoadout[]): void {
  try {
    store?.setItem(SAVED_LOADOUTS_KEY, JSON.stringify(list));
  } catch {
    // Storage full or refused: the list just is not kept.
  }
}

/** Save `l` at the top; a saved loadout of the same name is replaced; the oldest past the cap drop off. */
export function saveLoadout(store: KeyStore | null, l: Loadout): SavedLoadout[] {
  const entry: SavedLoadout = { name: l.name, equipment: l.equipment, inventory: l.inventory, ...(l.runePouch?.length ? { runePouch: l.runePouch } : {}), ...(l.spellbook ? { spellbook: l.spellbook } : {}), ...(l.autocast ? { autocast: l.autocast } : {}) };
  const list = [entry, ...readSaved(store).filter((s) => s.name !== l.name)].slice(0, SAVED_LOADOUTS_MAX);
  write(store, list);
  return list;
}

export function removeSaved(store: KeyStore | null, name: string): SavedLoadout[] {
  const list = readSaved(store).filter((s) => s.name !== name);
  write(store, list);
  return list;
}

/** A saved loadout with stats and unlocks from `base`. */
export function toLoadout(s: SavedLoadout, base: Loadout): Loadout {
  const { runePouch: _, spellbook: _b, autocast: _a, ...rest } = base;
  return { ...rest, name: s.name, equipment: { ...s.equipment }, inventory: [...s.inventory], ...(s.runePouch?.length ? { runePouch: [...s.runePouch] } : {}), ...(s.spellbook ? { spellbook: s.spellbook } : {}), ...(s.autocast ? { autocast: { ...s.autocast } } : {}) };
}
