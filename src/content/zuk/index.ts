// TzKal-Zuk, Inferno wave 69 (docs/bosses/zuk.md). The content module's export: zukEncounter.

import { INVENTORY_SIZE, SETUP_OPTIONS, type Encounter, type EquipSlot, type ItemStack, type Loadout, type Prayer } from '../../shared';
import {
  GLYPH_ID, HURKOT_ID, HURKOT_SEQ, JAD_ID, JAD_SEQ, LOC_ADD, MEJJAK_ID, MEJJAK_SEQ, REGION, SEQ, SOUND, SPOT, XIL_ID, XIL_SEQ, ZEK_ID, ZEK_SEQ,
  ZUK_ID,
} from './data';
import { createFight } from './fight';
import { SHIELD_MODES } from './overlay';

const one = (id: number): ItemStack => ({ id, qty: 1 });
const ALL_99 = { attack: 99, strength: 99, defence: 99, ranged: 99, magic: 99, prayer: 99, hitpoints: 99, agility: 99 };

// Item ids (engine items table): brew 6685, super restore 3024, bastion 22461, ranging 2444, blowpipe 12926.
// styleIndex 1 = Rapid (zuk.md 10: ranged is the main style; blowpipe for the healers and the ranger).
function preset(name: string, equipment: { [K in EquipSlot]?: ItemStack }, boost: number, quickPrayers: Prayer[]): Loadout {
  const inv: (ItemStack | null)[] = [one(12926), one(boost), ...Array(14).fill(one(6685)), ...Array(12).fill(one(3024))];
  return { name, equipment, inventory: inv.slice(0, INVENTORY_SIZE), stats: ALL_99, unlocks: { deadeyeMysticVigour: false }, quickPrayers, styleIndex: 1 };
}

const PRESETS: readonly Loadout[] = [
  preset('Twisted bow', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(20997), body: one(27238), legs: one(27241),
    hands: one(26235), feet: one(13237), ring: one(28310), ammo: { id: 11212, qty: 500 },
  }, 22461, ['rigour']),
  preset('Zaryte crossbow', {
    head: one(27235), cape: one(28951), amulet: one(19547), weapon: one(26374), body: one(27238), shield: one(21000),
    legs: one(27241), hands: one(26235), feet: one(13237), ring: one(28310), ammo: { id: 9243, qty: 500 },
  }, 22461, ['rigour']),
  preset('Armadyl crossbow', {
    head: one(11826), cape: one(22109), amulet: one(19547), weapon: one(11785), body: one(11828), shield: one(21000),
    legs: one(11830), hands: one(26235), feet: one(13237), ring: one(11771), ammo: { id: 9243, qty: 500 },
  }, 2444, ['rigour']),
];

const NPCS = [ZUK_ID, GLYPH_ID, MEJJAK_ID, XIL_ID, ZEK_ID, JAD_ID, HURKOT_ID];

