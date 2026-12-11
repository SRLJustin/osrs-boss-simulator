// The Vanguards, Chambers of Xeric, solo (docs/bosses/vanguards.md). The content module's export: vanguardsEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, BOOK, NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { ATTACKS_OPTION, HEAL_OPTION, START_OPTION, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Each vanguard is weak to one style (wiki): melee on the ranged one, magic on the melee one, ranged on the magic one.
// Ids: Toxic blowpipe 12926, Twisted bow 20997, Sanguinesti staff 22323, Scythe of Vitur 22325, Masori (f) 27235 /
// 27238 / 27241, Dizana's quiver 28951, anguish 19547, zaryte vambraces 26235, pegasian 13237, venator ring 28310,
// dragon arrows 11212; Torva 26382 / 26384 / 26386, infernal cape 21295, torture 19553, ferocious gloves 22981,
// primordial 13239, ultor ring 28307; brew 6685, super restore 3024, divine super combat 23685, divine ranging 23733.
const SUPPLIES = [23685, 23733, ...Array(8).fill(6685), ...Array(8).fill(3024)];
const RANGED = { head: one(27235), cape: one(28951), amulet: one(19547), body: one(27238), legs: one(27241), hands: one(26235), feet: one(13237), ring: one(28310), ammo: { id: 11212, qty: 500 } };
const MELEE = { head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22325), body: one(26384), legs: one(26386), hands: one(22981), feet: one(13239), ring: one(28307) };

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, switches: number[], quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv = [...switches, ...SUPPLIES].slice(0, INVENTORY_SIZE).map(one);
  while (inv.length < INVENTORY_SIZE) inv.push(one(6685));
  return { name, equipment, inventory: inv, stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  setup('Blowpipe (even damage)', { ...RANGED, weapon: one(12926) }, [22323, 22325, 26382, 26384, 26386, 19553], ['rigour'], 1),
  setup('Scythe, bow and staff', MELEE, [20997, 27235, 27238, 27241, 19547, 22323], ['piety'], 1),
];

const mech = (id: string, label: string, help: string) => ({ kind: 'toggle', id, section: 'mechanics', label, help, default: true }) as const;

export const vanguardsEncounter: Encounter = {
  info: {
    id: 'vanguards',
    name: 'Vanguards',
    subtitle: 'Chambers of Xeric - Solo',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Vanguard',
    tags: ['Boss', 'Raid'],
    lobbyNpcId: NPC.melee,
    showcase: { seqs: [SEQ.melee.attack, SEQ.heal], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: START_OPTION, section: 'preparation', label: 'Start', help: 'In the corridor (they rise as you walk in) or already in the room.', choices: ['Corridor', 'In the room'], default: 'Corridor' },
      mech(ATTACKS_OPTION, 'Vanguard attacks', 'Melee, ranged and magic attacks every 4 ticks.'),
      mech(HEAL_OPTION, 'Heal reset', 'They dig and heal to full when their hp drifts 40% apart.'),
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the corridor', kind: 'phase' },
      { id: 'wake', label: 'Wake them', kind: 'action' },
      { id: 'dig', label: 'Dig and shuffle now', kind: 'action' },
      { id: 'heal', label: 'Heal reset now', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [SEQ.dormant, SEQ.emerge, SEQ.movingWalk, SEQ.movingStand, SEQ.heal, SEQ.death, ...Object.values(SEQ.magic), ...Object.values(SEQ.melee), ...Object.values(SEQ.ranged)],
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
    locs: [BOOK.id],
  }),
  create: (ctx) => createFight(ctx),
};
