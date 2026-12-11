// Demonic gorilla, Crash Site Cavern (docs/bosses/demonic-gorillas.md). The content module's export: demonicGorillasEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, FORM, LOBBY_NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight, OPT, PICKS } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
/** The wiki Strategies "Recommendations": 80+ Attack, Defence, Ranged; 85+ Strength, Hitpoints; 70+ Prayer, Magic. */
const MID = { attack: 85, strength: 85, defence: 80, ranged: 85, magic: 75, prayer: 74, hitpoints: 85, agility: 70 };

// Item ids (engine items table). The wiki Demonic_gorilla/Strategies (oldid 15404591) melee table's first picks the
// table has, with a ranged switch for when it prays melee; a mid set from the lower columns.
const I = {
  anglerfish: 13441, shark: 385, brew: 6685, restore: 3024, prayer: 2434, divineCombat: 23685, divineRanging: 23733, superCombat: 12695,
  ranging: 2444, sgs: 11806, bofa: 25865, acb: 11785, anguish: 19547, masoriBody: 27238, masoriChaps: 27241, vambraces: 26235,
  armaBody: 11828, armaSkirt: 11830,
} as const;

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], stats: Loadout['stats']): Loadout {
  return { name, equipment, inventory: inv(inventory), stats, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex: 1 };
}

export const PRESETS: readonly Loadout[] = [
  // One slot left free for the defender when the two-handed bow goes on.
  setup('Melee + ranged switch (Emberlight, Bow of faerdhinen)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(29589), body: one(26384), shield: one(22322), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, [
    I.bofa, I.anguish, I.masoriBody, I.masoriChaps, I.vambraces, I.sgs, I.divineCombat, I.divineRanging,
    ...many(I.restore, 4), ...many(I.brew, 4), ...many(I.anglerfish, 11),
  ], ['piety', 'protect_from_magic'], ALL_99),
  setup('Mid level (Blade of Saeldor, Armadyl crossbow)', {
    head: one(10828), cape: one(6570), amulet: one(19553), weapon: one(23995), body: one(11832), shield: one(12954), legs: one(11834),
    hands: one(7462), feet: one(11840), ring: one(11773), ammo: { id: 21944, qty: 500 },
  }, [
    I.acb, I.anguish, I.armaBody, I.armaSkirt, I.superCombat, I.ranging, ...many(I.prayer, 4), ...many(I.brew, 3), ...many(I.shark, 17),
  ], ['piety', 'protect_from_magic'], MID),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'choice', id: OPT.style, section: 'mechanics', label: 'First attack style', help: 'The style it opens with; Random as in the game.', choices: PICKS, default: 'Random' },
  { kind: 'choice', id: OPT.prayer, section: 'mechanics', label: 'First prayer', help: 'The protection prayer it beats its chest into after spawning.', choices: PICKS, default: 'Random' },
  { kind: 'toggle', id: OPT.boulders, section: 'mechanics', label: 'Boulder toss', help: 'In its ranged and magic styles it sometimes drops a boulder on your tile; step off it.', default: true },
];

export const demonicGorillasEncounter: Encounter = {
  info: {
    id: 'demonic-gorillas',
    name: 'Demonic gorilla',
    subtitle: 'Crash Site Cavern',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Demonic_gorilla',
    tags: ['Slayer'],
    lobbyNpcId: LOBBY_NPC,
    showcase: { seqs: [SEQ.melee, SEQ.ranged, SEQ.magic, SEQ.chest], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'heal', label: 'Heal the gorilla', kind: 'action' },
      { id: 'boulder', label: 'Boulder toss now', kind: 'action' },
      { id: 'style', label: 'Switch its attack style', kind: 'action' },
      { id: 'prayer', label: 'Switch its prayer', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(FORM),
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
