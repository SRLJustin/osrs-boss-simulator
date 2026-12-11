// Hespori, the Farming Guild's patch boss (docs/bosses/hespori.md). The content module's export: hesporiEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, FLOWER_SEQ, LOC, NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight, ENTANGLE_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const many = (id: number, n: number): number[] => Array<number>(n).fill(id);
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
const MID = { attack: 75, strength: 75, defence: 70, ranged: 70, magic: 70, prayer: 52, hitpoints: 75, agility: 70 };

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], stats: Loadout['stats']): Loadout {
  return { name, equipment, inventory: inv(inventory), stats, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex: 1 };
}

// Ids (engine items table): toxic blowpipe 12926 (the flowers), dragon claws 13652, dragon dagger(p++) 5698, divine
// super combat 23685, super combat 12695, super restore 3024, prayer potion 2434, anglerfish 13441, karambwan 3144.
// The wiki Hespori/Strategies (15359177) entry and best-in-slot melee setups, first item of each slot; the guide's
// seed, spade and dibber do nothing here. Protect from Magic with high ranged defence armour [W Hespori].
const PRESETS: readonly Loadout[] = [
  setup('Melee (Scythe of vitur)', {
    head: one(26382), cape: one(21295), amulet: one(29801), weapon: one(22325), body: one(26384), legs: one(26386),
    hands: one(22981), feet: one(31097), ring: one(28307), ammo: one(22947),
  }, [12926, 13652, 23685, ...many(3024, 3), ...many(13441, 22)], ['piety', 'protect_from_magic'], ALL_99),
  setup('Melee (Dragon scimitar)', {
    head: one(10828), cape: one(6570), amulet: one(6585), weapon: one(4587), body: one(10551), shield: one(12954),
    legs: one(4087), hands: one(7462), feet: one(11840), ring: one(11773), ammo: one(22945),
  }, [12926, 5698, 12695, ...many(2434, 2), ...many(3144, 23)], ['piety', 'protect_from_magic'], MID),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  {
    kind: 'toggle', id: ENTANGLE_OPTION, section: 'mechanics', label: 'Entangle',
    help: 'Later in the fight Hespori can root you in vines: click a tile or Hespori six times to break free before they hit.', default: true,
  },
];

export const hesporiEncounter: Encounter = {
  info: {
    id: 'hespori',
    name: 'Hespori',
    subtitle: 'Farming Guild',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Hespori',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.hespori,
    showcase: { seqs: [SEQ.ranged, SEQ.magic], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'phase2', label: 'Second flowers (200 hp)', kind: 'phase' },
      { id: 'phase3', label: 'Third flowers (100 hp)', kind: 'phase' },
      { id: 'entangle', label: 'Entangle on the next attack', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [NPC.hespori, NPC.flower, NPC.flowerClosed],
    seqs: [...Object.values(SEQ), ...Object.values(FLOWER_SEQ)],
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    locs: Object.values(LOC),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
