// The Deranged archaeologist, the south end of the Tar Swamp on Fossil Island (docs/bosses/deranged-archaeologist.md).
// The content module's export: derangedArchaeologistEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, NPC, REGION, REGION_NORTH, SEQ, SOUND, SPOT } from './data';
import { createFight, MELEE_OPTION, SPECIAL_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
const MID = { attack: 75, strength: 75, defence: 70, ranged: 75, magic: 80, prayer: 52, hitpoints: 80, agility: 70 };

// Item ids (cache item index): prayer potion 2434, super restore 3024, anglerfish 13441, karambwan 3144, shark 385,
// divine ranging 23733, stamina 12625.
const PRAYER = 2434, RESTORE = 3024, ANGLER = 13441, KARAMBWAN = 3144, SHARK = 385, RANGING = 23733, STAMINA = 12625;

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number, stats = ALL_99): Loadout {
  return { name, equipment, inventory: inv(inventory), stats, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

// Magic is the wiki's recommended style (Deranged_archaeologist/Strategies 15394474): his Magic level is 1. The first
// set is the recorded player's (replays/bosses/OSRS-DerangedArcheo t12: virtus mask, Eye of Ayak, ancestral robes,
// Elidinis' ward, confliction gauntlets, avernic treads (max)); the max cape is an imbued god cape here and the ring
// the guide's first pick. The mid set takes the guide's later picks; the ranged set keeps him at range under Protect
// from Missiles like the others.
export const PRESETS: readonly Loadout[] = [
  setup('Magic (Eye of Ayak)', {
    head: one(26241), cape: one(21791), amulet: one(12002), weapon: one(31113), body: one(21021), shield: one(25985), legs: one(21024),
    hands: one(31106), feet: one(31097), ring: one(28313),
  }, [...many(PRAYER, 4), ...many(ANGLER, 4), STAMINA], ['protect_from_missiles', 'augury'], 0),
  setup('Magic (Trident of the swamp)', {
    head: one(10828), cape: one(21791), amulet: one(6585), weapon: one(12899), body: one(4712), shield: one(6889), legs: one(4714),
    hands: one(7462), feet: one(13235), ring: one(11770),
  }, [...many(PRAYER, 6), ...many(SHARK, 10), STAMINA], ['protect_from_missiles', 'mystic_might'], 0, MID),
  setup('Ranged (Bow of Faerdhinen)', {
    head: one(23971), cape: one(28951), amulet: one(19547), weapon: one(25865), body: one(23975), legs: one(23979), hands: one(26235),
    feet: one(31097), ring: one(28310),
  }, [RANGING, ...many(PRAYER, 4), ...many(RESTORE, 2), ...many(KARAMBWAN, 6), STAMINA], ['protect_from_missiles', 'rigour'], 1),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'toggle', id: SPECIAL_OPTION, section: 'mechanics', label: 'Learn to Read!', help: 'His special: three books that explode on and round your tile, the middle one bursting into two more.', default: true },
  { kind: 'toggle', id: MELEE_OPTION, section: 'mechanics', label: 'Melee', help: 'Next to him, diagonals too, he hits you in melee instead of throwing.', default: true },
];

export const derangedArchaeologistEncounter: Encounter = {
  info: {
    id: 'deranged-archaeologist',
    name: 'Deranged archaeologist',
    subtitle: 'Fossil Island',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Deranged_archaeologist',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.boss,
    showcase: { seqs: [SEQ.ranged, SEQ.melee], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'special', label: 'Learn to Read! next', kind: 'action' },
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
