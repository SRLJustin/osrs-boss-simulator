// Bank mode of the setup screen (docs/setup-ui.md 3.10): pure parts - tabs, the "In loadouts" ids, withdraw,
// wear / take off, deposits and the layout's fit model. The DOM is in bankScreen.ts.

import { INVENTORY_SIZE, wornOff, type EncounterInfo, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import type { CatalogueEntry } from './catalogue';

/** Paper doll, 3 x 5 as in the game's equipment tab; null = gap (the setup's and the bank's). */
export const DOLL: readonly (EquipSlot | null)[] = [null, 'head', 'quiver', 'cape', 'amulet', 'ammo', 'weapon', 'body', 'shield', null, 'legs', null, 'hands', 'feet', 'ring'];

export type BankTab ='all' | 'food' | 'potions' | 'runes' | 'gear';
export const BANK_TABS: readonly { readonly id: BankTab; readonly label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'food', label: 'Food' }, { id: 'potions', label: 'Potions' }, { id: 'runes', label: 'Runes' }, { id: 'gear', label: 'Gear' },
];

/** The catalogue's own category: food, potion, rune (runes and pouches), and anything with a worn slot is gear. */
export function bankTabOf(e: Pick<CatalogueEntry, 'category' | 'slot'>): Exclude<BankTab, 'all'> {
  if (e.category === 'food') return 'food';
  if (e.category === 'potion') return 'potions';
  if (e.category === 'rune') return 'runes';
  return 'gear';
}

export const inBankTab = (e: Pick<CatalogueEntry, 'category' | 'slot'>, tab: BankTab): boolean => tab === 'all' || bankTabOf(e) === tab;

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

/** Search results of one tab split into the two grid sections, each keeping the search order. */
export function bankSections(entries: readonly CatalogueEntry[], tab: BankTab, featured: ReadonlySet<number>): { inLoadouts: CatalogueEntry[]; rest: CatalogueEntry[] } {
  const inLoadouts: CatalogueEntry[] = [];
  const rest: CatalogueEntry[] = [];
  for (const e of entries) if (inBankTab(e, tab)) (featured.has(e.id) ? inLoadouts : rest).push(e);
  return { inLoadouts, rest };
}

/** The count line under the grid. */
export function shownLine(shown: number, total: number): string {
  const f = (n: number): string => n.toLocaleString('en-US');
  return `${f(shown)} of ${f(total)} shown.${shown > 200 ? ' Search or pick a tab to narrow.' : ''}`;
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

// --- layout (bankCss.ts reads these; the fit test checks them at each window size) ----------------------------

export const BANK = {
  /** Modal: min(100vw - 32, maxW) x min(100vh - 32, maxH), as the setup modal's height. */
  maxW: 1360, maxH: 820, header: 52, pad: 12, gap: 12,
  /** Left (equipment) and right (inventory) columns. */
  side: 236,
  /** Grid cell and its gap. */
  cellW: 40, cellH: 36, cellGap: 4, scrollbar: 14,
  /** Centre column apart from the grid: padding, search, tabs, status, quantity row, count line and gaps. */
  centreFixed: 12 + 32 + 8 + 30 + 8 + 6 + 18 + 30 + 6 + 16 + 12,
  /** Left column: padding, label, doll 5 x 40 + 4 x 6, button, 3 hint lines, spellbook label, 2 rows of books. */
  leftNeed: 12 + 20 + 224 + 12 + 30 + 8 + 45 + 12 + 20 + 60 + 12,
  /** Right column: padding, label, inventory 7 x 36 + 6 x 4, button, 3 hint lines, Done. */
  rightNeed: 12 + 20 + 276 + 12 + 30 + 8 + 45 + 12 + 36 + 12,
} as const;

export interface BankFit {
  readonly modalW: number;
  readonly modalH: number;
  readonly columnH: number;
  readonly centreW: number;
  readonly gridCols: number;
  readonly gridRows: number;
}

/** The bank's geometry at a window size (CSS px), as bankCss.ts lays it out. */
export function bankFit(vw: number, vh: number): BankFit {
  const modalW = Math.min(vw - 32, BANK.maxW);
  const modalH = Math.min(vh - 32, BANK.maxH);
  const columnH = modalH - BANK.header - 2 * BANK.pad;
  const centreW = modalW - 2 * BANK.pad - 2 * BANK.gap - 2 * BANK.side;
  const pitchW = BANK.cellW + BANK.cellGap;
  const gridCols = Math.floor((centreW - 24 - BANK.scrollbar + BANK.cellGap) / pitchW);
  const gridRows = Math.floor((columnH - BANK.centreFixed + BANK.cellGap) / (BANK.cellH + BANK.cellGap));
  return { modalW, modalH, columnH, centreW, gridCols, gridRows };
}
