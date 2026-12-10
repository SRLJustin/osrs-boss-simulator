// The setup screen's gear rules (docs/setup-ui.md 3.10), pure: the ids used in loadouts, withdraw, wear / take off,
// deposits, every drag and drop, the rune pouch slots and the layout's fit model. The DOM is in bankScreen.ts.

import { INVENTORY_SIZE, RUNE_POUCH_IDS, wornOff, type EncounterInfo, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import { clampPouchQty, POUCH_MAX, POUCH_RUNES, pouchTypes, withPouch } from './magicSetup';
import { swapSlots } from './setups';

/** Paper doll, 3 x 5 as in the game's equipment tab; null = gap. */
export const DOLL: readonly (EquipSlot | null)[] = [null, 'head', 'quiver', 'cape', 'amulet', 'ammo', 'weapon', 'body', 'shield', null, 'legs', null, 'hands', 'feet', 'ring'];

type Gear = Pick<Loadout, 'equipment' | 'inventory' | 'runePouch'>;

/** Every preset of the encounters, their variants' presets included. */
export function encounterLoadouts(infos: readonly EncounterInfo[]): Loadout[] {
  return infos.flatMap((i) => [...i.presets, ...(i.variants?.list.flatMap((v) => v.presets) ?? [])]);
}

/** Item ids worn, carried or in the rune pouch of any of these loadouts. */
export function loadoutItemIds(loadouts: Iterable<Gear>): Set<number> {
  const ids = new Set<number>();
  const add = (s: ItemStack | null | undefined): void => void (s && ids.add(s.id));
  for (const l of loadouts) {
    Object.values(l.equipment).forEach(add);
    l.inventory.forEach(add);
    l.runePouch?.forEach(add);
  }
  return ids;
}

export type BankQuantity = 1 | 5 | 10 | 'x' | 'all';
export const BANK_QUANTITIES: readonly BankQuantity[] = [1, 5, 10, 'x', 'all'];
/** A stackable's "All": the bank here holds no counts, so All takes a stack of this many. */
export const STACK_ALL = 10000;
export const MAX_STACK = 2147483647;

export const clampX = (n: number): number => Math.max(1, Math.min(MAX_STACK, Math.floor(Number.isFinite(n) ? n : 1)));
/** The amount a quantity choice withdraws. */
export const withdrawAmount = (q: BankQuantity, x: number): number | 'all' => (q === 'x' ? clampX(x) : q);

export interface BankItem {
  readonly id: number;
  readonly stackable: boolean;
}

export const INVENTORY_FULL = 'The inventory is full.';

const invOf = (l: Loadout): (ItemStack | null)[] => {
  const inv = [...l.inventory];
  while (inv.length < INVENTORY_SIZE) inv.push(null);
  return inv;
};

/**
 * Withdraw into the first free inventory slots. A stackable joins its stack (or takes one slot) with the amount
 * (All = STACK_ALL); any other item takes one slot per item, All filling every free slot.
 */
export function withdraw(l: Loadout, item: BankItem, n: number | 'all'): { loadout: Loadout; added: number; note: string | null } {
  const inv = invOf(l);
  if (item.stackable) {
    const amount = n === 'all' ? STACK_ALL : n;
    const at = inv.findIndex((s) => s?.id === item.id);
    const free = at >= 0 ? at : inv.findIndex((s) => !s);
    if (free < 0) return { loadout: l, added: 0, note: INVENTORY_FULL };
    inv[free] = { id: item.id, qty: Math.min(MAX_STACK, (inv[free]?.qty ?? 0) + amount) };
    return { loadout: { ...l, inventory: inv }, added: amount, note: null };
  }
  const want = n === 'all' ? INVENTORY_SIZE : n;
  let added = 0;
  for (let i = 0; i < inv.length && added < want; i++) {
    if (inv[i]) continue;
    inv[i] = { id: item.id, qty: 1 };
    added++;
  }
  if (!added) return { loadout: l, added, note: INVENTORY_FULL };
  return { loadout: { ...l, inventory: inv }, added, note: n !== 'all' && added < want ? INVENTORY_FULL : null };
}

export interface WearRules {
  /** Worn slot of an item, null when it cannot be worn. */
  slotOf(id: number): EquipSlot | null;
  isTwoHanded(id: number): boolean;
}

export type WearFrom = { readonly kind: 'bank'; readonly id: number; readonly qty: number } | { readonly kind: 'inventory'; readonly index: number };

/**
 * Wear from the bank or an inventory slot by the game's wear rule (`wornOff`: a two-handed weapon takes the
 * shield off, a shield a two-handed weapon; the same ammo stacks). What comes off goes to the inventory - the
 * worn item's own slot first, then the first free ones - and to the bank when there is no room.
 */
export function wear(l: Loadout, from: WearFrom, rules: WearRules): { loadout: Loadout; note: string | null; banked: number } {
  const inv = invOf(l);
  const it = from.kind === 'bank' ? { id: from.id, qty: from.qty } : inv[from.index];
  if (!it) return { loadout: l, note: null, banked: 0 };
  const target = rules.slotOf(it.id);
  if (!target) return { loadout: l, note: 'That cannot be worn.', banked: 0 };
  const equipment: { [K in EquipSlot]?: ItemStack } = { ...l.equipment };
  const off = wornOff(equipment, it.id, target, rules.isTwoHanded(it.id), rules.isTwoHanded);
  if (from.kind === 'inventory') inv[from.index] = null;
  if (off === 'stack') {
    equipment.ammo = { id: it.id, qty: Math.min(MAX_STACK, equipment.ammo!.qty + it.qty) };
    return { loadout: { ...l, equipment, inventory: inv }, note: null, banked: 0 };
  }
  const removed = off.map((s) => equipment[s]).filter((x): x is ItemStack => !!x);
  for (const s of off) delete equipment[s];
  equipment[target] = { ...it };
  let banked = 0;
  for (const r of removed) {
    const at = from.kind === 'inventory' && inv[from.index] === null ? from.index : inv.findIndex((x) => x === null);
    if (at < 0) banked++;
    else inv[at] = r;
  }
  return { loadout: { ...l, equipment, inventory: inv }, note: banked ? `${INVENTORY_FULL} What came off went to the bank.` : null, banked };
}

/** Take a worn item off into the inventory (a stackable joins its stack); to the bank when there is no room. */
export function takeOff(l: Loadout, slot: EquipSlot, stackable: (id: number) => boolean): { loadout: Loadout; note: string | null } {
  const s = l.equipment[slot];
  if (!s) return { loadout: l, note: null };
  const equipment = { ...l.equipment };
  delete equipment[slot];
  const inv = invOf(l);
  const stack = stackable(s.id) ? inv.findIndex((x) => x?.id === s.id) : -1;
  const at = stack >= 0 ? stack : inv.findIndex((x) => !x);
  if (at < 0) return { loadout: { ...l, equipment }, note: `${INVENTORY_FULL} It went to the bank.` };
  inv[at] = stack >= 0 ? { id: s.id, qty: Math.min(MAX_STACK, inv[at]!.qty + s.qty) } : s;
  return { loadout: { ...l, equipment, inventory: inv }, note: null };
}

/** Put one inventory slot back in the bank. The rune pouch's runes stay on the loadout, as a banked pouch keeps them. */
export function deposit(l: Loadout, index: number): Loadout {
  const inv = invOf(l);
  inv[index] = null;
  return { ...l, inventory: inv };
}

export const depositInventory = (l: Loadout): Loadout => ({ ...l, inventory: new Array<ItemStack | null>(INVENTORY_SIZE).fill(null) });
export const depositWorn = (l: Loadout): Loadout => ({ ...l, equipment: {} });

// --- the rune pouch -----------------------------------------------------------------------------------------

/** The rune pouch carried or worn (the divine one when both are), or null. */
export function pouchOf(l: Pick<Loadout, 'equipment' | 'inventory'>): number | null {
  const ids = [...l.inventory, ...Object.values(l.equipment)].flatMap((s) => (s && RUNE_POUCH_IDS.has(s.id) ? [s.id] : []));
  return ids.includes(27281) ? 27281 : (ids[0] ?? null);
}

/** Rune slots shown under the inventory: the pouch's rune types (divine 4, rune pouch 3), 0 with no pouch. */
export const pouchSlots = (l: Pick<Loadout, 'equipment' | 'inventory'>): number => {
  const p = pouchOf(l);
  return p === null ? 0 : pouchTypes(p);
};

export const ONLY_RUNES = 'Only runes go in the rune pouch.';
export const NO_POUCH = 'There is no rune pouch in the inventory.';

/**
 * Put runes in the pouch's slot `index`: a rune already in the pouch joins its stack, else it takes that slot
 * (an empty slot = the next free one). Capped at 16,000 a rune, as the game's pouch.
 */
export function pouchPut(l: Loadout, index: number, id: number, qty: number): { loadout: Loadout; note: string | null; taken: number } {
  const types = pouchSlots(l);
  if (!types) return { loadout: l, note: NO_POUCH, taken: 0 };
  if (!POUCH_RUNES.includes(id)) return { loadout: l, note: ONLY_RUNES, taken: 0 };
  const list = [...(l.runePouch ?? [])].slice(0, types);
  const at = list.findIndex((r) => r.id === id);
  const had = at >= 0 ? list[at]!.qty : 0;
  const now = clampPouchQty(had + qty);
  if (at >= 0) list[at] = { id, qty: now };
  else if (index < list.length) list[index] = { id, qty: now };
  else list.push({ id, qty: now });
  return { loadout: withPouch(l, list, types), note: null, taken: now - had };
}

/** Empty one pouch slot; its runes go back to the bank. */
export function pouchClear(l: Loadout, index: number): Loadout {
  const list = [...(l.runePouch ?? [])];
  if (index >= list.length) return l;
  list.splice(index, 1);
  return withPouch(l, list, Math.max(list.length, 1));
}

// --- drag and drop ------------------------------------------------------------------------------------------

/** Where a dragged item comes from. */
export type DragSource =
  | { readonly kind: 'bank'; readonly id: number }
  | { readonly kind: 'inventory'; readonly index: number }
  | { readonly kind: 'equip'; readonly slot: EquipSlot }
  | { readonly kind: 'pouch'; readonly index: number };

/** Where it is dropped; the bank grid takes anything back. */
export type DropTarget =
  | { readonly kind: 'inventory'; readonly index: number }
  | { readonly kind: 'equip'; readonly slot: EquipSlot }
  | { readonly kind: 'pouch'; readonly index: number }
  | { readonly kind: 'bank' };

export interface DropRules extends WearRules {
  stackable(id: number): boolean;
}

export const CANNOT_WEAR = 'That cannot be worn.';
const SLOT_NAME: Readonly<Record<EquipSlot, string>> = {
  head: 'head', cape: 'cape', amulet: 'neck', weapon: 'weapon', body: 'body', shield: 'shield', legs: 'legs', hands: 'hands', feet: 'feet', ring: 'ring', ammo: 'ammo', quiver: 'quiver',
};
export const wrongSlot = (slot: EquipSlot): string => `That goes in the ${SLOT_NAME[slot]} slot.`;

/** Whether an item can be worn in a slot (ammo in the quiver too). */
export const fitsSlot = (id: number, slot: EquipSlot, rules: WearRules): boolean => {
  const own = rules.slotOf(id);
  return own === slot || (slot === 'quiver' && own === 'ammo');
};

/** Free inventory slots after `index`, then before it. */
function freeAfter(inv: readonly (ItemStack | null)[], index: number): number[] {
  const out: number[] = [];
  for (let k = 1; k < inv.length; k++) {
    const i = (index + k) % inv.length;
    if (!inv[i]) out.push(i);
  }
  return out;
}

/**
 * A bank item dropped on inventory slot `index` with the withdraw amount: a stackable becomes one stack there (its
 * stack elsewhere moves there, joined); anything else fills that slot and, for an amount above 1, the next free
 * slots (All = every free one). What the slot held goes back to the bank.
 */
export function putInInventory(l: Loadout, index: number, id: number, stackable: boolean, n: number | 'all'): { loadout: Loadout; note: string | null } {
  const inv = invOf(l);
  if (stackable) {
    const at = inv.findIndex((s) => s?.id === id);
    const had = at >= 0 ? inv[at]!.qty : 0;
    const displaced = inv[index]?.id === id ? null : inv[index];
    if (at >= 0 && at !== index) inv[at] = displaced ?? null;
    inv[index] = { id, qty: Math.min(MAX_STACK, had + (n === 'all' ? STACK_ALL : n)) };
    return { loadout: { ...l, inventory: inv }, note: null };
  }
  const want = n === 'all' ? INVENTORY_SIZE : n;
  inv[index] = { id, qty: 1 };
  const free = freeAfter(inv, index).slice(0, want - 1);
  for (const i of free) inv[i] = { id, qty: 1 };
  return { loadout: { ...l, inventory: inv }, note: n !== 'all' && free.length < want - 1 ? INVENTORY_FULL : null };
}

/** Wear into one slot (the quiver takes ammo directly; anything else by the game's wear rule). */
function wearInto(l: Loadout, from: WearFrom, slot: EquipSlot, rules: WearRules): { loadout: Loadout; note: string | null } {
  const inv = invOf(l);
  const it = from.kind === 'bank' ? { id: from.id, qty: from.qty } : inv[from.index];
  if (!it) return { loadout: l, note: null };
  if (!rules.slotOf(it.id)) return { loadout: l, note: CANNOT_WEAR };
  if (!fitsSlot(it.id, slot, rules)) return { loadout: l, note: wrongSlot(rules.slotOf(it.id)!) };
  if (slot !== 'quiver') return wear(l, from, rules);
  const old = l.equipment.quiver;
  if (from.kind === 'inventory') inv[from.index] = null;
  if (old) {
    const at = from.kind === 'inventory' ? from.index : inv.findIndex((x) => !x);
    if (at >= 0) inv[at] = old;
  }
  return { loadout: { ...l, equipment: { ...l.equipment, quiver: { ...it } }, inventory: inv }, note: null };
}

/**
 * Every drag: bank -> inventory / worn / pouch slot, inventory <-> inventory (swap), inventory -> worn (wear) or
 * pouch, worn -> inventory (take off) or the quiver / ammo slot, pouch -> inventory or another pouch slot, and
 * anything -> the bank grid (removed). `n` is the withdraw amount for drops from the bank. A refused drop returns
 * the same loadout with a note.
 */
export function dropItem(l: Loadout, from: DragSource, to: DropTarget, n: number | 'all', rules: DropRules): { loadout: Loadout; note: string | null } {
  const same = { loadout: l, note: null };
  const inv = invOf(l);
  if (from.kind === 'bank') {
    const stack = rules.stackable(from.id);
    if (to.kind === 'bank') return same;
    if (to.kind === 'inventory') return putInInventory(l, to.index, from.id, stack, n);
    if (to.kind === 'equip') return wearInto(l, { kind: 'bank', id: from.id, qty: stack ? (n === 'all' ? STACK_ALL : n) : 1 }, to.slot, rules);
    const r = pouchPut(l, to.index, from.id, n === 'all' ? POUCH_MAX : n);
    return { loadout: r.loadout, note: r.note };
  }
  if (from.kind === 'inventory') {
    const s = inv[from.index];
    if (!s) return same;
    if (to.kind === 'bank') return { loadout: deposit(l, from.index), note: null };
    if (to.kind === 'inventory') return to.index === from.index ? same : { loadout: swapSlots({ ...l, inventory: inv }, from.index, to.index), note: null };
    if (to.kind === 'equip') return wearInto(l, from, to.slot, rules);
    const r = pouchPut(l, to.index, s.id, s.qty);
    if (r.note) return { loadout: l, note: r.note };
    const left = s.qty - r.taken;
    const rest = invOf(r.loadout);
    rest[from.index] = left > 0 ? { id: s.id, qty: left } : null;
    return { loadout: { ...r.loadout, inventory: rest }, note: null };
  }
  if (from.kind === 'equip') {
    const s = l.equipment[from.slot];
    if (!s) return same;
    if (to.kind === 'bank') {
      const equipment = { ...l.equipment };
      delete equipment[from.slot];
      return { loadout: { ...l, equipment }, note: null };
    }
    if (to.kind === 'pouch') return { loadout: l, note: ONLY_RUNES };
    if (to.kind === 'equip') {
      if (to.slot === from.slot) return same;
      if (!fitsSlot(s.id, to.slot, rules)) return { loadout: l, note: wrongSlot(rules.slotOf(s.id) ?? from.slot) };
      const equipment: { [K in EquipSlot]?: ItemStack } = { ...l.equipment, [to.slot]: s };
      const back = l.equipment[to.slot];
      if (back && fitsSlot(back.id, from.slot, rules)) equipment[from.slot] = back;
      else delete equipment[from.slot];
      const r = { ...l, equipment };
      return back && equipment[from.slot] !== back ? takeBack(r, back, rules) : { loadout: r, note: null };
    }
    const there = inv[to.index];
    if (!there || (there.id === s.id && rules.stackable(s.id))) {
      const equipment = { ...l.equipment };
      delete equipment[from.slot];
      inv[to.index] = { id: s.id, qty: Math.min(MAX_STACK, (there?.qty ?? 0) + s.qty) };
      return { loadout: { ...l, equipment, inventory: inv }, note: null };
    }
    if (fitsSlot(there.id, from.slot, rules) && from.slot !== 'quiver') return wear(l, { kind: 'inventory', index: to.index }, rules);
    return takeOff(l, from.slot, rules.stackable);
  }
  // From a pouch slot.
  const r = l.runePouch?.[from.index];
  if (!r) return same;
  if (to.kind === 'bank') return { loadout: pouchClear(l, from.index), note: null };
  if (to.kind === 'equip') return { loadout: l, note: CANNOT_WEAR };
  if (to.kind === 'pouch') {
    const list = [...l.runePouch!];
    const j = Math.min(to.index, list.length - 1);
    [list[from.index], list[j]] = [list[j]!, list[from.index]!];
    return { loadout: { ...l, runePouch: list }, note: null };
  }
  const at = inv.findIndex((x) => x?.id === r.id);
  const dest = at >= 0 ? at : !inv[to.index] ? to.index : inv.findIndex((x) => !x);
  if (dest < 0) return { loadout: l, note: INVENTORY_FULL };
  inv[dest] = { id: r.id, qty: Math.min(MAX_STACK, (inv[dest]?.qty ?? 0) + r.qty) };
  return { loadout: { ...pouchClear(l, from.index), inventory: inv }, note: null };
}

/** A worn item that lost its slot goes to the inventory, or the bank when it is full. */
function takeBack(l: Loadout, s: ItemStack, rules: DropRules): { loadout: Loadout; note: string | null } {
  const inv = invOf(l);
  const stack = rules.stackable(s.id) ? inv.findIndex((x) => x?.id === s.id) : -1;
  const at = stack >= 0 ? stack : inv.findIndex((x) => !x);
  if (at < 0) return { loadout: l, note: `${INVENTORY_FULL} What came off went to the bank.` };
  inv[at] = { id: s.id, qty: Math.min(MAX_STACK, (inv[at]?.qty ?? 0) + s.qty) };
  return { loadout: { ...l, inventory: inv }, note: null };
}

// --- layout (setupCss.ts / bankCss.ts read these; the fit test checks them at each window size) -----------------

export const SETUP = {
  /** Modal: min(100vw - 32, maxW) x min(100vh - 32, maxH); 1 px border. */
  maxW: 1360, maxH: 820, header: 52, footer: 56, pad: 12, gap: 12, border: 1,
  /** Columns: character fixed, encounter options 300..428 (428 = the options fit model's width), the item grid the rest. */
  left: 360, right: 428, rightMin: 300, middleMin: 256,
  /** Panel head (tab strip), and the gear head with a two-line loadout name. */
  phead: 44, gearHead: 56,
  /** Grid cell and its gap; grid headings; the grid's scrollbar and padding. */
  cellW: 40, cellH: 36, cellGap: 4, heading: 24, scrollbar: 14, gridPad: 6,
  /** Character column body: padding, Equipment / Inventory labels over the inventory (7 x 36 + 6 x 4), deposit row, spellbook. */
  leftBody: 12 + 20 + 276 + 10 + 30 + 10 + 20 + 28 + 12,
  /** The rune pouch row (gap, label, slots). */
  pouchRow: 10 + 20 + 36,
  /** Your setup card under the tabs: label, offence / defence table, other line, padding, border, margin. */
  summary: 16 + 49 + 17 + 16 + 2 + 12,
  /** Items tab apart from the grid: padding, search, section tabs, quantity row, count line and gaps. */
  itemsFixed: 12 + 32 + 6 + 26 + 6 + 6 + 28 + 4 + 16 + 12,
} as const;

export interface SetupFit {
  readonly modalW: number;
  readonly modalH: number;
  readonly panelH: number;
  readonly middleW: number;
  readonly rightW: number;
  /** Height the character column needs with a pouch row and a two-line name. */
  readonly leftNeed: number;
  readonly gridCols: number;
  readonly gridRows: number;
}

/** The setup modal's geometry at a window size (CSS px), as the stylesheets lay it out. */
export function setupFit(vw: number, vh: number): SetupFit {
  const S = SETUP;
  const modalW = Math.min(vw - 32, S.maxW);
  const modalH = Math.min(vh - 32, S.maxH);
  const panelH = modalH - 2 * S.border - S.header - S.footer - 2 * S.pad;
  const inner = modalW - 2 * S.border - 2 * S.pad - 2 * S.gap;
  const rightW = Math.max(S.rightMin, Math.min(S.right, inner - S.left - S.middleMin));
  const middleW = inner - S.left - rightW;
  const gridW = middleW - 2 - 24 - 2 - S.scrollbar - 2 * S.gridPad;
  const gridCols = Math.floor((gridW + S.cellGap) / (S.cellW + S.cellGap));
  const gridH = panelH - 2 - S.phead - S.summary - S.itemsFixed - 2;
  const gridRows = Math.floor((gridH - S.cellGap) / (S.cellH + S.cellGap));
  return { modalW, modalH, panelH, middleW, rightW, leftNeed: S.gearHead + 2 + S.leftBody + S.pouchRow, gridCols, gridRows };
}
