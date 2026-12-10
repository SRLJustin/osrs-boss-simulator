// Phosani's Nightmare (docs/bosses/phosani.md). The content module's export: phosaniEncounter.

import { INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { NPC, PLANE, REGION, SEQ, SOUND, SPOT, FLOWER_LOC, FLOWER_SEQ, SPORE_LOC, SPORE_SEQ } from './data';
import { createFight, OV, WAKE_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids: Tumeken's shadow 27275, Voidwaker 27690, divine super combat 23685, Sanfew serum(4) 10925, prayer potion(4) 2434,
// anglerfish 13441. The wiki's melee table (Phosani's Nightmare/Strategies, "Equipment"): Inquisitor's set with the mace or
// the Scythe of Vitur; a magic weapon charges the totems (magic counts double), the Voidwaker is her desperation special,
// a Sanfew serum weakens a parasite.
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, extra: number[]): Loadout {
  const inv: (ItemStack | null)[] = [one(27275), one(27690), one(23685), ...extra.map(one), ...Array(4).fill(one(10925)), ...Array(8).fill(one(2434))];
  while (inv.length < INVENTORY_SIZE) inv.push(one(13441));
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers: ['piety' as Prayer], styleIndex: 1 };
}
const ARMOUR: { [K in EquipSlot]?: ItemStack } = {
  head: one(24419), cape: one(21295), amulet: one(29801), body: one(24420), shield: one(22322), legs: one(24421),
  hands: one(22981), feet: one(31097), ring: one(28307), ammo: one(22947),
};
const { shield: _defender, ...WITHOUT_SHIELD } = ARMOUR;

const PRESETS: readonly Loadout[] = [
  preset("Inquisitor's mace", { ...ARMOUR, weapon: one(24417) }, []),
  preset('Scythe of Vitur', { ...WITHOUT_SHIELD, weapon: one(22325) }, [24417]),
];

const ov = (id: string, label: string, help: string) => ({ kind: 'toggle', id, section: 'assists', label, help, default: true }) as const;
const flat = (o: object): number[] => Object.values(o).flatMap((v) => (typeof v === 'number' ? [v] : Array.isArray(v) ? v.flatMap((x) => (typeof x === 'number' ? [x] : flat(x as object))) : flat(v as object)));

export const phosaniEncounter: Encounter = {
  info: {
    id: 'phosani',
    name: "Phosani's Nightmare",
    subtitle: 'Sisterhood Sanctuary - solo dream',
    wikiUrl: "https://oldschool.runescape.wiki/w/Phosani's_Nightmare",
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.forms[0]!.form,
    options: [
      ...SETUP_OPTIONS,
      { kind: 'toggle', id: WAKE_OPTION, section: 'mechanics', label: 'Wake-up countdown', help: 'She sleeps for the first 27 ticks, as when you arrive in her dream. Off: she wakes at once.', default: true },
      { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: 'The protection prayer for her next attack, counted to its hit; shuffled while she has cursed you.', default: true },
      ov(OV.claws, 'Grasping claws', 'The portals of each set, counted to the claws.'),
      ov(OV.spores, 'Spores', 'The tiles around each spore: stay out of them.'),
      ov(OV.flowers, 'Safe flowers', 'The white flower lines of the safe quadrant.'),
      ov(OV.ticks, 'Attack ticks', 'Ticks to her next turn, at her feet.'),
    ],
    presets: PRESETS,
    practice: [
      { id: 'phase1', label: 'Phase 1', kind: 'phase' },
      { id: 'phase2', label: 'Phase 2', kind: 'phase' },
      { id: 'phase3', label: 'Phase 3', kind: 'phase' },
      { id: 'desperation', label: 'Desperation', kind: 'phase' },
    ],
  },
  regions: () => [REGION],
  // The dream's floor is shape-10 locs on plane 2 (its plane 3 overlay is the hidden colour), and the swamp round it
  // is plane 0; the client draws every plane up to the player's.
  planes: () => [0, 1, 2, PLANE],
  assets: () => ({
    npcs: flat(NPC),
    seqs: [...new Set([...flat(SEQ), ...flat(FLOWER_SEQ), ...flat(SPORE_SEQ)])],
    spotAnims: flat(SPOT),
    sounds: flat(SOUND),
    locs: [...flat(FLOWER_LOC), ...flat(SPORE_LOC)],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
