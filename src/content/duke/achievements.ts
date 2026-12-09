// Duke Sucellus combat achievements (wiki Combat Achievements/All tasks). Left out: Perfect Duke Sucellus (5 perfect
// kills in one visit: the tracker keeps clean kills only), Cold Feet (needs to know the player ran, which a run does
// not carry), Mirror Image (needs the tick of each of his attacks, which a run does not carry).

import { killCount, ticksIn } from '../../achievements/judges';
import type { AchievementRun, AchievementTask, EncounterAchievements } from '../../shared/achievements';
import { MODE_OPTION } from './fight';

// UNVERIFIED: the speed tasks are read as "less than" the time (a kill of exactly the time fails), timed by the
// fight's own clock, and met on either mode.
const speed = (seconds: number): Pick<AchievementTask, 'check' | 'failed'> => {
  const limit = ticksIn(seconds - 0.6);
  return { check: (run) => run.durationTicks <= limit, failed: (run) => run.durationTicks > limit && 'Too slow.' };
};

const awakened = (run: AchievementRun): boolean => run.options[MODE_OPTION] !== 'Normal';

export const dukeAchievements: EncounterAchievements = {
  tasks: [
    { id: 'duke_speed_trialist', tier: 'elite', name: 'Duke Sucellus Speed-Trialist', description: 'Kill Duke Sucellus in less than 1:00 minutes.', ...speed(60) },
    { id: 'duke_adept', tier: 'elite', name: 'Duke Sucellus Adept', description: 'Kill Duke Sucellus once.', ...killCount(1) },
    { id: 'duke_speed_chaser', tier: 'master', name: 'Duke Sucellus Speed-Chaser', description: 'Kill Duke Sucellus in less than 50 seconds.', ...speed(50) },
    { id: 'duke_master', tier: 'master', name: 'Duke Sucellus Master', description: 'Kill Duke Sucellus 50 times.', ...killCount(50) },
    { id: 'duke_sleeper', tier: 'grandmaster', name: 'Duke Sucellus Sleeper', description: 'Kill Awakened Duke Sucellus.', check: awakened },
    { id: 'duke_speed_runner', tier: 'grandmaster', name: 'Duke Sucellus Speed-Runner', description: 'Kill Duke Sucellus in less than 40 seconds.', ...speed(40) },
  ],
};
