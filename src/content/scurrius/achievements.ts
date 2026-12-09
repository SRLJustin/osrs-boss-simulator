// Scurrius combat achievements (wiki Combat Achievements/All tasks). Left out: Sit Rat (finish him with a ratbane
// weapon: a run carries no worn weapon, and rat bone weapons are not modelled, docs/bosses/scurrius.md 7).

import { allEvents, hitsOnPlayer, killCount, npcIdOf } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';
import { lairOf, NPC } from './data';
import { LABEL } from './fight';

/** "A private instance" is the solo lair. */
const notPrivate = (run: AchievementRun): boolean => lairOf(run.options) !== 'Solo';

/** Tail swipe or falling bricks that did damage, or a bolt / fur ball that landed with no matching prayer. */
const avoidable = (run: AchievementRun): boolean =>
  hitsOnPlayer(run).some((h) => {
    if (h.label === LABEL.melee || h.label === LABEL.bricks) return h.damage > 0;
    if (h.label === LABEL.magic || h.label === LABEL.ranged) return h.prayed === null;
    return false;
  });

/** Ticks of each giant rat's death, in order. */
const ratDeaths = (run: AchievementRun): number[] =>
  allEvents(run).filter((e) => e.kind === 'death' && e.actor.kind === 'npc' && npcIdOf(run, e.actor.index) === NPC.rat).map((e) => e.tick);

// UNVERIFIED: "in 3 seconds" is read as the sixth rat dying at most 5 ticks after the first of its six (a wave can
// kill one a tick with a ratbane weapon); the wiki gives no tick count.
const PEST_RATS = 6;
const PEST_TICKS = 5;
const pestControl = (run: AchievementRun): boolean => {
  const d = ratDeaths(run);
  for (let i = 0; i + PEST_RATS <= d.length; i++) if (d[i + PEST_RATS - 1]! - d[i]! <= PEST_TICKS) return true;
  return false;
};

export const scurriusAchievements: EncounterAchievements = {
  tasks: [
    { id: 'scurrius_novice', tier: 'easy', name: 'Scurrius Novice', description: 'Kill Scurrius once.', ...killCount(1) },
    { id: 'scurrius_champion', tier: 'medium', name: 'Scurrius Champion', description: 'Kill Scurrius 10 times.', ...killCount(10) },
    {
      id: 'perfect_scurrius', tier: 'medium', name: 'Perfect Scurrius',
      description: 'Kill Scurrius in a private instance without taking damage from Tail Swipe and Falling Bricks, praying correctly against Flying Fur and Bolts of Electricity.',
      check: (run) => !notPrivate(run) && !avoidable(run),
      failed: (run) => (notPrivate(run) ? 'Not in a private instance.' : avoidable(run) && 'You took avoidable damage.'),
    },
    { id: 'efficient_pest_control', tier: 'medium', name: 'Efficient Pest Control', description: "Kill 6 Giant Rats within Scurrius' lair in 3 seconds.", check: pestControl },
  ],
};
