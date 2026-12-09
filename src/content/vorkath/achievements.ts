// Vorkath combat achievements (wiki Combat Achievements/All tasks). Left out as a run's events cannot show them:
// The Walk (the acid special's window and the attacks on her during it are not events), Dodging the Dragon and
// Extended Encounter (kills in a row without leaving her area: the record keeps clean-kill counts only), The
// Fremennik Way (an attack event does not carry the weapon worn).

import { killCount, npcIdOf, playerAttacks, ticksIn, unless } from '../../achievements/judges';
import type { ActorRef } from '../../shared';
import type { AchievementRun, AchievementTask, EncounterAchievements } from '../../shared/achievements';
import { NPC } from './data';

// UNVERIFIED: the speed tasks are read as "less than" the time (a kill of exactly the time fails), timed by the
// fight's own clock.
const speed = (seconds: number): Pick<AchievementTask, 'check' | 'failed'> => {
  const limit = ticksIn(seconds - 0.6);
  return { check: (run) => run.durationTicks <= limit, failed: (run) => run.durationTicks > limit && 'Too slow.' };
};

const lostPrayer = (run: AchievementRun): boolean => run.ticks.some((t, i) => i > 0 && t.prayerPoints < run.ticks[i - 1]!.prayerPoints);

const isSpawn = (run: AchievementRun, ref: ActorRef): boolean => ref.kind === 'npc' && npcIdOf(run, ref.index) === NPC.spawn;

/** The spawn died to the player (its explosion despawns it without a death event). */
const spawnKilled = (run: AchievementRun): boolean => run.ticks.some((t) => t.events.some((e) => e.kind === 'death' && isSpawn(run, e.actor)));

// UNVERIFIED: any magic attack at the spawn is read as Crumble Undead (an attack event does not name the spell).
const magicAtSpawn = (run: AchievementRun): boolean => playerAttacks(run).some((a) => a.style === 'magic' && isSpawn(run, a.target));

export const vorkathAchievements: EncounterAchievements = {
  tasks: [
    { id: 'vorkath_veteran', tier: 'elite', name: 'Vorkath Veteran', description: 'Kill Vorkath 50 times.', ...killCount(50) },
    {
      id: 'zombie_destroyer', tier: 'elite', name: 'Zombie Destroyer', description: "Kill Vorkath's zombified spawn without using crumble undead.",
      check: (run) => spawnKilled(run) && !magicAtSpawn(run),
    },
    {
      id: 'stick_em_with_the_pointy_end', tier: 'elite', name: "Stick 'em With the Pointy End", description: 'Kill Vorkath using melee weapons only.',
      // UNVERIFIED: bare fists count as melee here.
      check: (run) => playerAttacks(run).length > 0 && playerAttacks(run).every((a) => a.style === 'melee'),
      failed: (run) => playerAttacks(run).some((a) => a.style !== 'melee') && 'You attacked with a weapon other than a melee one.',
    },
    { id: 'vorkath_master', tier: 'master', name: 'Vorkath Master', description: 'Kill Vorkath 100 times.', ...killCount(100) },
    { id: 'vorkath_speed_chaser', tier: 'master', name: 'Vorkath Speed-Chaser', description: 'Kill Vorkath in less than 1 minute and 15 seconds.', ...speed(75) },
    { id: 'vorkath_speed_runner', tier: 'grandmaster', name: 'Vorkath Speed-Runner', description: 'Kill Vorkath in less than 54 seconds.', ...speed(54) },
    {
      id: 'faithless_encounter', tier: 'grandmaster', name: 'Faithless Encounter', description: 'Kill Vorkath without losing any prayer points.',
      ...unless(lostPrayer, 'You lost prayer points.'),
    },
  ],
};
