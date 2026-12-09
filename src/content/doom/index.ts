// Doom of Mokhaiotl, delves 1-8 (docs/bosses/doom.md). The content module's export: doomEncounter.

import { ATTACK_TILES_OPTION, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type AssetManifest, type Encounter, type EncounterOptions } from '../../shared';
import { LOC, NPC, SEQ, SOUND, SPOT, regionFor } from './data';
import { createFight } from './fight';
import { PRESETS } from './presets';

const DELVES = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

/** The delve the options choose; absent or unknown = 1, so tests start plain. */
export const delveOf = (options: EncounterOptions): number => {
  const n = Number(options.delve);
  return n >= 1 && n <= 8 ? Math.floor(n) : 1;
};

const flat = (v: unknown): number[] => (typeof v === 'number' ? [v] : Array.isArray(v) ? v.flatMap(flat) : v && typeof v === 'object' ? Object.values(v).flatMap(flat) : []);

function assets(options: EncounterOptions): AssetManifest {
  return {
    npcs: Object.values(NPC),
    seqs: Object.values(SEQ),
    spotAnims: flat(SPOT),
    sounds: [SOUND.rockBurst, SOUND.rockPiece, SOUND.hurt, ...flat(SOUND.orb), ...flat(SOUND.orbImpact), ...SOUND.shieldBreak.map((s) => s.id)],
    regions: [regionFor(delveOf(options))],
    locs: Object.values(LOC),
  };
}

export const doomEncounter: Encounter = {
  info: {
    id: 'doom',
    name: 'Doom of Mokhaiotl',
    subtitle: 'Ruins of Mokhaiotl - delves 1 to 8',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Doom_of_Mokhaiotl',
    tags: ['Boss', 'Delve'],
    lobbyNpcId: NPC.doom,
    options: [
      ...SETUP_OPTIONS,
      {
        kind: 'choice', id: 'delve', section: 'preparation', label: 'Delve', choices: DELVES, default: '1',
        help: 'The delve level: more hitpoints, faster attacks, harder hits and more of his mechanics each level (the shield from 3, the burrow from 5).',
      },
      { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: 'The prayer for each orb, counted to its landing.', default: true },
      { kind: 'toggle', id: ATTACK_TILES_OPTION, section: 'assists', label: 'Attack tiles', help: 'Left-click a tile under him to attack him.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'shockwave', label: 'Volatile earth', kind: 'phase' },
      { id: 'shield', label: 'Demonic shield', kind: 'phase' },
      { id: 'burrow', label: 'Burrow', kind: 'phase' },
    ],
  },
  regions: (options) => [regionFor(delveOf(options))],
  assets,
  create: (ctx) => createFight(ctx),
};
