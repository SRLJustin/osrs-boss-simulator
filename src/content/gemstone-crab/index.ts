// The Gemstone Crab, the Tlati Rainforest world boss (docs/bosses/gemstone-crab.md). The content module's export:
// gemstoneCrabEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, BLOCKER_LOC, NPC_ID, SEQ, SHELL_ID, SHELL_SEQ, SITES, SPOT, siteOf } from './data';
import { createFight, LIFETIME_OPTION, SITE_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
type Stats = Loadout['stats'];
const ALL_99: Stats = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number): Loadout {
  return { name, equipment, inventory: inv(inventory), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

// A training fight: the crab hits 1 at most, so the setups carry a few sharks (385) and a boost. Ids: super combat(4)
// 12695, ranging potion(4) 2444.
const SHARK = 385;
const PRESETS: readonly Loadout[] = [
  setup('Melee (Abyssal whip)', {
    head: one(10828), cape: one(6570), amulet: one(6585), weapon: one(4151), body: one(10551), shield: one(12954), legs: one(4087),
    hands: one(7462), feet: one(11840), ring: one(6737),
  }, [12695, ...Array<number>(6).fill(SHARK)], ['piety'], 1),
  setup('Ranged (Toxic blowpipe)', {
    head: one(1169), cape: one(10499), amulet: one(1712), weapon: one(12926), body: one(2503), legs: one(2497), hands: one(2491),
    feet: one(6328), ring: one(6733),
  }, [2444, ...Array<number>(6).fill(SHARK)], ['eagle_eye'], 1),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  {
    kind: 'choice', id: SITE_OPTION, section: 'mechanics', label: 'Mine', help: 'Which of its three mines the crab surfaces at.',
    choices: SITES.map((s) => s.id), default: 'North',
  },
  {
    kind: 'choice', id: LIFETIME_OPTION, section: 'mechanics', label: 'Lifetime',
    help: 'Full: about 10 minutes until it burrows, as in game. Short: 100 ticks, to practise the burrow.', choices: ['Full', 'Short'], default: 'Full',
  },
];

export const gemstoneCrabEncounter: Encounter = {
  info: {
    id: 'gemstone-crab',
    name: 'Gemstone Crab',
    subtitle: 'Tlati Rainforest',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Gemstone_Crab',
    tags: ['Boss'],
    lobbyNpcId: NPC_ID,
    showcase: { seqs: [SEQ.attack, SEQ.spawn], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back beside the crab', kind: 'phase' },
      { id: 'burrow', label: 'Skip to the burrow', kind: 'action' },
    ],
  },
  regions: (o) => siteOf(o[SITE_OPTION]).regions,
  assets: (o) => ({
    npcs: [NPC_ID, SHELL_ID],
    seqs: [...Object.values(SEQ), ...Object.values(SHELL_SEQ)],
    spotAnims: Object.values(SPOT),
    locs: [BLOCKER_LOC],
    regions: siteOf(o[SITE_OPTION]).regions,
  }),
  create: (ctx) => createFight(ctx),
};
