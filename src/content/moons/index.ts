// The Moons of Peril in Neypotzli (docs/bosses/moons.md): Blood Moon, Blue Moon and Eclipse Moon, one per variant.
// The content module's export: moonsEncounter.

import { SETUP_OPTIONS, type AssetManifest, type Encounter, type EncounterOptions } from '../../shared';
import { STAGE_SEQ, BLOOD_SIGILS, LOC, MOONS, MOON_OPTION, NPC, SEQ, SOUND_IDS, SPOT } from './data';
import { createFight, readMoon } from './fight';
import { PRESETS } from './presets';

const seqsOf = (o: Readonly<Record<string, number>>): number[] => Object.values(o);
const ALL_SEQS = [...new Set([
  ...seqsOf(SEQ.blood), ...seqsOf(SEQ.eclipse), ...seqsOf(SEQ.blue),
  ...(Object.values(SEQ) as unknown[]).filter((v): v is number => typeof v === 'number'),
])];

export const moonsEncounter: Encounter = {
  info: {
    id: 'moons',
    name: 'Moons of Peril',
    subtitle: 'Neypotzli - Blood Moon, Blue Moon and Eclipse Moon',
    wikiUrl: 'https://oldschool.runescape.wiki/w/Moons_of_Peril',
    tags: ['Boss', 'Available'],
    lobbyNpcId: NPC.bloodMoon,
    // 13011's def has no stand seq and size 1: stand her as the fight does, on the wire id 13016's size and stand.
    lobbyStand: { size: 5, standSeq: SEQ.blood.stand },
    // Blood Moon combo (standard attack), magic (jaguar drain), melee: skeleton 2244 like her stand seq 10999.
    showcase: { seqs: [SEQ.blood.combo, SEQ.blood.magic, SEQ.blood.melee], ...STAGE_SEQ },
    options: [...SETUP_OPTIONS],
    presets: [...PRESETS.blood, ...PRESETS.blue, ...PRESETS.eclipse],
    practice: [
      { id: 'block', label: 'Start of a glyph block', kind: 'phase' },
      { id: 'newMoon', label: 'New moon special (jaguars / frost storm / searing rays)', kind: 'phase' },
      { id: 'fullMoon', label: 'Full moon special (blood rain / weapon freeze / clones)', kind: 'phase' },
    ],
    variants: {
      optionId: MOON_OPTION,
      title: 'Choose a moon',
      list: [
        { value: 'Blood Moon', label: 'Blood Moon', key: '1', subtitle: 'Neypotzli - Blood Moon', help: 'Heals off every hit. Blood jaguars and blood rain.', presets: PRESETS.blood },
        { value: 'Blue Moon', label: 'Blue Moon', key: '2', subtitle: 'Neypotzli - Blue Moon', help: 'Freezes your joints. Weapon freeze and the frost storm.', presets: PRESETS.blue },
        { value: 'Eclipse Moon', label: 'Eclipse Moon', key: '3', subtitle: 'Neypotzli - Eclipse Moon', help: 'Blinds your attacks. Searing rays and the clones.', presets: PRESETS.eclipse },
      ],
    },
  },
  regions: (o: EncounterOptions) => [MOONS[readMoon(o)].region],
  assets: (o: EncounterOptions): AssetManifest => {
    const m = MOONS[readMoon(o)];
    return {
      npcs: [NPC.bloodMoon, m.npcId, NPC.glyph, NPC.jaguar, NPC.frozenWeapons, NPC.crackedIce, NPC.storm, NPC.shield, NPC.eclipseMoon, NPC.tracker],
      seqs: ALL_SEQS,
      spotAnims: Object.values(SPOT),
      locs: [...Object.values(LOC), ...BLOOD_SIGILS.map(([id]) => id)],
      sounds: [...SOUND_IDS],
      regions: [m.region],
    };
  },
  create: (ctx) => createFight(ctx),
};
