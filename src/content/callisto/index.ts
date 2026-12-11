// Callisto (Callisto's Den) and Artio (Hunter's End), one encounter with a variant chooser (docs/bosses/callisto.md).

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, FLYBACK_SEQ, NPC, REGION, SEQ, SOUND, SPOT, TRAP_LOC, TRAP_SPRING_SEQ } from './data';
import { BEAR_OPTION, createFight, readBear } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (engine items table / cache): divine ranging 23733, super restore 3024, Saradomin brew 6685, karambwan 3144,
// anglerfish 13441, rune pouch 12791 (water 555, death 560, blood 565 for Ice Barrage freezes, W Callisto/Strategies).
const RANGING = 23733, RESTORE = 3024, BREW = 6685, KARAMBWAN = 3144, ANGLER = 13441, POUCH = 12791;
const pouch = (ids: readonly number[]): ItemStack[] => ids.map((id) => ({ id, qty: 16000 }));

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number, magic: Pick<Loadout, 'runePouch' | 'spellbook' | 'autocast'>): Loadout {
  return { name, equipment, inventory: inv(inventory), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex, ...magic };
}

// W Callisto/Strategies: ranged is the ideal style, Ice Barrage to freeze him; magic the alternative.
const PRESETS: readonly Loadout[] = [
  setup('Ranged (Bow of Faerdhinen)', {
    head: one(23971), cape: one(28951), amulet: one(33639), weapon: one(25865), body: one(23975), legs: one(23979), hands: one(26235),
    feet: one(31097), ring: one(20657), ammo: one(20232),
  }, [
    RANGING, POUCH, BREW, BREW, BREW, BREW, KARAMBWAN, KARAMBWAN, KARAMBWAN, KARAMBWAN,
    ...Array<number>(6).fill(RESTORE), ...Array<number>(12).fill(ANGLER),
  ], ['rigour', 'protect_from_missiles'], 1, { runePouch: pouch([555, 560, 565]), spellbook: 'ancient' }),
  setup("Magic (Tumeken's shadow)", {
    head: one(21018), cape: one(21795), amulet: one(12002), weapon: one(27275), body: one(21021), legs: one(21024), hands: one(31106),
    feet: one(31097), ring: one(28313), ammo: one(20232),
  }, [
    BREW, BREW, BREW, BREW, ...Array<number>(8).fill(RESTORE), ...Array<number>(16).fill(ANGLER),
  ], ['augury', 'protect_from_missiles'], 0, { spellbook: 'standard' }),
];

const ALL_SEQS = [...Object.values(SEQ), FLYBACK_SEQ, TRAP_SPRING_SEQ];

export const callistoEncounter: Encounter = {
  info: {
    id: 'callisto',
    name: 'Callisto',
    subtitle: "Callisto's Den",
    wikiUrl: 'https://oldschool.runescape.wiki/w/Callisto',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.callisto,
    showcase: { seqs: [SEQ.melee, SEQ.ranged, SEQ.magic, SEQ.roar], ...STAGE_SEQ },
    options: SETUP_OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'roar1', label: 'First roar (2/3 hp, traps begin)', kind: 'phase' },
      { id: 'roar2', label: 'Second roar (1/3 hp)', kind: 'phase' },
      { id: 'orb', label: 'Throw the knockback orb', kind: 'action' },
      { id: 'heal', label: 'Heal the bear', kind: 'action' },
    ],
    variants: {
      optionId: BEAR_OPTION,
      title: 'Choose a bear',
      list: [
        { value: 'Callisto', label: 'Callisto', key: 'c', subtitle: "Callisto's Den", help: 'Level 470, 1000 hp, 5x5.', presets: PRESETS },
        { value: 'Artio', label: 'Artio', key: 'a', subtitle: "Hunter's End", help: 'Level 320, 450 hp, 3x3: the lesser bear.', presets: PRESETS },
      ],
    },
  },
  regions: (o) => [REGION[readBear(o)]],
  assets: (o) => ({
    npcs: [NPC.callisto, NPC.artio],
    seqs: ALL_SEQS,
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    locs: [TRAP_LOC],
    regions: [REGION[readBear(o)]],
  }),
  create: (ctx) => createFight(ctx),
};
