// The Kraken, Kraken Cove (docs/bosses/kraken.md). The content module's export: krakenEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { KRAKEN_SEQ, NPC, POOL_SEQ, REGION, SOUND, SPOT, START_MODES, TENTACLE_SEQ } from './data';
import { START_OPTION, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (engine items table): Saradomin brew 6685, super restore 3024, anglerfish 13441, divine rune pouch 27281, blood 565,
// death 560, soul 566, water 555. Gear from the wiki Kraken/Strategies magic table (15414031), first item of each slot;
// off task the slayer helmet is left out, and teleports and the fishing explosive (the Start option) are food.
const BREW = 6685, RESTORE = 3024, ANGLER = 13441;
const pouch = (ids: readonly number[]): ItemStack[] => ids.map((id) => ({ id, qty: 16000 }));

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], magic: Pick<Loadout, 'runePouch' | 'spellbook'>): Loadout {
  return { name, equipment, inventory: inv(inventory), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex: 0, ...magic };
}

const PRESETS: readonly Loadout[] = [
  // Ancestral, occult, imbued Zamorak cape, Tumeken's shadow, confliction gauntlets, avernic treads, magus ring.
  setup("Magic (Tumeken's shadow)", {
    head: one(21018), cape: one(21795), amulet: one(12002), weapon: one(27275), body: one(21021), legs: one(21024), hands: one(31106),
    feet: one(31097), ring: one(28313), ammo: one(22947),
  }, [27281, BREW, BREW, ...Array<number>(4).fill(RESTORE), ...Array<number>(21).fill(ANGLER)], ['augury'], {
    runePouch: pouch([566, 565, 560, 555]), spellbook: 'standard',
  }),
  // The Sanguinesti staff the Tips section suggests for long trips, with the same armour.
  setup('Magic (Sanguinesti staff)', {
    head: one(21018), cape: one(21795), amulet: one(12002), weapon: one(22323), body: one(21021), legs: one(21024), hands: one(31106),
    feet: one(31097), ring: one(28313), ammo: one(22947),
  }, [27281, BREW, BREW, ...Array<number>(4).fill(RESTORE), ...Array<number>(21).fill(ANGLER)], ['augury'], {
    runePouch: pouch([566, 565, 560, 555]), spellbook: 'standard',
  }),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  {
    kind: 'choice', id: START_OPTION, section: 'mechanics', label: 'Start',
    help: 'Whirlpools: disturb the four small whirlpools, then the big one. Fishing explosive: the Kraken and its tentacles surface at once.',
    choices: START_MODES, default: 'Whirlpools',
  },
];

export const krakenEncounter: Encounter = {
  info: {
    id: 'kraken',
    name: 'Kraken',
    subtitle: 'Kraken Cove',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Kraken',
    tags: ['Boss', 'Slayer', 'Unfinished'],
    lobbyNpcId: NPC.kraken,
    showcase: { seqs: [KRAKEN_SEQ.cast, KRAKEN_SEQ.arise] },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'bridge', label: 'To the end of the bridge', kind: 'phase' },
      { id: 'explosive', label: 'Use a fishing explosive', kind: 'action' },
      { id: 'killTentacles', label: 'Kill the four tentacles', kind: 'action' },
      { id: 'heal', label: 'Heal the Kraken', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [...Object.values(POOL_SEQ), ...Object.values(KRAKEN_SEQ), ...Object.values(TENTACLE_SEQ)],
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
