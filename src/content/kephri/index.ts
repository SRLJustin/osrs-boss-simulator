// Kephri, Tombs of Amascut (docs/bosses/kephri.md). The content module's export: kephriEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, ALL_LOCS, ALL_NPCS, ALL_SEQS, ALL_SOUNDS, ALL_SPOTS, NPC, PLANES, REGION, SEQ } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): brew 6685, super restore 3024, anglerfish 13441, karambwan 3144, divine super combat
// 23685, bastion 22461. The wiki's Kephri setup is stab melee (Osmumten's fang) with a fast ranged weapon for the swarms.
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number, quickPrayers: Prayer[], styleIndex: number, extra: ItemStack[] = []): Loadout {
  const inv: (ItemStack | null)[] = [one(boost), ...extra, ...Array(8).fill(one(6685)), ...Array(6).fill(one(3024)), ...Array(9).fill(one(13441)), ...Array(4).fill(one(3144))];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const TORVA = { head: one(26382), cape: one(21295), amulet: one(19553), body: one(26384), legs: one(26386), hands: one(22981), feet: one(13239), ring: one(28307) };

const PRESETS: readonly Loadout[] = [
  preset("Osmumten's fang (Torva)", { ...TORVA, weapon: one(26219) }, 23685, ['piety', 'protect_from_magic'], 0, [one(12926)]),
  preset('Scythe (Torva)', { ...TORVA, weapon: one(22325) }, 23685, ['piety', 'protect_from_magic'], 1, [one(12926)]),
  preset('Budget (Blowpipe)', {
    head: one(1169), cape: one(10499), amulet: one(1712), weapon: one(12926), body: one(2503),
    legs: one(2497), hands: one(2491), feet: one(6328), ring: one(11771),
  }, 22461, ['eagle_eye', 'protect_from_magic'], 1),
];

const PATHS = ['0', '1', '2', '3', '4', '5', '6'];
const RAIDS = ['0', '50', '100', '150', '200', '250', '300', '350', '400', '450', '500', '550', '600'];

export const kephriEncounter: Encounter = {
  info: {
    id: 'kephri',
    name: 'Kephri',
    subtitle: 'Tombs of Amascut - Path of Scabaras',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Kephri',
    tags: ['Boss', 'Raid', 'Available'],
    lobbyNpcId: NPC.shielded,
    showcase: { seqs: [SEQ.attack, SEQ.special, SEQ.stunned], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: 'path', section: 'mechanics', label: 'Path level', help: 'Her fireballs fall faster every two levels, swarms come in threes from level 2, and her hitpoints and damage grow with each level.', choices: PATHS, default: '0' },
      { kind: 'choice', id: 'other', section: 'mechanics', label: 'Raid level', help: 'Raid level from the invocations not listed below: +0.4% hitpoints, defence, accuracy and damage per level.', choices: RAIDS, default: '0' },
      { kind: 'toggle', id: 'aerial', section: 'mechanics', label: 'Aerial Assault (+10)', help: 'Her fireballs and the bomber scarabs hit a 3x3 area.', default: false },
      { kind: 'toggle', id: 'larvae', section: 'mechanics', label: 'Lively Larvae (+5)', help: 'Four to six dark eggs hatch scarabs instead of two.', default: false },
      { kind: 'toggle', id: 'overlords', section: 'mechanics', label: 'More Overlords (+15)', help: 'An extra guardian in each intermission: a Soldier Scarab in the first, a Spitting Scarab in the second.', default: false },
      { kind: 'toggle', id: 'medic', section: 'mechanics', label: 'Medic! (+15)', help: 'Scarab swarms keep coming from the walls outside the intermissions and heal her.', default: false },
    ],
    presets: PRESETS,
    practice: [
      { id: 'intermission1', label: 'First intermission', kind: 'phase' },
      { id: 'intermission2', label: 'Second intermission', kind: 'phase' },
      { id: 'final', label: 'Final phase', kind: 'phase' },
      { id: 'dung', label: 'Dung Strike', kind: 'action' },
      { id: 'eggs', label: 'Mass Incubation', kind: 'action' },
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
    locs: ALL_LOCS,
  }),
  create: (ctx) => createFight(ctx),
};
