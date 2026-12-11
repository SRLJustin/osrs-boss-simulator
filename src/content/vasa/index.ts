// Vasa Nistirio, Chambers of Xeric, solo normal mode (docs/bosses/vasa.md). The content module's export: vasaEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type AssetManifest, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import { STAGE_SEQ, LOC, NPC, PLAYER_TELE_SEQ, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight } from './fight';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Ids: divine ranging 23733, divine super combat 23685, brew 6685, super restore 3024, anglerfish 13441.
// Ranged on Vasa (wiki strategies: range to keep out of the stomp), a stab weapon for the crystals (immune to ranged,
// weakest to stab): Osmumten's fang 26219 or the Zamorakian hasta 11889.
const SUPPLIES = [23733, 23685, ...Array<number>(8).fill(6685), ...Array<number>(6).fill(3024), ...Array<number>(4).fill(13441)];
const MASORI = { head: one(27235), cape: one(28951), amulet: one(19547), body: one(27238), legs: one(27241), hands: one(26235), feet: one(13237), ring: one(28310) };

function setup(name: string, equipment: { [K in EquipSlot]?: ItemStack }, switches: number[], quickPrayers: Prayer[]): Loadout {
  const inv: (ItemStack | null)[] = [...switches, ...SUPPLIES].slice(0, INVENTORY_SIZE).map(one);
  while (inv.length < INVENTORY_SIZE) inv.push(null);
  return { name, equipment, inventory: inv, stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex: 1 };
}

const PRESETS: readonly Loadout[] = [
  setup('Twisted bow + fang', { ...MASORI, weapon: one(20997), ammo: { id: 11212, qty: 500 } }, [26219], ['protect_from_missiles', 'rigour']),
  setup('Bow of faerdhinen + hasta', { ...MASORI, weapon: one(25865) }, [11889], ['protect_from_missiles', 'rigour']),
];

const mech = (id: string, label: string, help: string) => ({ kind: 'toggle', id, section: 'mechanics', label, help, default: true }) as const;

export const vasaEncounter: Encounter = {
  info: {
    id: 'vasa',
    name: 'Vasa Nistirio',
    subtitle: 'Chambers of Xeric - Solo',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Vasa_Nistirio',
    tags: ['Boss', 'Raid'],
    lobbyNpcId: NPC.walking,
    showcase: { seqs: [SEQ.cast, SEQ.blast, SEQ.siphon], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      mech('boulders', 'Boulders', 'A boulder at your tile every 3 ticks while he walks; it hits the 3x3 around it.'),
      mech('blast', 'Teleport blast', 'The blast after the teleport takes all but 5 of your hitpoints.'),
      mech('stomp', 'Stomp', 'Standing under him hurts every tick.'),
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Fight start', kind: 'phase' },
      { id: 'special', label: 'Teleport special now', kind: 'action' },
      { id: 'crystal', label: 'Walk to a crystal now', kind: 'action' },
      { id: 'killCrystal', label: 'Break the glowing crystal', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: (): AssetManifest => ({
    npcs: Object.values(NPC),
    seqs: [...Object.values(SEQ), PLAYER_TELE_SEQ],
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    locs: Object.values(LOC),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
