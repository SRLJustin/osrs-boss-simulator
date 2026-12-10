// Obor combat achievements (wiki Obor, Combat Achievements). Left out: the chest tasks (no chest in a run), Sleeping
// Giant (no freeze state in the run), Fighting as Intended (free-to-play world) and Back to the Wall (no push log).

import { hitsOnPlayer } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';
import { LABEL } from './fight';

/** A hit of his that did damage with no protection prayer against it. */
const offPrayer = (run: AchievementRun): boolean =>
  hitsOnPlayer(run).some((h) => (h.label === LABEL.melee || h.label === LABEL.ranged) && h.damage > 0 && h.prayed === null);

export const oborAchievements: EncounterAchievements = {
  tasks: [
    {
      id: 'squashing_the_giant', tier: 'medium', name: 'Squashing the Giant', description: 'Kill Obor without taking any damage off prayer.',
      check: (run) => !offPrayer(run),
      failed: (run) => offPrayer(run) && 'You took damage off prayer.',
    },
  ],
};
