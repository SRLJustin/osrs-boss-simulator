// The Dagon'hai, The Fractured Archive (docs/bosses/dagonhai.md). The content module's export: dagonhaiEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import { STAGE_SEQ, NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): Zaryte crossbow 26374, ruby dragon bolts (e) 21944, Twisted buckler 21000, Armadyl
// crossbow 11785, Kodai wand 21006, Master wand 6914; Masori (f) 27235 / 27238 / 27241, Dizana's quiver 28951, necklace of
// anguish 19547, Zaryte vambraces 26235, Avernic treads (max) 31097, Venator ring 28310; divine ranging 23733, super
// restore 3024, Saradomin brew 6685, anglerfish 13441, divine rune pouch 27281, rune pouch 12791; runes wrath 21880,
// blood 565, mist 4695 (air + water), lava 4699 (earth + fire). W The Fractured Archive/Strategies: the room needs the
// standard spellbook and all four elements to break the channels ("Mist and Lava runes cover all four"); ranged for
// the shield. D: the recorder fought with a Zaryte crossbow and Masori.
const RESTORE = 3024, BREW = 6685, ANGLER = 13441, RANGING = 23733;
const inv = (ids: readonly number[]): (ItemStack | null)[] => [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
const pouch = (ids: readonly number[]): ItemStack[] => ids.map((id) => ({ id, qty: 16000 }));

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], runes: readonly number[]): Loadout {
  return {
    name, equipment, inventory: inv(inventory), stats: ALL_99, unlocks: { deadeyeMysticVigour: false },
    quickPrayers: ['rigour', 'protect_from_magic'], styleIndex: 1, spellbook: 'standard', runePouch: pouch(runes),
  };
}

const PRESETS: readonly Loadout[] = [
  setup('Zaryte crossbow + Kodai wand (surges)', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(26374), shield: one(21000), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(31097), ring: one(28310), ammo: { id: 21944, qty: 500 },
  }, [21006, RANGING, ...Array<number>(4).fill(RESTORE), ...Array<number>(5).fill(BREW), ...Array<number>(16).fill(ANGLER), 27281], [21880, 4695, 4699]),
  setup('Budget (Armadyl crossbow, Master wand waves)', {
    head: one(12931), cape: one(22109), amulet: one(19547), weapon: one(11785), body: one(11828), legs: one(11830), hands: one(7462),
    feet: one(13239), ring: one(28310), ammo: { id: 21944, qty: 500 },
  }, [6914, RANGING, ...Array<number>(4).fill(RESTORE), ...Array<number>(5).fill(BREW), ...Array<number>(16).fill(ANGLER), 12791], [565, 4695, 4699]),
];

export const dagonhaiEncounter: Encounter = {
  info: {
    id: 'dagonhai',
    name: "The Dagon'hai",
    subtitle: 'The Fractured Archive',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Dagon%27hai_Elder',
    tags: ['Boss', 'Raid'],
    lobbyNpcId: NPC.elder,
    showcase: { seqs: [SEQ.ranged, SEQ.magic, SEQ.chargeIdle[0], SEQ.chargeBroken[0]], ...STAGE_SEQ },
    options: [...SETUP_OPTIONS],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start tile', kind: 'phase' },
      { id: 'channel', label: 'Elder channels now', kind: 'action' },
      { id: 'monkChannel', label: 'A Monk channels now', kind: 'action' },
      { id: 'zamorak', label: 'Zamorak tome now', kind: 'action' },
      { id: 'bandos', label: 'Bandos tome now', kind: 'action' },
      { id: 'saradomin', label: 'Saradomin tome now', kind: 'action' },
      { id: 'deplete', label: 'Deplete the shield (rifts)', kind: 'action' },
      { id: 'explode', label: 'Explode the cauldron', kind: 'phase' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [...new Set(Object.values(SEQ).flat())],
    spotAnims: [...new Set<number>([
      ...Object.values(SPOT).flat(),
      // Channel end spots are the idle spot + 1 (C).
      ...[...SPOT.chargeFire, ...SPOT.chargeWater, ...SPOT.chargeAir, ...SPOT.chargeEarth].map((id) => id + 1),
      // The floor marks 4127 (N) .. 4134 (NW) and the Bandos ring 4156 .. 4159.
      ...Array.from({ length: 8 }, (_, i) => SPOT.floorNorth + i),
      ...Array.from({ length: 4 }, (_, i) => SPOT.ringFirst + i),
    ])],
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
