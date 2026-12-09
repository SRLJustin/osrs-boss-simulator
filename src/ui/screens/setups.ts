// Loadout <-> RuneLite Inventory Setups clipboard JSON. Field names (inv / eq / rp / qv / name, items {id, q},
// eq indexed by EquipmentInventorySlot ordinal, rp = rune pouch, qv = quiver) are from memory of that plugin's
// export: UNVERIFIED against a real export. Newer exports wrap the setup as {setup: {...}, layout: [...]}; both
// are read.

import { COMBINATION_RUNES, INVENTORY_SIZE, isRune, RUNE_POUCH_IDS, SKILLS, type EquipSlot, type ItemStack, type ItemTables, type Loadout } from '../../shared';

/** EquipmentInventorySlot ordinal per worn slot (quiver has none). */
export const EQ_INDEX: Readonly<Partial<Record<EquipSlot, number>>> = {
  head: 0, cape: 1, amulet: 2, weapon: 3, body: 4, shield: 5, legs: 7, hands: 9, feet: 10, ring: 12, ammo: 13,
};

/** Cache wearPos1 -> slot (same numbering as EQ_INDEX). */
export function slotForWearPos(pos: number): EquipSlot | null {
  for (const [slot, i] of Object.entries(EQ_INDEX)) if (i === pos) return slot as EquipSlot;
  return null;
}

type RawItem = { id?: unknown; q?: unknown } | null;

function item(raw: RawItem): ItemStack | null {
  if (!raw || typeof raw.id !== 'number' || raw.id < 0) return null;
  const q = typeof raw.q === 'number' && raw.q > 0 ? raw.q : 1;
  return { id: raw.id, qty: q };
}

const raw = (s: ItemStack): { id: number; q: number } => ({ id: s.id, q: s.qty });
const items = (v: unknown): ItemStack[] => (Array.isArray(v) ? (v as RawItem[]).map(item).filter((s): s is ItemStack => !!s) : []);

export function exportSetup(l: Loadout): string {
  const eq: ({ id: number; q: number } | null)[] = new Array(14).fill(null);
  for (const [slot, i] of Object.entries(EQ_INDEX)) {
    const s = l.equipment[slot as EquipSlot];
    if (s && i !== undefined) eq[i] = raw(s);
  }
  const inv = l.inventory.map((s) => (s ? raw(s) : null));
  return JSON.stringify({
    setup: {
      inv, eq,
      ...(l.runePouch?.length ? { rp: l.runePouch.map(raw) } : {}),
      ...(l.equipment.quiver ? { qv: [raw(l.equipment.quiver)] } : {}),
      name: l.name,
    },
  });
}

/** Parse clipboard text into a loadout; stats and unlocks come from `base`. Null when it is not a setup. */
export function importSetup(text: string, base: Loadout): Loadout | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof json !== 'object' || json === null) return null;
  const root = json as Record<string, unknown>;
  const setup = (typeof root.setup === 'object' && root.setup !== null ? root.setup : root) as Record<string, unknown>;
  if (!Array.isArray(setup.inv) && !Array.isArray(setup.eq)) return null;
  const invRaw = Array.isArray(setup.inv) ? (setup.inv as RawItem[]) : [];
  const inventory = Array.from({ length: INVENTORY_SIZE }, (_, i) => item(invRaw[i] ?? null));
  const eqRaw = Array.isArray(setup.eq) ? (setup.eq as RawItem[]) : [];
  const equipment: { [K in EquipSlot]?: ItemStack } = {};
  for (const [slot, i] of Object.entries(EQ_INDEX)) {
    const s = i === undefined ? null : item(eqRaw[i] ?? null);
    if (s) equipment[slot as EquipSlot] = s;
  }
  const quiver = items(setup.qv)[0];
  if (quiver) equipment.quiver = quiver;
  const runes = items(setup.rp);
  const name = typeof setup.name === 'string' && setup.name ? setup.name : 'Imported';
  const { runePouch: _, ...rest } = base;
  return { ...rest, name, equipment, inventory, ...(runes.length ? { runePouch: runes } : {}) };
}

/** Worn and inventory ids the item tables have no row for (runes and rune pouches excepted: they are not rows). */
export function unknownIds(l: Loadout, items: Pick<ItemTables, 'combat' | 'consumable'>): number[] {
  const all = [...Object.values(l.equipment), ...l.inventory];
  const ids = new Set<number>();
  for (const s of all) if (s && !RUNE_POUCH_IDS.has(s.id) && !isRune(s.id) && !COMBINATION_RUNES[s.id] && !items.combat(s.id) && !items.consumable(s.id)) ids.add(s.id);
  return [...ids];
}

/** A loadout with every stat at one level. */
export function withAllStats(l: Loadout, level: number): Loadout {
  return { ...l, stats: Object.fromEntries(SKILLS.map((s) => [s, level])) as Loadout['stats'] };
}

/** Swap two inventory slots. */
export function swapSlots(l: Loadout, a: number, b: number): Loadout {
  const inv = [...l.inventory];
  [inv[a], inv[b]] = [inv[b] ?? null, inv[a] ?? null];
  return { ...l, inventory: inv };
}
