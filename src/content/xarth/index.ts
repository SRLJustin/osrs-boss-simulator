// Xarth, The Fractured Archive (docs/bosses/xarth.md). The content module's export: xarthEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import { STAGE_SEQ, CORPSE_PILES, FIRE_LOC, NPC, PILLARS, REGION, SEQ, SOUND, SPOT } from './data';
import { PHASE2_OPTION, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
const pouch = (ids: readonly number[]): ItemStack[] => ids.map((id) => ({ id, qty: 16000 }));

// Item ids (engine items table): divine ranging 23733, super restore 3024, Saradomin brew 6685, anglerfish 13441, divine
// rune pouch 27281; runes water 555, death 560, blood 565. W The Fractured Archive/Strategies (Xarth): ice spells,
// water spells or Undead Grasp bind the corpses, the blowpipe clears them, crush (the Abyssal bludgeon) hits him in phase 2.
// The Ice ancient sceptre 28262 freezes them 35 ticks (W Corpse). R: the recorder fought him with a Twisted bow in Masori.
const RANGING = 23733, RESTORE = 3024, BREW = 6685, ANGLER = 13441, SCEPTRE = 28262, POUCH = 27281;
const inv = (ids: readonly number[]): (ItemStack | null)[] => [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
const BARRAGE_RUNES = pouch([555, 560, 565]);

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[]): Loadout {
  return {
    name, equipment, inventory: inv(inventory), stats: ALL_99, unlocks: { deadeyeMysticVigour: false },
    quickPrayers: ['rigour', 'protect_from_magic'], styleIndex: 1, spellbook: 'ancient', runePouch: BARRAGE_RUNES,
  };
}

const PRESETS: readonly Loadout[] = [
  setup('Twisted bow + Ice ancient sceptre', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(20997), body: one(27238), legs: one(27241), hands: one(26235),
    feet: one(31097), ring: one(28310), ammo: { id: 11212, qty: 1000 },
  }, [SCEPTRE, 13263, RANGING, ...Array<number>(4).fill(RESTORE), ...Array<number>(5).fill(BREW), ...Array<number>(15).fill(ANGLER), POUCH]),
  setup('Budget (Armadyl crossbow, blowpipe)', {
    head: one(12931), cape: one(22109), amulet: one(19547), weapon: one(11785), body: one(11828), legs: one(11830), hands: one(7462),
    feet: one(13239), ring: one(28310), ammo: { id: 21944, qty: 500 },
  }, [12926, SCEPTRE, 13263, RANGING, ...Array<number>(4).fill(RESTORE), ...Array<number>(5).fill(BREW), ...Array<number>(14).fill(ANGLER), POUCH]),
];

const sounds = (): number[] => [
  SOUND.fireball, SOUND.ranged, ...SOUND.bind.map((x) => x[0]), ...SOUND.blast.map((x) => x[0]), SOUND.bindImpact, SOUND.explode,
  SOUND.bindSynth, SOUND.bound,
];

export const xarthEncounter: Encounter = {
  info: {
    id: 'xarth',
    name: 'Xarth',
    subtitle: 'The Fractured Archive',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Xarth',
    tags: ['Boss', 'Raid'],
    lobbyNpcId: NPC.boss,
    showcase: { seqs: [SEQ.magic, SEQ.ranged, SEQ.bind, SEQ.blast], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'toggle', id: PHASE2_OPTION, section: 'mechanics', label: 'Start at phase 2', help: 'The pillars are down, the floor burns and corpses walk to him.', default: false },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start the fight', kind: 'phase' },
      { id: 'phase2', label: 'Phase 2 (pillars down)', kind: 'phase' },
      { id: 'bind', label: 'Bind and blast now', kind: 'action' },
      { id: 'corpse', label: 'Raise a corpse now', kind: 'action' },
      { id: 'blast', label: 'Phase 2 blast next', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: sounds(),
    regions: [REGION],
    locs: [...new Set([FIRE_LOC, ...CORPSE_PILES.map((p) => p.loc), ...PILLARS.map((p) => p.loc)])],
  }),
  create: (ctx) => createFight(ctx),
};
