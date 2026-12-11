// The Muttadiles, Chambers of Xeric, solo normal mode (docs/bosses/muttadiles.md). The content module's export:
// muttadilesEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, LOC, NPC, PLANE, REGION, SEQ, SOUND, SPOT } from './data';
import { STOMP_OPTION, TREE_CHOICES, TREE_OPTION, WATER_OPTION, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (engine items table): Saradomin brew 6685, super restore 3024, divine ranging 23733, anglerfish 13441.
// Both muttadiles are weak to ranged (+0 ranged defence) [W]; the magic setup is for the magic-weak small one (+60).
const SUPPLIES = [23733, ...Array<number>(10).fill(6685), ...Array<number>(8).fill(3024), ...Array<number>(8).fill(13441)];
const RANGED = {
  head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(20997), body: one(27238), legs: one(27241), hands: one(26235),
  feet: one(13237), ring: one(28310), ammo: { id: 11212, qty: 500 },
};
const MAGIC = {
  head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(22323), body: one(21021), shield: one(27251), legs: one(21024),
  hands: one(19544), feet: one(13235), ring: one(28313),
};

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv = SUPPLIES.slice(0, INVENTORY_SIZE).map(one);
  while (inv.length < INVENTORY_SIZE) inv.push(one(13441));
  return { name, equipment, inventory: inv, stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  setup('Twisted bow (ranged)', RANGED, ['rigour', 'protect_from_missiles'], 1),
  setup('Sanguinesti staff (magic)', MAGIC, ['augury', 'protect_from_missiles'], 0),
];

const mech = (id: string, label: string, help: string) => ({ kind: 'toggle', id, section: 'mechanics', label, help, default: true }) as const;

export const muttadilesEncounter: Encounter = {
  info: {
    id: 'muttadiles',
    name: 'Muttadiles',
    subtitle: 'Chambers of Xeric - Solo',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Muttadile',
    tags: ['Boss', 'Raid'],
    lobbyNpcId: NPC.large,
    showcase: { seqs: [SEQ.bark, SEQ.lazor, SEQ.slam], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      {
        kind: 'choice', id: TREE_OPTION, section: 'mechanics', label: 'Meat tree', choices: TREE_CHOICES, default: 'Standing',
        help: 'Below half hp a muttadile walks to the tree and eats to heal, up to three times. Chopped down: no healing.',
      },
      mech(WATER_OPTION, 'Magic from the water', 'While the small one lives, the large one casts from the water every 6 ticks, at you one time in three.'),
      mech(STOMP_OPTION, 'Stomp', 'The large one stomps whoever is in melee reach: up to 72.'),
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'large', label: 'Large muttadile', kind: 'phase' },
      { id: 'hungry', label: 'Drop it below half hp (eats)', kind: 'action' },
      { id: 'chop', label: 'Chop down the meat tree', kind: 'action' },
      { id: 'stomp', label: 'Next melee attack: stomp', kind: 'action' },
      { id: 'volley', label: 'Next water volley at you', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: [NPC.small, NPC.large, NPC.submerged],
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
    locs: Object.values(LOC),
  }),
  create: (ctx) => createFight(ctx),
};
