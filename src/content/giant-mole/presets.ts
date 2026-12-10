// Giant Mole presets: the wiki's Giant_Mole/Strategies (oldid 15428675) ranged, magic and melee setups, each slot the
// guide's first pick the item table has (the slayer helmet left out off task). Inventories are the guide's potions the
// sim can use: divine potions, prayer potions and staminas; anglerfish fill the slots of its spade, light source,
// Falador shield, ring of wealth and teleports, which do nothing here.

import { INVENTORY_SIZE, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

/** Item ids (engine items table). */
const I = {
  prayerPotion: 2434, stamina: 12625, divineRanging: 23733, divineSuperCombat: 23685, angler: 13441,
  tbow: 20997, dragonArrow: 11212, shadow: 27275, fang: 26219,
} as const;

function inventory(items: readonly number[]): (ItemStack | null)[] {
  return [...items, ...many(I.angler, INVENTORY_SIZE)].slice(0, INVENTORY_SIZE).map(one);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inv: readonly number[], quickPrayers: Prayer[], styleIndex: number): Loadout {
  return { name, equipment, inventory: inventory(inv), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

export const PRESETS: readonly Loadout[] = [
  // The recorded setup (R t72: masori (f), Dizana's max cape, zenyte necklace, twisted bow, zaryte vambraces, avernic treads).
  setup('Ranged (Twisted bow)', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(I.tbow), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(31097), ring: one(28310), ammo: { id: I.dragonArrow, qty: 1000 },
  }, [...many(I.divineRanging, 3), ...many(I.prayerPotion, 12), ...many(I.stamina, 3)], ['protect_from_melee', 'rigour'], 1),
  setup("Magic (Tumeken's shadow)", {
    head: one(21018), cape: one(21795), amulet: one(12002), weapon: one(I.shadow), body: one(21021), shield: one(27251),
    legs: one(21024), hands: one(31106), feet: one(31097), ring: one(28313), ammo: one(22947),
  }, [...many(I.prayerPotion, 10), ...many(I.stamina, 4)], ['protect_from_melee', 'augury'], 0),
  setup("Melee (Osmumten's fang)", {
    head: one(26382), cape: one(21295), amulet: one(29801), weapon: one(I.fang), body: one(26384), shield: one(34719),
    legs: one(26386), hands: one(22981), feet: one(31097), ring: one(28307), ammo: one(22947),
  }, [...many(I.divineSuperCombat, 3), ...many(I.prayerPotion, 14), ...many(I.stamina, 3)], ['protect_from_melee', 'piety'], 1),
];
