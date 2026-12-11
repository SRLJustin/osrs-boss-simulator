// Yama, the Master of Pacts (docs/bosses/yama.md). The content module's export: yamaEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, CONTRACTS, LOC, NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight, NORMAL } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): brew 6685, super restore 3024, anglerfish 13441, divine super combat 23685,
// bastion 22461, magic potion 3040. Yama/Strategies: Emberlight melee (demonbane), a bow, or magic; the Judge prays
// ranged and your last style, so every setup carries a melee and a magic weapon for it (Emberlight 29589,
// Sanguinesti staff 22323).
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number, quickPrayers: Prayer[], styleIndex: number, swaps: number[]): Loadout {
  const inv: (ItemStack | null)[] = [...swaps.map(one), one(boost), ...Array(8).fill(one(6685)), ...Array(7).fill(one(3024)), ...Array(12 - swaps.length).fill(one(13441))];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  preset('Emberlight (Oathplate)', {
    head: one(30750), cape: one(21295), amulet: one(19553), weapon: one(29589), body: one(30753), shield: one(22322), legs: one(30756),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, 23685, ['piety'], 1, [22323]),
  preset('Twisted bow', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(20997), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(13237), ring: one(28310), ammo: { id: 11212, qty: 500 },
  }, 22461, ['rigour'], 1, [29589, 22323]),
  preset('Sanguinesti staff', {
    head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(22323), body: one(21021), shield: one(27251),
    legs: one(21024), hands: one(31106), feet: one(13235), ring: one(28313),
  }, 3040, ['augury'], 0, [29589]),
];

export const yamaEncounter: Encounter = {
  info: {
    id: 'yama',
    name: 'Yama',
    subtitle: "Yama's Domain - Chasm of Fire",
    wikiUrl: 'https://oldschool.runescape.wiki/w/Yama',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.yama,
    showcase: { seqs: [SEQ.melee, SEQ.cast, SEQ.special, SEQ.stomp], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: 'contract', section: 'preparation', label: 'Contract', help: 'Normal, or the contract you show Yama: his stats and the rules it adds.', choices: [NORMAL, ...CONTRACTS], default: NORMAL },
    ],
    presets: PRESETS,
    practice: [
      { id: 'p2', label: 'Phase 2', kind: 'phase' },
      { id: 'p3', label: 'Phase 3', kind: 'phase' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
    locs: Object.values(LOC),
  }),
  create: (ctx) => createFight(ctx),
};
