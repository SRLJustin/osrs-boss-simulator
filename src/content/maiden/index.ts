// The Maiden of Sugadinti, Theatre of Blood room 1 (docs/bosses/maiden.md). The content module's export: maidenEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, LOC, MODES, NPC, PARTY_LABELS, REGION, SEQ, SOUND, SPOT, type Mode } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): kodai wand 21006 (the freeze switch), divine rune pouch 27281 (blood 565, death 560,
// water 555 for Ice Barrage), brew 6685, super restore 3024, anglerfish 13441, divine super combat 23685, bastion
// 22461. Every role freezes at Maiden (wiki Theatre of Blood/Strategies): the Ancient spellbook in each preset.
const BREW = 6685, RESTORE = 3024, ANGLER = 13441, KODAI = 21006, POUCH = 27281;
const RUNES: ItemStack[] = [565, 560, 555].map((id) => ({ id, qty: 16000 }));

function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number | null, quickPrayers: Prayer[], styleIndex: number): Loadout {
  const ids: (number | null)[] = [KODAI, POUCH, boost, ...Array(8).fill(BREW), ...Array(7).fill(RESTORE), ...Array(10).fill(ANGLER)];
  const inventory = ids.filter((x) => x !== null).map((x) => one(x!));
  return {
    name, equipment, inventory: [...inventory, ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE), stats: ALL_99,
    unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex, runePouch: RUNES, spellbook: 'ancient',
  };
}

const PRESETS: readonly Loadout[] = [
  preset('Scythe (Torva)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22325), body: one(26384), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, 23685, ['piety', 'protect_from_magic'], 1),
  preset('Sanguinesti staff (Ancestral)', {
    head: one(21018), cape: one(21791), amulet: one(12002), weapon: one(22323), body: one(21021), shield: one(27251),
    legs: one(21024), hands: one(19544), feet: one(13235), ring: one(28313),
  }, null, ['augury', 'protect_from_magic'], 0),
  preset('Twisted bow (Masori)', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(20997), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(13237), ring: one(28310), ammo: { id: 11212, qty: 500 },
  }, 22461, ['rigour', 'protect_from_magic'], 1),
];

const modeOf = (o: Record<string, unknown>): Mode => MODES.find((m) => m === o.mode) ?? 'Normal';

export const maidenEncounter: Encounter = {
  info: {
    id: 'maiden',
    name: 'The Maiden of Sugadinti',
    subtitle: 'Theatre of Blood - Room 1',
    wikiUrl: 'https://oldschool.runescape.wiki/w/The_Maiden_of_Sugadinti',
    tags: ['Boss', 'Raid'],
    lobbyNpcId: NPC.Normal.f100,
    showcase: { seqs: [SEQ.attack, SEQ.blood], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'choice', id: 'mode', section: 'preparation', label: 'Mode', help: 'Normal or Hard Mode.', choices: [...MODES], default: 'Normal' },
      { kind: 'choice', id: 'party', section: 'preparation', label: 'Party', help: 'Team size: her hitpoints, the Matomenos count and hitpoints, the blood throws.', choices: [...PARTY_LABELS], default: 'Solo' },
      { kind: 'toggle', id: 'teamDamage', section: 'mechanics', label: 'Teammates attack', help: 'Your teammates hit her too (about 5 damage a tick each).', default: true },
      { kind: 'toggle', id: 'teamNylos', section: 'mechanics', label: 'Teammates freeze', help: 'Your teammates kill all but two Matomenos of each spawn; the two are yours.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'p70', label: '70%: first Matomenos', kind: 'phase' },
      { id: 'p50', label: '50%: second Matomenos', kind: 'phase' },
      { id: 'p30', label: '30%: last Matomenos', kind: 'phase' },
      { id: 'blood', label: 'Next attack is a blood throw', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: (options) => ({
    npcs: [...new Set([NPC.Normal.f100, ...Object.values(NPC[modeOf(options)])])],
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
    locs: [LOC.trail, LOC.remains],
  }),
  create: (ctx) => createFight(ctx),
};
