// Vespula, Chambers of Xeric, solo normal mode (docs/bosses/vespula.md). The content module's export: vespulaEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, BLOSSOM, LOC, NPC, REGION, PLANE, SEQ, SOUND, SPOT } from './data';
import { MODES, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids: brew 6685, super restore 3024, sanfew serum 10925, anglerfish 13441, divine ranging 23733.
// The portal sits 7 tiles past the floor (wiki strategy: range 7+, magic or a long-range bow). Four slots stay free
// for medivaemia blossoms picked from the roots.
const SUPPLIES = [23733, ...Array(7).fill(6685), ...Array(7).fill(3024), 10925, 10925, ...Array(7).fill(13441)];
const FREE_SLOTS = 4;
const RANGED = { head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(20997), body: one(27238), legs: one(27241), hands: one(26235), feet: one(13237), ring: one(28310), ammo: { id: 11212, qty: 500 } };
const MAGIC = { head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(22323), body: one(21021), shield: one(27251), legs: one(21024), hands: one(19544), feet: one(13235), ring: one(28313) };

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv: (ItemStack | null)[] = SUPPLIES.slice(0, INVENTORY_SIZE - FREE_SLOTS).map(one);
  while (inv.length < INVENTORY_SIZE) inv.push(null);
  return { name, equipment, inventory: inv, stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  setup('Twisted bow', RANGED, ['rigour', 'protect_from_missiles'], 1),
  setup('Sanguinesti staff', MAGIC, ['augury', 'protect_from_missiles'], 0),
];

const mech = (id: string, label: string, help: string) => ({ kind: 'toggle', id, section: 'mechanics', label, help, default: true }) as const;

const seqsOf = (o: object): number[] => Object.values(o).flatMap((v) => (typeof v === 'number' ? [v] : seqsOf(v as object)));

export const vespulaEncounter: Encounter = {
  info: {
    id: 'vespula',
    name: 'Vespula',
    subtitle: 'Chambers of Xeric - Solo',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Vespula',
    tags: ['Boss', 'Raid', 'Available'],
    lobbyNpcId: NPC.flying,
    showcase: { seqs: [SEQ.sting, SEQ.rangedFlying, SEQ.defendFlying], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: 'mode', section: 'preparation', label: 'Mode', help: 'Normal, or Challenge Mode: stronger Vespula, portal and soldiers, slower grub drain.', choices: MODES, default: 'Normal' },
      mech('grubStings', 'Grub stings', 'Vespula stings the lux grubs while she flies; a stung grub hatches a soldier unless fed.'),
      mech('enrage', 'Enrage', 'Attacking the portal while she flies enrages her: stings beside her, stomps under her.'),
      mech('portalDrain', 'Portal drain', 'The portal drains 3 prayer every 2 ticks within 7 tiles while attacked.'),
      mech('poison', 'Poison', 'Her ranged and the soldiers poison you.'),
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start', kind: 'phase' },
      { id: 'land', label: 'Vespula lands', kind: 'action' },
      { id: 'enrage', label: 'Vespula enrages', kind: 'action' },
      { id: 'stingGrub', label: 'Sting a grub', kind: 'action' },
      { id: 'hatch', label: 'Hatch a soldier', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: seqsOf(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
    locs: Object.values(LOC),
    objs: [BLOSSOM],
  }),
  create: (ctx) => createFight(ctx),
};
