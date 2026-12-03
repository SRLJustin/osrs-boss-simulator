// Pure loadout maths for the setup screen: combat level, start-boosted levels, worn bonus totals, setup
// warnings and where a picked item goes (docs/setup-ui.md 3.3-3.7).

import { INVENTORY_SIZE, SKILLS, type Bonuses, type EquipSlot, type ItemStack, type ItemTables, type Loadout, type Skill } from '../../shared';

/** Combat level from base levels [WIKI Combat_level]: base 1/4 (Def + HP + Prayer/2) plus the best of
 * melee 13/40 (Att + Str), ranged 13/40 (3/2 Ranged), magic 13/40 (3/2 Magic). */
export function combatLevel(s: Loadout['stats']): number {
  const base = 0.25 * (s.defence + s.hitpoints + Math.floor(s.prayer / 2));
  const melee = 0.325 * (s.attack + s.strength);
  const ranged = 0.325 * Math.floor(s.ranged * 1.5);
  const magic = 0.325 * Math.floor(s.magic * 1.5);
  return Math.floor(base + Math.max(melee, ranged, magic));
}

export const clampLevel = (v: number): number => (Number.isFinite(v) ? Math.max(1, Math.min(99, Math.round(v))) : 1);

/**
 * Current levels after drinking each potion once at the start: positive boosts from base do not stack
 * (the best per skill applies), drains apply to the current level after them.
 */
export function boostedLevels(stats: Loadout['stats'], potions: readonly number[], items: ItemTables): Record<Skill, number> {
  const up = Object.fromEntries(SKILLS.map((s) => [s, 0])) as Record<Skill, number>;
  const downs: { skill: Skill; flat: number; percent: number }[] = [];
  for (const id of potions) {
    for (const b of items.consumable(id)?.boosts ?? []) {
      if (b.flat < 0 || b.percent < 0) downs.push(b);
      else up[b.skill] = Math.max(up[b.skill], b.flat + Math.floor((stats[b.skill] * b.percent) / 100));
    }
  }
  const cur = Object.fromEntries(SKILLS.map((s) => [s, stats[s] + up[s]])) as Record<Skill, number>;
  for (const d of downs) cur[d.skill] = Math.max(0, cur[d.skill] + d.flat + Math.trunc((cur[d.skill] * d.percent) / 100));
  return cur;
}

export interface BoostGroup {
  /** The potion the row previews (a first dose). */
  readonly id: number;
  readonly label: string;
  /** Other potions with the same level effect (mixes, divine). */
  readonly also: readonly string[];
}

/**
 * One row per distinct level effect: potions, barbarian mixes and divine potions that boost the same skills by the
 * same amounts share a row (the full item index has hundreds of them). Label: a plain potion, else the shortest name.
 */
export function boostGroups(items: ItemTables, nameOf: (id: number) => string): BoostGroup[] {
  const ids = items.ids().filter((i) => (items.consumable(i)?.boosts ?? []).some((b) => b.flat > 0 || b.percent > 0));
  const later = new Set(ids.map((i) => items.consumable(i)!.next));
  const byKey = new Map<string, number[]>();
  for (const id of ids) {
    if (later.has(id)) continue;
    const bs = [...items.consumable(id)!.boosts!].sort((a, b) => SKILLS.indexOf(a.skill) - SKILLS.indexOf(b.skill) || a.flat - b.flat);
    const key = bs.map((b) => `${b.skill}${b.flat}/${b.percent}`).join(',');
    byKey.set(key, [...(byKey.get(key) ?? []), id]);
  }
  const base = (id: number): string => nameOf(id).replace(/\s*\(\d\)$/, '');
  const rank = (id: number): number => (items.consumable(id)!.kind === 'potion' && !/^divine /i.test(nameOf(id)) ? 0 : 1);
  const out = [...byKey.values()].map((g) => {
    const names = [...new Set(g.map(base))];
    const best = [...g].sort((a, b) => rank(a) - rank(b) || base(a).length - base(b).length || a - b)[0]!;
    return { id: best, label: base(best), also: names.filter((n) => n !== base(best)).sort() };
  });
  const first = (id: number): number => Math.min(...items.consumable(id)!.boosts!.filter((b) => b.flat > 0 || b.percent > 0).map((b) => SKILLS.indexOf(b.skill)));
  const size = (id: number): number => items.consumable(id)!.boosts!.reduce((n, b) => n + b.flat + b.percent, 0);
  return out.sort((a, b) => first(a.id) - first(b.id) || size(a.id) - size(b.id) || a.label.localeCompare(b.label));
}

const ZERO5 = { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 };

/** Summed worn bonuses plus the weapon's speed; ids with no combat data are listed in `unknown`. */
export function wornTotals(l: Loadout, items: ItemTables): { bonuses: Bonuses; speed: number; unknown: EquipSlot[] } {
  const attack = { ...ZERO5 };
  const defence = { ...ZERO5 };
  let strength = 0, rangedStrength = 0, magicDamage = 0, prayer = 0;
  const unknown: EquipSlot[] = [];
  for (const [slot, s] of Object.entries(l.equipment) as [EquipSlot, ItemStack | undefined][]) {
    if (!s) continue;
    const c = items.combat(s.id);
    if (!c) {
      unknown.push(slot);
      continue;
    }
    for (const k of Object.keys(ZERO5) as (keyof typeof ZERO5)[]) {
      attack[k] += c.bonuses.attack[k];
      defence[k] += c.bonuses.defence[k];
    }
    strength += c.bonuses.strength;
    rangedStrength += c.bonuses.rangedStrength;
    magicDamage += c.bonuses.magicDamage;
    prayer += c.bonuses.prayer;
  }
  const w = l.equipment.weapon ? items.combat(l.equipment.weapon.id)?.weapon : undefined;
  return { bonuses: { attack, defence, strength, rangedStrength, magicDamage, prayer }, speed: w?.speed ?? 4, unknown };
}

