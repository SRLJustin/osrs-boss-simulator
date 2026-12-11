// Dreadnoth the Jellied, The Fractured Archive (docs/bosses/dreadnoth.md). The content module's export: dreadnothEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import { STAGE_SEQ, DAMAGE_TILE, JELLY_SEQ, NPC, PLANE, REGION, SEQ, SOUND, SPOT, SYNTH } from './data';
import { ENRAGE_OPTION, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): Twisted bow 20997, dragon arrows 11212, Ascension crossbows 34681 with diamond
// ascension bolts (e) 34696, Zaryte crossbow 26374, Armadyl crossbow 11785, ruby dragon bolts (e) 21944, Toxic blowpipe
// 12926, Scythe of Vitur 22325, Obligator 34715; Masori (f) 27235 / 27238 / 27241, Serpentine helm 12931, Dizana's
// quiver 28951, necklace of rupture 33639, Zaryte vambraces 26235, Avernic treads (max) 31097, Venator ring 28310; Torva
// 26382 / 26384 / 26386, Ultor ring 28307, amulet of rancour 29801, infernal cape 21295; divine ranging 23733, super
// restore 3024, Saradomin brew 6685, anglerfish 13441, ranging potion 2444. W The Fractured Archive/Strategies,
// Dreadnoth: Ascension crossbows > Toxic blowpipe, Twisted bow, Zaryte crossbow, Armadyl crossbow for range; Obligator
// or the Scythe of Vitur for melee; he walks to the team, so range from a distance and pray Protect from Melee.
const RESTORE = 3024, BREW = 6685, ANGLER = 13441, RANGING = 23733;

function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inv: (ItemStack | null)[], quick: Loadout['quickPrayers']): Loadout {
  return {
    name, equipment, inventory: [...inv, ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE), stats: ALL_99,
    unlocks: { deadeyeMysticVigour: false }, quickPrayers: quick, styleIndex: 1,
  };
}

const RANGED_BODY = {
  head: one(27235), cape: one(28951), amulet: one(33639), body: one(27238), legs: one(27241), hands: one(26235), feet: one(31097), ring: one(28310),
} as const;
const SUPPLIES = [one(RANGING), ...Array(5).fill(one(RESTORE)), ...Array(5).fill(one(BREW)), ...Array(12).fill(one(ANGLER))];

const PRESETS: readonly Loadout[] = [
  preset('Ascension crossbows', { ...RANGED_BODY, weapon: one(34681), ammo: { id: 34696, qty: 500 } }, [one(12926), ...SUPPLIES], ['rigour', 'protect_from_melee']),
  preset('Twisted bow', { ...RANGED_BODY, weapon: one(20997), ammo: { id: 11212, qty: 500 } }, [one(26374), ...SUPPLIES], ['rigour', 'protect_from_melee']),
  preset('Scythe of Vitur (Torva)', {
    head: one(26382), cape: one(21295), amulet: one(29801), weapon: one(22325), body: one(26384), legs: one(26386), hands: one(22981),
    feet: one(31097), ring: one(28307),
  }, [one(34715), one(23685), ...Array(5).fill(one(RESTORE)), ...Array(5).fill(one(BREW)), ...Array(13).fill(one(ANGLER))], ['piety', 'protect_from_melee']),
  preset('Budget (Armadyl crossbow)', {
    head: one(12931), cape: one(22109), amulet: one(19547), weapon: one(11785), body: one(11828), legs: one(11830), hands: one(7462),
    feet: one(31097), ring: one(28310), ammo: { id: 21944, qty: 500 },
  }, [one(2444), ...Array(5).fill(one(RESTORE)), ...Array(5).fill(one(BREW)), ...Array(14).fill(one(ANGLER))], ['eagle_eye', 'protect_from_melee']),
];

export const dreadnothEncounter: Encounter = {
  info: {
    id: 'dreadnoth',
    name: 'Dreadnoth the Jellied',
    subtitle: 'The Fractured Archive',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Dreadnoth_the_Jellied',
    tags: ['Boss', 'Raid'],
    lobbyNpcId: NPC.boss,
    showcase: { seqs: [SEQ.melee, SEQ.slam, SEQ.hop], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'toggle', id: ENRAGE_OPTION, section: 'mechanics', label: 'Start at the enrage', help: 'He starts at 25% health and hops onto you every 8 ticks.', default: false },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start tile', kind: 'phase' },
      { id: 'enrage', label: 'Enrage (hp 25%)', kind: 'phase' },
      { id: 'slam', label: 'His next slam set now', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [...Object.values(SEQ), ...Object.values(JELLY_SEQ)],
    spotAnims: Object.values(SPOT),
    locs: [DAMAGE_TILE],
    sounds: [SOUND.slam[0], SOUND.tile[0], SOUND.bloodThrow[0], ...Object.values(SYNTH)],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
