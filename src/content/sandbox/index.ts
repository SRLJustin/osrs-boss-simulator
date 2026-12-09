// Sandbox: a free practice fight. Place a combat dummy or a lineup of monsters on the Fight Caves floor, versus you
// or against each other (docs/bosses/sandbox.md). The content module's export: sandboxEncounter.

import { INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { MAX_MONSTERS, MONSTER_CHOICES, MONSTERS, REGION, SPOT } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): brew 6685, super restore 3024, shark 385, karambwan 3144, ranging 2444,
// bastion 22461, magic potion 3040, super combat 12695.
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
  preset('Mage (Trident)', {
    head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(12899), body: one(21021), shield: one(27251),
    legs: one(21024), hands: one(19544), feet: one(13235), ring: one(28313),
  }, 3040, ['augury'], 0),
  preset('Melee (whip)', { cape: one(6570), amulet: one(19553), weapon: one(4151) }, 12695, ['piety'], 1),
];

export const sandboxEncounter: Encounter = {
  info: {
    id: 'sandbox',
    name: 'Sandbox',
    subtitle: 'Free practice',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Combat_dummy',
    tags: ['Practice'],
    lobbyNpcId: 2668,
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: 'monster', section: 'mechanics', label: 'Monster', help: 'What stands on the floor. Mixed cycles Yt-HurKot, Jal-Xil, Jal-Zek and TzTok-Jad.', choices: MONSTER_CHOICES, default: 'Combat dummy' },
      { kind: 'choice', id: 'count', section: 'mechanics', label: 'Count', help: `How many at the start (the Practice menu adds more, up to ${MAX_MONSTERS}).`, choices: ['1', '2', '3', '4', '6', '8'], default: '1' },
      { kind: 'choice', id: 'hp', section: 'mechanics', label: 'Hitpoints', help: 'Hitpoints of each monster; Default is its own.', choices: ['Default', '100', '500', '1000', '10000'], default: 'Default' },
      { kind: 'choice', id: 'mode', section: 'mechanics', label: 'Mode', help: 'Versus: every monster attacks you. Free for all: each attacks the nearest other monster.', choices: ['Versus', 'Free for all'], default: 'Versus' },
      { kind: 'toggle', id: 'hitPlayer', section: 'mechanics', label: 'Monsters may attack you', help: 'Free for all only: a monster may also pick you as its nearest enemy.', default: true },
      { kind: 'toggle', id: 'attacks', section: 'mechanics', label: 'Monsters attack', help: 'Off: the monsters stand and take hits.', default: true },
      { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: 'The prayer for the next ranged or magic attack and the ticks left to switch.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start', kind: 'phase' },
      { id: 'add', label: 'Add a monster', kind: 'action' },
      { id: 'heal', label: 'Heal the monsters', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: MONSTERS.map((m) => m.npcId),
    seqs: [...new Set(MONSTERS.flatMap((m) => [m.stand, m.walk, m.block, m.death, ...m.attacks.map((a) => a.seq)]))].filter((s) => s >= 0),
    spotAnims: [...new Set([...Object.values(SPOT), ...MONSTERS.flatMap((m) => m.attacks.flatMap((a) => (a.projectile === undefined ? [] : [a.projectile])))])],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
