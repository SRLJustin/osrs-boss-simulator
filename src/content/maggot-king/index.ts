// The Maggot King (Vampyrium, after The Blood Moon Rises; docs/bosses/maggot-king.md). The content module's export:
// maggotKingEncounter.

import { PRAYER_HELPER_OPTION, SETUP_OPTIONS, type Encounter } from '../../shared';
import { LOC, NPC, REGION, SEQ, SOUND, SPOT } from './data';
import { POISON_IMMUNE_OPTION, createFight } from './fight';
import { PRESETS } from './presets';

/** Walk seqs of his npc def (C): sideways and backwards, which the renderer picks by his move. */
const WALK_SEQS = [13932, 13931, 13929] as const;

export const maggotKingEncounter: Encounter = {
  info: {
    id: 'maggot-king',
    name: 'Maggot King',
    subtitle: 'Vampyrium',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Maggot_King',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.king,
    options: [
      ...SETUP_OPTIONS,
      {
        kind: 'toggle', id: POISON_IMMUNE_OPTION, section: 'mechanics', label: 'Poison immunity', default: true,
        help: 'Serpentine helm and anti-venom+: his ranged spit and the poisonous bile do not poison you (the bile still hits and wears the immunity).',
      },
      { kind: 'toggle', id: PRAYER_HELPER_OPTION, section: 'assists', label: 'Prayer helper', help: 'The protection prayer for each spit and slam until it lands.', default: true },
    ],
    presets: PRESETS,
    practice: [
      { id: 'larvae', label: 'Larvae (hp 1245)', kind: 'phase' },
      { id: 'melee', label: 'Head slams (hp 980)', kind: 'phase' },
      { id: 'fill', label: 'Four larvae (hp 289)', kind: 'phase' },
      { id: 'final', label: 'Final stand (hp 300)', kind: 'phase' },
      { id: 'screech', label: 'Screech now', kind: 'action' },
    ],
  },
  regions: () => [REGION],
  assets: () => ({
    npcs: Object.values(NPC),
    seqs: [...Object.values(SEQ), ...WALK_SEQS],
    spotAnims: Object.values(SPOT),
    sounds: Object.values(SOUND),
    regions: [REGION],
    locs: Object.values(LOC),
  }),
  create: (ctx) => createFight(ctx),
};
