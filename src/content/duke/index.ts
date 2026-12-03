// Duke Sucellus, Ghorrock Prison (docs/bosses/duke.md), awake from the start. Awakened (default) or Normal.
// The content module's export: dukeEncounter.

import { ATTACK_TILES_OPTION, INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { EYES, GAZE_SYNTH, NPC, POOL_LOC, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight, MODE_OPTION, OV } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (engine items table): divine super combat 23685, brew 6685, super restore 3024, prayer potion 2434,
// anglerfish 13441, karambwan 3144. W Duke Sucellus/Strategies: slash weapons, the scythe or the 4-tick Emberlight.
function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv: (number | null)[] = [23685, ...Array(8).fill(6685), ...Array(4).fill(3024), ...Array(4).fill(2434), ...Array(7).fill(13441), ...Array(4).fill(3144)];
  return {
    name, equipment, inventory: [...inv, ...Array(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE).map((x) => (x === null ? null : one(x))),
    stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex,
  };
}

const PRESETS: readonly Loadout[] = [
  setup('Scythe (Torva)', {
    head: one(26382), cape: one(21295), amulet: one(29801), weapon: one(22325), body: one(26384), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, ['piety', 'protect_from_melee'], 1),
  setup('Emberlight (Oathplate)', {
    head: one(30750), cape: one(21295), amulet: one(29801), weapon: one(29589), body: one(30753), legs: one(30756),
    hands: one(22981), feet: one(31097), ring: one(28307),
  }, ['piety', 'protect_from_melee'], 1),
];

const toggle = (id: string, section: 'mechanics' | 'assists', label: string, help: string): EncounterOptionDef =>
  ({ kind: 'toggle', id, section, label, help, default: true });

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  toggle('gaze', 'mechanics', 'Freezing gaze', 'Every fifth attack: stand south of a pillar beside him or take up to 101 (121 awakened).'),
  toggle('flares', 'mechanics', 'Gas flares', 'He spits gas into the vent nearest you; stay out of its 3x3.'),
  toggle('bile', 'mechanics', 'Bile', 'Awakened, below 65%: you drip poison pools for a few ticks; keep moving.'),
  toggle('orb', 'mechanics', 'Orb of Darkness', 'Awakened, below 32%: an orb rolls along the row in front of him.'),
  toggle(OV.ticks, 'assists', 'Attack countdown', 'The ticks to his next attack at his feet.'),
  toggle(OV.spikes, 'assists', 'Melee ground attacks', 'The spike row until the slam.'),
  toggle(OV.vents, 'assists', 'Vent attacks', 'Each gassed vent, counted to its last puff.'),
  toggle(OV.poison, 'assists', 'Outline on poison', 'Your outline and a count while you drip bile.'),
  toggle(OV.orb, 'assists', 'Ball of darkness', "The orb's path ahead of it."),
  toggle(ATTACK_TILES_OPTION, 'assists', 'Attack tiles', 'Left-click a tile under him to attack him.'),
  toggle(PRAYER_HELPER_OPTION, 'assists', 'Prayer helper', 'Magic for his magic shot, else Melee.'),
];

const AWAKENED_ONLY = ['bile', 'orb', OV.poison, OV.orb];

export const dukeEncounter: Encounter = {
  info: {
    id: 'duke',
    name: 'Duke Sucellus',
    subtitle: 'Ghorrock Prison - Awakened',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Duke_Sucellus',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.awake,
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'volleys', label: 'Multiple flares', kind: 'phase' },
      { id: 'orb', label: 'Orb of Darkness (awakened)', kind: 'phase' },
      { id: 'enrage', label: 'Enrage', kind: 'phase' },
    ],
    variants: {
      optionId: MODE_OPTION,
      title: 'Choose a mode',
      list: [
        { value: 'Awakened', label: 'Awakened', help: '1,697 hitpoints, four flares, bile and the Orb of Darkness.', subtitle: 'Ghorrock Prison - Awakened', key: 'a', presets: PRESETS },
        { value: 'Normal', label: 'Normal', help: '485 hitpoints, one or two flares.', subtitle: 'Ghorrock Prison', key: 'n', presets: PRESETS, hide: AWAKENED_ONLY },
      ],
    },
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [NPC.awake, NPC.dead, NPC.vent, NPC.orb],
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT).flatMap((v) => (typeof v === 'number' ? [v] : [...v])),
    sounds: [...Object.values(SOUND).map((v) => v.id), ...Object.values(GAZE_SYNTH)],
    regions: [REGION],
    locs: [POOL_LOC, ...new Set(EYES.map((e) => e.id))],
  }),
  create: (ctx) => createFight(ctx),
};
