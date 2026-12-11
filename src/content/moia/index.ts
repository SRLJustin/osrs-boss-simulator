// Moia, The Fractured Archive (docs/bosses/moia.md). The content module's export: moiaEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import { STAGE_SEQ, BINDER_SEQ, NPC, PLANE, REGION, SEQ, SHOVED_SEQ, SOUND, SPOT } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): Twisted bow 20997, dragon arrows 11212, Ascension crossbows 34681 with diamond
// ascension bolts (e) 34696, Toxic blowpipe 12926, Zaryte crossbow 26374, Armadyl crossbow 11785, ruby dragon bolts (e)
// 21944, Scythe of Vitur 22325; Masori (f) 27235 / 27238 / 27241, Serpentine helm 12931, Dizana's quiver 28951,
// necklace of rupture 33639, Zaryte vambraces 26235, Avernic treads (max) 31097, Venator ring 28310, Ava's assembler
// 22109, necklace of anguish 19547, Armadyl chestplate / chainskirt 11828 / 11830, barrows gloves 7462; divine ranging
// 23733, ranging potion 2444, super restore 3024, Saradomin brew 6685, anglerfish 13441. W The Fractured
// Archive/Strategies, Moia: light ranged (crossbows, the blowpipe) or the Twisted bow; a serpentine helm mitigates the
// cough's poison; Protect from Missiles against the daggers, Protect from Magic for the volley.
const RESTORE = 3024, BREW = 6685, ANGLER = 13441;

function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inv: (ItemStack | null)[], quick: Loadout['quickPrayers']): Loadout {
  return {
    name, equipment, inventory: [...inv, ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE), stats: ALL_99,
    unlocks: { deadeyeMysticVigour: false }, quickPrayers: quick, styleIndex: 1,
  };
}

const RANGED_BODY = {
  cape: one(28951), amulet: one(33639), body: one(27238), legs: one(27241), hands: one(26235), feet: one(31097), ring: one(28310),
} as const;
const SUPPLIES = [one(23733), ...Array(5).fill(one(RESTORE)), ...Array(5).fill(one(BREW)), ...Array(12).fill(one(ANGLER))];

const PRESETS: readonly Loadout[] = [
  preset('Ascension crossbows', { ...RANGED_BODY, head: one(27235), weapon: one(34681), ammo: { id: 34696, qty: 500 } }, [one(12926), ...SUPPLIES], ['rigour', 'protect_from_missiles']),
  preset('Twisted bow (serpentine helm)', { ...RANGED_BODY, head: one(12931), weapon: one(20997), ammo: { id: 11212, qty: 500 } }, [one(22325), ...SUPPLIES], ['rigour', 'protect_from_missiles']),
  preset('Budget (Armadyl crossbow)', {
    head: one(12931), cape: one(22109), amulet: one(19547), weapon: one(11785), body: one(11828), legs: one(11830), hands: one(7462),
    feet: one(31097), ring: one(28310), ammo: { id: 21944, qty: 500 },
  }, [one(2444), ...Array(5).fill(one(RESTORE)), ...Array(5).fill(one(BREW)), ...Array(14).fill(one(ANGLER))], ['eagle_eye', 'protect_from_missiles']),
];

export const moiaEncounter: Encounter = {
  info: {
    id: 'moia',
    name: 'Moia',
    subtitle: 'The Fractured Archive',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Moia',
    tags: ['Boss', 'Raid'],
    lobbyNpcId: NPC.moia,
    showcase: { seqs: [SEQ.attack, SEQ.teleport, SEQ.infect, SEQ.chant], ...STAGE_SEQ },
    options: [...SETUP_OPTIONS],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start tile', kind: 'phase' },
      { id: 'enrage', label: 'Enrage (hp 33%)', kind: 'phase' },
      { id: 'teleport', label: 'Teleport and magic volley next', kind: 'action' },
      { id: 'infect', label: 'Smoke spell next', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [...Object.values(SEQ), ...Object.values(BINDER_SEQ), SHOVED_SEQ],
    spotAnims: Object.values(SPOT),
    sounds: [...SOUND.dagger, SOUND.volley, SOUND.infect[0], SOUND.binderSpawn[0]],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
