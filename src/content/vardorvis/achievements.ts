// Vardorvis combat achievements (wiki Combat Achievements/All tasks). Left out: Perfect Vardorvis (5 perfect kills
// in one visit: the tracker keeps clean kills only, not perfect ones), Axe Enthusiast (needs the player's tile each
// tick, which a run does not carry), Budget Cutter (needs item prices).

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

export const vardorvisAchievements: EncounterAchievements = {
  tasks: [
    { id: 'vardorvis_speed_trialist', tier: 'elite', name: 'Vardorvis Speed-Trialist', description: 'Kill Vardorvis in less than 1:15 minutes.', ...speed(75) },
    { id: 'vardorvis_adept', tier: 'elite', name: 'Vardorvis Adept', description: 'Kill Vardorvis once.', ...killCount(1) },
    { id: 'vardorvis_speed_chaser', tier: 'master', name: 'Vardorvis Speed-Chaser', description: 'Kill Vardorvis in less than 1:05.', ...speed(65) },
    { id: 'vardorvis_master', tier: 'master', name: 'Vardorvis Master', description: 'Kill Vardorvis 50 times.', ...killCount(50) },
    { id: 'vardorvis_sleeper', tier: 'grandmaster', name: 'Vardorvis Sleeper', description: 'Kill Awakened Vardorvis.', check: awakened },
    { id: 'vardorvis_speed_runner', tier: 'grandmaster', name: 'Vardorvis Speed-Runner', description: 'Kill Vardorvis in less than 0:55.', ...speed(55) },
  ],
};
