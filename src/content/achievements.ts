// Combat achievements by encounter id (docs/achievements.md). Adding a boss's tasks = one import and one line.

import type { EncounterAchievements } from '../shared/achievements';
import { araxxorAchievements } from './araxxor/achievements';
import { chaosElementalAchievements } from './chaos-elemental/achievements';
import { chaosFanaticAchievements } from './chaos-fanatic/achievements';
import { colosseumAchievements } from './colosseum/achievements';
import { doomAchievements } from './doom/achievements';
import { dukeAchievements } from './duke/achievements';
import { hueycoatlAchievements } from './hueycoatl/achievements';
import { hunllefAchievements } from './hunllef/achievements';
import { hydraAchievements } from './hydra/achievements';
import { jadAchievements } from './jad/achievements';
import { leviathanAchievements } from './leviathan/achievements';
import { madAngelAchievements } from './mad-angel/achievements';
import { maggotKingAchievements } from './maggot-king/achievements';
import { mimicAchievements } from './mimic/achievements';
import { nightmareAchievements } from './nightmare/achievements';
import { oborAchievements } from './obor/achievements';
import { phosaniAchievements } from './phosani/achievements';
import { scurriusAchievements } from './scurrius/achievements';
import { solAchievements } from './sol/achievements';
import { stoneGuardiansAchievements } from './stone-guardians/achievements';
import { vardorvisAchievements } from './vardorvis/achievements';
import { vorkathAchievements } from './vorkath/achievements';
import { yamaAchievements } from './yama/achievements';
import { zukAchievements } from './zuk/achievements';

export const ACHIEVEMENTS: Readonly<Record<string, EncounterAchievements>> = {
  araxxor: araxxorAchievements,
  'chaos-elemental': chaosElementalAchievements,
  'chaos-fanatic': chaosFanaticAchievements,
  colosseum: colosseumAchievements,
  doom: doomAchievements,
  duke: dukeAchievements,
  hueycoatl: hueycoatlAchievements,
  hunllef: hunllefAchievements,
  hydra: hydraAchievements,
  jad: jadAchievements,
  leviathan: leviathanAchievements,
  'mad-angel': madAngelAchievements,
  'maggot-king': maggotKingAchievements,
  mimic: mimicAchievements,
  nightmare: nightmareAchievements,
  obor: oborAchievements,
  phosani: phosaniAchievements,
  scurrius: scurriusAchievements,
  sol: solAchievements,
  'stone-guardians': stoneGuardiansAchievements,
  vardorvis: vardorvisAchievements,
  vorkath: vorkathAchievements,
  yama: yamaAchievements,
  zuk: zukAchievements,
};
