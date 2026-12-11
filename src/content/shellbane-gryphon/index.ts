// The Shellbane Gryphon, the Great Conch cave (docs/bosses/shellbane-gryphon.md). The content module's export:
// shellbaneGryphonEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import { STAGE_SEQ, NPC_ID, REGION, SEQ, SOUND, SPOT, STUN_SPOT, WHIRL_LOCS, WHIRL_SEQS } from './data';
import { createFight, HEAVY_OPTION, SHIELD_OPTION, SPECIALS_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (engine items table): anglerfish 13441, super restore 3024, divine super combat 23685, super combat 12695,
// dragon claws 13652. The wiki Strategies melee setups, first item per slot that has a row; the cape slot is left
// empty for the tortugan shield (worn there, no item row yet - the Tortugan shield option stands in for it).
const ANGLER = 13441, RESTORE = 3024, DIVINE_COMBAT = 23685, SUPER_COMBAT = 12695, CLAWS = 13652;

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[]): Loadout {
  return { name, equipment, inventory: inv(inventory), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers: ['piety', 'protect_from_melee'] };
}

const PRESETS: readonly Loadout[] = [
  setup('Melee (Scythe of Vitur)', {
    head: one(26382), amulet: one(29801), weapon: one(22325), body: one(26384), legs: one(26386), hands: one(22981),
    feet: one(31097), ring: one(28307),
  }, [CLAWS, DIVINE_COMBAT, DIVINE_COMBAT, ...Array<number>(6).fill(RESTORE), ...Array<number>(19).fill(ANGLER)]),
  setup('Melee (Abyssal whip)', {
    head: one(26382), amulet: one(19553), weapon: one(4151), body: one(11832), shield: one(22322), legs: one(11834), hands: one(7462),
    feet: one(13239), ring: one(11773),
  }, [CLAWS, SUPER_COMBAT, SUPER_COMBAT, ...Array<number>(6).fill(RESTORE), ...Array<number>(19).fill(ANGLER)]),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'toggle', id: SHIELD_OPTION, section: 'preparation', label: 'Tortugan shield', help: 'You wear a tortugan shield: Protect from Melee stops his melee fully.', default: true },
  { kind: 'toggle', id: HEAVY_OPTION, section: 'preparation', label: 'Worn gear 40 kg+', help: 'Heavy enough to resist the knockback: it stuns him instead, and he rarely uses it.', default: true },
  { kind: 'toggle', id: SPECIALS_OPTION, section: 'mechanics', label: 'Special attacks', help: 'Whirlwinds, corrosive spit and the knockback.', default: true },
];

export const shellbaneGryphonEncounter: Encounter = {
  info: {
    id: 'shellbane-gryphon',
    name: 'Shellbane Gryphon',
    subtitle: 'Great Conch cave',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Shellbane_gryphon',
    tags: ['Boss', 'Slayer', 'Available'],
    lobbyNpcId: NPC_ID,
    showcase: { seqs: [SEQ.melee, SEQ.ranged, SEQ.spit, SEQ.whirlwind], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'whirlwind', label: 'Whirlwinds next', kind: 'action' },
      { id: 'spit', label: 'Corrosive spit next', kind: 'action' },
      { id: 'knockback', label: 'Knockback next', kind: 'action' },
      { id: 'ranged', label: 'Ranged attack next', kind: 'action' },
      { id: 'heal', label: 'Heal the gryphon', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [NPC_ID],
    seqs: [...Object.values(SEQ), ...WHIRL_SEQS],
    spotAnims: [...Object.values(SPOT), STUN_SPOT.id],
    locs: WHIRL_LOCS,
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
