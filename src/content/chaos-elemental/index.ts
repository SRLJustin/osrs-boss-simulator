// The Chaos Elemental, west of the Rogues' Castle in the Wilderness (docs/bosses/chaos-elemental.md).
// The content module's export: chaosElementalEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, CONFUSION, DISCORD, MADNESS, NPC, REGION, REGION_EAST, SEQ, SOUND } from './data';
import { CONFUSION_OPTION, createFight, MADNESS_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
const MID = { attack: 70, strength: 70, defence: 70, ranged: 75, magic: 70, prayer: 52, hitpoints: 75, agility: 60 };

// Item ids (cache item index): prayer potion 2434, super restore 3024, karambwan 3144, shark 385, divine ranging 23733,
// ranging potion 2444, runite bolts 9144.
const PRAYER = 2434, RESTORE = 3024, KARAMBWAN = 3144, SHARK = 385, DIVINE_RANGING = 23733, RANGING = 2444, RUNITE_BOLTS = 9144;

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number, stats = ALL_99): Loadout {
  return { name, equipment, inventory: inv(inventory), stats, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

// The wiki guide (Chaos_Elemental/Strategies 15417795): ranged under Protect from Magic, the Bow of Faerdhinen with
// crystal armour, or a rune crossbow in black d'hide. The guide's summer pies (no free slot, so no Madness) have no item
// row; the sets carry karambwans / sharks and a full inventory for the same effect.
export const PRESETS: readonly Loadout[] = [
  setup('Ranged (Bow of Faerdhinen)', {
    head: one(23971), cape: one(28951), amulet: one(19547), weapon: one(25865), body: one(23975), legs: one(23979), hands: one(26235),
    feet: one(31097), ring: one(28310),
  }, [DIVINE_RANGING, ...many(PRAYER, 4), ...many(RESTORE, 2), ...many(KARAMBWAN, 21)], ['protect_from_magic', 'rigour'], 1),
  setup('Ranged (Rune crossbow)', {
    head: one(1169), cape: one(10499), amulet: one(1712), weapon: one(9185), body: one(2503), legs: one(2497), hands: one(2491),
    feet: one(6328), ammo: { id: RUNITE_BOLTS, qty: 300 },
  }, [RANGING, ...many(PRAYER, 6), ...many(SHARK, 14)], ['protect_from_magic', 'eagle_eye'], 1, MID),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'toggle', id: MADNESS_OPTION, section: 'mechanics', label: 'Madness', help: 'A green orb that takes your weapon and up to three more worn items off into free inventory slots.', default: true },
  { kind: 'toggle', id: CONFUSION_OPTION, section: 'mechanics', label: 'Confusion', help: 'A red orb that teleports you a few tiles further from him.', default: true },
];

export const chaosElementalEncounter: Encounter = {
  info: {
    id: 'chaos-elemental',
    name: 'Chaos Elemental',
    subtitle: 'Wilderness',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Chaos_Elemental',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.boss,
    showcase: { seqs: [SEQ.cast, SEQ.attack, SEQ.discord], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'madness', label: 'Madness next', kind: 'action' },
      { id: 'confusion', label: 'Confusion next', kind: 'action' },
      { id: 'heal', label: 'Heal the Elemental', kind: 'action' },
    ],
  },
  regions: () => [REGION, REGION_EAST],
  assets: () => ({
    npcs: [NPC.boss],
    seqs: Object.values(SEQ),
    spotAnims: [DISCORD, MADNESS, CONFUSION].flatMap((g) => [g.cast, g.travel, g.impact]),
    sounds: Object.values(SOUND).flatMap((x) => [x.cast, x.impact]),
    regions: [REGION, REGION_EAST],
  }),
  create: (ctx) => createFight(ctx),
};
