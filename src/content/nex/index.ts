// Nex, the Ancient Prison (docs/bosses/nex.md). The content module's export: nexEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, LOC, NPC, PLANE, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight, INTRO_OPTION, START_CHOICES, START_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (cache item index): Saradomin brew 6685, super restore 3024, anglerfish 13441, ranging potion 2444, super combat
// 12695, Rada's blessing 4 22947, ring of suffering (i) 20657. The wiki
// Nex/Strategies equipment section (15429987): ranged for the shadow and Zaros phases, a stab weapon for the rest.
const BREW = 6685, RESTORE = 3024, ANGLER = 13441, RANGING = 2444, COMBAT = 12695;

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number): Loadout {
  return { name, equipment, inventory: inv(inventory), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  // Twisted bow with dragon arrows in Dizana's quiver, masori (f), zaryte vambraces, necklace of rupture, avernic treads.
  setup('Ranged (Twisted bow)', {
    head: one(27235), cape: one(28951), amulet: one(33639), weapon: one(20997), body: one(27238), legs: one(27241), hands: one(26235),
    feet: one(31097), ring: one(20657), ammo: { id: 11212, qty: 2000 },
  }, [
    RANGING, ...Array<number>(8).fill(BREW), ...Array<number>(10).fill(RESTORE), ...Array<number>(9).fill(ANGLER),
  ], ['rigour', 'protect_from_magic'], 1),
  // Zaryte crossbow for the shadow phase over a torva / ferocious melee setup with Osmumten's fang (stab).
  setup("Melee (Osmumten's fang)", {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(26219), body: one(26384), shield: one(22322), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307), ammo: one(22947),
  }, [
    COMBAT, 26374, ...Array<number>(8).fill(BREW), ...Array<number>(10).fill(RESTORE), ...Array<number>(8).fill(ANGLER),
  ], ['piety', 'protect_from_magic'], 0),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'choice', id: START_OPTION, section: 'mechanics', label: 'Start phase', help: 'Start in this phase, the earlier mages already dead.', choices: START_CHOICES, default: 'Smoke' },
  { kind: 'toggle', id: INTRO_OPTION, section: 'mechanics', label: 'Intro', help: 'Nex calls her four mages before the smoke phase.', default: true },
];

export const nexEncounter: Encounter = {
  info: {
    id: 'nex',
    name: 'Nex',
    subtitle: 'The Ancient Prison',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Nex',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.nex,
    showcase: { seqs: [SEQ.melee, SEQ.cast, SEQ.smash, SEQ.turmoil], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'smoke', label: 'Smoke phase', kind: 'phase' },
      { id: 'shadow', label: 'Shadow phase', kind: 'phase' },
      { id: 'blood', label: 'Blood phase', kind: 'phase' },
      { id: 'ice', label: 'Ice phase', kind: 'phase' },
      { id: 'zaros', label: 'Zaros phase', kind: 'phase' },
      { id: 'special', label: 'Special attack next', kind: 'action' },
      { id: 'drag', label: 'Drag now', kind: 'action' },
      { id: 'heal', label: 'Heal Nex', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [...new Set(Object.values(SEQ))],
    spotAnims: Object.values(SPOT),
    locs: Object.values(LOC),
    sounds: [...new Set(Object.values(SOUND).map((s) => s[0]))],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
