// Archive Guardian, The Fractured Archive's first boss (docs/bosses/archive-guardian.md). The content module's
// export: archiveGuardianEncounter.

import { ATTACK_TILES_OPTION, INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import { MUSHROOM_LOC, MUSHROOM_SEQ, NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): super restore 3024, Saradomin brew 6685, anglerfish 13441, divine ranging 23733,
// divine super combat 23685, Obligator 34715, Torva full helm 26382 / platebody 26384 / platelegs 26386, Tonalztics 28922,
// infernal cape 21295, Ultor ring 28307, amulet of rancour 29801. W The Fractured Archive/Strategies: Ascension
// crossbows (then Armadyl crossbow) while it flies, the Obligator once it is grounded; a Serpentine helm
// against the mushrooms' poison.
const MELEE_SWITCH: (ItemStack | null)[] = [one(34715), one(26384), one(26386), one(29801), one(21295), one(28307)];

function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inv: (ItemStack | null)[], quick = ['protect_from_missiles', 'rigour'] as const): Loadout {
  return {
    name, equipment, inventory: [...inv, ...Array(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false },
    quickPrayers: [...quick], styleIndex: 1,
  };
}

const PRESETS: readonly Loadout[] = [
  preset('Ascension crossbows + Obligator', {
    head: one(12931), cape: one(28951), amulet: one(33639), weapon: one(34681), body: one(27238), legs: one(27241), hands: one(26235),
    feet: one(31097), ring: one(28310), ammo: { id: 34696, qty: 500 },
  }, [
    ...MELEE_SWITCH, one(28922), one(23733), one(23685), ...Array(4).fill(one(3024)), ...Array(3).fill(one(6685)), ...Array(10).fill(one(13441)),
  ]),
  preset('Budget (Armadyl crossbow, Abyssal bludgeon)', {
    head: one(12931), cape: one(22109), amulet: one(19547), weapon: one(11785), body: one(11828), legs: one(11830), hands: one(7462),
    feet: one(31097), ring: one(28310), ammo: { id: 21944, qty: 500 },
  }, [
    one(13263), one(2444), one(12695), ...Array(4).fill(one(3024)), ...Array(4).fill(one(6685)), ...Array(16).fill(one(13441)),
  ]),
];

export const archiveGuardianEncounter: Encounter = {
  info: {
    id: 'archive-guardian',
    name: 'Archive Guardian',
    subtitle: 'The Fractured Archive - first boss',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Archive_Guardian',
    tags: ['Boss', 'Raid'],
    lobbyNpcId: NPC.flying,
    options: [
      ...SETUP_OPTIONS,
      { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: 'Protect from Missiles for the rocks, Melee for the slam, landing and vines, Magic for the beam.', default: true },
      { kind: 'toggle', id: ATTACK_TILES_OPTION, section: 'assists', label: 'Attack tiles', help: 'Left-click a tile under it to attack it.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start the fight', kind: 'phase' },
      { id: 'ground', label: 'Break the shield now', kind: 'phase' },
      { id: 'enrage', label: 'Enrage (hp 32%)', kind: 'phase' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [...Object.values(SEQ), ...Object.values(MUSHROOM_SEQ)],
    spotAnims: Object.values(SPOT),
    sounds: [SOUND.burst[0], SOUND.vine[0]],
    regions: [REGION],
    locs: Object.values(MUSHROOM_LOC),
  }),
  create: (ctx) => createFight(ctx),
};
