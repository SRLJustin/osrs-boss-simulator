// Crystalline Hunllef, the boss of the Gauntlet (docs/bosses/crystalline-hunllef.md). The content module's export:
// crystallineHunllefEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type ItemStack, type Loadout,
} from '../../shared';
import { STAGE_SEQ, ARMOUR, AREA_SOUND, IMPACT_SOUND, LOC, NPC, PLANE, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight, PROTECTION_CHOICES, PROTECTION_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
// Gauntlet levels are the player's own: 99s here.
const STATS = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids [CACHE names]: crystal helm / body / legs 23886.. / 23889.. / 23892.. (basic, attuned, perfected), halberd
// 23895.., staff 23898.., bow 23901.., Egniol potion (3) 23884, paddlefish 23874, crystal paddlefish 25960.
const EGNIOL = 23884, PADDLEFISH = 23874, CRYSTAL_PADDLEFISH = 25960;

/** One setup: a tier's armour (null = none), bow and staff at that tier, the bow in hand, the rest in the pack. */
function setup(name: string, armour: (typeof ARMOUR)[number] | null, tier: number): Loadout {
  const offset = tier - 1;
  const halberd = 23895 + offset, staff = 23898 + offset, bow = 23901 + offset;
  const inventory: (ItemStack | null)[] = [
    one(staff), one(halberd), one(EGNIOL), one(EGNIOL), one(EGNIOL),
    ...Array.from({ length: 13 }, () => one(PADDLEFISH)), ...Array.from({ length: 10 }, () => one(CRYSTAL_PADDLEFISH)),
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
];

export const crystallineHunllefEncounter: Encounter = {
  info: {
    id: 'crystalline-hunllef',
    name: 'Crystalline Hunllef',
    subtitle: 'The Gauntlet',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Crystalline_Hunllef',
    tags: ['Boss', 'Minigame', 'Available'],
    lobbyNpcId: NPC.ranged,
    showcase: { seqs: [SEQ.attack, SEQ.special, SEQ.toMagic], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'p2', label: 'Phase 2 (below 2/3)', kind: 'phase' },
      { id: 'p3', label: 'Phase 3 (below 1/3)', kind: 'phase' },
      { id: 'tornadoes', label: 'Tornadoes next attack', kind: 'action' },
      { id: 'disable', label: 'Prayer disable next magic attack', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: [NPC.melee, NPC.ranged, NPC.magic, NPC.tornado],
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: [...new Set([
      ...Object.values(SOUND).flatMap((l) => l.map(([id]) => id)), ...Object.values(IMPACT_SOUND), AREA_SOUND.floor, ...Object.values(AREA_SOUND.protect),
    ])],
    locs: [LOC.warning, LOC.hit],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
