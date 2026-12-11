// Scurrius, the Rat King (docs/bosses/scurrius.md). The content module's export: scurriusEncounter.

import { SETUP_OPTIONS, type AssetManifest, type Encounter } from '../../shared';
import { STAGE_SEQ, AREA_SOUND, LAIRS, LAIR_OPTION, NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { createFight } from './fight';
import { PRESETS } from './presets';

export const scurriusEncounter: Encounter = {
  info: {
    id: 'scurrius',
    name: 'Scurrius',
    subtitle: 'The Rat King - Varrock Sewers',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Scurrius',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.solo,
    showcase: { seqs: [SEQ.melee, SEQ.ranged, SEQ.magic, SEQ.stomp], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      {
        kind: 'choice', id: LAIR_OPTION, section: 'mechanics', label: 'Lair', choices: LAIRS, default: 'Solo',
        help: 'Solo is the private instance (500 hitpoints). Public is the public lair (1,500 hitpoints, harder bolts, fur balls and bricks), fought alone.',
      },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start the fight', kind: 'phase' },
      { id: 'eating', label: 'Food piles (hp 79%)', kind: 'phase' },
      { id: 'enraged', label: 'Middle of the room (hp 29%)', kind: 'phase' },
      { id: 'bricks', label: 'Stomp now', kind: 'action' },
      { id: 'rats', label: 'Call the rats', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: (): AssetManifest => ({
    npcs: Object.values(NPC),
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: [...Object.values(SOUND), ...Object.values(AREA_SOUND).map((a) => a[0])],
    regions: [REGION],
  }),
  create: (ctx) => createFight(ctx),
};
