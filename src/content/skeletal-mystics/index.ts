// Skeletal Mystics, a Chambers of Xeric combat room, solo (docs/bosses/skeletal-mystics.md). The content module's
// export: skeletalMysticsEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, LOC, NPC, PLANE, REGION, SEQ, SOUND, SPOT } from './data';
import { CM_OPTION, COUNT_CHOICES, COUNT_OPTION, CURSE_OPTION, MELEE_OPTION, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids: brew 6685, super restore 3024, divine ranging 23733, anglerfish 13441, salve amulet(ei) 12018. The wiki
// Strategies section: kill them with ranged (or Tumeken's shadow) wearing a salve amulet(ei), Protect from Magic up.
const SUPPLIES = [23733, ...Array(8).fill(6685), ...Array(6).fill(3024), ...Array(13).fill(13441)];
const RANGED = { head: one(27235), cape: one(28951), amulet: one(12018), weapon: one(20997), body: one(27238), legs: one(27241), hands: one(26235), feet: one(13237), ring: one(28310), ammo: { id: 11212, qty: 500 } };
const SHADOW = { head: one(21018), cape: one(21791), amulet: one(12018), weapon: one(27275), body: one(21021), legs: one(21024), hands: one(19544), feet: one(13235), ring: one(28313) };

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, quickPrayers: Prayer[], styleIndex: number): Loadout {
  return { name, equipment, inventory: SUPPLIES.slice(0, INVENTORY_SIZE).map(one), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  setup('Twisted bow (ranged)', RANGED, ['rigour', 'protect_from_magic'], 1),
  setup("Tumeken's shadow (magic)", SHADOW, ['augury', 'protect_from_magic'], 0),
];

const mech = (id: string, label: string, help: string) => ({ kind: 'toggle', id, section: 'mechanics', label, help, default: true }) as const;

export const skeletalMysticsEncounter: Encounter = {
  info: {
    id: 'skeletal-mystics',
    name: 'Skeletal Mystics',
    subtitle: 'Chambers of Xeric - Solo',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Skeletal_Mystic',
    tags: ['Raid', 'Available'],
    lobbyNpcId: NPC.a,
    showcase: { seqs: [SEQ.cast, SEQ.melee], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'toggle', id: CM_OPTION, section: 'preparation', label: 'Challenge Mode', help: 'Challenge Mode stats: 240 hitpoints and higher levels.', default: false },
      { kind: 'choice', id: COUNT_OPTION, section: 'preparation', label: 'Mystics', help: 'How many stand in the room; a solo raid has 3.', choices: COUNT_CHOICES, default: '3' },
      mech('attacks', 'Attacks', 'The mystics attack you.'),
      mech(CURSE_OPTION, 'Vulnerability', 'About one cast in three is Vulnerability: it hits in normal mode, drains 7 Defence in Challenge Mode.'),
      mech(MELEE_OPTION, 'Melee', 'A mystic that can reach you walks in and punches while you pray Protect from Magic.'),
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the entrance', kind: 'phase' },
      { id: 'curse', label: 'Next cast: Vulnerability', kind: 'action' },
      { id: 'leaveOne', label: 'Leave one mystic', kind: 'action' },
      { id: 'wakeAll', label: 'Wake every mystic', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    locs: [LOC.symbol.id, ...LOC.portals.map((p) => p.id)],
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
