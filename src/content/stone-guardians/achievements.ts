// Guardians combat achievement (wiki Combat Achievements/All tasks): Dancing with Statues. The judges run on a won
// fight, i.e. both statues down, so kill credit is given.

import { hitsOnPlayer, unless } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';
import { LABEL } from './fight';

const rockDamage = (run: AchievementRun): boolean => hitsOnPlayer(run).some((h) => h.label === LABEL.rock && h.damage > 0);

export const stoneGuardiansAchievements: EncounterAchievements = {
  tasks: [
    {
      id: 'dancing_with_statues', tier: 'elite', name: 'Dancing with Statues',
      description: 'Receive kill-credit for a Stone Guardian without taking damage from falling rocks.',
      ...unless(rockDamage, 'A falling rock hit you.'),
    },
  ],
};
