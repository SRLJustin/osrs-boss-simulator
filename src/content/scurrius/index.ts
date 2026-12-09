// Scurrius, the Rat King (docs/bosses/scurrius.md). The content module's export: scurriusEncounter.

import { ATTACK_TILES_OPTION, PRAYER_HELPER_OPTION, SETUP_OPTIONS, type AssetManifest, type Encounter } from '../../shared';
import { AREA_SOUND, LAIRS, LAIR_OPTION, NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { OV, createFight } from './fight';
import { PRESETS } from './presets';

const ov = (id: string, label: string, help: string) => ({ kind: 'toggle', id, section: 'assists', label, help, default: true }) as const;

export const scurriusEncounter: Encounter = {
  info: {
    id: 'scurrius',
    name: 'Scurrius',
    subtitle: 'The Rat King - Varrock Sewers',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Scurrius',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.solo,
    options: [
      ...SETUP_OPTIONS,
      {
        kind: 'choice', id: LAIR_OPTION, section: 'mechanics', label: 'Lair', choices: LAIRS, default: 'Solo',
        help: 'Solo is the private instance (500 hitpoints). Public is the public lair (1,500 hitpoints, harder bolts, fur balls and bricks), fought alone.',
      },
      { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: 'Protect from Melee while he is beside you, and each bolt or fur ball until it lands.', default: true },
      ov(OV.marker, 'Boss marker', 'His 3x3.'),
      ov(OV.ticks, 'Attack ticks', 'Ticks to his next attack, at his feet below the hitsplats.'),
      ov(OV.bricks, 'Falling bricks', 'Each stomp\'s rubble tiles, counted to the last tick to step off.'),
      { kind: 'toggle', id: ATTACK_TILES_OPTION, section: 'assists', label: 'Attack tiles', help: 'Left-click a tile under him to attack him.', default: true },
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
