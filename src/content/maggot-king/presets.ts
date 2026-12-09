// Realistic Maggot King loadouts from the wiki's strategy guide (Maggot King/Strategies oldid 15428982): one distant
// setup worn, the melee switch in the inventory (his near rotations need melee: he cannot be reached with it far).
// Item ids verified in the pinned cache's item table. Not modelled: the Maggot King slayer task, Rada's blessing.

import { INVENTORY_SIZE, type EquipSlot, type ItemStack, type Loadout } from '../../shared';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ammo = (id: number): ItemStack => ({ id, qty: 1000 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

const SCYTHE = 22325;
const OBLIGATOR = 34715;
const BOW_OF_FAERDHINEN = 25865; // standard ranged: kills a larva in the air (W)
const ANGLERFISH = 13441;
const SUPER_RESTORE = 3024;
const SANFEW = 10925; // W: cures the poison
const DIVINE_SUPER_COMBAT = 23685;
const DIVINE_RANGING = 23733;
const DIVINE_MAGIC = 23745;
const DIVINE_RUNE_POUCH = 27281;

/** The melee switch (W: Scythe of Vitur with Torva, amulet of rancour, infernal cape, ferocious gloves, Ultor ring). */
const MELEE = (weapon: number): number[] => [weapon, 26382, 26384, 26386, 29801, 21295, 22981, 28307];
const POTIONS = [DIVINE_SUPER_COMBAT, SANFEW, SUPER_RESTORE, SUPER_RESTORE];
const food = (n: number): number[] => Array.from({ length: n }, () => ANGLERFISH);

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inv: readonly number[], rest: Partial<Loadout>): Loadout {
  return {
    name, equipment, inventory: [...inv.map(one), ...Array(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE), stats: ALL_99,
    unlocks: { deadeyeMysticVigour: false }, ...rest,
  };
}

export const PRESETS: readonly Loadout[] = [
  setup('Zaryte crossbow + Scythe', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(26374), body: one(27238), shield: one(21000), legs: one(27241),
    hands: one(26235), feet: one(31097), ring: one(28310), ammo: ammo(21944),
  }, [...MELEE(SCYTHE), DIVINE_RANGING, ...POTIONS, SUPER_RESTORE, BOW_OF_FAERDHINEN, ...food(13)], { quickPrayers: ['rigour'], styleIndex: 1 }),
  setup('Fire Surge + Scythe', {
    head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(24423), body: one(21021), shield: one(20714), legs: one(21024),
    hands: one(31106), feet: one(31097), ring: one(28313),
  }, [...MELEE(SCYTHE), DIVINE_MAGIC, ...POTIONS, SUPER_RESTORE, DIVINE_RUNE_POUCH, BOW_OF_FAERDHINEN, ...food(12)], {
    quickPrayers: ['augury'], styleIndex: 0, runePouch: [556, 21880, 554].map((id) => ({ id, qty: 16000 })), spellbook: 'standard',
    autocast: { spell: 21879, defensive: false },
  }),
  setup('Ascension crossbows + Obligator', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(34681), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(31097), ring: one(28310), ammo: ammo(34696),
  }, [...MELEE(OBLIGATOR), DIVINE_RANGING, ...POTIONS, SUPER_RESTORE, BOW_OF_FAERDHINEN, ...food(13)], { quickPrayers: ['rigour'], styleIndex: 1 }),
];
