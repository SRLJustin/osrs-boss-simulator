// Tormented Demon, Ancient Guthixian Temple (docs/bosses/tormented-demons.md). The content module's export: tormentedDemonsEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, LOBBY_NPC, NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight, OPT, PICKS } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
/** The wiki Strategies "Recommendations": 75+ Attack, Strength, Hitpoints; 70+ Defence, Ranged, Prayer; 82 Magic. */
const MID = { attack: 80, strength: 80, defence: 75, ranged: 80, magic: 75, prayer: 77, hitpoints: 85, agility: 70 };

// Item ids (engine items table). The wiki Strategies (oldid 15403663) melee table's first picks the table has, with
// the Elder maul for the unshielded hit (crush, 6 ticks: +20) and a ranged switch for when it prays melee.
const I = {
  anglerfish: 13441, shark: 385, brew: 6685, restore: 3024, prayer: 2434, divineCombat: 23685, divineRanging: 23733, superCombat: 12695,
  ranging: 2444, elderMaul: 21003, bofa: 25865, acb: 11785, anguish: 19547, masoriBody: 27238, masoriChaps: 27241, vambraces: 26235,
  armaBody: 11828, armaSkirt: 11830,
} as const;

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], stats: Loadout['stats']): Loadout {
  return { name, equipment, inventory: inv(inventory), stats, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex: 1 };
}

export const PRESETS: readonly Loadout[] = [
  // One slot left free for the defender when the two-handed maul or bow goes on.
  setup('Melee + switches (Emberlight, Elder maul, Bow of faerdhinen)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(29589), body: one(26384), shield: one(22322), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, [
    I.elderMaul, I.bofa, I.anguish, I.masoriBody, I.masoriChaps, I.vambraces, I.divineCombat, I.divineRanging,
    ...many(I.restore, 4), ...many(I.brew, 4), ...many(I.anglerfish, 11),
  ], ['piety', 'protect_from_magic'], ALL_99),
  setup('Mid level (Abyssal bludgeon, Armadyl crossbow)', {
    head: one(10828), cape: one(6570), amulet: one(19553), weapon: one(13263), body: one(11832), legs: one(11834),
    hands: one(7462), feet: one(11840), ring: one(11773), ammo: { id: 21944, qty: 500 },
  }, [
    I.acb, I.anguish, I.armaBody, I.armaSkirt, I.superCombat, I.ranging, ...many(I.prayer, 4), ...many(I.brew, 3), ...many(I.shark, 15),
  ], ['piety', 'protect_from_magic'], MID),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'choice', id: OPT.style, section: 'mechanics', label: 'First attack style', help: 'The style it opens with; Random as in the game.', choices: PICKS, default: 'Random' },
  { kind: 'choice', id: OPT.prayer, section: 'mechanics', label: 'First prayer', help: 'The protection prayer it starts with.', choices: PICKS, default: 'Random' },
  { kind: 'toggle', id: OPT.binds, section: 'mechanics', label: 'Bind and fire bombs', help: 'About every 60 ticks it binds you and drops two fire bombs; step off both tiles.', default: true },
];

export const tormentedDemonsEncounter: Encounter = {
  info: {
    id: 'tormented-demons',
    name: 'Tormented Demon',
    subtitle: 'Ancient Guthixian Temple',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Tormented_Demon',
    tags: ['Slayer'],
    lobbyNpcId: LOBBY_NPC,
    showcase: { seqs: [SEQ.melee, SEQ.ranged, SEQ.magic, SEQ.explosion], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'heal', label: 'Heal the demon', kind: 'action' },
      { id: 'bind', label: 'Bind and fire bombs now', kind: 'action' },
      { id: 'drop', label: 'Drop its shield', kind: 'action' },
      { id: 'defenceless', label: 'Make it defenceless', kind: 'action' },
      { id: 'swap', label: 'Swap its prayer', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [NPC.demon1],
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
