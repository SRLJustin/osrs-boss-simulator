// Moons of Peril presets: the wiki's Moons_of_Peril/Strategies (oldid 15425462) "Recommended equipment" tables, one
// mid-level and one high-level setup per moon with the weapon its weakness wants (slash / crush / stab). Where a
// setup differs from the guide:
// - The dungeon's own supplies (moonlight potions, cooked bream and moss lizard) have no item rows: super combat,
//   prayer potions, sharks and karambwans stand in.
// - Mid-level sets: Neitiznot helm, Bandos chestplate and tassets, dragon defender (the guide's third / fourth picks).
// Combat levels: mid sets 80s with 70 Prayer, high sets 99s (UNVERIFIED as what a player of either set has).

import { INVENTORY_SIZE, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import type { MoonId } from './data';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
const MID = { attack: 80, strength: 80, defence: 80, ranged: 70, magic: 70, prayer: 70, hitpoints: 80, agility: 70 };

/** Item ids (cache / engine items table). */
const I = {
  superCombat: 12695, divineSuperCombat: 23685, prayerPotion: 2434, shark: 385, karambwan: 3144, brew: 6685, restore: 3024,
  whip: 4151, hasta: 11889, scythe: 22325, inquisitorMace: 24417, rapier: 22324, elderMaul: 21003, dragonClaws: 13652,
} as const;

function inventory(items: readonly number[]): (ItemStack | null)[] {
  return [...items.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

const MID_GEAR = {
  head: one(10828), cape: one(6570), amulet: one(6585), body: one(11832), shield: one(12954), legs: one(11834),
  hands: one(7462), feet: one(11840), ring: one(11773),
};
const HIGH_GEAR = {
  head: one(26382), cape: one(21295), amulet: one(19553), body: one(26384), legs: one(26386), hands: one(22981),
  feet: one(13239), ring: one(28307), ammo: one(22947),
};

function setup(name: string, gear: { [K in EquipSlot]?: ItemStack }, inv: readonly number[], styleIndex: number, high: boolean): Loadout {
  return { name, equipment: gear, inventory: inventory(inv), stats: high ? ALL_99 : MID, unlocks: { deadeyeMysticVigour: false }, quickPrayers: ['piety'], styleIndex };
}

const midInv = (...first: number[]): number[] => [...first, I.superCombat, ...many(I.prayerPotion, 4), ...many(I.shark, 18), ...many(I.karambwan, 6)];
const highInv = (...first: number[]): number[] => [...first, ...many(I.divineSuperCombat, 2), ...many(I.prayerPotion, 4), ...many(I.brew, 4), ...many(I.restore, 2), ...many(I.shark, 14)];

// Style indices: whip 1 = lash (slash), scythe 1 = chop (slash), hasta 2 = pound (crush) / 0 = lunge (stab),
// inquisitor's mace 1 = pummel (crush), rapier 1 = lunge (stab).
export const PRESETS: Readonly<Record<MoonId, readonly Loadout[]>> = {
  blood: [
    setup('Blood Moon: whip (mid level)', { ...MID_GEAR, weapon: one(I.whip) }, midInv(), 1, false),
    setup('Blood Moon: scythe (high level)', { ...HIGH_GEAR, weapon: one(I.scythe) }, highInv(I.dragonClaws), 1, true),
  ],
  blue: [
    setup('Blue Moon: hasta (mid level)', { ...MID_GEAR, weapon: one(I.hasta) }, midInv(), 2, false),
    setup('Blue Moon: inquisitor (high level)', { ...HIGH_GEAR, weapon: one(I.inquisitorMace), shield: one(22322) }, highInv(I.dragonClaws), 1, true),
  ],
  eclipse: [
    setup('Eclipse Moon: hasta (mid level)', { ...MID_GEAR, weapon: one(I.hasta) }, midInv(), 0, false),
    setup('Eclipse Moon: rapier + maul (high level)', { ...HIGH_GEAR, weapon: one(I.rapier), shield: one(22322) }, highInv(I.elderMaul), 1, true),
  ],
};
