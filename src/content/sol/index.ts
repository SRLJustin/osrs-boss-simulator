// Sol Heredit, Fortis Colosseum wave 12 (docs/bosses/sol.md). The content module's export: solEncounter.

import { ATTACK_TILES_OPTION, INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import {
  BEES_ID, BEES_SEQ, CRYSTAL_ID, CRYSTAL_SEQ, GIB_ID, LOC, REGION, SEATED_ID, SEQ, SOL_ID, SOUND, SPOT, TIERS, TOTEM_ID, TOTEM_SEQ,
} from './data';
import { createFight, TILE_OPTIONS } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids: brew 6685, super restore 3024, karambwan 3144, anglerfish 13441, divine super combat 23685,
// sanfew serum 10925. Wiki melee setups (sol.md 12); styleIndex 1 = the slash style on the scythe / Saeldor / whip.
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, specs: number[]): Loadout {
  const inv: (ItemStack | null)[] = [
    one(23685), ...specs.map(one), ...Array(8).fill(one(6685)), ...Array(6).fill(one(3024)), one(10925),
    ...Array(6).fill(one(13441)), ...Array(6).fill(one(3144)),
  ];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers: ['piety'], styleIndex: 1 };
}

const PRESETS: readonly Loadout[] = [
  preset('Scythe (Torva)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22325), body: one(26384), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, [13652]),
  preset('Blade of Saeldor', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(23995), body: one(26384), shield: one(22322),
    legs: one(26386), hands: one(22981), feet: one(13239), ring: one(28307),
  }, [11806]),
  preset('Budget (Whip)', {
    head: one(10828), cape: one(6570), amulet: one(1712), weapon: one(4151), body: one(11832), shield: one(12954),
    legs: one(11834), hands: one(7462), feet: one(11840), ring: one(11773),
  }, [13576]),
];

const tier = (id: string, label: string, help: string) =>
  ({ kind: 'choice', id, section: 'preparation', label, help, choices: [...TIERS], default: 'Off' }) as const;

export const solEncounter: Encounter = {
  info: {
    id: 'sol',
    name: 'Sol Heredit',
    subtitle: 'Fortis Colosseum - Wave 12',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Sol_Heredit',
    tags: ['Boss', 'Available'],
    lobbyNpcId: SOL_ID,
    options: [
      ...SETUP_OPTIONS,
      { kind: 'toggle', id: 'intro', section: 'preparation', label: 'Throne jump', help: 'Sol jumps from his throne and lands 6 ticks later; off = he starts in the arena.', default: true },
      tier('relentless', 'Relentless', 'Sol max hits +1 / +3 / +6 (spear, shield, triple, grapple).'),
      tier('blasphemy', 'Blasphemy', 'Prayer drained by 20 / 40 / 60% of damage taken.'),
      tier('doom', 'Doom', 'A stack per hit taken; death at 15 / 10 / 5 stacks.'),
      tier('frailty', 'Frailty', 'Base hitpoints -10 / 20 / 40%, no overheal.'),
      tier('myopia', 'Myopia', 'Your attack range -2 / 4 / 6 tiles.'),
      tier('volatility', 'Volatility', 'Sol explodes one / two tiles past his size when he dies; III leaves a pool.'),
      tier('bees', 'Bees!', 'One to three bee swarms drift toward you and sting while under you.'),
      { kind: 'toggle', id: 'totemic', section: 'preparation', label: 'Totemic', help: 'A healing totem appears below 50% and heals Sol 75 every 6 ticks.', default: false },
      { kind: 'toggle', id: 'solAttacks', section: 'mechanics', label: 'Sol attacks', default: true },
      { kind: 'toggle', id: 'specials', section: 'mechanics', label: 'Specials', help: 'Triple attack from 90%, grapple from 75%.', default: true },
      { kind: 'toggle', id: 'lasers', section: 'mechanics', label: 'Light beams', help: 'A crystal joins at each phase and fires along its row or column.', default: true },
      { kind: 'toggle', id: 'sand', section: 'mechanics', label: 'Molten sand', help: 'Sand around you at each phase and every 3 ticks in the enrage.', default: true },
      { kind: 'choice', id: 'style', section: 'mechanics', label: 'Regular attacks', help: 'Force every regular attack to one style.', choices: ['Random', 'Spear', 'Shield'], default: 'Random' },
      { kind: 'toggle', id: TILE_OPTIONS.spear, section: 'assists', label: 'Spear and shield', help: 'The spear and shield hit tiles, counted to the last tick to step off.', default: true },
      { kind: 'toggle', id: TILE_OPTIONS.sand, section: 'assists', label: 'Falling sand', help: 'The tiles the sand beams turn to sand, counted to it.', default: true },
      { kind: 'toggle', id: TILE_OPTIONS.beams, section: 'assists', label: 'Light beams', help: 'The charged light beam lines, counted to the last tick to step off.', default: true },
      { kind: 'toggle', id: TILE_OPTIONS.volatility, section: 'assists', label: 'Volatility blast', help: 'The Volatility blast square on his death, counted to it.', default: true },
      { kind: 'toggle', id: TILE_OPTIONS.sol, section: 'assists', label: 'Sol tile', help: 'Sol marked on his tiles.', default: true },
      { kind: 'toggle', id: TILE_OPTIONS.crystals, section: 'assists', label: 'Crystal tiles', help: 'The light beam crystals marked on their tiles.', default: true },
      { kind: 'toggle', id: TILE_OPTIONS.bees, section: 'assists', label: 'Bee tiles', help: 'The bee swarms marked on their tiles.', default: true },
      { kind: 'toggle', id: ATTACK_TILES_OPTION, section: 'assists', label: 'Attack tiles', help: 'Left-click a tile under Sol to attack him, instead of his clickbox.', default: true },
      { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: 'Protect from Melee for each triple attack hit, clicked on 1 and off again after; on a tick early is punished.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start', kind: 'phase' },
      { id: 'phase1', label: 'Phase 2 (90%)', kind: 'phase' },
      { id: 'phase2', label: 'Phase 3 (75%)', kind: 'phase' },
      { id: 'phase3', label: 'Phase 4 (50%)', kind: 'phase' },
      { id: 'phase4', label: 'Phase 5 (25%)', kind: 'phase' },
      { id: 'phase5', label: 'Enrage (10%)', kind: 'phase' },
      { id: 'nextSpear', label: 'Next attack: spear', kind: 'action' },
      { id: 'nextShield', label: 'Next attack: shield', kind: 'action' },
      { id: 'nextTriple', label: 'Next attack: triple', kind: 'action' },
      { id: 'nextGrapple', label: 'Next attack: grapple', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [SOL_ID, SEATED_ID, GIB_ID, CRYSTAL_ID, TOTEM_ID, BEES_ID],
    seqs: [...Object.values(SEQ), ...Object.values(CRYSTAL_SEQ), ...Object.values(TOTEM_SEQ), ...Object.values(BEES_SEQ)],
    spotAnims: Object.values(SPOT).flatMap((v) => (typeof v === 'number' ? [v] : [...v])),
    sounds: Object.values(SOUND),
    regions: [REGION],
    locs: [LOC.throne, LOC.sand, LOC.pool, ...LOC.shields],
  }),
  create: (ctx) => createFight(ctx),
};
