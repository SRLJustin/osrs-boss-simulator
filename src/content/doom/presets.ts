// Doom of Mokhaiotl loadouts: the wiki's Strategies page (oldid 15414508, Equipment and Inventory setups): a ranged
// main weapon with the demonbane switches for the larvae and the shield (Scorching bow, Darklight, Slayer's staff (e)),
// a melee weapon for the punish (Noxious halberd, Scythe of Vitur), brews, restores and food, and a rune pouch for
// the Arceuus spells. Item ids are the engine items table's and the cache's (Slayer's staff (e), Darklight and the
// halberd are only in the cache-built table, so no test fight equips them).

import { INVENTORY_SIZE, type EquipSlot, type ItemStack, type Loadout } from '../../shared';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

const TBOW = 20997;
const SCORCHING = 29591;
const HALBERD = 29796;
const DARKLIGHT = 6746;
const SLAYERS_STAFF_E = 21255;
const SCYTHE = 22325;
const DIVINE_RANGING = 23733;
const BREW = 6685;
const RESTORE = 3024;
const ANGLERFISH = 13441;
const DIVINE_RUNE_POUCH = 27281;
const DRAGON_ARROW = 11212;

const MASORI = { head: one(27235), body: one(27238), legs: one(27241), hands: one(26235), cape: one(28951), amulet: one(19547), feet: one(13237), ring: one(28310) };

/** The guide's inventory: switches first, then divine ranging, brews, restores, food and the pouch. */
function inventory(switches: readonly number[]): (ItemStack | null)[] {
  const inv: (ItemStack | null)[] = [...switches.map(one), one(DIVINE_RANGING), ...Array(7).fill(one(BREW)), ...Array(5).fill(one(RESTORE))];
  while (inv.length < INVENTORY_SIZE - 1) inv.push(one(ANGLERFISH));
  inv.push(one(DIVINE_RUNE_POUCH));
  return inv.slice(0, INVENTORY_SIZE);
}

function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, switches: readonly number[]): Loadout {
  return {
    name,
    equipment,
    inventory: inventory(switches),
    stats: ALL_99,
    unlocks: { deadeyeMysticVigour: false },
    // Rapid on a bow; Rigour on from the start.
    quickPrayers: ['rigour'],
    styleIndex: 1,
    // Soul, fire and death for the Arceuus demonbane spells and the thralls.
    runePouch: [{ id: 566, qty: 1000 }, { id: 554, qty: 1000 }, { id: 560, qty: 1000 }],
    spellbook: 'arceuus',
  };
}

export const PRESETS: readonly Loadout[] = [
  preset('Twisted bow (Masori)', { ...MASORI, weapon: one(TBOW), ammo: { id: DRAGON_ARROW, qty: 500 } }, [SCORCHING, HALBERD, DARKLIGHT, SLAYERS_STAFF_E, SCYTHE]),
  preset('Scorching bow (Masori)', { ...MASORI, weapon: one(SCORCHING), ammo: { id: DRAGON_ARROW, qty: 500 } }, [TBOW, HALBERD, DARKLIGHT, SLAYERS_STAFF_E, SCYTHE]),
  // Elite void with the twisted bow: "either Masori or Elite void works" [W].
  preset('Void (Twisted bow)', {
    head: one(11664), body: one(13072), legs: one(13073), hands: one(8842), cape: one(28951), amulet: one(19547), feet: one(13237), ring: one(28310),
    weapon: one(TBOW), ammo: { id: DRAGON_ARROW, qty: 500 },
  }, [SCORCHING, HALBERD, DARKLIGHT, SLAYERS_STAFF_E, SCYTHE]),
];
