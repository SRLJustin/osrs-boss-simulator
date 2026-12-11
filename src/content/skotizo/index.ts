// Skotizo, beneath the Catacombs of Kourend (docs/bosses/skotizo.md). The content module's export: skotizoEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, ALTAR_LOC, ALTAR_NPC, ALTAR_SEQ, ANKOU_SEQ, NPC, REGION, SEQ, SIDES, SOUND, SPAWN_SEQ, SPOT } from './data';
import { ALTARS_OPTION, ANKOU_OPTION, SPAWNS_OPTION, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (engine items table): anglerfish 13441, Saradomin brew 6685, super restore 3024, super combat 12695, ranging
// potion 2444, dragon warhammer 13576, Emberlight 29589. Gear: the wiki Skotizo/Strategies "Comparing setups" lists
// (15424517); the ranged setup carries Emberlight to put the altars out.
const BREW = 6685, RESTORE = 3024, ANGLER = 13441, EMBERLIGHT = 29589;

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number): Loadout {
  return { name, equipment, inventory: inv(inventory), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  // Emberlight with Torva; Protect from Magic with endgame melee armour [W Strategies].
  setup('Melee (Emberlight)', {
    head: one(26382), cape: one(21295), amulet: one(29801), weapon: one(EMBERLIGHT), body: one(26384), shield: one(22322),
    legs: one(26386), hands: one(22981), feet: one(31097), ring: one(28307),
  }, [
    13576, 12695, 12695, BREW, BREW, ...Array<number>(6).fill(RESTORE), ...Array<number>(17).fill(ANGLER),
  ], ['piety', 'protect_from_magic'], 1),
  // Twisted bow with Masori (f), Protect from Magic outside his melee reach [W Strategies].
  setup('Ranged (Twisted bow)', {
    head: one(27235), cape: one(28951), amulet: one(33639), weapon: one(20997), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(31097), ring: one(28310), ammo: { id: 11212, qty: 1000 },
  }, [
    EMBERLIGHT, 2444, 2444, BREW, BREW, ...Array<number>(6).fill(RESTORE), ...Array<number>(17).fill(ANGLER),
  ], ['rigour', 'protect_from_magic'], 1),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'toggle', id: ALTARS_OPTION, section: 'mechanics', label: 'Awakened altars', help: 'The four altars wake on their own timers; each awake one cuts your damage on him.', default: true },
  { kind: 'toggle', id: SPAWNS_OPTION, section: 'mechanics', label: 'Demon spawns', help: 'Below half hp he summons up to three reanimated demon spawns.', default: true },
  { kind: 'toggle', id: ANKOU_OPTION, section: 'mechanics', label: 'Dark ankou', help: 'While an altar is awake a dark ankou can join the fight.', default: true },
];

const ALTAR_IDS = SIDES.flatMap((s) => [ALTAR_NPC[s].open, ALTAR_NPC[s].closed]);

export const skotizoEncounter: Encounter = {
  info: {
    id: 'skotizo',
    name: 'Skotizo',
    subtitle: 'Catacombs of Kourend',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Skotizo',
    tags: ['Boss'],
    lobbyNpcId: NPC.skotizo,
    showcase: { seqs: [SEQ.magic, SEQ.melee], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'half', label: 'Below half: demon spawns', kind: 'phase' },
      { id: 'altars', label: 'Awaken every altar', kind: 'action' },
      { id: 'ankou', label: 'Summon a dark ankou', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [NPC.skotizo, NPC.spawn, NPC.ankou, ...ALTAR_IDS],
    seqs: [...new Set([...Object.values(SEQ), ...Object.values(SPAWN_SEQ), ...Object.values(ANKOU_SEQ), ...Object.values(ALTAR_SEQ)])],
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    locs: Object.values(ALTAR_LOC),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
