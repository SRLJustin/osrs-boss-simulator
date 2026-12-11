// Chaos Elemental combat achievements (wiki Chaos_Elemental, Combat Achievements). Left out: Hoarder (no item
// unequipped): Madness takes items off, but the judges see only combat events and no event says so.

import { hitsOnPlayer, killCount, unless } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';
import { LABEL } from './fight';

const LABELS: readonly string[] = Object.values(LABEL);
/** Any damage from his attacks. */
const damaged = (run: AchievementRun): boolean => hitsOnPlayer(run).some((h) => h.damage > 0 && LABELS.includes(h.label));

export const chaosElementalAchievements: EncounterAchievements = {
  tasks: [
    {
      id: 'the_flincher', tier: 'hard', name: 'The Flincher',
      description: 'Kill the Chaos Elemental without taking any damage from its attacks.',
      ...unless(damaged, 'Its attack hit you.'),
    },
    { id: 'chaos_elemental_adept', tier: 'hard', name: 'Chaos Elemental Adept', description: 'Kill the Chaos Elemental 10 times.', ...killCount(10) },
    { id: 'chaos_elemental_veteran', tier: 'elite', name: 'Chaos Elemental Veteran', description: 'Kill the Chaos Elemental 25 times.', ...killCount(25) },
  ],
};
