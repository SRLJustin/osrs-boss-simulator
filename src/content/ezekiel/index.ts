// Ezekiel, The Fractured Archive (docs/bosses/ezekiel.md). The content module's export: ezekielEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import { DODGE_SEQ, FALLEN_SEQ, NPC, REGION, SEQ, SEQ_POSE, SOUND, SPOT, VEE_SEQ } from './data';
import { HAZARDS_OPTION, LAST_PHASE_OPTION, createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
const pouch = (ids: readonly number[]): ItemStack[] => ids.map((id) => ({ id, qty: 16000 }));
/** Wind Surge (spell obj 21876) is the swords' spell: W "wind spells should be used on the animated swords". */
const WIND_SURGE = 21876;

// Item ids (engine items table): divine super combat 23685, super restore 3024, Saradomin brew 6685, anglerfish 13441,
// divine rune pouch 27281, rune pouch 12791; runes air 556, wrath 21880. The wiki Strategies page lists his weapons
// Obligator first (Scythe / Soulreaper axe, Inquisitor's mace, Abyssal bludgeon after) and, for his special attacks, the
// Zaryte crossbow, Crimson kisten, Dragon claws, Burning claws and Abyssal bludgeon; the Elder maul or Dragon warhammer
// for his Defence. Not in the sim's item table: the Zaryte crossbow's bolts, Burning claws, Soulreaper axe, Harmonised
// staff - stand-ins below. The Obligator is two-handed: no defender.
const SUPER_COMBAT = 23685, RESTORE = 3024, BREW = 6685, ANGLER = 13441;
const inv = (ids: readonly number[]): (ItemStack | null)[] => [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], styleIndex: number, magic: Pick<Loadout, 'runePouch' | 'autocast'>): Loadout {
  return {
    name, equipment, inventory: inv(inventory), stats: ALL_99, unlocks: { deadeyeMysticVigour: false },
    quickPrayers: ['piety', 'protect_from_melee'], styleIndex, spellbook: 'standard', ...magic,
  };
}

const WIND = { runePouch: pouch([556, 21880]), autocast: { spell: WIND_SURGE, defensive: false } };

const PRESETS: readonly Loadout[] = [
  setup('Max (Obligator, Inquisitor)', {
    head: one(24419), cape: one(21295), amulet: one(29801), weapon: one(34715), body: one(24420), legs: one(24421), hands: one(22981),
    feet: one(31097), ring: one(28307),
  }, [21003, 33631, 13652, 30634, SUPER_COMBAT, ...Array<number>(4).fill(RESTORE), ...Array<number>(4).fill(BREW), ...Array<number>(12).fill(ANGLER), 27281], 1, WIND),
  setup('Scythe (Torva)', {
    head: one(26382), cape: one(21295), amulet: one(29801), weapon: one(22325), body: one(26384), legs: one(26386), hands: one(22981),
    feet: one(31097), ring: one(28307),
  }, [21003, 33631, 13652, 30634, SUPER_COMBAT, ...Array<number>(4).fill(RESTORE), ...Array<number>(4).fill(BREW), ...Array<number>(12).fill(ANGLER), 27281], 1, WIND),
  setup('Budget (Abyssal bludgeon)', {
    head: one(24271), cape: one(6570), amulet: one(19553), weapon: one(13263), body: one(11832), legs: one(11834), hands: one(7462),
    feet: one(13239), ring: one(11773),
  }, [13576, 1405, SUPER_COMBAT, ...Array<number>(4).fill(RESTORE), ...Array<number>(4).fill(BREW), ...Array<number>(15).fill(ANGLER), 12791], 1, { runePouch: pouch([21880]), autocast: { spell: WIND_SURGE, defensive: false } }),
];

const sounds = (): number[] => [
  ...SOUND.special.map((s) => s[0]), ...SOUND.stunned.map((s) => s[0]), ...SOUND.struck.map((s) => s[0]), ...SOUND.swordFly,
  ...SOUND.vee.map((s) => s[0]), ...Object.values(SOUND.lit), SOUND.bolts, SOUND.burst,
];

export const ezekielEncounter: Encounter = {
  info: {
    id: 'ezekiel',
    name: 'Ezekiel',
    subtitle: 'The Fractured Archive',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Ezekiel',
    tags: ['Boss', 'Raid', 'Available'],
    lobbyNpcId: NPC.boss,
    options: [
      ...SETUP_OPTIONS,
      { kind: 'toggle', id: LAST_PHASE_OPTION, section: 'mechanics', label: 'Start at his last phase', help: 'He starts a point under 35%: the middle 3x3 closes and the lightning begins.', default: false },
      { kind: 'toggle', id: HAZARDS_OPTION, section: 'assists', label: 'Hazard tiles', help: 'Each sword lane, the star and each lightning bolt, counted to the tick you can dodge it on.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start the fight', kind: 'phase' },
      { id: 'last', label: 'Last phase (hp 34%)', kind: 'phase' },
      { id: 'special', label: 'His special now', kind: 'action' },
      { id: 'lightning', label: 'Lightning now', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [
      ...Object.values(SEQ), ...Object.values(SEQ_POSE), ...Object.values(DODGE_SEQ),
      ...Object.values(FALLEN_SEQ).flatMap((f) => [f.drop, f.hold]),
      ...Object.values(VEE_SEQ).flatMap((v) => [v.rise, v.hold, v.fall]),
    ],
    spotAnims: [
      SPOT.special, SPOT.magic, SPOT.magicHit, ...SPOT.star, SPOT.cleave, ...SPOT.enrage, ...SPOT.lightning,
      ...Object.values(VEE_SEQ).map((v) => v.struck),
    ],
    sounds: sounds(),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