export interface SlotWarning {
  readonly slot: EquipSlot | null;
  readonly text: string;
}

/** Problems worth a triangle on the slot and a line in the summary. `nameOf` gives item names. */
export function setupWarnings(l: Loadout, items: ItemTables, nameOf: (id: number) => string): SlotWarning[] {
  const out: SlotWarning[] = [];
  const weapon = l.equipment.weapon;
  const wc = weapon ? items.combat(weapon.id) : undefined;
  if (wc?.twoHanded && l.equipment.shield) out.push({ slot: 'shield', text: 'Two-handed weapon with a shield' });
  const cat = wc?.weapon?.category?.toLowerCase() ?? '';
  const ammo = l.equipment.ammo ? nameOf(l.equipment.ammo.id).toLowerCase() : '';
  if (cat.includes('crossbow') && !/bolt/.test(ammo)) out.push({ slot: 'ammo', text: 'Crossbow has no bolts' });
  else if (cat === 'bow' && weapon && !/crystal|bow of faerdhinen|bofa/i.test(nameOf(weapon.id)) && !/arrow/.test(ammo)) out.push({ slot: 'ammo', text: 'Bow has no arrows' });
  for (const [slot, s] of Object.entries(l.equipment) as [EquipSlot, ItemStack | undefined][]) {
    if (s && !items.combat(s.id)) out.push({ slot, text: `${nameOf(s.id)}: stats unknown, counts as 0` });
  }
  // Saradomin brews heal too (a hitpoints boost): the wiki setups carry no other food.
  const heals = (id: number): boolean => {
    const c = items.consumable(id);
    return (c?.heal ?? 0) > 0 || !!c?.boosts?.some((b) => b.skill === 'hitpoints' && b.flat > 0);
  };
  if (!l.inventory.some((s) => s && heals(s.id))) out.push({ slot: null, text: 'No food in inventory' });
  return out;
}

export type PickTarget = { readonly kind: 'equip'; readonly slot: EquipSlot } | { readonly kind: 'inventory'; readonly index: number } | null;

/** Where `id` goes and the new loadout; `note` is a status line (shield removed, inventory full). */
export function applyPick(
  l: Loadout,
  item: { readonly id: number; readonly slot: EquipSlot | null; readonly twoHanded: boolean },
  target: PickTarget,
  toInventory: boolean,
): { loadout: Loadout; note: string | null } {
  const equipSlot: EquipSlot | null = target?.kind === 'equip' ? target.slot : item.slot;
  if (!toInventory && target?.kind !== 'inventory' && equipSlot && item.slot) {
    const prev = l.equipment[equipSlot];
    const equipment: { [K in EquipSlot]?: ItemStack } = { ...l.equipment, [equipSlot]: { id: item.id, qty: prev?.id === item.id ? prev.qty : 1 } };
    let note: string | null = null;
    if (equipSlot === 'weapon' && item.twoHanded && equipment.shield) {
      delete equipment.shield;
      note = 'Shield removed: two-handed weapon';
    }
    return { loadout: { ...l, equipment }, note };
  }
  const inv = [...l.inventory];
  while (inv.length < INVENTORY_SIZE) inv.push(null);
  const idx = target?.kind === 'inventory' ? target.index : inv.findIndex((s) => !s);
  if (idx < 0) return { loadout: l, note: 'Inventory is full' };
  const prev = inv[idx];
  inv[idx] = { id: item.id, qty: prev?.id === item.id ? prev.qty : 1 };
  return { loadout: { ...l, inventory: inv }, note: null };
}

/** Set a stack's quantity (equipment or inventory); qty <= 0 clears it. */
export function setQuantity(l: Loadout, target: Exclude<PickTarget, null>, qty: number): Loadout {
  const q = Math.min(2147483647, Math.floor(qty));
  if (target.kind === 'equip') {
    const s = l.equipment[target.slot];
    const equipment = { ...l.equipment };
    if (!s || q <= 0) delete equipment[target.slot];
    else equipment[target.slot] = { id: s.id, qty: q };
    return { ...l, equipment };
  }
  const inv = [...l.inventory];
  const s = inv[target.index];
  inv[target.index] = s && q > 0 ? { id: s.id, qty: q } : null;
  return { ...l, inventory: inv };
}

/** Move a worn item to the first empty inventory slot, or an inventory item onto its worn slot. */
export function moveItem(l: Loadout, target: Exclude<PickTarget, null>, slotOf: (id: number) => EquipSlot | null): Loadout {
  if (target.kind === 'equip') {
    const s = l.equipment[target.slot];
    const i = l.inventory.findIndex((x) => !x);
    if (!s || i < 0) return l;
    const equipment = { ...l.equipment };
    delete equipment[target.slot];
    const inv = [...l.inventory];
    inv[i] = s;
    return { ...l, equipment, inventory: inv };
  }
  const s = l.inventory[target.index];
  const slot = s ? slotOf(s.id) : null;
  if (!s || !slot) return l;
  const inv = [...l.inventory];
  inv[target.index] = l.equipment[slot] ?? null;
  return { ...l, inventory: inv, equipment: { ...l.equipment, [slot]: s } };
}
