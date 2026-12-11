// The Nightmare (docs/bosses/nightmare.md), the group boss fought solo. The content module's export: nightmareEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, FLOWER_LOC, FLOWER_SEQ, HUSK_BOLT, HUSK_SHOT, NPC, PARASITE_SHOT, PLANE, REGION, SEQ, SOUND, SPORE_LOC, SPORE_SEQ, SPOT, TOTEM_FLIGHT } from './data';
import { createFight, WAKE_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids: Sanguinesti staff 22323 and Tumeken's shadow 27275 for the totems (magic charges double), divine super combat
// 23685, Sanfew serum(4) 10925 for the parasites, prayer potion(4) 2434, Saradomin brew(4) 6685, anglerfish 13441. The
// wiki's solo advice (The Nightmare/Strategies, Equipment): Inquisitor's armour with the mace or the Scythe of Vitur, a
// Sanguinesti staff to heal off the totems.
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, staff: number, extra: number[]): Loadout {
  const inv: (ItemStack | null)[] = [one(staff), one(23685), ...extra.map(one), ...Array(4).fill(one(10925)), ...Array(8).fill(one(2434)), ...Array(4).fill(one(6685))];
  while (inv.length < INVENTORY_SIZE) inv.push(one(13441));
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers: ['piety' as Prayer], styleIndex: 1 };
}
const ARMOUR: { [K in EquipSlot]?: ItemStack } = {
  head: one(24419), cape: one(21295), amulet: one(29801), body: one(24420), shield: one(22322), legs: one(24421),
  hands: one(22981), feet: one(31097), ring: one(28307), ammo: one(22947),
};
const { shield: _defender, ...TWO_HANDED } = ARMOUR;

const PRESETS: readonly Loadout[] = [
  preset("Inquisitor's mace + Sanguinesti staff", { ...ARMOUR, weapon: one(24417) }, 22323, []),
  preset("Scythe of Vitur + Tumeken's shadow", { ...TWO_HANDED, weapon: one(22325) }, 27275, [24417]),
];

const flat = (o: object): number[] => Object.values(o).flatMap((v) => (typeof v === 'number' ? [v] : typeof v === 'object' && v !== null ? flat(v as object) : []));

export const nightmareEncounter: Encounter = {
  info: {
    id: 'nightmare',
    name: 'The Nightmare',
    subtitle: 'Sisterhood Sanctuary - solo',
    wikiUrl: 'https://oldschool.runescape.wiki/w/The_Nightmare',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.shield[0],
    showcase: { seqs: [SEQ.melee, SEQ.magic, SEQ.ranged, SEQ.claws], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'toggle', id: WAKE_OPTION, section: 'mechanics', label: 'Wake-up countdown', help: 'She sleeps through the 30 second countdown, as when you disturb her. Off: she wakes at once.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'phase1', label: 'Phase 1 (husks, flowers)', kind: 'phase' },
      { id: 'phase2', label: 'Phase 2 (parasites, curse)', kind: 'phase' },
      { id: 'phase3', label: 'Phase 3 (spores, surge)', kind: 'phase' },
    ],
  },
  regions: () => [REGION],
  // The dream's floor is shape-10 locs on plane 2 under the plane 3 the fight stands on; the client draws every plane up to the player's.
  planes: () => [0, 1, 2, PLANE],
  assets: () => ({
    npcs: flat(NPC),
    seqs: [...new Set([...flat(SEQ), ...flat(FLOWER_SEQ), ...flat(SPORE_SEQ)])],
    spotAnims: [...new Set([...flat(SPOT), HUSK_BOLT.spot, HUSK_SHOT.magic.spot, HUSK_SHOT.magic.impact, HUSK_SHOT.ranged.spot,...Object.values(PARASITE_SHOT).flatMap((p) => [p.spot, ...('impact' in p ? [p.impact] : [])]), TOTEM_FLIGHT.spot, TOTEM_FLIGHT.impact])],
    sounds: flat(SOUND),
    locs: [...flat(FLOWER_LOC), ...flat(SPORE_LOC)],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
