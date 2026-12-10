// Thermonuclear smoke devil in the Smoke Devil Dungeon (docs/bosses/smoke-devil.md). The content module's export:
// smokeDevilEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { NPC_ID, REGIONS, SEQ, SOUND, SPOT } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (cache names checked): anglerfish 13441, cooked karambwan 3144, super restore 3024, super combat potion
// 12695. W Strategies "Equipment": a slayer helmet (i) or facemask, Tumeken's shadow first for magic.
const ANGLER = 13441;
const KARAMBWAN = 3144;
const RESTORE = 3024;

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number | null, quickPrayers: Prayer[]): Loadout {
  const inv = [...(boost === null ? [] : [boost]), RESTORE, RESTORE, RESTORE, ...Array<number>(16).fill(ANGLER), ...Array<number>(8).fill(KARAMBWAN)];
  return {
    name, equipment, inventory: [...inv.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE),
    stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers,
  };
}

const PRESETS: readonly Loadout[] = [
  setup('Tumeken\'s shadow (Ancestral)', {
    head: one(11865), cape: one(21791), amulet: one(12002), weapon: one(27275), body: one(21021), legs: one(21024),
    hands: one(19544), feet: one(13235), ring: one(28313),
  }, null, ['augury']),
  setup('Fang + defender (Bandos)', {
    head: one(11865), cape: one(21295), amulet: one(19553), weapon: one(26219), body: one(11832), shield: one(22322),
    legs: one(11834), hands: one(22981), feet: one(13239), ring: one(11773),
  }, 12695, ['piety']),
];

export const smokeDevilEncounter: Encounter = {
  info: {
    id: 'smoke-devil',
    name: 'Thermonuclear smoke devil',
    subtitle: 'Smoke Devil Dungeon',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Thermonuclear_smoke_devil',
    // Unfinished: no recording, every timing UNVERIFIED, and the no-mask stat drains need the engine (smoke-devil.md 6, 7).
    tags: ['Boss', 'Slayer', 'Unfinished'],
    lobbyNpcId: NPC_ID,
    // Its one attack seq and its defend seq, both of framemap 1619 like its stand seq.
    showcase: { seqs: [SEQ.attack, SEQ.defend] },
    options: [...SETUP_OPTIONS],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start at the crevice', kind: 'phase' },
      { id: 'unmasked', label: 'Unmasked smoke next', kind: 'action' },
    ],
  },
  regions: () => [...REGIONS],
  assets: () => ({
    npcs: [NPC_ID],
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [...REGIONS],
  }),
  create: (ctx) => createFight(ctx),
};
