// The Barrows brothers, one brother per run in his crypt (docs/bosses/barrows.md). The content module's export:
// barrowsEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EncounterVariant, type EquipSlot, type ItemStack,
  type Loadout, type Prayer,
} from '../../shared';
import { BROTHER, BROTHERS, NPC, PLANE, REGION, SOUND, SPOT, allSeqs, type BrotherId } from './data';
import { BROTHER_OPTION, DRAIN_OPTION, EFFECTS_OPTION, KILLED_CHOICES, KILLED_OPTION, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): prayer potion 2434, super restore 3024, shark 385, super combat 12695, ranging 2444.
// Gear as the wiki's Barrows/Strategies suggests per style (wind or powered staff on the melee brothers and Karil,
// ranged or melee on Ahrim), from sets other encounters already list.
const PRAYER_POT = 2434, RESTORE = 3024, SHARK = 385;
function inv(boost: number): (ItemStack | null)[] {
  return [one(boost), ...Array(8).fill(one(PRAYER_POT)), ...Array(4).fill(one(RESTORE)), ...Array(15).fill(one(SHARK))].slice(0, INVENTORY_SIZE);
}
function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number, quickPrayers: Prayer[], styleIndex: number): Loadout {
  return { name, equipment, inventory: inv(boost), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}
const MAGIC = {
  head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(12899), body: one(21021), shield: one(27251),
  legs: one(21024), hands: one(19544), feet: one(13235), ring: one(28313),
};
const RANGED = {
  head: one(1169), cape: one(10499), amulet: one(1712), weapon: one(12926), body: one(2503), legs: one(2497), hands: one(2491),
  feet: one(6328), ring: one(11771),
};
const MELEE = {
  head: one(10828), cape: one(6570), amulet: one(6585), weapon: one(4151), body: one(10551), shield: one(12954), legs: one(4087),
  hands: one(7462), feet: one(11840), ring: one(11773),
};
const PROTECT: { readonly [B in BrotherId]: Prayer } = {
  Ahrim: 'protect_from_magic', Karil: 'protect_from_missiles', Dharok: 'protect_from_melee', Guthan: 'protect_from_melee', Torag: 'protect_from_melee', Verac: 'protect_from_melee',
};
const magic = (b: BrotherId) => setup('Magic (Trident of the swamp)', MAGIC, PRAYER_POT, ['augury', PROTECT[b]], 0);
const ranged = (b: BrotherId) => setup('Ranged (Toxic blowpipe)', RANGED, 2444, ['rigour', PROTECT[b]], 1);
const melee = (b: BrotherId) => setup('Melee (Abyssal whip)', MELEE, 12695, ['piety', PROTECT[b]], 0);

const PRESETS_OF: { readonly [B in BrotherId]: readonly Loadout[] } = {
  Ahrim: [ranged('Ahrim'), melee('Ahrim')],
  Dharok: [magic('Dharok'), ranged('Dharok')],
  Guthan: [magic('Guthan'), ranged('Guthan')],
  Karil: [magic('Karil'), melee('Karil')],
  Torag: [magic('Torag'), ranged('Torag')],
  Verac: [magic('Verac'), ranged('Verac')],
};

const HELP: { readonly [B in BrotherId]: string } = {
  Ahrim: 'Magic, every 6 ticks, up to 20; Confuse, Weaken and Curse; Blighted Aura lowers Strength.',
  Dharok: 'Melee, every 7 ticks; Wretched Strength: up to 29, more the lower his hitpoints (57 at 1).',
  Guthan: 'Melee, every 5 ticks, up to 24; Infestation heals him by the damage he deals.',
  Karil: 'Ranged, every 4 ticks, up to 20; Tainted Shot lowers Agility.',
  Torag: 'Melee, every 5 ticks, two hammer hits; Corruption drains run energy.',
  Verac: 'Melee, every 5 ticks, up to 23; Defiler hits through armour and prayer.',
};

const VARIANTS: readonly EncounterVariant[] = BROTHERS.map((b, i) => ({
  value: b, label: BROTHER[b].name, key: String(i + 1), subtitle: `Barrows - ${BROTHER[b].name}'s crypt`, help: HELP[b], presets: PRESETS_OF[b],
}));

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'toggle', id: EFFECTS_OPTION, section: 'mechanics', label: 'Set effects', help: "The brother's set effect: Dharok's damage, Guthan's heal, Verac's prayer bypass and the drains.", default: true },
  { kind: 'toggle', id: DRAIN_OPTION, section: 'mechanics', label: 'Crypt prayer drain', help: 'Every 18 seconds underground the faces drain your prayer.', default: true },
  { kind: 'choice', id: KILLED_OPTION, section: 'mechanics', label: 'Brothers killed', help: 'Brothers already killed this run: each adds one point to the crypt drain.', choices: KILLED_CHOICES, default: '0' },
];

export const barrowsEncounter: Encounter = {
  info: {
    id: 'barrows',
    name: 'Barrows Brothers',
    subtitle: 'Barrows crypts',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Barrows',
    // Unfinished: the stat, Agility and run energy drains need an engine call (docs/bosses/barrows.md 6).
    tags: ['Boss', 'Unfinished'],
    lobbyNpcId: NPC.Dharok,
    // Dharok's only attack seq and his block (the brothers' seqs are all of the human skeleton).
    showcase: { seqs: [BROTHER.Dharok.seq.attack, BROTHER.Dharok.seq.block] },
    options: OPTIONS,
    presets: BROTHERS.flatMap((b) => PRESETS_OF[b]),
    practice: [
      { id: 'start', label: 'Back to the sarcophagus', kind: 'phase' },
      { id: 'heal', label: 'Heal the brother', kind: 'action' },
      { id: 'lowHp', label: 'Brother to 10% hitpoints', kind: 'action' },
    ],
    variants: { optionId: BROTHER_OPTION, title: 'Choose a brother', list: VARIANTS },
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: allSeqs(),
    spotAnims: Object.values(SPOT),
    sounds: [...new Set(Object.values(SOUND))],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
