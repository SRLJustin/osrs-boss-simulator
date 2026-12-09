// Combat achievements by encounter id (docs/achievements.md). Adding a boss's tasks = one import and one line.

import type { EncounterAchievements } from '../shared/achievements';
import { jadAchievements } from './jad/achievements';
import { yamaAchievements } from './yama/achievements';

export const ACHIEVEMENTS: Readonly<Record<string, EncounterAchievements>> = {
  jad: jadAchievements,
  yama: yamaAchievements,
};
