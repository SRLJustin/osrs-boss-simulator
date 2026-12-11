// Scorpia, the cave under the Scorpion Pit (docs/bosses/scorpia.md). The content module's export: scorpiaEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, NPC, PLANE, REGION, SEQ, SPOT } from './data';
import { ANTIPOISON_OPTION, createFight, OFFSPRING_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids (engine items table): Saradomin brew 6685, super restore 3024, manta ray 391, cooked karambwan 3144, rune pouch
// 12791, death 560, blood 565, water 555. The wiki Scorpia/Strategies magic setup (Ice Barrage freezes, Protect from
// Missiles for the offspring): items the sim has no row for or no use of (teleports, looting bag, lockpick, stamina,
// the black d'hide spare set) are left out; the antipoison is the Antipoison option.
const BREW = 6685, RESTORE = 3024, MANTA = 391, KARAMBWAN = 3144, POUCH = 12791;
const pouch = (ids: readonly number[]): ItemStack[] => ids.map((id) => ({ id, qty: 16000 }));

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], magic: Pick<Loadout, 'runePouch' | 'spellbook' | 'autocast'>): Loadout {
  return { name, equipment, inventory: inv(inventory), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex: 0, ...magic };
}

const SUPPLIES = [POUCH, ...Array<number>(4).fill(BREW), ...Array<number>(6).fill(RESTORE), ...Array<number>(8).fill(MANTA), ...Array<number>(9).fill(KARAMBWAN)];

const PRESETS: readonly Loadout[] = [
  setup('Ice Barrage (ancient sceptre)', {
    head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(28262), body: one(21021), shield: one(27251), legs: one(21024),
    hands: one(19544), feet: one(13235), ring: one(28313),
  }, SUPPLIES, ['protect_from_missiles', 'augury'], {
    runePouch: pouch([560, 565, 555]), spellbook: 'ancient', autocast: { spell: 4651, defensive: false },
  }),
  setup('Trident of the swamp', {
    cape: one(21791), amulet: one(12002), weapon: one(12899), body: one(2503), legs: one(2497), hands: one(19544), feet: one(13235),
    ring: one(11770),
  }, SUPPLIES, ['protect_from_missiles'], { runePouch: pouch([560, 565, 555]), spellbook: 'standard' }),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'toggle', id: ANTIPOISON_OPTION, section: 'preparation', label: 'Antipoison', help: 'An antipoison running: neither Scorpia nor her offspring can poison you.', default: true },
  { kind: 'toggle', id: OFFSPRING_OPTION, section: 'mechanics', label: 'Offspring', help: "Scorpia's offspring fill the cave and shoot at anyone near them.", default: true },
];

export const scorpiaEncounter: Encounter = {
  info: {
    id: 'scorpia',
    name: 'Scorpia',
    subtitle: 'Scorpion Pit, Wilderness',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Scorpia',
    tags: ['Boss', 'Unfinished'],
    lobbyNpcId: NPC.scorpia,
    // Her one attack seq (the tail strike); she has no other attack.
    showcase: { seqs: [SEQ.attack], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'guardians', label: 'Summon her guardians', kind: 'action' },
      { id: 'heal', label: 'Heal Scorpia', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: () => ({
    npcs: [NPC.scorpia, NPC.guardian, NPC.offspring],
    seqs: [...new Set(Object.values(SEQ))],
    spotAnims: Object.values(SPOT),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
