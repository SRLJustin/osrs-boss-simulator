// The Revenant maledictus, the Revenant Caves' superior revenant (docs/bosses/revenant-maledictus.md).
// The content module's export: revenantMaledictusEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight, OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
const MID = { attack: 75, strength: 75, defence: 75, ranged: 80, magic: 75, prayer: 70, hitpoints: 80, agility: 60 };

// Item ids (cache item index): divine ranging 23733, ranging potion 2444, prayer potion 2434, super restore 3024,
// shark 385, karambwan 3144.
const DIVINE_RANGING = 23733, RANGING = 2444, PRAYER = 2434, RESTORE = 3024, SHARK = 385, KARAMBWAN = 3144;

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number, stats = ALL_99): Loadout {
  return { name, equipment, inventory: inv(inventory), stats, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

// Ranged under Protect from Missiles against its standard attack (the only one prayer blocks in the recordings).
// UNVERIFIED as a guide's pick: the wiki page has no strategy section.
export const PRESETS: readonly Loadout[] = [
  // Crystal helm / body / legs, Dizana's quiver, Necklace of anguish, Bow of Faerdhinen, Zaryte vambraces, Avernic
  // treads, Venator ring.
  setup('Ranged (Bow of Faerdhinen)', {
    head: one(23971), cape: one(28951), amulet: one(19547), weapon: one(25865), body: one(23975), legs: one(23979), hands: one(26235),
    feet: one(31097), ring: one(28310),
  }, [DIVINE_RANGING, ...many(PRAYER, 4), ...many(RESTORE, 2), ...many(KARAMBWAN, 21)], ['protect_from_missiles', 'rigour'], 1),
  // Coif, Ava's accumulator, Amulet of glory, Rune crossbow with runite bolts, Black d'hide body / chaps / vambraces,
  // Snakeskin boots.
  setup('Ranged (Rune crossbow)', {
    head: one(1169), cape: one(10499), amulet: one(1712), weapon: one(9185), body: one(2503), legs: one(2497), hands: one(2491),
    feet: one(6328), ammo: { id: 9144, qty: 300 },
  }, [RANGING, ...many(PRAYER, 6), ...many(SHARK, 14)], ['protect_from_missiles', 'eagle_eye'], 1, MID),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'toggle', id: OPTION.air, section: 'mechanics', label: 'Air surge', help: 'A blast round the tile you stood on: 17 on it, less 1-2 tiles out. Prayer does not help.', default: true },
  { kind: 'toggle', id: OPTION.ice, section: 'mechanics', label: 'Ice spell', help: 'Hits and freezes you if you are still on your tile 3 ticks after the cast.', default: true },
  { kind: 'toggle', id: OPTION.blood, section: 'mechanics', label: 'Blood spell', help: 'At low hitpoints in place of the ice spell: hits if you stay put and heals it.', default: true },
];

export const revenantMaledictusEncounter: Encounter = {
  info: {
    id: 'revenant-maledictus',
    name: 'Revenant maledictus',
    subtitle: 'Revenant Caves - Wilderness',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Revenant_maledictus',
    tags: ['Boss'],
    lobbyNpcId: NPC.boss,
    showcase: { seqs: [SEQ.standard, SEQ.air, SEQ.ice, SEQ.blood], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'low', label: 'Low hitpoints (blood spell)', kind: 'phase' },
      { id: 'air', label: 'Air surge next', kind: 'action' },
      { id: 'ice', label: 'Ice spell next', kind: 'action' },
      { id: 'blood', label: 'Blood spell next', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [NPC.boss],
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
