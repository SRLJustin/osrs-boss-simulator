// The Royal Titans, Branda the Fire Queen and Eldric the Ice King (docs/bosses/royal-titans.md). Export: royalTitansEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, BRANDA_SEQ, ELDRIC_SEQ, FIRE_ELEMENTAL_SEQ, ICE_ELEMENTAL_SEQ, LOC, NPC, REGION, SOUND, SPOT } from './data';
import { ELEMENTALS_OPTION, WALLS_OPTION, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (item tables): scythe of vitur 22325, Bow of Faerdhinen 25865, twisted bow 20997, dragon arrow 11212, twinflame
// staff 30634, divine rune pouch 27281, anglerfish 13441, Saradomin brew 6685, super restore 3024, super combat 12695;
// runes blood 565, water 555, fire 554, air 556 (Water Wave and Fire Wave for the walls and elementals, wiki strategy).
const ANGLER = 13441, BREW = 6685, RESTORE = 3024, COMBAT = 12695, TWINFLAME = 30634, POUCH = 27281;
const WAVE_RUNES = [565, 555, 554, 556].map((id) => ({ id, qty: 16000 }));

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number): Loadout {
  return {
    name, equipment, inventory: inv(inventory), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex,
    runePouch: WAVE_RUNES, spellbook: 'standard',
  };
}

const PRESETS: readonly Loadout[] = [
  // The recorded kill's approach: void for melee and ranged, a ranged switch for the titans out of melee reach.
  setup('Melee + ranged (void, scythe)', {
    head: one(11664), cape: one(21295), amulet: one(24780), weapon: one(22325), body: one(13072), legs: one(13073), hands: one(8842),
    feet: one(13239),
  }, [25865, TWINFLAME, POUCH, COMBAT, ...Array<number>(4).fill(BREW), ...Array<number>(4).fill(RESTORE), ...Array<number>(16).fill(ANGLER)],
  ['piety', 'protect_from_melee'], 1),
  setup('Ranged (Twisted bow)', {
    head: one(27235), cape: one(28951), amulet: one(33639), weapon: one(20997), body: one(27238), legs: one(27241), hands: one(26235),
    feet: one(31097), ammo: { id: 11212, qty: 5000 },
  }, [TWINFLAME, POUCH, ...Array<number>(4).fill(BREW), ...Array<number>(4).fill(RESTORE), ...Array<number>(18).fill(ANGLER)],
  ['rigour', 'protect_from_melee'], 1),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'toggle', id: ELEMENTALS_OPTION, section: 'mechanics', label: 'Elementals', help: 'The titans summon three fire or ice elementals that chase you and explode.', default: true },
  { kind: 'toggle', id: WALLS_OPTION, section: 'mechanics', label: 'Walls', help: 'The titans raise rows of fire and icicles across the strip.', default: true },
];

export const royalTitansEncounter: Encounter = {
  info: {
    id: 'royal-titans',
    name: 'Royal Titans',
    subtitle: 'Branda the Fire Queen and Eldric the Ice King',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Royal_Titans',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.branda,
    showcase: { seqs: [BRANDA_SEQ.stomp, BRANDA_SEQ.wall, BRANDA_SEQ.charge, BRANDA_SEQ.blast], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'enrage', label: 'Enraged (Elemental Blast)', kind: 'phase' },
      { id: 'wall', label: 'Walls on the next action', kind: 'action' },
      { id: 'summon', label: 'Summon elementals next', kind: 'action' },
      { id: 'blast', label: 'Elemental Blast now', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [...Object.values(BRANDA_SEQ), ...Object.values(ELDRIC_SEQ), ...Object.values(FIRE_ELEMENTAL_SEQ), ...Object.values(ICE_ELEMENTAL_SEQ)],
    spotAnims: Object.values(SPOT),
    locs: Object.values(LOC),
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
