// Araxxor, Morytania Spider Cave (docs/bosses/araxxor.md). The content module's export: araxxorEncounter.

import { ATTACK_TILES_OPTION, INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { COLOURS, EGG_OPTION, NPC, POOL_LOC, REGIONS, SEQ, SOUND, SPOT, STYLES, STYLE_OPTION } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (cache): elder maul 21003, noxious halberd 29796, divine super combat 23685, divine ranging 23733, prayer
// potion 2434, extended anti-venom+ 29824, surge potion 30875, anglerfish 13441, Zaryte crossbow 26374, divine rune
// pouch 27281, Book of the Dead 25818. Setups after the wiki's Araxxor/Strategies (oldid 15422628): Inquisitor's
// set with the scythe or mace, Masori with the twisted bow; the halberd one-hits the araxytes. The wiki's dark crabs
// are anglerfish here; venom and thralls are not modelled.
function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number, special: number, quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv: (ItemStack | null)[] = [
    one(21003), one(special), one(boost), one(2434), one(2434), one(2434), one(2434), one(29824), one(30875), ...Array(17).fill(one(13441)), one(27281), one(25818),
  ];
  return {
    name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex,
    runePouch: [565, 554, 30843, 560].map((id) => ({ id, qty: 16000 })), spellbook: 'arceuus',
  };
}

const MELEE = {
  head: one(11865), cape: one(21295), amulet: one(29801), body: one(24420), legs: one(24421), hands: one(22981), feet: one(31097), ring: one(28307),
} satisfies { [K in EquipSlot]?: ItemStack };

const PRESETS: readonly Loadout[] = [
  setup('Max (Scythe)', { ...MELEE, weapon: one(22325) }, 23685, 29796, ['piety'], 1),
  setup("Inquisitor's mace", { ...MELEE, weapon: one(24417), shield: one(22322) }, 23685, 29796, ['piety'], 1),
  setup('Max (Twisted bow)', {
    head: one(11865), cape: one(28951), amulet: one(33639), weapon: one(20997), body: one(27238), legs: one(27241), hands: one(26235), feet: one(31097),
    ring: one(25975), ammo: { id: 33595, qty: 500 },
  }, 23733, 26374, ['rigour'], 1),
];

export const araxxorEncounter: Encounter = {
  info: {
    id: 'araxxor',
    name: 'Araxxor',
    subtitle: 'Morytania Spider Cave',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Araxxor',
    tags: ['Boss', 'Slayer', 'Available'],
    lobbyNpcId: NPC.boss,
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: EGG_OPTION, section: 'mechanics', label: 'Eggs', help: 'The colour of the first egg to hatch, which also chooses his special: green the acid ball, white the acid spray, red the acid drip.', choices: [...COLOURS], default: 'Any' },
      { kind: 'choice', id: STYLE_OPTION, section: 'mechanics', label: 'Distant attack', help: 'What he uses from range. Auto is ranged: the sim does not read your defence rolls.', choices: [...STYLES], default: 'Auto' },
      { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: 'His next ranged, magic or cleave hit and the prayer against it.', default: true },
      { kind: 'toggle', id: ATTACK_TILES_OPTION, section: 'assists', label: 'Attack tiles', help: 'Left-click a tile under him to attack him.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start the fight', kind: 'phase' },
      { id: 'enrage', label: 'Enrage (hp 25%)', kind: 'phase' },
      { id: 'special', label: 'Special next', kind: 'action' },
      { id: 'hatch', label: 'Hatch the next egg', kind: 'action' },
    ],
  },
  regions: () => [...REGIONS],
  assets: () => ({
    npcs: [NPC.boss, NPC.corpse, NPC.ball, ...Object.values(NPC.egg), ...Object.values(NPC.araxyte)],
    seqs: Object.values(SEQ),
    spotAnims: [...Object.values(SPOT.hatch), SPOT.rupturaExplosion, SPOT.acidicDeath, SPOT.drip, SPOT.splat, SPOT.blob, SPOT.magic, SPOT.magicImpact, SPOT.ranged, SPOT.acidic],
    sounds: Object.values(SOUND).map((s) => s.id),
    regions: [...REGIONS],
    locs: [POOL_LOC],
  }),
  create: (ctx) => createFight(ctx),
};
