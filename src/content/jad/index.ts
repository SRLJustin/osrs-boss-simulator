// TzTok-Jad, Fight Caves wave 63 (docs/bosses/jad.md). The content module's export: jadEncounter.

import { INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { HEALER_ID, HEALER_SEQ, JAD_ID, REGION, SEQ, SOUND, SPAWNS, SPOT } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): brew 6685, super restore 3024, shark 385, karambwan 3144, ranging 2444,
// bastion 22461, magic potion 3040.
// styleIndex 1 = Rapid on the ranged weapons (the style Jad players use); 0 = Accurate on the trident.
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number, quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv: (ItemStack | null)[] = [one(boost), ...Array(8).fill(one(6685)), ...Array(6).fill(one(3024)), ...Array(9).fill(one(385)), ...Array(4).fill(one(3144))];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  preset('Ranged (ACB)', {
    head: one(11826), cape: one(22109), amulet: one(19547), weapon: one(11785), body: one(11828), shield: one(21000),
    legs: one(11830), hands: one(26235), feet: one(13237), ring: one(11771), ammo: { id: 9243, qty: 500 },
  }, 22461, ['rigour'], 1),
  preset('Twisted bow', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(20997), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(13237), ring: one(28310), ammo: { id: 11212, qty: 500 },
  }, 22461, ['rigour'], 1),
  preset('Budget (Blowpipe)', {
    head: one(1169), cape: one(10499), amulet: one(1712), weapon: one(12926), body: one(2503), // two-handed: no shield
    legs: one(2497), hands: one(2491), feet: one(6328), ring: one(11771),
  }, 2444, ['eagle_eye'], 1),
  preset('Mage (Trident)', {
    head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(12899), body: one(21021), shield: one(27251),
    legs: one(21024), hands: one(19544), feet: one(13235), ring: one(28313),
  }, 3040, ['augury'], 0),
];

export const jadEncounter: Encounter = {
  info: {
    id: 'jad',
    name: 'TzTok-Jad',
    subtitle: 'Fight Cave - Wave 63',
    wikiUrl: 'https://oldschool.runescape.wiki/w/TzTok-Jad',
    tags: ['Boss', 'Available'],
    lobbyNpcId: JAD_ID,
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: 'spawn', section: 'preparation', label: 'Jad spawn', help: 'Where Jad spawns (the five points seen in recordings).', choices: ['Random', ...Object.keys(SPAWNS)], default: 'Random' },
      { kind: 'toggle', id: 'jadAttacks', section: 'mechanics', label: 'Jad Attacks', default: true },
      { kind: 'toggle', id: 'healers', section: 'mechanics', label: 'Healers', help: 'Four Yt-HurKot spawn on the first hit that lands while Jad is below 150 hitpoints.', default: true },
      { kind: 'choice', id: 'style', section: 'mechanics', label: 'Attack style', help: 'Force every magic/ranged attack to one style.', choices: ['Random', 'Magic', 'Ranged'], default: 'Random' },
      { kind: 'toggle', id: 'ovTicksJad', section: 'assists', label: 'Ticks on Jad', help: 'Ticks to his next attack, white, in the colour of the attack he winds up on 1.', default: true },
      { kind: 'toggle', id: 'ovPrayerJad', section: 'assists', label: 'Prayer on Jad', help: 'The protection prayer for the attack he winds up, drawn by Jad.', default: true },
      { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: 'The prayer for his attack and the ticks left to switch; 1 is the last tick.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start', kind: 'phase' },
      { id: 'spawnHealers', label: 'Spawn healers', kind: 'action' },
      { id: 'forceMagic', label: 'Next attack: magic', kind: 'action' },
      { id: 'forceRanged', label: 'Next attack: ranged', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [JAD_ID, HEALER_ID],
    seqs: [...Object.values(SEQ), ...Object.values(HEALER_SEQ)],
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
