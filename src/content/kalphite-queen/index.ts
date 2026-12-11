// The Kalphite Queen, Kalphite Lair (docs/bosses/kalphite-queen.md). The content module's export: kalphiteQueenEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, AIR_SEQ, CRAWL_SEQ, LEGS, NPC, PLANE, REGION, SOUND, SPOT, START_MODES } from './data';
import { createFight, START_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (engine items table / cache index): anglerfish 13441, Saradomin brew 6685, super restore 3024, cooked karambwan 3144,
// super combat 12695, bastion 22461, ring of suffering (ri) 20657. Gear: the wiki
// Kalphite_Queen/Strategies tables (15429017), a top pick per slot that the item tables carry; Protect from Magic
// is the prayer the wiki advises for both forms.
const BREW = 6685, RESTORE = 3024, ANGLER = 13441, KARAMBWAN = 3144, SUPER_COMBAT = 12695, BASTION = 22461;

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number, magic: Pick<Loadout, 'runePouch' | 'spellbook' | 'autocast'>): Loadout {
  return { name, equipment, inventory: inv(inventory), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex, ...magic };
}

const PRESETS: readonly Loadout[] = [
  setup('Ranged (Twisted bow)', {
    head: one(27235), cape: one(22109), amulet: one(19547), weapon: one(20997), body: one(27238), legs: one(27241), hands: one(26235),
    feet: one(31097), ring: one(20657), ammo: one(11212),
  }, [
    BASTION, BASTION, ...Array<number>(6).fill(BREW), ...Array<number>(8).fill(RESTORE), ...Array<number>(8).fill(ANGLER), ...Array<number>(4).fill(KARAMBWAN),
  ], ['rigour', 'protect_from_magic'], 1, {}),
  setup('Melee (Scythe of Vitur)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22325), body: one(26384), legs: one(26386), hands: one(22981),
    feet: one(31097), ring: one(20657),
  }, [
    SUPER_COMBAT, SUPER_COMBAT, SUPER_COMBAT, ...Array<number>(8).fill(RESTORE), ...Array<number>(8).fill(BREW), ...Array<number>(9).fill(ANGLER),
  ], ['piety', 'protect_from_magic'], 2, {}),
  setup("Magic (Tumeken's shadow)", {
    head: one(21018), cape: one(21795), amulet: one(12002), weapon: one(27275), body: one(21021), legs: one(21024), hands: one(31106),
    feet: one(31097), ring: one(28313), ammo: one(20232),
  }, [
    ...Array<number>(4).fill(BREW), ...Array<number>(10).fill(RESTORE), ...Array<number>(14).fill(ANGLER),
  ], ['augury', 'protect_from_magic'], 0, {}),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'choice', id: START_OPTION, section: 'mechanics', label: 'Start', help: 'Rope: where the lair rope lands. In range: ten tiles east of her, where rangers stand.', choices: START_MODES, default: 'Rope' },
];

export const kalphiteQueenEncounter: Encounter = {
  info: {
    id: 'kalphite-queen',
    name: 'Kalphite Queen',
    subtitle: 'Kalphite Lair',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Kalphite_Queen',
    tags: ['Boss'],
    lobbyNpcId: NPC.crawling,
    showcase: { seqs: [CRAWL_SEQ.melee, CRAWL_SEQ.ranged, CRAWL_SEQ.magic], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'airborne', label: 'Airborne form', kind: 'phase' },
      { id: 'heal', label: 'Heal the Kalphite Queen', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: [NPC.crawling, NPC.airborne],
    seqs: [...new Set([...Object.values(CRAWL_SEQ), ...Object.values(AIR_SEQ), LEGS.seq])],
    spotAnims: Object.values(SPOT),
    sounds: [...new Set(Object.values(SOUND))],
    locs: [LEGS.id],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
