// Combat achievements by encounter id (docs/achievements.md). Adding a boss's tasks = one import and one line.

import type { EncounterAchievements } from '../shared/achievements';
import { araxxorAchievements } from './araxxor/achievements';
import { dukeAchievements } from './duke/achievements';
import { jadAchievements } from './jad/achievements';
import { leviathanAchievements } from './leviathan/achievements';
import { solAchievements } from './sol/achievements';
import { vardorvisAchievements } from './vardorvis/achievements';
import { yamaAchievements } from './yama/achievements';
import { zukAchievements } from './zuk/achievements';

export const ACHIEVEMENTS: Readonly<Record<string, EncounterAchievements>> = {
  araxxor: araxxorAchievements,
  duke: dukeAchievements,
  jad: jadAchievements,
  leviathan: leviathanAchievements,
  sol: solAchievements,
  vardorvis: vardorvisAchievements,
  yama: yamaAchievements,
  zuk: zukAchievements,
};
