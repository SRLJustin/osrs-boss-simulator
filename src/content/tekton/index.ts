// Tekton, Chambers of Xeric, solo (docs/bosses/tekton.md). The content module's export: tektonEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, ATTACK_SEQ, FORM_SEQ, LOBBY_NPC, LOC, MODES, NPC, PLANE, REGION, SEQ, SMASH, SPARK, SPOT } from './data';
import { createFight, MODE_OPTION, SPARKS_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (engine items table): dragon warhammer 13576 (the opening Defence drain), divine super combat 23685, Saradomin
// brew 6685, super restore 3024, anglerfish 13441. He is immune to ranged and takes a fifth of magic damage, so every
// setup is melee; crush is his weakest defence [W].
const DWH = 13576, DIVINE_SCB = 23685, BREW = 6685, RESTORE = 3024, ANGLER = 13441;

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, spec: number[], styleIndex: number): Loadout {
  const ids = [...spec, DIVINE_SCB, DIVINE_SCB, ...Array<number>(8).fill(BREW), ...Array<number>(6).fill(RESTORE)];
  const inventory: (ItemStack | null)[] = [...ids, ...Array<number>(INVENTORY_SIZE).fill(ANGLER)].slice(0, INVENTORY_SIZE).map(one);
  // Protect from Melee does nothing against his swings (data.ts PRAYER_BLOCKS).
  const quickPrayers: Prayer[] = ['piety'];
  return { name, equipment, inventory, stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  setup("Inquisitor's mace (crush)", {
    head: one(24419), cape: one(21295), amulet: one(19553), weapon: one(24417), body: one(24420), shield: one(22322), legs: one(24421),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, [DWH], 1),
  setup('Scythe of Vitur (jab)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22325), body: one(26384), legs: one(26386), hands: one(22981),
    feet: one(13239), ring: one(28307),
  }, [DWH], 2),
  setup('Elder maul (Bandos)', {
    head: one(24419), cape: one(6570), amulet: one(19553), weapon: one(21003), body: one(11832), legs: one(11834), hands: one(7462),
    feet: one(11840), ring: one(11773),
  }, [], 1),
];

const seqsOf = (o: object): number[] => Object.values(o).flatMap((v) => (typeof v === 'number' ? [v] : seqsOf(v as object)));

export const tektonEncounter: Encounter = {
  info: {
    id: 'tekton',
    name: 'Tekton',
    subtitle: 'Chambers of Xeric - Solo',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Tekton',
    tags: ['Boss', 'Raid'],
    lobbyNpcId: LOBBY_NPC,
    showcase: { seqs: [ATTACK_SEQ.crush.normal, ATTACK_SEQ.slash.normal, ATTACK_SEQ.stab.normal], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: MODE_OPTION, section: 'preparation', label: 'Mode', help: 'Challenge Mode: 450 hitpoints, higher levels and max hits; the timings are the same.', choices: MODES, default: 'Normal' },
      { kind: 'toggle', id: SPARKS_OPTION, section: 'mechanics', label: 'Sparks', help: 'Two sparks at your tile every 4 ticks while he hammers at the anvil (3x3, 10-20).', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'wake', label: 'Wake Tekton', kind: 'action' },
      { id: 'anvil', label: 'Send Tekton to the anvil', kind: 'action' },
      { id: 'heal', label: 'Heal Tekton', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [...new Set([...seqsOf(FORM_SEQ), ...seqsOf(ATTACK_SEQ), SEQ.wake, SEQ.toAnvil, SEQ.ready, SEQ.readyEnraged, SEQ.rise, SEQ.defend, SEQ.defendEnraged, SEQ.death, SMASH.seq])],
    spotAnims: Object.values(SPOT),
    sounds: [SPARK.launchSound, SPARK.blastSound, SMASH.sound, SMASH.sound2],
    locs: [LOC.fire, LOC.crystal, LOC.book],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
