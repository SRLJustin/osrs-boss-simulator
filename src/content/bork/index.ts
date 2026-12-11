// Bork and the Smorks, The Fractured Archive's second boss (docs/bosses/bork.md). The content module's export:
// borkEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, NAPALM_VOICES, NPC, OIL_LOC, REGION, SEQ, SHOT_SYNTH, SOUND, SPOT } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): Obligator 34715, Ascension crossbows 34681 + diamond ascension bolts (e) 34696, Scythe of Vitur 22325,
// Twisted bow 20997 + dragon arrows 11212, Torva 26382 / 26384 / 26386, infernal cape 21295, amulet of torture 19553,
// ferocious gloves 22981, primordial boots 13239, Ultor ring 28307, super restore 3024, Saradomin brew 6685,
// anglerfish 13441, divine ranging 23733, divine super combat 23685. W The Fractured Archive/Strategies "Bork and the
// Smorks": ranged on the Smorks (Ascension crossbows, Twisted bow), melee on the stunned Bork (Obligator, Scythe).
const MELEE_SWITCH: (ItemStack | null)[] = [one(26382), one(26384), one(26386), one(21295), one(19553), one(22981), one(13239), one(28307)];
const SUPPLIES: (ItemStack | null)[] = [one(23733), one(23685), ...Array(4).fill(one(3024)), ...Array(4).fill(one(6685))];

function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inv: (ItemStack | null)[], quick: readonly Prayer[]): Loadout {
  return {
    name, equipment, inventory: [...inv, ...Array(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false },
    quickPrayers: [...quick], styleIndex: 1,
  };
}

const RANGED_GEAR = {
  head: one(27235), cape: one(28951), amulet: one(33639), body: one(27238), legs: one(27241), hands: one(26235), feet: one(31097), ring: one(28310),
} as const;

const PRESETS: readonly Loadout[] = [
  preset('Ascension crossbows + Obligator', { ...RANGED_GEAR, weapon: one(34681), ammo: { id: 34696, qty: 500 } }, [
    one(34715), ...MELEE_SWITCH, ...SUPPLIES, ...Array(9).fill(one(13441)),
  ], ['protect_from_melee', 'rigour']),
  preset('Twisted bow + Scythe of Vitur', { ...RANGED_GEAR, weapon: one(20997), ammo: { id: 11212, qty: 500 } }, [
    one(22325), ...MELEE_SWITCH, ...SUPPLIES, ...Array(9).fill(one(13441)),
  ], ['protect_from_melee', 'rigour']),
];

export const borkEncounter: Encounter = {
  info: {
    id: 'bork',
    name: 'Bork and the Smorks',
    subtitle: 'The Fractured Archive - second boss',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Bork',
    tags: ['Boss', 'Raid', 'Available'],
    lobbyNpcId: NPC.bork,
    showcase: { seqs: [SEQ.gong, SEQ.stompIn, SEQ.stomp, SEQ.stun], ...STAGE_SEQ },
    options: [...SETUP_OPTIONS],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start tile', kind: 'phase' },
      { id: 'napalm', label: 'Napalm next', kind: 'action' },
      { id: 'bomb', label: 'Big bomb next', kind: 'action' },
      { id: 'stomp', label: 'Bork stomps now', kind: 'action' },
      { id: 'enrage', label: 'Bork at 1 hitpoint', kind: 'phase' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT).flatMap((v) => (Array.isArray(v) ? v : [v])),
    sounds: [...Object.values(SOUND).map(([id]) => id), ...NAPALM_VOICES, ...Object.values(SHOT_SYNTH)],
    regions: [REGION],
    locs: [OIL_LOC],
  }),
  create: (ctx) => createFight(ctx),
};
