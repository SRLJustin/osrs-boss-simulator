// The Grotesque Guardians, the Slayer Tower roof (docs/bosses/grotesque-guardians.md). The content module's export:
// grotesqueGuardiansEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, DAWN_SEQ, DUSK_SEQ, NPC, PLANES, PLAYER_SEQ, REGION, ROCK_SHADOW, SOUND, SPHERE_LOCS, SPOT, STONE_SHADOW } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (engine items table): anglerfish 13441, Saradomin brew 6685, super restore 3024, super combat 12695, ranging
// potion 2444, Scythe of Vitur 22325, abyssal whip 4151, avernic defender 22322. The wiki Grotesque_Guardians/Strategies
// (15418471) setups: a ranged weapon for Dawn and a melee switch for Dusk.
const BREW = 6685, RESTORE = 3024, ANGLER = 13441, SUPER_COMBAT = 12695, RANGING = 2444;

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number): Loadout {
  return { name, equipment, inventory: inv(inventory), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  setup('Twisted bow and scythe', {
    head: one(26382), cape: one(21295), amulet: one(24780), weapon: one(20997), body: one(26384), legs: one(26386), hands: one(22981),
    feet: one(31097), ring: one(28307), ammo: { id: 11212, qty: 1000 },
  }, [
    22325, SUPER_COMBAT, RANGING, ...Array<number>(6).fill(BREW), ...Array<number>(7).fill(RESTORE), ...Array<number>(12).fill(ANGLER),
  ], ['rigour', 'protect_from_missiles'], 1),
  setup('Bow of Faerdhinen and whip', {
    head: one(27235), cape: one(28951), amulet: one(24780), weapon: one(25865), body: one(27238), legs: one(27241), hands: one(26235),
    feet: one(31097), ring: one(28310), ammo: one(22947),
  }, [
    4151, 22322, SUPER_COMBAT, RANGING, ...Array<number>(6).fill(BREW), ...Array<number>(7).fill(RESTORE), ...Array<number>(11).fill(ANGLER),
  ], ['rigour', 'protect_from_missiles'], 1),
];

export const grotesqueGuardiansEncounter: Encounter = {
  info: {
    id: 'grotesque-guardians',
    name: 'Grotesque Guardians',
    subtitle: 'Slayer Tower roof',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Grotesque_Guardians',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.duskP1,
    showcase: { seqs: [DUSK_SEQ.slash, DUSK_SEQ.p2Sweep, DUSK_SEQ.forcefield], ...STAGE_SEQ },
    options: [...SETUP_OPTIONS],
    presets: PRESETS,
    practice: [
      { id: 'p1', label: 'Phase 1: Dawn', kind: 'phase' },
      { id: 'p2', label: 'Phase 2: Dusk alone', kind: 'phase' },
      { id: 'p3', label: 'Phase 3: lightning and spheres', kind: 'phase' },
      { id: 'p4', label: 'Phase 4: enraged Dusk', kind: 'phase' },
      { id: 'stone', label: "Dawn's stone ball", kind: 'action' },
      { id: 'forcefield', label: "Dusk's forcefield (phase 2)", kind: 'action' },
      { id: 'rocks', label: 'Falling rocks (phase 2 / 3)', kind: 'action' },
      { id: 'lightning', label: 'Lightning', kind: 'action' },
      { id: 'spheres', label: 'Energy spheres (phase 3)', kind: 'action' },
      { id: 'prison', label: 'Prison (phase 4)', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => PLANES,
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [...Object.values(DAWN_SEQ), ...Object.values(DUSK_SEQ), ...Object.values(PLAYER_SEQ)],
    spotAnims: [...Object.values(SPOT), ...STONE_SHADOW, ...ROCK_SHADOW],
    sounds: Object.values(SOUND),
    locs: [...SPHERE_LOCS],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
