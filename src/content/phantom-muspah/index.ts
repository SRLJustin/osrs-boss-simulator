// The Phantom Muspah, Ghorrock Dungeon (docs/bosses/phantom-muspah.md). The content module's export: phantomMuspahEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import { STAGE_SEQ, LOC, NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { START_FORM_CHOICES, START_FORM_OPTION, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ammo = (id: number): ItemStack => ({ id, qty: 500 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): divine ranging potion 23733, super restore 3024, anglerfish 13441, cooked karambwan
// 3144. W Phantom Muspah/Strategies "Equipment": Ranged on the Ranged form, shield and clouds, Magic on the Melee form.
const RANGING = 23733;
const RESTORE = 3024;
const ANGLER = 13441;
const KARAMBWAN = 3144;

const MASORI = { head: one(27235), body: one(27238), legs: one(27241), hands: one(26235), feet: one(31097), ring: one(28310), amulet: one(19547) };

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inv: number[]): Loadout {
  return {
    name, equipment, inventory: [...inv.map(one), ...Array(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE),
    stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers: ['protect_from_missiles', 'rigour'], styleIndex: 1,
  };
}

const PRESETS: readonly Loadout[] = [
  // Tumeken's shadow 27275 with the ancestral robes 21018 / 21021 / 21024, imbued Saradomin cape 21791, occult 12002,
  // tormented bracelet 19544 and magus ring 28313 for the Melee form.
  setup('Twisted bow + Shadow (Masori)', { ...MASORI, cape: one(28951), weapon: one(20997), ammo: ammo(11212) }, [
    27275, 21018, 21021, 21024, 21791, 12002, 19544, 28313, RANGING, ...Array(6).fill(RESTORE), ...Array(8).fill(ANGLER), ...Array(5).fill(KARAMBWAN),
  ]),
  setup('Zaryte crossbow (Masori)', { ...MASORI, cape: one(22109), weapon: one(26374), ammo: ammo(21944), shield: one(21000) }, [
    RANGING, ...Array(8).fill(RESTORE), ...Array(12).fill(ANGLER), ...Array(7).fill(KARAMBWAN),
  ]),
];

const sounds = (): number[] => {
  const ids = new Set<number>();
  // A sound is an id, an [id, delay] pair or a list of pairs.
  for (const v of Object.values(SOUND) as (number | readonly number[] | readonly (readonly number[])[])[]) {
    if (typeof v === 'number') ids.add(v);
    else if (typeof v[0] === 'number') ids.add(v[0]);
    else for (const e of v as readonly (readonly number[])[]) ids.add(e[0]!);
  }
  return [...ids];
};

export const phantomMuspahEncounter: Encounter = {
  info: {
    id: 'phantom-muspah',
    name: 'Phantom Muspah',
    subtitle: 'Ghorrock Dungeon - Secrets of the North',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Phantom_Muspah',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.ranged,
    showcase: { seqs: [SEQ.ranged, SEQ.magic, SEQ.summon, SEQ.explosion], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      {
        kind: 'choice', id: START_FORM_OPTION, section: 'mechanics', label: 'Spawn form', choices: START_FORM_CHOICES, default: 'Random',
        help: 'The form it spawns in: Ranged has the lightning clouds at 75% health, Melee the homing spikes.',      },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start the fight', kind: 'phase' },
      { id: 'teleport', label: 'Lightning clouds next', kind: 'action' },
      { id: 'homing', label: 'Homing spikes next', kind: 'action' },
      { id: 'shockwave', label: 'Shockwave and shield next', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: sounds(),
    regions: [REGION],
    locs: Object.values(LOC),
  }),
  create: (ctx) => createFight(ctx),
};
