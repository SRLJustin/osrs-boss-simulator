// Mad Angel combat achievements (wiki Combat Achievements). Judged here: the two kill counts and Perfect Mad Angel.
// Left out, the sim does not model or report what they read: Mad Angel Speed-Runner (kill times across visits),
// This Is Madness (leaving her arena), The Pen Is Mightier (worn weapon is not in a run), Dancing Queen, Smite Fight
// and Juggling Act (the enhanced-attack rewards and blast bounces are not events).

import { allEvents, killCount, unless } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';

/** Hit labels of her specials (fight.ts); her standard swing is not avoidable (Protect from Melee leaves up to 5). */
const SPECIAL_LABELS: ReadonlySet<string> = new Set(['Mad Angel sweep', 'Mad Angel explosion', 'Mad Angel smite']);

// UNVERIFIED reading of "avoidable": any damage from a special; a smite blocked by the prayer deals 0 and passes.
const tookSpecial = (run: AchievementRun): boolean =>
  allEvents(run).some((e) => e.kind === 'hit' && e.target.kind === 'player' && e.damage > 0 && SPECIAL_LABELS.has(e.label));

export const madAngelAchievements: EncounterAchievements = {
  tasks: [
    { id: 'mad_angel_adept', tier: 'medium', name: 'Mad Angel Adept', description: 'Kill the Mad Angel 25 times.', ...killCount(25) },
    { id: 'mad_angel_veteran', tier: 'hard', name: 'Mad Angel Veteran', description: 'Kill the Mad Angel 50 times.', ...killCount(50) },
    {
      id: 'perfect_mad_angel', tier: 'hard', name: 'Perfect Mad Angel', description: 'Kill the Mad Angel without taking any avoidable damage.',
      ...unless(tookSpecial, 'You took avoidable damage.'),
    },
  ],
};
