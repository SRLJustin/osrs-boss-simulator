// The Crazy archaeologist, the Ruins (west) south of the Forgotten Cemetery, level 23 Wilderness
// (docs/bosses/crazy-archaeologist.md). The content module's export: crazyArchaeologistEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, NPC, REGION, REGION_NORTH, SEQ, SOUND, SPOT } from './data';
import { createFight, MELEE_OPTION, SPECIAL_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
const MID = { attack: 70, strength: 70, defence: 70, ranged: 75, magic: 80, prayer: 52, hitpoints: 75, agility: 60 };

// Item ids (cache item index): prayer potion 2434, anglerfish 13441, shark 385, ranging potion 2444, runite bolts 9144,
// stamina 12625.
const PRAYER = 2434, ANGLER = 13441, SHARK = 385, RANGING = 2444, RUNITE_BOLTS = 9144, STAMINA = 12625;

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number, stats = ALL_99): Loadout {
  return { name, equipment, inventory: inv(inventory), stats, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

// Magic under Protect from Missiles is the wiki's advice (Crazy_archaeologist/Strategies 15407956): his Magic level is
// 1. The first set takes the guide's Trident of the swamp with cheap gear (it is the Wilderness); the second its Eye of
// Ayak with Elidinis' ward and confliction gauntlets; the third is the rune crossbow many ironmen use [W].
export const PRESETS: readonly Loadout[] = [
  setup('Magic (Trident of the swamp)', {
    head: one(10828), cape: one(21791), amulet: one(6585), weapon: one(12899), body: one(4712), shield: one(6889), legs: one(4714),
    hands: one(7462), feet: one(13235), ring: one(11770),
  }, [...many(PRAYER, 4), ...many(SHARK, 12), STAMINA], ['protect_from_missiles', 'mystic_might'], 0, MID),
  setup('Magic (Eye of Ayak)', {
    head: one(26241), cape: one(21791), amulet: one(12002), weapon: one(31113), body: one(21021), shield: one(25985), legs: one(21024),
    hands: one(31106), feet: one(31097), ring: one(28313),
  }, [...many(PRAYER, 4), ...many(ANGLER, 6), STAMINA], ['protect_from_missiles', 'augury'], 0),
  setup('Ranged (Rune crossbow)', {
    head: one(1169), cape: one(10499), amulet: one(1712), weapon: one(9185), body: one(2503), legs: one(2497), hands: one(2491),
    feet: one(6328), ammo: { id: RUNITE_BOLTS, qty: 300 },
  }, [RANGING, ...many(PRAYER, 5), ...many(SHARK, 14)], ['protect_from_missiles', 'eagle_eye'], 1, MID),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'toggle', id: SPECIAL_OPTION, section: 'mechanics', label: 'Rain of knowledge!', help: 'His special: three books, one on your tile, that explode round where they land; the one on your tile splits into two more.', default: true },
  { kind: 'toggle', id: MELEE_OPTION, section: 'mechanics', label: 'Melee', help: 'He punches when you stand next to him.', default: true },
];

export const crazyArchaeologistEncounter: Encounter = {
  info: {
    id: 'crazy-archaeologist',
    name: 'Crazy archaeologist',
    subtitle: 'Wilderness',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Crazy_archaeologist',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.boss,
    showcase: { seqs: [SEQ.ranged, SEQ.melee], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'special', label: 'Rain of knowledge! next', kind: 'action' },
      { id: 'heal', label: 'Heal the archaeologist', kind: 'action' },
    ],
  },
  regions: () => [REGION, REGION_NORTH],
  assets: () => ({
    npcs: [NPC.boss],
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION, REGION_NORTH],
  }),
  create: (ctx) => createFight(ctx),
};
