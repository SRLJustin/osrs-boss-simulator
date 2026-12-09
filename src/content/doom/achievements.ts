// Doom of Mokhaiotl combat achievements (wiki Combat Achievements/All tasks). A fight here is one delve, chosen in the
// setup, and the sim goes to delve 8, so a kill at a delve stands for reaching it.
// Left out: It's Dark Down Here (delve 16 is not modelled); Exposed Doom (a melee punish during the charge is not in the
// events); Mopping up (acid pools cleared are not in the events); Doom Chaser, Doom Racer, Grub Patrol, Perfect Doom,
// Mine's Better, The Praying Mantis, Duel of Mokhaiotl and Darkness Is Your Ally? (they span delves 1-8 as one run,
// the sim fights one delve).

import { withinSeconds } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';
import { NPC } from './data';
import { delveOf } from '.';

/** A burrow that has ended: a tick with him burrowed, then a later tick with him up in another form. */
const burrowEnded = (run: AchievementRun): boolean => {
  let burrowed = false;
  for (const t of run.ticks) {
    if (t.npcs.some((n) => n.id === NPC.burrowed && !n.dead)) burrowed = true;
    else if (burrowed && t.npcs.some((n) => (n.id === NPC.doom || n.id === NPC.shielded) && !n.dead)) return true;
  }
  return false;
};

export const doomAchievements: EncounterAchievements = {
  tasks: [
    { id: 'doom_adept', tier: 'elite', name: 'Doom Adept', description: 'Defeat the Doom of Mokhaiotl at delve level 3.', check: (run) => delveOf(run.options) >= 3 },
    { id: 'doom_veteran', tier: 'master', name: 'Doom Veteran', description: 'Defeat the Doom of Mokhaiotl at delve level 8.', check: (run) => delveOf(run.options) >= 8 },
    {
      id: 'doom_crawler', tier: 'elite', name: 'Doom Crawler', description: 'Defeat the Doom of Mokhaiotl level 1 in less than 30 seconds.',
      // UNVERIFIED: the wiki says "less than"; judged as at most 30 s, like the other speed tasks.
      check: (run, p) => delveOf(run.options) === 1 && withinSeconds(30).check(run, p),
      failed: (run) => delveOf(run.options) === 1 && withinSeconds(30).failed!(run),
    },
    {
      id: 'mokhaiotl_drift', tier: 'master', name: 'Mokhaiotl Drift', description: 'Defeat the Doom of Mokhaiotl at level 8 or above before he finishes the first burrow phase.',
      // UNVERIFIED: "finishes the first burrow" is read as his first return from the burrow.
      check: (run) => delveOf(run.options) >= 8 && !burrowEnded(run),
      failed: (run) => delveOf(run.options) >= 8 && burrowEnded(run) && 'He finished his first burrow.',
    },
  ],
};
