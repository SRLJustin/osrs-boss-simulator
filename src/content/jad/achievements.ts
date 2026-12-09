// TzTok-Jad combat achievements (wiki Combat Achievements/All tasks, oldid 15270940). The sim is Jad alone, wave 63 of
// the Fight Caves, so each "Complete the Fight Caves" task reads "kill TzTok-Jad" here. Left out as the sim has no
// such wave: Denying the Healers (Yt-MejKot), You Didn't Say Anything About a Bat (Tz-Kih), the two speed tasks
// (they time the whole cave).

import { hitsOnPlayer, heals, killCount, npcIdOf, playerAttacks, unless } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';
import { JAD_ID } from './data';

const fromJad = (run: AchievementRun, index: number): boolean => npcIdOf(run, index) === JAD_ID;

/** A prayer point lost between two ticks (a drink raises it, so only a drop counts). */
const lostPrayer = (run: AchievementRun): boolean => run.ticks.some((t, i) => i > 0 && t.prayerPoints < run.ticks[i - 1]!.prayerPoints);

export const jadAchievements: EncounterAchievements = {
  tasks: [
    { id: 'fight_caves_veteran', tier: 'elite', name: 'Fight Caves Veteran', description: 'Kill TzTok-Jad once.', ...killCount(1) },
    {
      id: 'facing_jad_head_on', tier: 'elite', name: 'Facing Jad Head-on', description: 'Kill TzTok-Jad with only melee.',
      check: (run) => playerAttacks(run).length > 0 && playerAttacks(run).every((a) => a.style === 'melee'),
      failed: (run) => playerAttacks(run).some((a) => a.style !== 'melee') && 'You attacked with something other than melee.',
    },
    {
      id: 'a_near_miss', tier: 'elite', name: 'A Near Miss!', description: 'Kill TzTok-Jad after surviving a hit from him without praying.',
      // UNVERIFIED: a hit "without praying" is read as damage taken with no matching protection prayer on; the wiki gives no further rule.
      check: (run) => hitsOnPlayer(run).some((h) => h.source.kind === 'npc' && fromJad(run, h.source.index) && h.damage > 0 && h.prayed === null),
    },
    { id: 'fight_caves_master', tier: 'master', name: 'Fight Caves Master', description: 'Kill TzTok-Jad 5 times.', ...killCount(5) },
    {
      id: 'denying_the_healers_ii', tier: 'grandmaster', name: 'Denying the Healers II', description: 'Kill TzTok-Jad without him being healed by a Yt-HurKot.',
      ...unless((run) => heals(run).some((e) => e.target.kind === 'npc' && fromJad(run, e.target.index)), 'A Yt-HurKot healed TzTok-Jad.'),
    },
    {
      id: 'no_time_for_a_drink', tier: 'grandmaster', name: 'No Time for a Drink', description: 'Kill TzTok-Jad without losing any prayer points.',
      // UNVERIFIED: the wiki words it as "without losing any prayer points"; whether prayer upkeep drain counts is not stated, it is judged as written.
      ...unless(lostPrayer, 'You lost prayer points.'),
    },
  ],
};
