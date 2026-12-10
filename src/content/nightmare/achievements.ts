// The Nightmare combat achievements that fit a solo run (wiki "The Nightmare", Combat Achievements). Left out: Explosion!
// (two husks killed on one tick needs a multi-target hit), the 5-scale speed tasks (no team), Perfect Nightmare and
// A Long Trip (the spore slow and a prayer point lost leave no event), Terrible Parent (parasite heals leave no event).

import { killCount, withinSeconds } from '../../achievements/judges';
import type { EncounterAchievements } from '../../shared/achievements';

export const nightmareAchievements: EncounterAchievements = {
  tasks: [
    { id: 'nightmare_adept', tier: 'hard', name: 'Nightmare Adept', description: 'Kill The Nightmare once.', ...killCount(1) },
    { id: 'nightmare_veteran', tier: 'elite', name: 'Nightmare Veteran', description: 'Kill The Nightmare 25 times.', ...killCount(25) },
    { id: 'nightmare_master', tier: 'master', name: 'Nightmare Master', description: 'Kill The Nightmare 50 times.', ...killCount(50) },
    { id: 'sleep_tight', tier: 'elite', name: 'Sleep Tight', description: 'Kill the Nightmare solo.', ...killCount(1) },
    {
      id: 'nightmare_solo_speed_trialist', tier: 'elite', name: 'Nightmare (Solo) Speed-Trialist', description: 'Defeat the Nightmare (Solo) in less than 23 minutes.',
      // UNVERIFIED: the timer start; the whole fight is judged, wake-up countdown included.
      ...withinSeconds(23 * 60),
    },
    { id: 'nightmare_solo_speed_chaser', tier: 'master', name: 'Nightmare (Solo) Speed-Chaser', description: 'Defeat the Nightmare (Solo) in less than 19 minutes.', ...withinSeconds(19 * 60) },
    { id: 'nightmare_solo_speed_runner', tier: 'grandmaster', name: 'Nightmare (Solo) Speed-Runner', description: 'Defeat the Nightmare (Solo) in less than 16 minutes.', ...withinSeconds(16 * 60) },
  ],
};
