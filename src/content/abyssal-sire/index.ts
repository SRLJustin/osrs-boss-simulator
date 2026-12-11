// The Abyssal Sire, Abyssal Nexus (docs/bosses/abyssal-sire.md). The content module's export: abyssalSireEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, MINION_SEQ, NPC, PLANE, REGION, SIRE_SEQ, SIRE_STAND, SOUND, SPOT, TENTACLE_SEQ, TENTACLE_STAND } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (engine items table): ice ancient sceptre 28262 (Shadow Barrage for phase 1), divine rune pouch 27281 with death 560,
// blood 565, soul 566, air 556; divine super combat 23685, Saradomin brew 6685, super restore 3024, anglerfish 13441.
// The wiki Abyssal_Sire/Strategies plan: wake it with magic, stun it with Shadow Barrage, a demonbane weapon or a scythe
// for the systems and phases 2 and 3.
const SCEPTRE = 28262, POUCH = 27281, COMBAT = 23685, BREW = 6685, RESTORE = 3024, ANGLER = 13441;
const RUNES: ItemStack[] = [560, 565, 566, 556].map((id) => ({ id, qty: 16000 }));

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

const MELEE_ARMOUR: { [K in EquipSlot]?: ItemStack } = {
  head: one(26382), cape: one(21295), amulet: one(19553), body: one(26384), legs: one(26386), hands: one(22981), feet: one(13239), ring: one(28307),
};
const SUPPLIES = [SCEPTRE, POUCH, COMBAT, BREW, BREW, BREW, BREW, RESTORE, RESTORE, RESTORE, RESTORE, RESTORE, RESTORE, ...Array<number>(15).fill(ANGLER)];

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, quickPrayers: Prayer[]): Loadout {
  return {
    name, equipment, inventory: inv(SUPPLIES), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex: 0,
    runePouch: RUNES, spellbook: 'ancient',
  };
}

const PRESETS: readonly Loadout[] = [
  setup('Emberlight and Shadow Barrage', { ...MELEE_ARMOUR, weapon: one(29589), shield: one(22322) }, ['piety', 'protect_from_melee']),
  setup('Scythe and Shadow Barrage', { ...MELEE_ARMOUR, weapon: one(22325) }, ['piety', 'protect_from_melee']),
];

export const abyssalSireEncounter: Encounter = {
  info: {
    id: 'abyssal-sire',
    name: 'Abyssal Sire',
    subtitle: 'Abyssal Nexus',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Abyssal_Sire',
    tags: ['Boss', 'Slayer', 'Available'],
    lobbyNpcId: NPC.wandering,
    showcase: { seqs: [SIRE_SEQ.jab, SIRE_SEQ.flick, SIRE_SEQ.doubleFlick], ...STAGE_SEQ },
    options: [...SETUP_OPTIONS],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'p2', label: 'Phase 2: the Sire off its throne', kind: 'phase' },
      { id: 'p3', label: 'Phase 3: the walk to the centre', kind: 'phase' },
      { id: 'explode', label: 'Explosion (in phase 3)', kind: 'action' },
      { id: 'stun', label: 'Disorient the Sire', kind: 'action' },
      { id: 'pool', label: 'Miasma pool under me', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [...Object.values(SIRE_SEQ), ...Object.values(SIRE_STAND), ...Object.values(TENTACLE_SEQ), ...Object.values(TENTACLE_STAND), ...Object.values(MINION_SEQ)],
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
