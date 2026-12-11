// Chaos Fanatic combat achievements (wiki Chaos_Fanatic, Combat Achievements). Left out: Praying to the Gods (10 kills
// without a prayer-restoring potion or leaving the Wilderness: needs a record of drinks across kills).

import { hitsOnPlayer, killCount, unless } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';
import { LABEL } from './fight';

/** Any explosion hit counts, a 0 included ("being hit"). */
const blasted = (run: AchievementRun): boolean => hitsOnPlayer(run).some((h) => h.label === LABEL.explosion);

export const chaosFanaticAchievements: EncounterAchievements = {
  tasks: [
    {
      id: 'sorry_what_was_that', tier: 'medium', name: 'Sorry, What Was That?',
      description: 'Kill the Chaos Fanatic without anyone being hit by his explosion attack.',
      ...unless(blasted, 'His explosion hit you.'),
    },
    { id: 'chaos_fanatic_champion', tier: 'medium', name: 'Chaos Fanatic Champion', description: 'Kill the Chaos Fanatic 10 times.', ...killCount(10) },
    { id: 'chaos_fanatic_adept', tier: 'hard', name: 'Chaos Fanatic Adept', description: 'Kill the Chaos Fanatic 25 times.', ...killCount(25) },
  ],
};
