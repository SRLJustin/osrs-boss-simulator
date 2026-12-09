// Zebak, Tombs of Amascut (docs/bosses/zebak.md). The content module's export: zebakEncounter.

import { INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { ALL_NPCS, ALL_LOCS, ALL_SEQS, ALL_SOUNDS, ALL_SPOTS, NPC, PLANES, REGION } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): brew 6685, super restore 3024, anglerfish 13441, karambwan 3144, bastion 22461,
// divine super combat 23685, magic potion 3040. The same gear sets as the Xarpus presets: what the wiki's Zebak
// recommendation lists (twisted bow, Tumeken's shadow, a melee weapon, a budget blowpipe).
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number, quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv: (ItemStack | null)[] = [one(boost), ...Array(8).fill(one(6685)), ...Array(6).fill(one(3024)), ...Array(9).fill(one(13441)), ...Array(4).fill(one(3144))];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  preset('Twisted bow', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(20997), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(13237), ring: one(28310), ammo: { id: 11212, qty: 500 },
  }, 22461, ['rigour'], 1),
  preset("Tumeken's shadow", {
    head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(27275), body: one(21021), shield: one(27251),
    legs: one(21024), hands: one(19544), feet: one(13235), ring: one(28313),
  }, 3040, ['augury'], 0),
  preset('Scythe (Torva)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22325), body: one(26384), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, 23685, ['piety'], 1),
  preset('Budget (Blowpipe)', {
    head: one(1169), cape: one(10499), amulet: one(1712), weapon: one(12926), body: one(2503),
    legs: one(2497), hands: one(2491), feet: one(6328), ring: one(11771),
  }, 22461, ['eagle_eye'], 1),
];

const PATHS = ['0', '1', '2', '3', '4', '5', '6'];
const RAIDS = ['0', '50', '100', '150', '200', '250', '300', '350', '400', '450', '500', '550', '600'];

export const zebakEncounter: Encounter = {
  info: {
    id: 'zebak',
    name: 'Zebak',
    subtitle: 'Tombs of Amascut - Path of Crondis',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Zebak',
    tags: ['Boss', 'Raid', 'Available'],
    lobbyNpcId: NPC.head,
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: 'path', section: 'mechanics', label: 'Path level', help: 'His attacks speed up, the wave gap narrows and his hitpoints and damage grow with each level.', choices: PATHS, default: '0' },
      { kind: 'choice', id: 'other', section: 'mechanics', label: 'Raid level', help: 'Raid level from the invocations not listed below: +0.4% hitpoints, defence, accuracy and damage per level.', choices: RAIDS, default: '0' },
      { kind: 'toggle', id: 'quiet', section: 'mechanics', label: 'Quiet Prayers (+20)', help: 'Protection prayers are 10% less effective.', default: false },
      { kind: 'toggle', id: 'blood', section: 'mechanics', label: 'Not Just a Head (+15)', help: 'He casts blood magic: a barrage that heals him, or a blood cloud.', default: false },
      { kind: 'toggle', id: 'spray', section: 'mechanics', label: 'Arterial Spray (+10)', help: 'His blood magic heals more. Needs Not Just a Head.', default: false },
      { kind: 'toggle', id: 'clouds', section: 'mechanics', label: 'Blood Thinners (+5)', help: 'Three blood clouds instead of one. Needs Not Just a Head.', default: false },
      { kind: 'toggle', id: 'upset', section: 'mechanics', label: 'Upset Stomach (+15)', help: 'Acid spreads 5x5 and the jugs wash only 3x3.', default: false },
      { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: 'The prayer to have on for his next attack.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start', kind: 'phase' },
      { id: 'roar', label: 'Great Roar', kind: 'phase' },
      { id: 'waves', label: 'Tidal Waves', kind: 'phase' },
      { id: 'enrage', label: 'Enrage', kind: 'phase' },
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
