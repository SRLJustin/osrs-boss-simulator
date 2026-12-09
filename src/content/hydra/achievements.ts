// Alchemical Hydra combat achievements (wiki Combat Achievements/All tasks, tiers and wording checked 2026-12-10).
// Judged on the hit labels the fight emits ('Hydra lightning', 'Hydra fire' = the flame wall and tracking fire,
// 'Poison pool'). Left out as a run carries no way to see them: Mixing Correctly (empowering is fight state, no
// event), The Flame Skipper (a wall spawned is no event), No Pressure (weapon and hitpoints level are not in a run),
// Working Overtime (kills in a row without leaving the room; the progress is a lifetime count).
// UNVERIFIED: where the game's kill timer starts; a kill is timed from the fight's first tick.

import { hitsOnPlayer, killCount, ticksIn, unless } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';

const hitBy = (label: string) => (run: AchievementRun): boolean => hitsOnPlayer(run).some((h) => h.label === label);

/** Met by a kill that took strictly less than `seconds` (the wiki says "less than"), failed as the fight reaches it. */
const under = (seconds: number) => ({
  check: (run: AchievementRun): boolean => run.durationTicks < ticksIn(seconds),
  failed: (run: AchievementRun): string | false => run.durationTicks >= ticksIn(seconds) && 'Too slow.',
});

export const hydraAchievements: EncounterAchievements = {
  tasks: [
    { id: 'alchemical_veteran', tier: 'elite', name: 'Alchemical Veteran', description: 'Kill the Alchemical Hydra 75 times.', ...killCount(75) },
    { id: 'alchemical_master', tier: 'master', name: 'Alchemical Master', description: 'Kill the Alchemical Hydra 150 times.', ...killCount(150) },
    {
      id: 'unrequired_antipoisons', tier: 'master', name: 'Unrequired Antipoisons', description: 'Kill the Alchemical Hydra without being hit by the acid pool attack.',
      ...unless(hitBy('Poison pool'), 'You were hit by the acid pool attack.'),
    },
    {
      id: 'lightning_lure', tier: 'master', name: 'Lightning Lure', description: 'Kill the Alchemical Hydra without being hit by the lightning attack.',
      ...unless(hitBy('Hydra lightning'), 'You were hit by the lightning attack.'),
    },
    {
      id: 'dont_flame_me', tier: 'master', name: "Don't Flame Me", description: 'Kill the Alchemical Hydra without being hit by the flame wall attack.',
      ...unless(hitBy('Hydra fire'), 'You were hit by the flame wall attack.'),
    },
    {
      id: 'alcleanical_hydra', tier: 'master', name: 'Alcleanical Hydra', description: 'Kill the Alchemical Hydra without taking any damage.',
      ...unless((run) => hitsOnPlayer(run).some((h) => h.damage > 0), 'You took damage.'),
    },
    { id: 'alchemical_speed_chaser', tier: 'master', name: 'Alchemical Speed-Chaser', description: 'Kill the Alchemical Hydra in less than 1 minute 45 seconds.', ...under(105) },
    { id: 'alchemical_speed_runner', tier: 'grandmaster', name: 'Alchemical Speed-Runner', description: 'Kill the Alchemical Hydra in less than 1 minute 20 seconds.', ...under(80) },
  ],
};
