// Corrupted Hunllef, the boss of the Corrupted Gauntlet (docs/bosses/hunllef.md). The content module's export: hunllefEncounter.

import {
  ATTACK_TILES_OPTION, INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type ItemStack, type Loadout,
} from '../../shared';
import { ARMOUR, LOC, NPC, PLANE, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight, OV, PROTECTION_CHOICES, PROTECTION_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
// Gauntlet levels are the player's own: 99s here (the wiki's entry floor is lower: Attack 80, Ranged 85, Prayer 77).
const STATS = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (cache names): corrupted helm / body / legs (basic 23840 / 23843 / 23846, +1 attuned, +2 perfected), halberd
// 23849.., staff 23852.., bow 23855.., Egniol potion (3) 23884, paddlefish 23874, corrupted paddlefish 25958.
const EGNIOL = 23884, PADDLEFISH = 23874, CORRUPTED_PADDLEFISH = 25958;

/** One setup: a tier's armour (null = none), bow and staff at that tier, the bow in hand, the rest in the pack. */
function setup(name: string, armour: (typeof ARMOUR)[number] | null, tier: number): Loadout {
  const offset = tier - 1;
  const halberd = 23849 + offset, staff = 23852 + offset, bow = 23855 + offset;
  const inventory: (ItemStack | null)[] = [
    one(staff), one(halberd), one(EGNIOL), one(EGNIOL), one(EGNIOL),
    ...Array.from({ length: 11 }, () => one(PADDLEFISH)), ...Array.from({ length: 12 }, () => one(CORRUPTED_PADDLEFISH)),
  ].slice(0, INVENTORY_SIZE);
  return {
    name,
    equipment: { ...(armour ? { head: one(armour.head), body: one(armour.body), legs: one(armour.legs) } : {}), weapon: one(bow) },
    inventory, stats: STATS, unlocks: { deadeyeMysticVigour: false }, quickPrayers: ['protect_from_missiles', 'rigour'], styleIndex: 0,
  };
}

const PRESETS: readonly Loadout[] = [
  setup('Perfected (tier 3)', ARMOUR[2]!, 3),
  setup('Attuned (tier 2)', ARMOUR[1]!, 2),
  setup('Basic (tier 1)', ARMOUR[0]!, 1),
  setup('Perfected weapons, no armour', null, 3),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'choice', id: PROTECTION_OPTION, section: 'mechanics', label: 'Starting protection', help: 'The prayer he protects with when the fight starts; Random picks one.', choices: [...PROTECTION_CHOICES], default: 'Random' },
  { kind: 'toggle', id: OV.ticks, section: 'assists', label: 'Attack countdown', help: 'The ticks to his next attack at his feet.', default: true },
  { kind: 'toggle', id: OV.marker, section: 'assists', label: 'Protection outline', help: 'Outline his tiles by his protection prayer: green ranged, blue magic, red melee.', default: true },
  { kind: 'toggle', id: OV.floor, section: 'assists', label: 'Floor tiles', help: 'The crimson tiles counted to the tick they turn orange, then the orange ones.', default: true },
  { kind: 'toggle', id: OV.tornado, section: 'assists', label: 'Tornado tiles', help: 'Each tornado\'s tile.', default: true },
  { kind: 'toggle', id: ATTACK_TILES_OPTION, section: 'assists', label: 'Attack tiles', help: 'Left-click a tile under him to attack him.', default: true },
  { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: 'The prayer for each of his attacks in flight.', default: true },
];

export const hunllefEncounter: Encounter = {
  info: {
    id: 'hunllef',
    name: 'Corrupted Hunllef',
    subtitle: 'The Corrupted Gauntlet',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Corrupted_Hunllef',
    tags: ['Boss', 'Minigame', 'Available'],
    lobbyNpcId: NPC.ranged,
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'p2', label: 'Phase 2 (below 2/3)', kind: 'phase' },
      { id: 'p3', label: 'Phase 3 (below 1/3)', kind: 'phase' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: [NPC.melee, NPC.ranged, NPC.magic, NPC.tornado],
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: [...new Set(Object.values(SOUND).flatMap((l) => l.map(([id]) => id)))],
    locs: [LOC.warning, LOC.hit],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
