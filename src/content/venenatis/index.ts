// Venenatis in the Silk Chasm, or Spindel in the Web Chasm (docs/bosses/venenatis.md). The content module's export:
// venenatisEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, BOSS, PLANE, SEQ, SOUND, SPOT, WEB_LOC } from './data';
import { BOSS_OPTION, createFight, LINGS_OPTION, readOptions } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): Inquisitor's mace 24417, Inquisitor's helm / hauberk / plateskirt 24419-24421, Avernic
// defender 22322, Amulet of rancour 29801, Infernal cape 21295, Ferocious gloves 22981, Dragon boots 11840, Ultor ring
// 28307; Twisted bow 20997, dragon arrows 11212, Masori mask / body / chaps (f) 27235 / 27238 / 27241, Necklace of
// anguish 19547, Ava's assembler 22109, Zaryte vambraces 26235, Pegasian boots 13237; divine super combat 23685, divine
// ranging 23733, prayer potion 2434, anglerfish 13441. After the wiki's Venenatis/Strategies melee (crush: she is weakest
// to it) and ranged tables; teleports, the looting bag and the spiderling weapon are food here.
const DIVINE_COMBAT = 23685, DIVINE_RANGING = 23733, PRAYER = 2434, ANGLER = 13441;

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv = [...inventory.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
  return { name, equipment, inventory: inv, stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  setup("Inquisitor's mace", {
    head: one(24419), cape: one(21295), amulet: one(29801), weapon: one(24417), body: one(24420), shield: one(22322), legs: one(24421),
    hands: one(22981), feet: one(11840), ring: one(28307),
  }, [DIVINE_COMBAT, PRAYER, PRAYER, PRAYER, PRAYER, PRAYER, ...Array<number>(22).fill(ANGLER)], ['piety', 'protect_from_melee'], 1),
  setup('Twisted bow', {
    head: one(27235), cape: one(22109), amulet: one(19547), weapon: one(20997), body: one(27238), legs: one(27241), hands: one(26235),
    feet: one(13237), ring: one(28307), ammo: { id: 11212, qty: 500 },
  }, [DIVINE_RANGING, PRAYER, PRAYER, PRAYER, PRAYER, PRAYER, ...Array<number>(22).fill(ANGLER)], ['rigour', 'protect_from_missiles'], 1),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'toggle', id: LINGS_OPTION, section: 'mechanics', label: 'Spiderlings', help: 'Two spiderlings with the first attack of every cycle.', default: true },
];

export const venenatisEncounter: Encounter = {
  info: {
    id: 'venenatis',
    name: 'Venenatis',
    subtitle: 'Silk Chasm',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Venenatis',
    tags: ['Boss', 'Wilderness'],
    lobbyNpcId: BOSS.Venenatis.npc,
    showcase: { seqs: [SEQ.ranged, SEQ.magic, SEQ.melee], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the entrance', kind: 'phase' },
      { id: 'magic', label: 'Magic half of the cycle', kind: 'phase' },
      { id: 'spiderlings', label: 'Summon two spiderlings', kind: 'action' },
      { id: 'web', label: 'Sticky web next attack', kind: 'action' },
    ],
    variants: {
      optionId: BOSS_OPTION,
      title: 'Choose a boss',
      list: [
        { value: 'Venenatis', label: 'Venenatis', key: 'v', subtitle: 'Silk Chasm', help: 'Level 464, 850 hitpoints, the large web.', presets: PRESETS },
        { value: 'Spindel', label: 'Spindel', key: 's', subtitle: 'Web Chasm', help: 'The weaker variant: level 302, 515 hitpoints, a smaller web.', presets: PRESETS },
      ],
    },
  },
  regions: (o) => [BOSS[readOptions(o).boss].region],
  planes: () => [PLANE],
  assets: (o) => {
    const b = BOSS[readOptions(o).boss];
    return {
      npcs: [BOSS.Venenatis.npc, b.npc, b.ling],
      seqs: Object.values(SEQ),
      spotAnims: Object.values(SPOT),
      sounds: Object.values(SOUND),
      locs: [WEB_LOC.centre, WEB_LOC.edge, WEB_LOC.corner],
      regions: [b.region],
    };
  },
  create: (ctx) => createFight(ctx),
};
