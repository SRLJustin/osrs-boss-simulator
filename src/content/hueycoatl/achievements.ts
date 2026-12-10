// The Hueycoatl combat achievements (W The Hueycoatl "Combat Achievements"). Left out as a run's events cannot show
// them: You're a wizard and Is it a bird? (an attack event does not carry the spell or weapon), I'm your son (worn
// armour), Pillar Lover (the braziers need a team, docs/bosses/hueycoatl.md), Perfect Hueycoatl (five perfect kills
// without leaving: the record keeps clean-kill counts only). The three speed tasks differ only by team size; a sim
// run is solo, so one kill in 2:30 meets all three.

import { killCount, withinSeconds } from '../../achievements/judges';
import type { EncounterAchievements } from '../../shared/achievements';

/** W "Kill the Hueycoatl in 2:30", read as at most 2:30 by the fight's own clock (UNVERIFIED: the game's timer start). */
const SPEED = 150;

export const hueycoatlAchievements: EncounterAchievements = {
  tasks: [
    { id: 'hueycoatl_champion', tier: 'medium', name: 'Hueycoatl Champion', description: 'Kill the Hueycoatl once.', ...killCount(1) },
    { id: 'hueycoatl_adept', tier: 'hard', name: 'Hueycoatl Adept', description: 'Kill the Hueycoatl 10 times.', ...killCount(10) },
    { id: 'hueycoatl_veteran', tier: 'elite', name: 'Hueycoatl Veteran', description: 'Kill the Hueycoatl 25 times.', ...killCount(25) },
    { id: 'hueycoatl_speed_trialist', tier: 'elite', name: 'Hueycoatl Speed-Trialist', description: 'Kill the Hueycoatl in 2:30.', ...withinSeconds(SPEED) },
    {
      id: 'hueycoatl_speed_chaser', tier: 'master', name: 'Hueycoatl Speed-Chaser', description: 'Kill the Hueycoatl in 2:30 with five or fewer players.',
      ...withinSeconds(SPEED),
    },
    {
      id: 'hueycoatl_speed_runner', tier: 'grandmaster', name: 'Hueycoatl Speed-Runner', description: 'Kill the Hueycoatl in 2:30 with three or fewer players.',
      ...withinSeconds(SPEED),
    },
  ],
};
