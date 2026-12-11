// The Mimic (docs/bosses/mimic.md). The content module's export: mimicEncounter.

import { SETUP_OPTIONS, type AssetManifest, type Encounter } from '../../shared';
import { STAGE_SEQ, NPC, PLANE, REGION, SEQ, SPOT } from './data';
import { createFight } from './fight';
import { PRESETS } from './presets';

export const mimicEncounter: Encounter = {
  info: {
    id: 'mimic',
    name: 'The Mimic',
    subtitle: "Treasure Trails - Watson's house",
    wikiUrl: 'https://oldschool.runescape.wiki/w/The_Mimic',
    tags: ['Boss', 'Unfinished'],
    lobbyNpcId: NPC.mimic,
    showcase: { seqs: [SEQ.melee, SEQ.candy], ...STAGE_SEQ },
    options: [...SETUP_OPTIONS],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start the fight', kind: 'phase' },
      { id: 'candy', label: 'Throw candy now', kind: 'action' },
      { id: 'stomp', label: 'Step onto you now', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  planes: () => [PLANE],
  assets: (): AssetManifest => ({
    npcs: Object.values(NPC),
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
