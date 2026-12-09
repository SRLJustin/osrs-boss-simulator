// Vorkath, the post-quest dragon on Ungael (docs/bosses/vorkath.md). The content module's export: vorkathEncounter.

import { ATTACK_TILES_OPTION, INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { ACID_LOC, ANTIFIRE_CHOICES, ANTIFIRE_OPTION, AREA_SOUND, NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ammo = (id: number): ItemStack => ({ id, qty: 500 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (OpenRS2 cache names checked): Slayer's staff 4170, rune pouch 12791 (Crumble Undead: chaos 562, earth 557,
// air 556), divine ranging 23733, divine super combat 23685, super restore 3024, anglerfish 13441,
// cooked karambwan 3144. W Vorkath/Strategies "Equipment" and "Inventory setups": Protect from Magic with a 2-handed
// crossbow, Protect from Missiles with a dragonfire ward, the staff for Crumble Undead on the spawn.
// Not carried: antifire and anti-venom potions (the sim has no such potions: the Antifire option stands in).
const ANGLER = 13441;
const KARAMBWAN = 3144;
const RESTORE = 3024;
const CRUMBLE = { spellbook: 'standard', autocast: { spell: 3293, defensive: false } } as const;
const RUNES: readonly ItemStack[] = [{ id: 562, qty: 200 }, { id: 557, qty: 400 }, { id: 556, qty: 400 }];

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number, food: number[], quickPrayers: Prayer[], styleIndex: number | undefined): Loadout {
  const inv = [4170, 12791, boost, RESTORE, RESTORE, RESTORE, ...food];
  return {
    name, equipment, inventory: [...inv.map(one), ...Array(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE),
    stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, ...(styleIndex !== undefined ? { styleIndex } : {}), runePouch: RUNES, ...CRUMBLE,
  };
}

const PRESETS: readonly Loadout[] = [
  setup('Ascension crossbows (Masori)', {
    head: one(27235), cape: one(28951), amulet: one(12018), weapon: one(34681), ammo: ammo(34696), body: one(27238),
    legs: one(27241), hands: one(26235), feet: one(31097), ring: one(28310),
  }, 23733, [26374, ...Array(12).fill(ANGLER), ...Array(9).fill(KARAMBWAN)], ['protect_from_magic', 'rigour'], 1),
  setup('Dragon hunter crossbow (Crystal)', {
    head: one(23971), cape: one(22109), amulet: one(19547), weapon: one(21012), ammo: ammo(21944), body: one(23975), shield: one(22002),
    legs: one(23979), hands: one(7462), feet: one(13237), ring: one(11771),
  }, 23733, [...Array(14).fill(ANGLER), ...Array(8).fill(KARAMBWAN)], ['protect_from_missiles', 'rigour'], 1),
  setup('Dragon hunter lance (Torva)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22978), ammo: one(22947), body: one(26384), shield: one(22322),
    legs: one(26386), hands: one(22981), feet: one(31097), ring: one(28307),
  }, 23685, [...Array(14).fill(ANGLER), ...Array(8).fill(KARAMBWAN)], ['protect_from_magic', 'piety'], undefined),
];

const sounds = (): number[] => {
  const ids = new Set<number>();
  // A sound is an id, an [id, delay] pair or a list of pairs.
  for (const v of Object.values(SOUND) as (number | readonly number[] | readonly (readonly number[])[])[]) {
    if (typeof v === 'number') ids.add(v);
    else if (typeof v[0] === 'number') ids.add(v[0]);
    else for (const e of v as readonly (readonly number[])[]) ids.add(e[0]!);
  }
  for (const a of Object.values(AREA_SOUND)) ids.add(a[0]);
  return [...ids];
};

export const vorkathEncounter: Encounter = {
  info: {
    id: 'vorkath',
    name: 'Vorkath',
    subtitle: 'Ungael - Dragon Slayer II',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Vorkath',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.boss,
    options: [
      ...SETUP_OPTIONS,
      {
        kind: 'choice', id: ANTIFIRE_OPTION, section: 'preparation', label: 'Antifire', choices: ANTIFIRE_CHOICES, default: 'Super antifire',
        help: 'Dragonfire potion running: super takes 20 off each breath, plain 10 (the sim has no antifire potions to drink).',
      },
      { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: 'Each breath and shot until it lands.', default: true },
      { kind: 'toggle', id: ATTACK_TILES_OPTION, section: 'assists', label: 'Attack tiles', help: 'Left-click a tile under her to attack her.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start the fight', kind: 'phase' },
      { id: 'acid', label: 'Acid special next', kind: 'action' },
      { id: 'spawn', label: 'Zombified spawn next', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: sounds(),
    regions: [REGION],
    locs: [ACID_LOC],
  }),
  create: (ctx) => createFight(ctx),
};
