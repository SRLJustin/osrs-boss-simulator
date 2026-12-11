// Corporeal Beast, Corporeal Beast's Lair (docs/bosses/corporeal-beast.md). The content module's export: corporealBeastEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout,
  type Prayer,
} from '../../shared';
import { STAGE_SEQ, NPC, PLANE, REGION, SEQ, SOUND, SPOT, START_MODES } from './data';
import { CORE_OPTION, createFight, START_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): divine super combat 23685, Saradomin brew 6685, super restore 3024, anglerfish 13441,
// karambwan 3144. The wiki Corporeal_Beast/Strategies melee setups: a corpbane weapon on a stab style (Osmumten's fang
// 26219 style 0 Stab, noxious halberd 29796 style 0 Jab), Protect from Magic on.
const TORVA = { head: one(26382), cape: one(21295), amulet: one(19553), body: one(26384), legs: one(26386), hands: one(22981), feet: one(13239), ring: one(28307) } satisfies { [K in EquipSlot]?: ItemStack };

function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, quickPrayers: Prayer[], styleIndex: number): Loadout {
  const inv: (ItemStack | null)[] = [
    one(23685), ...Array(8).fill(one(6685)), ...Array(7).fill(one(3024)), ...Array(8).fill(one(13441)), ...Array(4).fill(one(3144)),
  ];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  preset("Osmumten's fang (Torva)", { ...TORVA, weapon: one(26219), shield: one(22322) }, ['piety', 'protect_from_magic'], 0),
  preset('Noxious halberd (Torva)', { ...TORVA, weapon: one(29796) }, ['piety', 'protect_from_magic'], 0),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'choice', id: START_OPTION, section: 'mechanics', label: 'Start', help: 'Entrance: where the cave entrance puts you. Beside him: a tile west of him, in melee reach.', choices: START_MODES, default: 'Entrance' },
  { kind: 'toggle', id: CORE_OPTION, section: 'mechanics', label: 'Dark energy core', help: 'He can throw out the core, which drains you to heal him.', default: true },
];

export const corporealBeastEncounter: Encounter = {
  info: {
    id: 'corporeal-beast',
    name: 'Corporeal Beast',
    subtitle: "Corporeal Beast's Lair",
    wikiUrl: 'https://oldschool.runescape.wiki/w/Corporeal_Beast',
    tags: ['Boss'],
    lobbyNpcId: NPC.corp,
    showcase: { seqs: [SEQ.high, SEQ.aoe, SEQ.claw1, SEQ.stomp], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'aoe', label: 'Next attack: the splitting AoE', kind: 'action' },
      { id: 'drain', label: 'Next attack: the drain', kind: 'action' },
      { id: 'core', label: 'Throw the dark energy core', kind: 'action' },
      { id: 'lowHp', label: 'Set his hp to 999', kind: 'action' },
      { id: 'heal', label: 'Heal the Corporeal Beast', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: [NPC.corp, NPC.core],
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
