// Sol Heredit combat achievements (wiki Combat Achievements/All tasks). The sim is his wave on its own, so "Defeat Sol
// Heredit" stands for his kill here. Left out because the run cannot show them: I Brought Mine Too (attack events
// carry no weapon), Slow Dancing in the Sand (no running in the run), Reinforcements (the sim has no Quartet or
// Solarflare), Showboating (no Fortis Salute emote) and the Colosseum's other waves and speed tasks.

import { hitsOnPlayer, killCount } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';

const FOOTWORK_LABELS: readonly string[] = ['Sol Heredit spear', 'Sol Heredit shield', 'Sol Heredit grapple', 'Sol Heredit triple'];

const footworkHit = (run: AchievementRun): boolean => hitsOnPlayer(run).some((h) => h.damage > 0 && FOOTWORK_LABELS.includes(h.label));

export const solAchievements: EncounterAchievements = {
  tasks: [
    { id: 'sportsmanship', tier: 'master', name: 'Sportsmanship', description: 'Defeat Sol Heredit once.', ...killCount(1) },
    { id: 'colosseum_grand_champion', tier: 'grandmaster', name: 'Colosseum Grand Champion', description: 'Defeat Sol Heredit 10 times.', ...killCount(10) },
    {
      id: 'perfect_footwork', tier: 'grandmaster', name: 'Perfect Footwork',
      description: 'Defeat Sol Heredit without taking any damage from his Spear, Shield, Grapple or Triple Attack.',
      check: (run) => !footworkHit(run),
      failed: (run) => footworkHit(run) && 'You took damage from his spear, shield, grapple or triple attack.',
    },
  ],
};
