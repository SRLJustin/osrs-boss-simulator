// The Mimic presets after the wiki's The Mimic/Strategies (oldid 15403320): the magic setup (powered staff with a
// dragon claws switch) and the melee setup (whip, Bandos), each slot the guide's first pick the item table has.
// Inventories: the guide's potions the sim can use, then food. Levels: 99s (UNVERIFIED as what a player brings).

import { INVENTORY_SIZE, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

/** Item ids (engine items table). */
const I = {
  prayerPotion: 2434, superRestore: 3024, superCombat: 12695, anglerfish: 13441, karambwan: 3144, dragonClaws: 13652,
  radasBlessing3: 22945, radasBlessing4: 22947,
} as const;

function inventory(items: readonly number[]): (ItemStack | null)[] {
  return [...items.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inv: (ItemStack | null)[], quickPrayers: Prayer[], styleIndex: number): Loadout {
  return { name, equipment, inventory: inv, stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

export const PRESETS: readonly Loadout[] = [
  // Ancestral, occult, imbued god cape, trident of the swamp (the guide's powered staves the table has), tormented
  // bracelet, eternal boots, seers ring (i); claws for the opening specials.
  setup('Magic (trident, claws)', {
    head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(12899), body: one(21021), shield: one(27251),
    legs: one(21024), hands: one(19544), feet: one(13235), ring: one(11770), ammo: one(I.radasBlessing4),
  }, inventory([I.dragonClaws, I.superCombat, ...many(I.superRestore, 2), ...many(I.prayerPotion, 2), ...many(I.anglerfish, 6), ...many(I.karambwan, 16)]),
  ['protect_from_melee', 'augury'], 0),
  // The guide's melee set: Neitiznot, fury, fire cape, Bandos, whip, dragon defender, barrows gloves, dragon boots,
  // berserker ring (i).
  setup('Melee (whip)', {
    head: one(10828), cape: one(6570), amulet: one(6585), weapon: one(4151), body: one(11832), shield: one(12954),
    legs: one(11834), hands: one(7462), feet: one(11840), ring: one(11773), ammo: one(I.radasBlessing3),
  }, inventory([I.dragonClaws, I.superCombat, ...many(I.prayerPotion, 2), ...many(I.anglerfish, 10), ...many(I.karambwan, 14)]),
  ['protect_from_melee', 'piety'], 1),
];
