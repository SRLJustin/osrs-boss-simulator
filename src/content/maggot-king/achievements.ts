// Maggot King combat achievements (wiki Combat Achievements/All tasks). Judged here: the two kill counts and
// Perfect Maggot King. Left out: Camping the King and Maggot King Speed Chaser (they span several kills / the whole
// instance), Trying to fit in, Digging in and Cordoned Off (a run carries no worn weapon or player tile),
// King-sized clobbering (a dodged slam emits no event, so a missed punish cannot be told from no slam).

import { heals, hitsOnPlayer, killCount, npcIdOf, unless } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';
import { NPC } from './data';

// Hit labels of what can be avoided: bile, carrion, slam and larvae (not the poison tick, spits or screech).
// UNVERIFIED: the wiki does not list "avoidable"; the spits and the screech are read as unavoidable.
const AVOIDABLE = ['Poisonous bile', 'Sticky bile', 'Maggot King carrion', 'Maggot King carrion fragment', 'Maggot King slam', 'Ur-maggot larvae'];

/** Any avoidable hit on the player, even for 0, or any heal of the king. */
const imperfect = (run: AchievementRun): boolean =>
  hitsOnPlayer(run).some((h) => AVOIDABLE.includes(h.label)) ||
  heals(run).some((e) => e.target.kind === 'npc' && npcIdOf(run, e.target.index) === NPC.king);

export const maggotKingAchievements: EncounterAchievements = {
  tasks: [
    { id: 'maggot_squasher', tier: 'hard', name: 'Maggot Squasher', description: 'Kill the Maggot King.', ...killCount(1) },
    { id: 'maggot_exterminator', tier: 'elite', name: 'Maggot Exterminator', description: 'Kill the Maggot King 25 times.', ...killCount(25) },
    {
      id: 'perfect_maggot_king', tier: 'master', name: 'Perfect Maggot King', description: 'Kill the Maggot King without taking any avoidable damage or him ever being healed.',
      ...unless(imperfect, 'You took avoidable damage or the Maggot King was healed.'),
    },
  ],
};
