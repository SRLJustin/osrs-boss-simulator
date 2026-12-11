// The Mimic combat achievements (wiki "The Mimic" Combat Achievements: one task).

import { killCount } from '../../achievements/judges';
import type { EncounterAchievements } from '../../shared/achievements';

export const mimicAchievements: EncounterAchievements = {
  tasks: [{ id: 'mimic_veteran', tier: 'elite', name: 'Mimic Veteran', description: 'Kill the Mimic once.', ...killCount(1) }],
};
