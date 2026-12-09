// Combat achievements by encounter id (docs/achievements.md). Adding a boss's tasks = one import and one line.

import type { EncounterAchievements } from '../shared/achievements';
import { jadAchievements } from './jad/achievements';
import { leviathanAchievements } from './leviathan/achievements';
import { solAchievements } from './sol/achievements';
import { vardorvisAchievements } from './vardorvis/achievements';
import { yamaAchievements } from './yama/achievements';
import { zukAchievements } from './zuk/achievements';

export const ACHIEVEMENTS: Readonly<Record<string, EncounterAchievements>> = {
  jad: jadAchievements,
  leviathan: leviathanAchievements,
  sol: solAchievements,
  vardorvis: vardorvisAchievements,
  yama: yamaAchievements,
  zuk: zukAchievements,
};
