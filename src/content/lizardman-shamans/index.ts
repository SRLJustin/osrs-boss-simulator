// Lizardman shamans, the Chambers of Xeric shaman room (docs/bosses/lizardman-shamans.md). The content module's export:
// lizardmanShamansEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout,
} from '../../shared';
import { STAGE_SEQ, MODES, NPC, PARTY, REGION, SEQ, SOUND, SPAWN_SEQ, SPOT } from './data';
import { createFight, MODE_OPTION, PARTY_OPTION, POISON_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (engine items table): divine ranging potion 23733, Sanfew serum 10925, super restore 3024, anglerfish 13441;
// masori (f) 27235 / 27238 / 27241, Dizana's quiver 28951, necklace of anguish 19547, zaryte vambraces 26235,
// avernic treads 31097, Twisted bow 20997 + dragon arrows 11212, Bow of Faerdhinen 25865 + Rada's blessing 4 22947.
// The wiki Chambers of Xeric/Strategies (15410559) says to bring a Sanfew serum and a long-range weapon for this room.
const INVENTORY = [23733, 10925, 10925, 10925, 10925, ...Array<number>(6).fill(3024), ...Array<number>(17).fill(13441)];

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

const ARMOUR: { [K in EquipSlot]?: ItemStack } = {
  head: one(27235), cape: one(28951), amulet: one(19547), body: one(27238), legs: one(27241), hands: one(26235), feet: one(31097),
};

function setup(name: string, weapon: number, ammo: ItemStack): Loadout {
  return {
    name, equipment: { ...ARMOUR, weapon: one(weapon), ammo }, inventory: inv(INVENTORY), stats: ALL_99,
    unlocks: { deadeyeMysticVigour: false }, quickPrayers: ['rigour', 'protect_from_missiles'], styleIndex: 1,
  };
}

const PRESETS: readonly Loadout[] = [
  setup('Twisted bow', 20997, { id: 11212, qty: 500 }),
  setup('Bow of Faerdhinen', 25865, one(22947)),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'choice', id: MODE_OPTION, section: 'mechanics', label: 'Mode', help: 'Challenge Mode raises their hitpoints, levels and max hits.', choices: MODES, default: 'Normal' },
  { kind: 'choice', id: PARTY_OPTION, section: 'mechanics', label: 'Party size', help: 'The raid\'s party size sets how many shamans the room holds.', choices: PARTY, default: PARTY[0] },
  { kind: 'toggle', id: POISON_OPTION, section: 'mechanics', label: 'Poison', help: 'Their spit, swipe and acid poison you (12) until you drink a Sanfew serum.', default: true },
];

export const lizardmanShamansEncounter: Encounter = {
  info: {
    id: 'lizardman-shamans',
    name: 'Lizardman shamans',
    subtitle: 'Chambers of Xeric',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Lizardman_shaman_(Chambers_of_Xeric)',
    tags: ['Raid'],
    lobbyNpcId: NPC.shamanA,
    showcase: { seqs: [SEQ.spit, SEQ.summon, SEQ.melee], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the entrance', kind: 'phase' },
      { id: 'heal', label: 'Heal the shamans', kind: 'action' },
      { id: 'cure', label: 'Cure poison', kind: 'action' },
      { id: 'spit', label: 'Next attack: spit', kind: 'action' },
      { id: 'acid', label: 'Next attack: acid', kind: 'action' },
      { id: 'jump', label: 'Next attack: jump', kind: 'action' },
      { id: 'summon', label: 'Next attack: spawns', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [NPC.shamanA, NPC.shamanB, NPC.spawn, NPC.blocker],
    seqs: [...Object.values(SEQ), ...Object.values(SPAWN_SEQ)],
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
