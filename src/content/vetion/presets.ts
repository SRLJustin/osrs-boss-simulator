// Presets from the wiki's Vet'ion/Strategies (oldid 15313276) "Recommended equipment for Melee": crush weapons, the
// salve amulet (he is undead), Protect from Melee for the hounds. Where a setup differs from the guide:
// - The charged Ursine chainmace is left out for the next pick, the Inquisitor's mace.
// - Inventories: the guide's divine super combat, prayer potions / super restores and brews, anglerfish to fill (its
//   teleport, looting bag and antipoisons do nothing here).
// Levels: the guide's suggested 70+ melee stats and Piety (the budget set) and 99s (the guide's best-in-slot set);
// UNVERIFIED as what a player of either set has.

import { INVENTORY_SIZE, type ItemStack, type Loadout } from '../../shared';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
const MID = { attack: 80, strength: 80, defence: 75, ranged: 70, magic: 70, prayer: 70, hitpoints: 80, agility: 70 };

/** Item ids (cache rows). */
const I = {
  divineSuperCombat: 23685, superCombat: 12695, prayerPotion: 2434, superRestore: 3024, brew: 6685, anglerfish: 13441,
} as const;

function inventory(items: readonly number[]): (ItemStack | null)[] {
  return [...items.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

export const PRESETS: readonly Loadout[] = [
  {
    name: 'Melee (Inquisitor\'s mace)',
    // Helm of Neitiznot, Salve amulet (e), Infernal cape, Fighter torso, Black d'hide chaps, Inquisitor's mace, Avernic
    // defender, Rada's blessing 4, Barrows gloves, Dragon boots, Ultor ring (the guide's first picks).
    equipment: {
      head: one(10828), amulet: one(10588), cape: one(21295), body: one(10551), legs: one(2497), weapon: one(24417), shield: one(22322),
      ammo: one(22947), hands: one(7462), feet: one(11840), ring: one(28307),
    },
    inventory: inventory([I.divineSuperCombat, ...many(I.prayerPotion, 4), ...many(I.superRestore, 2), ...many(I.brew, 4), ...many(I.anglerfish, INVENTORY_SIZE)]),
    stats: ALL_99,
    unlocks: { deadeyeMysticVigour: false },
    quickPrayers: ['protect_from_melee', 'piety'],
    // Pummel: aggressive crush.
    styleIndex: 1,
  },
  {
    name: 'Melee (Abyssal bludgeon)',
    // Helm of Neitiznot, Salve amulet (e), Fire cape, Black d'hide body and chaps, Abyssal bludgeon, Barrows gloves,
    // Dragon boots, Berserker ring (i) (the guide's cheaper picks).
    equipment: {
      head: one(10828), amulet: one(10588), cape: one(6570), body: one(2503), legs: one(2497), weapon: one(13263),
      hands: one(7462), feet: one(11840), ring: one(11773),
    },
    inventory: inventory([I.superCombat, ...many(I.prayerPotion, 6), ...many(I.brew, 2), ...many(I.anglerfish, INVENTORY_SIZE)]),
    stats: MID,
    unlocks: { deadeyeMysticVigour: false },
    quickPrayers: ['protect_from_melee', 'piety'],
    // Pummel: aggressive crush.
    styleIndex: 1,
  },
];
