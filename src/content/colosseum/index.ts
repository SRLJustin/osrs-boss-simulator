// Fortis Colosseum waves 1-11, then Sol Heredit (docs/bosses/colosseum.md). The content module's export: colosseumEncounter.

import {
  ATTACK_TILES_OPTION, INVENTORY_SIZE, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type AssetManifest, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { solEncounter } from '../sol';
import { BEES_ID, BEES_SEQ, LAST_WAVE, MINIMUS, MONSTERS, REGION, SAND_LOC, SPOT } from './data';
import { createFight, JAVELIN_TILE_OPTION } from './fight';

// LEGACY (docs/addons.md): Sol's 'extra' option ids, until this encounter's leave too.
const TILE_OPTIONS = { spear: 'ovSpearTiles', sand: 'ovSand', beams: 'ovBeams' } as const;

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids: brew 6685, super restore 3024, anglerfish 13441, karambwan 3144, ranging potion 2444, divine super combat 23685,
// blowpipe 12926 (the pack for the warband and the kill-first monsters). styleIndex 1 = rapid / the slash style.
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number, quickPrayers: Prayer[], extra: ItemStack[], styleIndex: number): Loadout {
  const inv: (ItemStack | null)[] = [one(boost), ...extra, ...Array(8).fill(one(6685)), ...Array(6).fill(one(3024)), ...Array(6).fill(one(13441)), ...Array(6).fill(one(3144))];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex };
}

const PRESETS: readonly Loadout[] = [
  preset('Twisted bow (Masori)', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(20997), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(13237), ring: one(28310), ammo: { id: 11212, qty: 500 },
  }, 2444, ['rigour'], [one(12926)], 1),
  preset('Zaryte crossbow (Masori)', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(26374), body: one(27238), shield: one(21000),
    legs: one(27241), hands: one(26235), feet: one(13237), ring: one(28310), ammo: { id: 9243, qty: 500 },
  }, 2444, ['rigour'], [one(12926)], 1),
  preset('Scythe (Torva)', {
    head: one(26382), cape: one(21295), amulet: one(19553), weapon: one(22325), body: one(26384), legs: one(26386),
    hands: one(22981), feet: one(13239), ring: one(28307),
  }, 23685, ['piety'], [one(13652)], 1),
];

function merge(a: AssetManifest, b: AssetManifest): AssetManifest {
  const join = <T,>(x?: readonly T[], y?: readonly T[]): T[] => [...new Set([...(x ?? []), ...(y ?? [])])];
  return {
    npcs: join(a.npcs, b.npcs), seqs: join(a.seqs, b.seqs), spotAnims: join(a.spotAnims, b.spotAnims), sounds: join(a.sounds, b.sounds),
    regions: join(a.regions, b.regions), locs: join(a.locs, b.locs),
  };
}

const monsterSeqs = Object.values(MONSTERS).flatMap((m) => [m.stand, m.walk, ...Object.values(m.seq)]);
const spotIds = Object.values(SPOT).flatMap((v) => (typeof v === 'number' ? [v] : Object.values(v)));

export const colosseumEncounter: Encounter = {
  info: {
    id: 'colosseum',
    name: 'Fortis Colosseum',
    subtitle: `Waves 1 - ${LAST_WAVE}, then Sol Heredit`,
    wikiUrl: 'https://oldschool.runescape.wiki/w/Fortis_Colosseum',
    tags: ['Minigame', 'Available'],
    lobbyNpcId: MONSTERS.minotaur.npcId,
    options: [
      ...SETUP_OPTIONS,
      { kind: 'toggle', id: 'offers', section: 'preparation', label: 'Modifier offers', help: 'Before each wave Minimus offers three modifiers; take one from the Actions menu. Off = the waves run with no modifiers.', default: true },
      { kind: 'toggle', id: 'intro', section: 'preparation', label: 'Throne jump', help: 'Sol jumps from his throne when his wave starts.', default: true },
      { kind: 'toggle', id: 'warband', section: 'mechanics', label: 'Fremennik warband', help: 'A berserker, archer and seer join every wave.', default: true },
      { kind: 'toggle', id: 'reinforcements', section: 'mechanics', label: 'Reinforcements', help: 'More monsters arrive 40 seconds into a wave.', default: true },
      { kind: 'toggle', id: JAVELIN_TILE_OPTION, section: 'extra', label: 'Javelin tile', help: 'The tile a javelin thrown high will land on.', default: true },
      { kind: 'toggle', id: TILE_OPTIONS.spear, section: 'extra', label: 'Sol spear and shield', help: "Sol's spear and shield hit tiles.", default: true },
      { kind: 'toggle', id: TILE_OPTIONS.sand, section: 'extra', label: 'Sol falling sand', help: "The tiles Sol's sand beams turn to sand.", default: true },
      { kind: 'toggle', id: TILE_OPTIONS.beams, section: 'extra', label: 'Sol light beams', help: "Sol's charged light beam lines.", default: true },
      { kind: 'toggle', id: ATTACK_TILES_OPTION, section: 'extra', label: 'Attack tiles', help: 'Left-click a tile under a big monster to attack it, instead of its clickbox.', default: true },
      { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'extra', label: 'Prayer helper', help: 'The protection prayer each attack reads, counted to the tick.', default: true },
    ],
    presets: PRESETS,
    practice: [
      ...Array.from({ length: LAST_WAVE }, (_, i) => ({ id: `wave${i + 1}`, label: `Wave ${i + 1}`, kind: 'phase' as const })),
      { id: 'sol', label: `Wave ${LAST_WAVE + 1} (Sol Heredit)`, kind: 'phase' },
      { id: 'pick1', label: 'Take modifier 1', kind: 'action' },
      { id: 'pick2', label: 'Take modifier 2', kind: 'action' },
      { id: 'pick3', label: 'Take modifier 3', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: (options) => merge(solEncounter.assets(options), {
    npcs: [...Object.values(MONSTERS).map((m) => m.npcId), MINIMUS.npcId, BEES_ID],
    seqs: [...monsterSeqs, MINIMUS.stand, MINIMUS.spawn, ...Object.values(BEES_SEQ)],
    spotAnims: spotIds,
    regions: [REGION],
    locs: [SAND_LOC],
  }),
  create: (ctx) => createFight(ctx),
};
