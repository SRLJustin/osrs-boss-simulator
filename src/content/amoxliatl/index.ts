// Amoxliatl, the frost nagua of the Ruins of Tapoyauik (docs/bosses/amoxliatl.md). The content module's export.

import { SETUP_OPTIONS, type AssetManifest, type Encounter } from '../../shared';
import { STAGE_SEQ, AREA_SOUND, LOC, NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { FIRST_SPECIALS, SPECIAL_OPTION, createFight } from './fight';
import { PRESETS } from './presets';

export const amoxliatlEncounter: Encounter = {
  info: {
    id: 'amoxliatl',
    name: 'Amoxliatl',
    subtitle: 'Guardian of Tapoyauik - Twilight Temple, Varlamore',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Amoxliatl',
    tags: ['Boss'],
    lobbyNpcId: NPC.boss,
    showcase: { seqs: [SEQ.attack, SEQ.point, SEQ.summon], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      {
        kind: 'choice', id: SPECIAL_OPTION, section: 'mechanics', label: 'First special', choices: FIRST_SPECIALS, default: 'Random',
        help: 'Her first special attack; after it she alternates between Icicle Crash and Unstable Ice.',
      },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start the fight', kind: 'phase' },
      { id: 'icicle', label: 'Icicle Crash now', kind: 'action' },
      { id: 'unstable', label: 'Unstable Ice now', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: (): AssetManifest => ({
    npcs: Object.values(NPC),
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    locs: Object.values(LOC),
    sounds: [...Object.values(SOUND), ...Object.values(AREA_SOUND).map((a) => a[0])],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
