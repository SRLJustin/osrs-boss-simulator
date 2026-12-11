// Cerberus, Cerberus' Lair under Taverley (docs/bosses/cerberus.md). The content module's export: cerberusEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, AREA_SOUND, FIREWALL_LOC, NPC, REGION, SEQ, SOUL_SEQ, SOUND, SPOT } from './data';
import { createFight, WARD_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (OpenRS2 cache names): prayer potion 2434, super restore 3024, anglerfish 13441, cooked karambwan 3144,
// divine ranging 23733, divine super combat 23685, spectral spirit shield 12821, zaryte crossbow 26374.
// Ranged: the recorded player's worn gear (R t24 appearance) with a zaryte crossbow and spectral shield for the souls.
// Melee: W Cerberus/Strategies (crush, Torva), the spectral shield swapped in for the souls.
const PRAYER = 2434, RESTORE = 3024, ANGLER = 13441, KARAMBWAN = 3144, SPECTRAL = 12821;

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, items: readonly number[], quickPrayers: Prayer[], styleIndex: number): Loadout {
  return {
    name, equipment, inventory: [...items.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE),
    stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex,
  };
}

const PRESETS: readonly Loadout[] = [
  setup('Ranged (Twisted bow)', {
    head: one(11865), cape: one(28902), amulet: one(19547), weapon: one(20997), ammo: { id: 11212, qty: 500 }, body: one(27238),
    legs: one(27241), hands: one(26235), feet: one(31097), ring: one(28310),
  }, [
    26374, SPECTRAL, 23733, PRAYER, PRAYER, PRAYER, PRAYER, PRAYER, PRAYER, RESTORE, RESTORE,
    ...Array<number>(11).fill(ANGLER), ...Array<number>(6).fill(KARAMBWAN),
  ], ['rigour', 'protect_from_magic'], 1),
  setup('Melee (Scythe of vitur)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22325), ammo: one(22947), body: one(26384), legs: one(26386),
    hands: one(22981), feet: one(31097), ring: one(28307),
  }, [
    SPECTRAL, 23685, PRAYER, PRAYER, PRAYER, PRAYER, PRAYER, PRAYER, RESTORE, RESTORE,
    ...Array<number>(12).fill(ANGLER), ...Array<number>(6).fill(KARAMBWAN),
  ], ['piety', 'protect_from_magic'], 2),
];

export const cerberusEncounter: Encounter = {
  info: {
    id: 'cerberus',
    name: 'Cerberus',
    subtitle: "Cerberus' Lair",
    wikiUrl: 'https://oldschool.runescape.wiki/w/Cerberus',
    tags: ['Boss', 'Slayer'],
    lobbyNpcId: NPC.boss,
    showcase: { seqs: [SEQ.ranged, SEQ.bite, SEQ.howl, SEQ.lava], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      {
        kind: 'toggle', id: WARD_OPTION, section: 'preparation', label: 'Ward of Arceuus', default: false,
        help: 'Cast before the fight: a prayed soul drains 20 prayer instead of 30 (10 with a spectral spirit shield).',
      },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'low', label: 'Cerberus to 199 hitpoints', kind: 'action' },
      { id: 'triple', label: 'Triple attack next', kind: 'action' },
      { id: 'souls', label: 'Summoned souls next', kind: 'action' },
      { id: 'lava', label: 'Lava pools next', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [...Object.values(SEQ), ...Object.values(SOUL_SEQ)],
    spotAnims: Object.values(SPOT),
    sounds: [...Object.values(SOUND), AREA_SOUND.howl[0], AREA_SOUND.lava[0]],
    locs: [FIREWALL_LOC],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