export const zukEncounter: Encounter = {
  info: {
    id: 'zuk',
    name: 'TzKal-Zuk',
    subtitle: 'Inferno - Wave 69',
    wikiUrl: 'https://oldschool.runescape.wiki/w/TzKal-Zuk',
    tags: ['Boss', 'Available'],
    lobbyNpcId: ZUK_ID,
    options: [
      ...SETUP_OPTIONS,
      { kind: 'toggle', id: 'cutscene', section: 'preparation', label: 'Wave start messages', default: true },
      { kind: 'choice', id: 'glyphStart', section: 'preparation', label: 'Shield start', help: 'Which way the Ancestral Glyph first walks (recordings saw both).', choices: ['Random', 'East', 'West'], default: 'Random' },
      { kind: 'toggle', id: 'zukAttacks', section: 'mechanics', label: 'Zuk attacks', default: true },
      { kind: 'toggle', id: 'jad', section: 'mechanics', label: 'JalTok-Jad', help: 'Spawns when Zuk drops below 480 hitpoints and attacks the shield until you attack it.', default: true },
      { kind: 'toggle', id: 'healers', section: 'mechanics', label: 'Healers', help: 'Four Jal-MejJak below 240 hitpoints (and Jad\'s three Yt-HurKot below 175).', default: true },
      { kind: 'choice', id: 'setTimer', section: 'mechanics', label: 'Ranger and mager sets', help: 'Wiki rule: first set after one shield rotation, then every 3:30, +1:45 at 600 hitpoints. Unverified: no recorded fight saw a set.', choices: ['Wiki rule', 'Off'], default: 'Wiki rule' },
      { kind: 'choice', id: 'ovShieldBefore', section: 'assists', label: 'Shield safespot (before healers)', help: 'Predict needs the shield to go back and forth once.', choices: [...SHIELD_MODES], default: 'Predict' },
      { kind: 'choice', id: 'ovShieldAfter', section: 'assists', label: 'Shield safespot (after healers)', choices: [...SHIELD_MODES], default: 'Live' },
      { kind: 'toggle', id: 'ovTicksZuk', section: 'assists', label: 'Ticks on Zuk', default: true },
      { kind: 'toggle', id: 'ovTicksShield', section: 'assists', label: 'Ticks on Zuk shield', default: true },
      { kind: 'toggle', id: 'ovTicksJad', section: 'assists', label: 'Ticks on Jad', default: true },
      { kind: 'toggle', id: 'ovTicksSet', section: 'assists', label: 'Ticks on ranger and mager', default: true },
      { kind: 'toggle', id: 'ovActiveHealers', section: 'assists', label: 'Active Zuk healers', help: 'The Jal-MejJak still healing Zuk outlined in cyan.', default: true },
      { kind: 'toggle', id: 'ovActiveHealersJad', section: 'assists', label: 'Active Jad healers', help: 'The Yt-HurKot still healing JalTok-Jad (not on you) outlined in cyan.', default: true },
      { kind: 'toggle', id: 'ovSafespotsJad', section: 'assists', label: 'Jad safespots', help: 'Tile safespots, 7x7 around you: red where JalTok-Jad can reach you in melee distance this tick or after one step; white tiles are safe from every npc counted.', default: true },
      { kind: 'toggle', id: 'ovSafespotsRanger', section: 'assists', label: 'Ranger safespots', help: 'Tile safespots: green where the Jal-Xil has line of sight this tick or after one step.', default: true },
      { kind: 'toggle', id: 'ovSafespotsMager', section: 'assists', label: 'Mager safespots', help: 'Tile safespots: blue where the Jal-Zek has line of sight this tick or after one step; two styles mix (yellow, magenta, cyan).', default: true },
      { kind: 'toggle', id: 'ovSafespotsHealers', section: 'assists', label: 'Jad healer safespots', help: 'Tile safespots: the Yt-HurKot (range 0) never mark a tile, but count for the safe white area.', default: true },
      { kind: 'toggle', id: 'ovPrayer', section: 'assists', label: 'Prayer helper', default: true },
      { kind: 'toggle', id: 'ovSafespots', section: 'assists', label: 'Wiki safespots (before enrage)', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start', kind: 'phase' },
      { id: 'spawnJad', label: 'Spawn Jad', kind: 'action' },
      { id: 'enrage', label: 'Enrage + healers', kind: 'action' },
      { id: 'spawnSet', label: 'Spawn set', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: NPCS,
    seqs: [...Object.values(SEQ), ...Object.values(MEJJAK_SEQ), ...Object.values(XIL_SEQ), ...Object.values(ZEK_SEQ), ...Object.values(JAD_SEQ), ...Object.values(HURKOT_SEQ)],
    spotAnims: Object.values(SPOT),
    sounds: [...new Set(Object.values(SOUND))],
    regions: [REGION],
    locs: LOC_ADD.map((l) => l.id),
  }),
  create: (ctx) => createFight(ctx),
};
