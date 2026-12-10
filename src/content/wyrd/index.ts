// The Wyrd (The Blood Moon Rises; docs/bosses/wyrd.md). The content module's export: wyrdEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { NPC, POOL_LOC, REGION, SCENERY_SEQ, SEQ, SOUND, SPOT } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (cache item table): manta ray 391 (R: the recorded food), super restore 3024, divine super combat 23685,
// divine ranging 23733, Saradomin brew 6685.
const MANTA = 391, RESTORE = 3024, COMBAT_POT = 23685, RANGING = 23733, BREW = 6685;

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number): Loadout {
  return {
    name, equipment, inventory: [...inventory.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE),
    stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex,
  };
}

// W: pray melee for the punches, overheads off for the screech; his ranged defence is +150, melee +30.
const PRESETS: readonly Loadout[] = [
  setup('Scythe of Vitur', {
    head: one(26382), cape: one(21295), amulet: one(29801), weapon: one(22325), body: one(26384), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, [COMBAT_POT, BREW, BREW, ...Array<number>(5).fill(RESTORE), ...Array<number>(20).fill(MANTA)], ['piety', 'protect_from_melee'], 1),
  // The recorded player's setup (R t27784: crystal armour, blisterwood stake, avernic defender, blood fury).
  setup('Blisterwood stake (recorded)', {
    head: one(23971), cape: one(21295), amulet: one(24780), weapon: { id: 33716, qty: 500 }, body: one(23975), shield: one(22322),
    legs: one(23979), hands: one(7462), feet: one(13239), ring: one(28307),
  }, [RANGING, BREW, BREW, ...Array<number>(5).fill(RESTORE), ...Array<number>(20).fill(MANTA)], ['rigour', 'protect_from_melee'], 1),
];

export const wyrdEncounter: Encounter = {
  info: {
    id: 'wyrd',
    name: 'Wyrd',
    subtitle: 'The Blood Moon Rises',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Wyrd',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.wyrd,
    showcase: { seqs: [SEQ.punchRight, SEQ.tantrum, SEQ.screech2, SEQ.slam] },
    options: SETUP_OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'bloody', label: 'Bloody screech (next time in reach)', kind: 'phase' },
      { id: 'screech', label: 'Screech now', kind: 'action' },
      { id: 'slams', label: 'Screech and slams now', kind: 'action' },
      { id: 'heal', label: 'Heal the Wyrd', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [...Object.values(SEQ), ...Object.values(SCENERY_SEQ)],
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    locs: [POOL_LOC],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
