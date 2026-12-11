// The Whisperer, Desert Treasure II (docs/bosses/whisperer.md). The content module's export: whispererEncounter.
// Awakened is the default variant, Normal (post-quest) the other.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, FRAGMENT, LOC, MODE_OPTION, NPC, REGION, SEQ, SHADOW_REGION, SOUND, SPOT } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids: blackstone fragment 28357, venator bow 27610, blowpipe 12926, magic potion 3040, brew 6685, prayer
// potion 2434, super restore 3024, anglerfish 13441. Magic is the wiki's best style (The Whisperer/Strategies).
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, soulWeapon: number, quickPrayers: Prayer[]): Loadout {
  const inv: (ItemStack | null)[] = [
    one(FRAGMENT[0]), one(soulWeapon), one(3040), ...Array(6).fill(one(6685)), ...Array(8).fill(one(2434)), ...Array(4).fill(one(3024)),
    ...Array(7).fill(one(13441)),
  ];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex: 0 };
}

const PRESETS: readonly Loadout[] = [
  preset('Shadow (Ancestral)', {
    head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(27275), body: one(21021), legs: one(21024),
    hands: one(31106), feet: one(31097), ring: one(28313), ammo: { id: 11212, qty: 500 },
  }, 27610, ['augury']),
  preset('Sanguinesti staff', {
    head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(22323), body: one(21021), shield: one(27251),
    legs: one(21024), hands: one(19544), feet: one(13235), ring: one(28313),
  }, 12926, ['augury']),
];

export const whispererEncounter: Encounter = {
  info: {
    id: 'whisperer',
    name: 'The Whisperer',
    subtitle: 'Desert Treasure II - Lassar Undercity',
    wikiUrl: 'https://oldschool.runescape.wiki/w/The_Whisperer',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.boss,
    showcase: { seqs: [SEQ.melee, SEQ.ranged[0], SEQ.magic[0], SEQ.leeches], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
    ],
    presets: PRESETS,
    practice: [
      { id: 'seeds', label: 'Corrupted seeds', kind: 'phase' },
      { id: 'screech', label: 'Screech', kind: 'phase' },
      { id: 'souls', label: 'Soul siphon', kind: 'phase' },
      { id: 'enrage', label: 'Enrage', kind: 'phase' },
    ],
    variants: {
      optionId: MODE_OPTION,
      title: 'Choose a mode',
      list: [
        { value: 'Awakened', label: 'Awakened', key: 'a', subtitle: 'The Whisperer - Awakened', help: '2,700 hitpoints, five-wisp volleys, eight specials.', presets: PRESETS },
        { value: 'Normal', label: 'Normal', key: 'n', subtitle: 'The Whisperer - post-quest', help: '900 hitpoints, three-wisp volleys, three specials.', presets: PRESETS },
      ],
    },
  },
  regions: () => [REGION, SHADOW_REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: Object.values(SEQ).flatMap((v) => (typeof v === 'number' ? [v] : [...v])),
    spotAnims: Object.values(SPOT).flatMap((v) => (typeof v === 'number' ? [v] : [...v])),
    sounds: Object.values(SOUND),
    regions: [REGION, SHADOW_REGION],
    locs: Object.values(LOC),
  }),
  create: (ctx) => createFight(ctx),
};
