// Amoxliatl presets from the wiki's Amoxliatl/Strategies (oldid 15399415): melee, crush where the weapon allows
// (unstable ice breaks only to melee). Each slot is a pick of the guide's table that the item table has:
// - Max: Inquisitor's set with the Scythe of Vitur on Jab (crush, the guide's note for 2+ Inquisitor pieces),
//   Amulet of rancour, Infernal cape, Ferocious gloves, Avernic treads (max), Ultor ring, Rada's blessing 4, Dragon
//   claws to spec (the guide's spec list).
// - Mid: Helm of Neitiznot, Amulet of fury, Fire cape, Fighter torso, Bandos tassets, Dragon mace with a Dragon
//   defender, Barrows gloves, Dragon boots, Berserker ring (i), Rada's blessing 3.
// Inventories: the guide's divine super combat (max) or a super combat (mid), prayer potions and super restores,
// food to fill (manta rays / sharks). Levels: 99s (max) and 80s with 70 Prayer for Piety (mid, UNVERIFIED as what a
// player of that set has; the guide recommends 60+).

import { INVENTORY_SIZE, type EquipSlot, type ItemStack, type Loadout } from '../../shared';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
const MID = { attack: 80, strength: 80, defence: 80, ranged: 80, magic: 80, prayer: 70, hitpoints: 80, agility: 70 };

/** Item ids (engine items table, cache 2746). */
const I = {
  dragonClaws: 13652, divineSuperCombat: 23685, superCombat: 12695, prayerPotion: 2434, superRestore: 3024, manta: 391, shark: 385,
} as const;

function inventory(items: readonly number[]): (ItemStack | null)[] {
  return [...items.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inv: readonly number[], stats: Loadout['stats'], styleIndex: number): Loadout {
  return {
    name, equipment, inventory: inventory(inv), stats, unlocks: { deadeyeMysticVigour: false },
    quickPrayers: ['protect_from_magic', 'piety'], styleIndex,
  };
}

export const PRESETS: readonly Loadout[] = [
  setup('Melee (Scythe of Vitur)', {
    head: one(24419), cape: one(21295), amulet: one(29801), weapon: one(22325), body: one(24420), legs: one(24421),
    hands: one(22981), feet: one(31097), ring: one(28307), ammo: one(22947),
  }, [I.dragonClaws, I.divineSuperCombat, ...many(I.prayerPotion, 8), ...many(I.superRestore, 4), ...many(I.manta, INVENTORY_SIZE)], ALL_99, 2),
  setup('Melee (Dragon mace)', {
    head: one(10828), cape: one(6570), amulet: one(6585), weapon: one(1434), body: one(10551), shield: one(12954),
    legs: one(11834), hands: one(7462), feet: one(11840), ring: one(11773), ammo: one(22945),
  }, [I.superCombat, ...many(I.prayerPotion, 10), ...many(I.shark, INVENTORY_SIZE)], MID, 1),
];
