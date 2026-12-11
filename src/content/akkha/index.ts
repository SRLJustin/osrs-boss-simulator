// Akkha, Tombs of Amascut (docs/bosses/akkha.md). The content module's export: akkhaEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, ALL_NPCS, ALL_SEQS, ALL_SOUNDS, ALL_SPOTS, GLOW_LOCS, NPC, PLANES, REGION, SEQ } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): Osmumten's fang 26219 (his final stand takes melee only), brew 6685, super restore
// 3024, anglerfish 13441, karambwan 3144, bastion 22461, divine super combat 23685, magic potion 3040. The wiki
// recommends Tumeken's shadow first, then a Twisted bow or Bow of Faerdhinen, and melee for the final stand.
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number, quickPrayers: Prayer[], styleIndex: number, melee: boolean): Loadout {
  const inv: (ItemStack | null)[] = [
    ...(melee ? [] : [one(26219)]), one(boost), ...Array(8).fill(one(6685)), ...Array(6).fill(one(3024)), ...Array(9).fill(one(13441)), ...Array(4).fill(one(3144)),
  ];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  preset("Tumeken's shadow", {
    head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(27275), body: one(21021), shield: one(27251),
    legs: one(21024), hands: one(19544), feet: one(13235), ring: one(28313),
  }, 3040, ['augury'], 0, false),
  preset('Twisted bow', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(20997), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(13237), ring: one(28310), ammo: { id: 11212, qty: 500 },
  }, 22461, ['rigour'], 1, false),
  preset('Scythe (Torva)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22325), body: one(26384), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, 23685, ['piety'], 1, true),
];

const PATHS = ['0', '1', '2', '3', '4', '5', '6'];
const RAIDS = ['0', '50', '100', '150', '200', '250', '300', '350', '400', '450', '500', '550', '600'];

export const akkhaEncounter: Encounter = {
  info: {
    id: 'akkha',
    name: 'Akkha',
    subtitle: 'Tombs of Amascut - Path of Het',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Akkha',
    tags: ['Boss', 'Raid', 'Available'],
    lobbyNpcId: NPC.melee,
    showcase: { seqs: [SEQ.melee, SEQ.ranged, SEQ.magic, SEQ.memory], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: 'path', section: 'mechanics', label: 'Path level', help: 'More memory blast symbols every two levels; his hitpoints and damage grow with each.', choices: PATHS, default: '0' },
      { kind: 'choice', id: 'other', section: 'mechanics', label: 'Raid level', help: 'Raid level from the invocations not listed below: +0.4% hitpoints, defence, accuracy and damage per level.', choices: RAIDS, default: '0' },
      { kind: 'toggle', id: 'keepBack', section: 'mechanics', label: 'Keep Back (+10)', help: 'His ranged and magic attacks also hit you with melee when you stand next to him.', default: false },
      { kind: 'toggle', id: 'vigilant', section: 'mechanics', label: 'Stay Vigilant (+15)', help: 'A special attack every 6 attacks instead of 7.', default: false },
      { kind: 'toggle', id: 'special', section: 'mechanics', label: 'Feeling Special? (+20)', help: 'The memory blasts go off two ticks apart instead of four, and each step also leaves an orb ahead of you.', default: false },
      { kind: 'toggle', id: 'doubleTrouble', section: 'mechanics', label: 'Double Trouble (+20)', help: 'Every special is the memory blast and the trailing orbs at once.', default: false },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start', kind: 'phase' },
      { id: 'shadows', label: 'Shadows', kind: 'phase' },
      { id: 'memory', label: 'Memory blast', kind: 'phase' },
      { id: 'trail', label: 'Trailing orbs', kind: 'phase' },
      { id: 'final', label: 'Final stand', kind: 'phase' },
    ],
  },
  regions: () => [REGION],
  planes: () => PLANES,
  assets: () => ({
    npcs: ALL_NPCS,
    seqs: ALL_SEQS,
    spotAnims: ALL_SPOTS,
    sounds: ALL_SOUNDS,
    regions: [REGION],
    locs: GLOW_LOCS,
  }),
  create: (ctx) => createFight(ctx),
};
