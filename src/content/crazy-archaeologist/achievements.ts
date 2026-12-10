// Crazy archaeologist combat achievements (wiki Crazy_archaeologist, Combat Achievements: all four tasks).

import { hitsOnPlayer, killCount, playerAttacks, unless } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';
import { LABEL } from './fight';

/** Any Rain of knowledge! hit counts, a 0 included ("being hit"). */
const learned = (run: AchievementRun): boolean => hitsOnPlayer(run).some((h) => h.label === LABEL.book);

export const crazyArchaeologistAchievements: EncounterAchievements = {
  tasks: [
    { id: 'crazy_archaeologist_champion', tier: 'medium', name: 'Crazy Archaeologist Champion', description: 'Kill the Crazy Archaeologist 10 times.', ...killCount(10) },
    {
      id: 'id_rather_not_learn', tier: 'medium', name: "I'd Rather Not Learn",
      description: 'Kill the Crazy Archaeologist without anyone being hit by his "Rain of Knowledge" attack.',
      ...unless(learned, 'His Rain of knowledge! hit you.'),
    },
    {
      id: 'mage_of_the_ruins', tier: 'medium', name: 'Mage of the Ruins', description: 'Kill the Crazy Archaeologist with only magical attacks.',
      check: (run) => playerAttacks(run).length > 0 && playerAttacks(run).every((a) => a.style === 'magic'),
      failed: (run) => playerAttacks(run).some((a) => a.style !== 'magic') && 'You attacked with something other than magic.',
    },
    { id: 'crazy_archaeologist_adept', tier: 'hard', name: 'Crazy Archaeologist Adept', description: 'Kill the Crazy Archaeologist 25 times.', ...killCount(25) },
  ],
};
