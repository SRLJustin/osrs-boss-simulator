// Scurrius presets: the six setups of the wiki's Scurrius/Strategies (oldid 15418461), "low / mid level" and "high
// level" for each style, each slot the guide's first pick that the item table has. Where a setup differs from the
// guide:
// - Void Knight equipment (the picks hold only with the full set) is left out: the next pick.
// - "Blessed" d'hide (coif, body, chaps, bracers, boots) is the Saradomin set.
// - High level ranged: the bone shortbow with seeking amethyst arrows (the guide's crossbows and the blowpipe need
//   ammunition or darts the table does not carry).
// - Torva is the cache's 26382 / 26384 / 26386 (30302-30304 are not in cache 2746).
// - Inventories: the guide's potions and food the sim can use (no magic potions, holy wrench, teleport or Book of the
//   Dead); super combat or divine super combat, prayer potions, super restores, brews, karambwans to fill. The
//   guide's saturated heart is not in the item table: a prayer potion stands in.
// Combat levels: "50+ in each combat stat and 43 Prayer" is the guide's floor; low / mid sets use 75s and 52 Prayer,
// high level sets 99s (UNVERIFIED as what a player of either set has).

import { INVENTORY_SIZE, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
const MID = { attack: 75, strength: 75, defence: 70, ranged: 75, magic: 75, prayer: 52, hitpoints: 75, agility: 70 };

/** Item ids (engine items table, cache 2746). */
const I = {
  prayerPotion: 2434, karambwan: 3144, superCombat: 12695, divineSuperCombat: 23685, ranging: 2444, divineRanging: 23733,
  superRestore: 3024, brew: 6685, boneMace: 28792, boneShortbow: 28794, boneStaff: 28796, dragonClaws: 13652, runePouch: 12791,
  radasBlessing3: 22945, radasBlessing4: 22947, amethystArrow: 21326, seekingAmethystArrow: 33589,
} as const;

/** Fire Blast / Fire Surge obj ids (spells.ts) with the runes they use. */
const FIRE_BLAST = { spell: 3307, defensive: false } as const;
const FIRE_SURGE = { spell: 21879, defensive: false } as const;

function inventory(items: readonly number[]): (ItemStack | null)[] {
  return [...items.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}
/** The guide's potions first, then karambwans to fill (low / mid level). */
const mid = (...first: number[]): (ItemStack | null)[] => inventory([...first, ...many(I.karambwan, INVENTORY_SIZE - first.length)]);
/** The guide's potions and prayer potions, three super restores and four brews, karambwans to fill (high level). */
const high = (...first: number[]): (ItemStack | null)[] => inventory([...first, ...many(I.superRestore, 3), ...many(I.brew, 4), ...many(I.karambwan, INVENTORY_SIZE)]);

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inv: (ItemStack | null)[], extra: Partial<Loadout> & { quickPrayers: Prayer[] }, level: 'mid' | 'high'): Loadout {
  return { name, equipment, inventory: inv, stats: level === 'mid' ? MID : ALL_99, unlocks: { deadeyeMysticVigour: false }, ...extra };
}

const magicPouch = { runePouch: [560, 554, 556, 21880].map((id) => ({ id, qty: 16000 })) };

export const PRESETS: readonly Loadout[] = [
  setup('Melee (mid level)', {
    head: one(10828), cape: one(6570), amulet: one(6585), weapon: one(I.boneMace), body: one(10551), shield: one(12954),
    legs: one(4087), hands: one(7462), feet: one(11840), ring: one(11773), ammo: one(I.radasBlessing3),
  }, mid(I.superCombat, ...many(I.prayerPotion, 4)), { quickPrayers: ['protect_from_melee'], styleIndex: 1 }, 'mid'),
  setup('Ranged (mid level)', {
    head: one(10390), cape: one(10499), amulet: one(6585), weapon: one(I.boneShortbow), body: one(10386), legs: one(10388),
    hands: one(10384), feet: one(19933), ring: one(11771), ammo: { id: I.amethystArrow, qty: 500 },
  }, mid(...many(I.ranging, 2), ...many(I.prayerPotion, 5)), { quickPrayers: ['protect_from_melee'], styleIndex: 1 }, 'mid'),
  setup('Magic (mid level)', {
    head: one(25413), cape: one(2412), amulet: one(12002), weapon: one(I.boneStaff), body: one(25404), shield: one(11924),
    legs: one(25416), hands: one(7460), feet: one(25410), ring: one(23624), ammo: one(I.radasBlessing3),
  }, mid(I.runePouch, ...many(I.prayerPotion, 4)), { quickPrayers: ['protect_from_melee'], styleIndex: 0, spellbook: 'standard', autocast: FIRE_BLAST, runePouch: [560, 554, 556].map((id) => ({ id, qty: 16000 })) }, 'mid'),
  setup('Melee (high level)', {
    head: one(26382), cape: one(23622), amulet: one(29801), weapon: one(22325), body: one(26384), legs: one(26386),
    hands: one(22981), feet: one(31088), ring: one(28307), ammo: one(I.radasBlessing4),
  }, high(I.boneMace, ...many(I.divineSuperCombat, 3), I.dragonClaws, ...many(I.prayerPotion, 12)), { quickPrayers: ['protect_from_melee', 'piety'], styleIndex: 1 }, 'high'),
  setup('Ranged (high level)', {
    head: one(27235), cape: one(28951), amulet: one(33639), weapon: one(I.boneShortbow), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(31088), ring: one(28310), ammo: { id: I.seekingAmethystArrow, qty: 500 },
  }, high(...many(I.divineRanging, 3), ...many(I.prayerPotion, 12)), { quickPrayers: ['protect_from_melee', 'rigour'], styleIndex: 1 }, 'high'),
  setup('Magic (high level)', {
    head: one(21018), cape: one(23607), amulet: one(12002), weapon: one(I.boneStaff), body: one(21021), shield: one(27251),
    legs: one(21024), hands: one(31106), feet: one(31088), ring: one(28313), ammo: one(I.radasBlessing4),
  }, high(I.runePouch, ...many(I.prayerPotion, 15)), { quickPrayers: ['protect_from_melee', 'augury'], styleIndex: 0, spellbook: 'standard', autocast: FIRE_SURGE, ...magicPouch }, 'high'),
];
