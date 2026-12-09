// Yama combat achievements (wiki Combat Achievements/All tasks). Judged over a won fight of the whole encounter.
// Left out because the run cannot show them: the three average-time tasks (they need the last four kills' times);
// Shadow dancer, Fire fighter, Back so soon? and Contract Choreographer (they need the player's tile against a crash
// centre, whether a flare died to a special attack and the Judge's overhead prayer, none of which a run carries);
// No toppings, no drinks, thanks (food heals raise hitpoints without an event and a potion leaves no trace).

import { killCount } from '../../achievements/judges';
import type { EncounterAchievements } from '../../shared/achievements';
import { readOptions } from './fight';

export const yamaAchievements: EncounterAchievements = {
  tasks: [
    { id: 'yama_adept', tier: 'elite', name: 'Yama Adept', description: 'Defeat Yama once.', ...killCount(1) },
    { id: 'yama_veteran', tier: 'master', name: 'Yama Veteran', description: 'Defeat Yama 50 times.', ...killCount(50) },
    {
      id: 'contractually_unbound', tier: 'grandmaster', name: 'Contractually Unbound',
      description: 'Defeat Yama under the elevated conditions of one of his non-standard contracts.',
      check: (run) => readOptions(run.options).contract !== null,
    },
  ],
};
