// TzKal-Zuk combat achievements (wiki Combat Achievements/All tasks). The sim is wave 69 alone, so "Complete the
// Inferno" reads "kill TzKal-Zuk" here. Left out as the sim cannot judge them: The Floor Is Lava (no Jal-ImKot),
// Playing with Jads (wave 68), Nibblers, Begone! (no pillars), Budget Setup (events carry no weapon), Nibbler Chaser
// (attack events carry no spell), Facing Jad Head-on II (no earlier waves) and Inferno Speed-Runner (times the whole
// Inferno).

import { allEvents, hitsOnPlayer, killCount, npcIdOf, unless } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';
import { JAD_ID, ZEK_ID } from './data';

/** Hit label of Zuk's own attack (fight.ts); the Jad's labels start `JalTok-Jad`. */
const ZUK_LABEL = 'TzKal-Zuk';

const diedAs = (run: AchievementRun, id: number): boolean =>
  allEvents(run).some((e) => e.kind === 'death' && e.actor.kind === 'npc' && npcIdOf(run, e.actor.index) === id);

// UNVERIFIED: "attacked by TzKal-Zuk" is read as any of his hits landing on the player, a 0 included.
const zukOrJad = (run: AchievementRun): boolean =>
  hitsOnPlayer(run).some((h) => h.label === ZUK_LABEL || (h.label.startsWith('JalTok-Jad') && h.damage > 0));

export const zukAchievements: EncounterAchievements = {
  tasks: [
    {
      id: 'half_way_there', tier: 'elite', name: 'Half-Way There', description: 'Kill a Jal-Zek within the Inferno.',
      check: (run) => diedAs(run, ZEK_ID),
    },
    { id: 'inferno_grandmaster', tier: 'grandmaster', name: 'Inferno Grandmaster', description: 'Kill TzKal-Zuk 5 times.', ...killCount(5) },
    {
      id: 'no_luck_required', tier: 'grandmaster', name: 'No Luck Required',
      description: 'Kill TzKal-Zuk without being attacked by TzKal-Zuk and without taking damage from a JalTok-Jad.',
      ...unless(zukOrJad, 'TzKal-Zuk attacked you, or a JalTok-Jad damaged you.'),
    },
    {
      id: 'wasnt_even_close', tier: 'grandmaster', name: "Wasn't Even Close",
      description: 'Kill TzKal-Zuk without letting your hitpoints fall below 50.',
      ...unless((run) => run.ticks.some((t) => t.hitpoints < 50), 'Your hitpoints fell below 50.'),
    },
    {
      id: 'jad_what_are_you_doing_here', tier: 'grandmaster', name: 'Jad? What Are You Doing Here?',
      description: 'Kill TzKal-Zuk without killing the JalTok-Jad which spawns during wave 69.',
      ...unless((run) => diedAs(run, JAD_ID), 'You killed the JalTok-Jad.'),
    },
  ],
};
