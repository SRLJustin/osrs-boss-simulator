// The Dagannoth Kings' lair, Waterbirth Island Dungeon (docs/bosses/dagannoth-kings.md). The content module's export:
// dagannothKingsEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack,
  type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, AGGRO_MODES, NPC, REGION, SEQ, SOUND, SPIN_SEQ, SPOT } from './data';
import { AGGRO_OPTION, createFight, SPINOLYPS_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (engine items table): anglerfish 13441, Saradomin brew 6685, super restore 3024, super combat 12695, ranging
// potion 2444, twisted bow 20997, Tumeken's shadow 27275, trident of the swamp 12899, abyssal whip 4151, avernic defender
// 22322. The wiki Dagannoth_Kings/Strategies tribrid table (15418068): the recorded melee setup [OFF] with a bow for
// Prime and a staff for Rex; a cheaper ranged setup with a whip for Supreme and a trident for Rex.
const BREW = 6685, RESTORE = 3024, ANGLER = 13441, SUPER_COMBAT = 12695, RANGING = 2444;

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number): Loadout {
  return { name, equipment, inventory: inv(inventory), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  setup('Tribrid (Scythe, Twisted bow, Shadow)', {
    head: one(26382), cape: one(21295), amulet: one(24780), weapon: one(22325), body: one(26384), legs: one(26386), hands: one(22981),
    feet: one(31097), ring: one(28307), ammo: { id: 11212, qty: 1000 },
  }, [
    20997, 27275, SUPER_COMBAT, RANGING, ...Array<number>(6).fill(BREW), ...Array<number>(8).fill(RESTORE), ...Array<number>(10).fill(ANGLER),
  ], ['piety', 'protect_from_magic'], 1),
  setup('Ranged (Bow of Faerdhinen, whip, trident)', {
    head: one(27235), cape: one(28951), amulet: one(24780), weapon: one(25865), body: one(27238), legs: one(27241), hands: one(26235),
    feet: one(31097), ring: one(28310), ammo: one(22947),
  }, [
    4151, 22322, 12899, SUPER_COMBAT, RANGING, ...Array<number>(6).fill(BREW), ...Array<number>(8).fill(RESTORE), ...Array<number>(9).fill(ANGLER),
  ], ['rigour', 'protect_from_magic'], 1),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  {
    kind: 'choice', id: AGGRO_OPTION, section: 'mechanics', label: 'Aggression',
    help: 'Wiki ranges: a king attacks once you come within 5 (Rex) or 7 tiles (Prime, Supreme). All three: every king attacks from the start.',
    choices: AGGRO_MODES, default: 'Wiki ranges',
  },
  { kind: 'toggle', id: SPINOLYPS_OPTION, section: 'mechanics', label: 'Spinolyps', help: 'Spinolyps in the water throw spines and water strikes at you.', default: true },
];

export const dagannothKingsEncounter: Encounter = {
  info: {
    id: 'dagannoth-kings',
    name: 'Dagannoth Kings',
    subtitle: 'Waterbirth Island Dungeon',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Dagannoth_Kings',
    tags: ['Boss'],
    lobbyNpcId: NPC.rex,
    showcase: { seqs: [SEQ.rex, SEQ.prime, SEQ.supreme], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the ladder', kind: 'phase' },
      { id: 'heal', label: 'Heal the kings', kind: 'action' },
      { id: 'respawn', label: 'Respawn dead kings', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [NPC.rex, NPC.prime, NPC.supreme, NPC.spinolyp],
    seqs: [...Object.values(SEQ), ...Object.values(SPIN_SEQ)],
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
