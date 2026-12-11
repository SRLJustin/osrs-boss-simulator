// Vet'ion and Calvar'ion (docs/bosses/vetion.md). The content module's export: vetionEncounter.

import { SETUP_OPTIONS, type AssetManifest, type Encounter } from '../../shared';
import { STAGE_SEQ, AREA_SOUND, BOSS_OPTION, NPC, PLANE, ROOMS, SEQ, SPOT, STATS, VARIANTS, variantOf } from './data';
import { createFight } from './fight';
import { PRESETS } from './presets';

export const vetionEncounter: Encounter = {
  info: {
    id: 'vetion',
    name: "Vet'ion",
    subtitle: "Vet'ion's Rest - Wilderness",
    wikiUrl: "https://oldschool.runescape.wiki/w/Vet'ion",
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.vetion,
    showcase: { seqs: [SEQ.magic, SEQ.melee, SEQ.bash, SEQ.summon], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      {
        kind: 'choice', id: BOSS_OPTION, section: 'mechanics', label: 'Boss', choices: VARIANTS, default: "Vet'ion",
        help: "Vet'ion (255 hitpoints a form) in his rest, or Calvar'ion, the lesser one (150 hitpoints, weaker lightning and bash) in the Skeletal Tomb.",
      },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Start the fight', kind: 'phase' },
      { id: 'hounds', label: 'Hounds (hp 50%)', kind: 'phase' },
      { id: 'enraged', label: 'Enraged form', kind: 'phase' },
      { id: 'lightning', label: 'Lightning now', kind: 'action' },
      { id: 'bash', label: 'Shield bash now', kind: 'action' },
    ],
  },
  regions: (o) => [ROOMS[variantOf(o)].region],
  planes: () => [PLANE],
  assets: (o): AssetManifest => {
    const ids = STATS[variantOf(o)].ids;
    return {
      npcs: [...new Set([NPC.vetion, ...Object.values(ids)])],
      seqs: Object.values(SEQ),
      spotAnims: Object.values(SPOT),
      sounds: Object.values(AREA_SOUND).map((a) => a[0]),
      regions: [ROOMS[variantOf(o)].region],
    };
  },
  create: (ctx) => createFight(ctx),
};
