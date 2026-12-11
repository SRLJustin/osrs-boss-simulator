// Fortis Colosseum waves 1-11, then Sol Heredit (docs/bosses/colosseum.md). The content module's export: colosseumEncounter.

import {
  INVENTORY_SIZE, SETUP_OPTIONS, type AssetManifest, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer,
} from '../../shared';
import { solEncounter } from '../sol';
import { STAGE_SEQ, BEES_ID, BEES_SEQ, JAVELIN, LAST_WAVE, MANTICORE, MINIMUS, MONSTERS, REGION, SAND_LOC, SHAMAN, SHOCKWAVE, SPOT, WARBAND } from './data';
import { createFight } from './fight';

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
    showcase: { seqs: [MONSTERS.minotaur.seq.attack!, MONSTERS.minotaur.seq.extra!], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      { kind: 'toggle', id: 'offers', section: 'preparation', label: 'Modifier offers', help: 'Before each wave Minimus offers three modifiers; take one from the Actions menu. Off = the waves run with no modifiers.', default: true },
      { kind: 'toggle', id: 'intro', section: 'preparation', label: 'Throne jump', help: 'Sol jumps from his throne when his wave starts.', default: true },
      { kind: 'toggle', id: 'warband', section: 'mechanics', label: 'Fremennik warband', help: 'A berserker, archer and seer join every wave.', default: true },
      { kind: 'toggle', id: 'reinforcements', section: 'mechanics', label: 'Reinforcements', help: 'More monsters arrive 40 seconds into a wave.', default: true },    ],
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
    sounds: [SHAMAN.sound, JAVELIN.sound, JAVELIN.landSound, MANTICORE.sound, MANTICORE.deathSound, SHOCKWAVE.sound, WARBAND.seerSound],
    regions: [REGION],
    locs: [SAND_LOC],
  }),
  create: (ctx) => createFight(ctx),
};
