// The Giant Mole, Mole Hole under Falador Park (docs/bosses/giant-mole.md). The content module's export: giantMoleEncounter.

import { SETUP_OPTIONS, type AssetManifest, type Encounter } from '../../shared';
import { STAGE_SEQ, AREA_SOUND, NPC, PLANE, REGIONS, SEQ, SOUND, SPOT } from './data';
import { BABIES_OPTION, BURROW_OPTION, LIGHTS, LIGHT_OPTION, createFight } from './fight';
import { PRESETS } from './presets';

export const giantMoleEncounter: Encounter = {
  info: {
    id: 'giant-mole',
    name: 'Giant Mole',
    subtitle: 'Mole Hole - Falador Park',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Giant_Mole',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.mole,
    showcase: { seqs: [SEQ.attack, SEQ.burrowDown, SEQ.burrowUp], ...STAGE_SEQ },
    options: [
      ...SETUP_OPTIONS,
      {
        kind: 'choice', id: LIGHT_OPTION, section: 'mechanics', label: 'Light source', choices: LIGHTS, default: 'Covered',
        help: 'Covered: a lantern or the Fire of Eternal Light, the mud cannot put it out. Open: a candle or torch, the mud she throws as she digs can put it out, and the lair goes dark.',
      },
      { kind: 'toggle', id: BURROW_OPTION, section: 'mechanics', label: 'Burrowing', help: 'Below half health each hit can make her dig away and come up elsewhere in the lair.', default: true },
      { kind: 'toggle', id: BABIES_OPTION, section: 'mechanics', label: 'Baby moles', help: 'The harmless baby moles wander the lair.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'start', label: 'Back to the start', kind: 'phase' },
      { id: 'half', label: 'Half health (she can burrow)', kind: 'phase' },
      { id: 'burrow', label: 'Burrow now', kind: 'action' },
      { id: 'relight', label: 'Relight your light', kind: 'action' },
    ],
  },
  regions: () => [...REGIONS],
  planes: () => [PLANE],
  assets: (): AssetManifest => ({
    npcs: Object.values(NPC),
    seqs: Object.values(SEQ),
    spotAnims: Object.values(SPOT),
    sounds: [...Object.values(SOUND), ...Object.values(AREA_SOUND)],
    regions: [...REGIONS],
  }),
  create: (ctx) => createFight(ctx),
};
