// Sarachnis, Forthos Dungeon (docs/bosses/sarachnis.md). The content module's export: sarachnisEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, BOLT_GFX, NPC, REGION, SEQ, SOUND, SPOT, START_MODES, WEB_LOC } from './data';
import { createFight, SPAWNS_OPTION, START_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): scythe 22325, Inquisitor's mace 24417, abyssal bludgeon 13263, dragon claws 13652,
// Inquisitor's helm / hauberk / plateskirt 24419-24421, Masori (f) body 27238 and chaps 27241, Helm of Neitiznot 10828,
// Bandos chestplate 11832 and tassets 11834, Amulet of rancour 29801, Amulet of torture 19553, Infernal cape 21295,
// Fire cape 6570, Ferocious gloves 22981, Barrows gloves 7462, Aranea boots 29806, Dragon boots 11840, Ultor ring 28307,
// Berserker ring (i) 11773, Avernic defender 22322; divine super combat 23685, prayer potion 2434, anglerfish 13441,
// cooked karambwan 3144. Setups after the wiki's Sarachnis/Strategies (oldid 15394183) high and low level melee tables;
// teleports and the web-cutting weapon are food here.
const DIVINE_COMBAT = 23685, PRAYER = 2434, ANGLER = 13441, KARAMBWAN = 3144, CLAWS = 13652;

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv = [...inventory.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
  return { name, equipment, inventory: inv, stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  setup('Max (Scythe)', {
    head: one(24419), cape: one(21295), amulet: one(29801), weapon: one(22325), body: one(27238), legs: one(27241), hands: one(22981),
    feet: one(29806), ring: one(28307),
  }, [CLAWS, DIVINE_COMBAT, PRAYER, PRAYER, PRAYER, PRAYER, ...Array<number>(22).fill(ANGLER)], ['piety', 'protect_from_melee'], 1),
  setup("Inquisitor's mace", {
    head: one(24419), cape: one(21295), amulet: one(29801), weapon: one(24417), body: one(24420), shield: one(22322), legs: one(24421),
    hands: one(22981), feet: one(29806), ring: one(28307),
  }, [CLAWS, DIVINE_COMBAT, PRAYER, PRAYER, PRAYER, PRAYER, ...Array<number>(22).fill(ANGLER)], ['piety', 'protect_from_melee'], 1),
  setup('Mid level (Bludgeon, no boots)', {
    head: one(10828), cape: one(6570), amulet: one(19553), weapon: one(13263), body: one(11832), legs: one(11834), hands: one(7462),
    feet: one(11840), ring: one(11773),
  }, [DIVINE_COMBAT, PRAYER, PRAYER, PRAYER, PRAYER, PRAYER, ...Array<number>(22).fill(KARAMBWAN)], ['piety', 'protect_from_melee'], 0),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'choice', id: START_OPTION, section: 'mechanics', label: 'Start', help: 'Entrance: just inside the web. Beside her: on her south side, in melee range.', choices: START_MODES, default: 'Entrance' },
  { kind: 'toggle', id: SPAWNS_OPTION, section: 'mechanics', label: 'Spawns', help: 'A melee and a magic Spawn of Sarachnis at 66% and 33% of her health.', default: true },
];

export const sarachnisEncounter: Encounter = {
  info: {
    id: 'sarachnis',
    name: 'Sarachnis',
    subtitle: 'Forthos Dungeon',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Sarachnis',
    tags: ['Boss', 'Slayer'],
    lobbyNpcId: NPC.sarachnis,
    showcase: { seqs: [SEQ.melee, SEQ.ranged], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'heal', label: 'Heal Sarachnis', kind: 'action' },
      { id: 'web', label: 'Sticky web next', kind: 'action' },
      { id: 'spawns', label: 'Summon her spawns', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [NPC.sarachnis, NPC.meleeSpawn, NPC.mageSpawn],
    seqs: Object.values(SEQ),
    spotAnims: [...Object.values(SPOT), BOLT_GFX.impact, BOLT_GFX.splash],
    sounds: Object.values(SOUND),
    locs: [WEB_LOC.id],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
