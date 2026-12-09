// Leviathan combat achievements (wiki Combat Achievements/All tasks). Left out: Perfect Leviathan (5 perfect kills in
// one visit: the tracker keeps clean kills only), Serpentine Solo (a stun is not in a run's events), Unconventional
// (an attack event does not carry its ammunition). The speed tasks' "without a slayer task" is moot: the sim has none.

import { killCount, ticksIn } from '../../achievements/judges';
import type { AchievementRun, AchievementTask, EncounterAchievements } from '../../shared/achievements';
import { MODE_OPTION } from './data';

// UNVERIFIED: the speed tasks are read as "less than" the time (a kill of exactly the time fails), timed by the
// fight's own clock, and met on either mode.
const speed = (seconds: number): Pick<AchievementTask, 'check' | 'failed'> => {
  const limit = ticksIn(seconds - 0.6);
  return { check: (run) => run.durationTicks <= limit, failed: (run) => run.durationTicks > limit && 'Too slow.' };
};

const awakened = (run: AchievementRun): boolean => run.options[MODE_OPTION] !== 'Normal';

export const leviathanAchievements: EncounterAchievements = {
  tasks: [
    { id: 'leviathan_speed_trialist', tier: 'elite', name: 'Leviathan Speed-Trialist', description: 'Kill the Leviathan in less than 1:50.', ...speed(110) },
    { id: 'leviathan_adept', tier: 'elite', name: 'Leviathan Adept', description: 'Kill the Leviathan once.', ...killCount(1) },
    { id: 'leviathan_speed_chaser', tier: 'master', name: 'Leviathan Speed-Chaser', description: 'Kill the Leviathan in less than 1:25.', ...speed(85) },
    { id: 'leviathan_master', tier: 'master', name: 'Leviathan Master', description: 'Kill the Leviathan 50 times.', ...killCount(50) },
    { id: 'leviathan_sleeper', tier: 'grandmaster', name: 'Leviathan Sleeper', description: 'Kill the Awakened Leviathan.', check: awakened },
    { id: 'leviathan_speed_runner', tier: 'grandmaster', name: 'Leviathan Speed-Runner', description: 'Kill the Leviathan in less than 1:10.', ...speed(70) },
  ],
};
