// Obor, the hill giant boss in his lair under Edgeville (docs/bosses/obor.md). The content module's export: oborEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EncounterOptionDef, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { STAGE_SEQ, NPC_ID, PLAYER_SEQ, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight, KNOCKBACK_OPTION } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
type Stats = Loadout['stats'];
const ALL_99: Stats = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };
/** The wiki's free-to-play levels for ranged (60 Ranged, 50 Defence, 40 Prayer), a little over. */
const F2P: Stats = { attack: 60, strength: 60, defence: 60, ranged: 70, magic: 50, prayer: 43, hitpoints: 70, agility: 50 };

function inv(ids: readonly number[]): (ItemStack | null)[] {
  return [...ids.map(one), ...Array<null>(INVENTORY_SIZE).fill(null)].slice(0, INVENTORY_SIZE);
}

function setup(name: string, stats: Stats, equipment: { [K in EquipSlot]?: ItemStack }, inventory: readonly number[], quickPrayers: Prayer[], styleIndex: number): Loadout {
  return { name, equipment, inventory: inv(inventory), stats, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

// Wiki Obor Strategy: Protect from Missiles throughout; members use a toxic blowpipe or an abyssal whip, free-to-play
// rangers a rune chainbody. Ids: shark 385, swordfish 373, prayer potion(4) 2434, super combat(4) 12695, ranging
// potion(4) 2444.
const SHARK = 385, SWORDFISH = 373, PRAYER_POT = 2434;
const PRESETS: readonly Loadout[] = [
  setup('Ranged (Toxic blowpipe)', ALL_99, {
    head: one(1169), cape: one(10499), amulet: one(1712), weapon: one(12926), body: one(2503), legs: one(2497), hands: one(2491),
    feet: one(6328), ring: one(6733),
  }, [2444, PRAYER_POT, PRAYER_POT, ...Array<number>(25).fill(SHARK)], ['eagle_eye', 'protect_from_missiles'], 1),
  setup('Melee (Abyssal whip)', ALL_99, {
    head: one(10828), cape: one(6570), amulet: one(6585), weapon: one(4151), body: one(10551), shield: one(12954), legs: one(4087),
    hands: one(7462), feet: one(11840), ring: one(6737),
  }, [12695, PRAYER_POT, PRAYER_POT, ...Array<number>(25).fill(SHARK)], ['piety', 'protect_from_missiles'], 1),
  setup('Free-to-play ranged (Maple shortbow)', F2P, {
    head: one(1169), amulet: one(1731), weapon: one(853), body: one(1113), legs: one(1099), hands: one(1065), feet: one(1061),
    ammo: { id: 890, qty: 500 },
  }, Array<number>(INVENTORY_SIZE).fill(SWORDFISH), ['hawk_eye', 'protect_from_missiles'], 1),
];

const OPTIONS: readonly EncounterOptionDef[] = [
  ...SETUP_OPTIONS,
  { kind: 'toggle', id: KNOCKBACK_OPTION, section: 'mechanics', label: 'Knockback', help: 'His melee can knock you down or send you flying back.', default: true },
];

export const oborEncounter: Encounter = {
  info: {
    id: 'obor',
    name: 'Obor',
    subtitle: "Obor's lair, Edgeville Dungeon",
    wikiUrl: 'https://oldschool.runescape.wiki/w/Obor',
    tags: ['Boss'],
    lobbyNpcId: NPC_ID,
    showcase: { seqs: [SEQ.melee, SEQ.stamp], ...STAGE_SEQ },
    options: OPTIONS,
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'heal', label: 'Heal Obor', kind: 'action' },
      { id: 'flyback', label: 'Knock back on his next melee', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: [NPC_ID],
    seqs: [...Object.values(SEQ), ...Object.values(PLAYER_SEQ)],
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
