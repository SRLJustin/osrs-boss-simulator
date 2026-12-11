// Ba-Ba, Tombs of Amascut (docs/bosses/baba.md). The content module's export: babaEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, ALL_LOCS, ALL_NPCS, ALL_SEQS, ALL_SOUNDS, ALL_SPOTS, NPC, REGION, SEQ } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): brew 6685, super restore 3024, anglerfish 13441, karambwan 3144, divine super
// combat 23685, bastion 22461. Weapons from the wiki's Ba-Ba recommendation: Osmumten's fang 26219 (crush defence
// 240 makes her weakest to stab), Bow of faerdhinen 25865, a budget blowpipe.
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number, quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv: (ItemStack | null)[] = [one(boost), ...Array(8).fill(one(6685)), ...Array(6).fill(one(3024)), ...Array(9).fill(one(13441)), ...Array(4).fill(one(3144))];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  preset("Osmumten's fang (Torva)", {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(26219), body: one(26384), shield: one(22322), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, 23685, ['protect_from_melee', 'piety'], 0),
  preset('Bow of faerdhinen (Masori)', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(25865), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(13237), ring: one(28310),
  }, 22461, ['protect_from_melee', 'rigour'], 1),
  preset('Budget (Blowpipe)', {
    head: one(1169), cape: one(10499), amulet: one(1712), weapon: one(12926), body: one(2503),
    legs: one(2497), hands: one(2491), feet: one(6328), ring: one(11771),
  }, 22461, ['protect_from_melee', 'eagle_eye'], 1),
];

const PATHS = ['0', '1', '2', '3', '4', '5', '6'];
const RAIDS = ['0', '50', '100', '150', '200', '250', '300', '350', '400', '450', '500', '550', '600'];

export const babaEncounter: Encounter = {
  info: {
    id: 'baba',
    name: 'Ba-Ba',
    subtitle: 'Tombs of Amascut - Path of Apmeken',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Ba-Ba',
    tags: ['Boss', 'Raid', 'Available'],
    lobbyNpcId: NPC.baba,
    showcase: { seqs: [SEQ.melee, SEQ.throw, SEQ.slam], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: 'path', section: 'mechanics', label: 'Path level', help: 'Her hitpoints and damage grow with each level; rocks fall faster and boulders are tougher every two.', choices: PATHS, default: '0' },
      { kind: 'choice', id: 'other', section: 'mechanics', label: 'Raid level', help: 'Raid level from the invocations not listed below: +0.4% hitpoints, defence, accuracy and damage per level.', choices: RAIDS, default: '0' },
      { kind: 'toggle', id: 'gap', section: 'mechanics', label: 'Mind the Gap! (+10)', help: 'Knocked into the pit by her scream or a boulder, you die.', default: false },
      { kind: 'toggle', id: 'faith', section: 'mechanics', label: 'Gotta Have Faith (+10)', help: 'Sarcophagus blasts hit harder the lower your prayer.', default: false },
      { kind: 'toggle', id: 'japes', section: 'mechanics', label: 'Jungle Japes (+5)', help: 'Baboons drop two banana peels; stepping on one stuns you.', default: false },
      { kind: 'toggle', id: 'shaking', section: 'mechanics', label: 'Shaking Things Up (+10)', help: 'Her shockwave covers 5x5 instead of 3x3.', default: false },
      { kind: 'toggle', id: 'dash', section: 'mechanics', label: 'Boulderdash (+10)', help: 'She sends boulders faster.', default: false },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start', kind: 'phase' },
      { id: 'rolling1', label: 'Boulders (66%)', kind: 'phase' },
      { id: 'rolling2', label: 'Boulders (33%)', kind: 'phase' },
      { id: 'last', label: 'Last third', kind: 'phase' },
      { id: 'rockfall', label: 'Rockfall', kind: 'action' },
      { id: 'throw', label: 'Thrown rock', kind: 'action' },
      { id: 'shockwave', label: 'Shockwave', kind: 'action' },
      { id: 'baboons', label: 'Summon baboons', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: ALL_NPCS,
    seqs: ALL_SEQS,
    spotAnims: ALL_SPOTS,
    sounds: ALL_SOUNDS,
    regions: [REGION],
    locs: ALL_LOCS,
  }),
  create: (ctx) => createFight(ctx),
};
