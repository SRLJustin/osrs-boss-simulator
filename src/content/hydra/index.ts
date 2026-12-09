// Alchemical Hydra, Karuulm Slayer Dungeon (docs/bosses/hydra.md). The content module's export: hydraEncounter.

import { INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout } from '../../shared';
import { GEYSER_SEQ, NPC, REGION, SEQ, SOUND, SPOT, VENT_LOC } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ammo = (id: number, qty = 500): ItemStack => ({ id, qty });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table / cache index): anglerfish 13441, super restore 3024, prayer potion 2434, divine ranging 23733,
// divine super combat 23685, zaryte crossbow 26374, toxic blowpipe 12926, Bandos godsword 11804, burning claws 29577.
// W Alchemical_Hydra/Strategies: twisted bow or the lance on stab, Protect from Missiles / Magic, the slayer helmet (i) on task.
// The moonlight antelope the guide carries is not in the item table, so anglerfish stands in.
const food = (n: number): ItemStack[] => Array(n).fill(one(13441));

function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, inv: (ItemStack | null)[], over: Partial<Loadout> = {}): Loadout {
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers: ['rigour'], ...over };
}

const PRESETS: readonly Loadout[] = [
  preset('Ranged (Twisted bow)', {
    head: one(11865), cape: one(28951), amulet: one(33639), weapon: one(20997), body: one(27238), legs: one(27241), hands: one(26235),
    feet: one(31097), ring: one(25975), ammo: ammo(33595), quiver: ammo(21944),
  }, [one(26374), one(12926), ...Array(3).fill(one(23733)), ...Array(10).fill(one(3024)), ...food(12), one(27281)], {
    runePouch: [561, 4699, 563, 4696].map((id) => ({ id, qty: 16000 })),
  }),
  preset('Melee (Dragon hunter lance)', {
    head: one(11865), cape: one(21295), amulet: one(29801), weapon: one(22978), body: one(11832), shield: one(22322), legs: one(11834),
    hands: one(22981), feet: one(31097), ring: one(28307),
  }, [one(11804), one(29577), one(23685), ...Array(10).fill(one(2434)), ...food(14), one(27281)], {
    quickPrayers: ['piety'], runePouch: [561, 554].map((id) => ({ id, qty: 16000 })),
  }),
];

export const hydraEncounter: Encounter = {
  info: {
    id: 'hydra',
    name: 'Alchemical Hydra',
    subtitle: 'Karuulm Slayer Dungeon',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Alchemical_Hydra',
    tags: ['Boss', 'Slayer', 'Available'],
    lobbyNpcId: NPC.serpentine,
    options: [
      ...SETUP_OPTIONS,
      { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: 'Protect from Missiles or Magic for each head, until it lands.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Serpentine (1100)', kind: 'phase' },
      { id: 'electric', label: 'Electric (825)', kind: 'phase' },
      { id: 'flame', label: 'Flame (550)', kind: 'phase' },
      { id: 'enraged', label: 'Enraged (275)', kind: 'phase' },
      { id: 'special', label: 'Special next', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [...SEQ.idle, ...SEQ.walk, ...SEQ.ranged, ...SEQ.magic, ...SEQ.special, ...SEQ.sway, ...SEQ.phaseOut, ...SEQ.phaseIn, SEQ.death, SEQ.finalDeath, ...Object.values(GEYSER_SEQ)],
    spotAnims: [SPOT.magic, SPOT.ranged, SPOT.poison, SPOT.poisonSplash, ...SPOT.poolLanding, ...SPOT.poolLanded, SPOT.lightningCaster, SPOT.lightning, SPOT.shock, SPOT.fireTravel, SPOT.fire],
    sounds: Object.values(SOUND),
    regions: [REGION],
    locs: Object.values(VENT_LOC),
  }),
  create: (ctx) => createFight(ctx),
};
