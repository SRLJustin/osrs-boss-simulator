// Bryophyta combat achievements (wiki Bryophyta, Combat Achievements). Left out: the chest tasks (no chest in a run),
// Fighting as Intended II (no world type in a run) and Protection from Moss (a run keeps no prayer state at the kill).

import { allEvents, hitsOnPlayer, npcIdOf, ticksIn } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';
import { NPC } from './data';

/** Poison damage the player took (the engine's proc label). */
const poisoned = (run: AchievementRun): boolean => hitsOnPlayer(run).some((h) => h.label === 'Poison' && h.damage > 0);

/** The last damage on her was a poison or venom proc. */
function slowDeath(run: AchievementRun): boolean {
  const onHer = allEvents(run).filter((e) => e.kind === 'hit' && e.target.kind === 'npc' && e.damage > 0 && npcIdOf(run, e.target.index) === NPC.bryophyta);
  const last = onHer.at(-1);
  return last?.kind === 'hit' && (last.label === 'poison' || last.label === 'venom');
}

/** "Within 3 seconds of the first one dying": the third of a batch dies at most 5 ticks after the first. */
function quickCutter(run: AchievementRun): boolean {
  const d = allEvents(run)
    .filter((e) => e.kind === 'death' && e.actor.kind === 'npc' && npcIdOf(run, e.actor.index) === NPC.growthling)
    .map((e) => e.tick);
  for (let i = 0; i + 3 <= d.length; i += 3) if (d[i + 2]! - d[i]! <= ticksIn(3)) return true;
  return false;
}

export const bryophytaAchievements: EncounterAchievements = {
  tasks: [
    {
      id: 'preparation_is_key', tier: 'easy', name: 'Preparation Is Key', description: 'Kill Bryophyta without suffering any poison damage.',
      check: (run) => !poisoned(run),
      failed: (run) => poisoned(run) && 'You took poison damage.',
    },
    {
      id: 'a_slow_death', tier: 'easy', name: 'A Slow Death', description: 'Kill Bryophyta with either poison or venom being the final source of damage.',
      check: slowDeath,
    },
    {
      id: 'quick_cutter', tier: 'medium', name: 'Quick Cutter', description: "Kill all 3 of Bryophyta's growthlings within 3 seconds of the first one dying.",
      check: quickCutter,
    },
  ],
};
