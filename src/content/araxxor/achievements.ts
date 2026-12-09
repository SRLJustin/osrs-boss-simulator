// Araxxor combat achievements (wiki Araxxor page, Combat Achievements table). Left out: the three speed tasks (4, 5 and 6
// kills in 10:00: a run is one fight), Let it seep in (venom is not modelled, so it would always read met), Araxyte
// Betrayal (the run does not say who killed an araxyte), Swimming in Venom (a run has no npc tiles).

import { allEvents, hitsOnPlayer, npcIdOf, playerAttacks, unless } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';
import { BOSS_HP, ENRAGE_SHARE, NPC } from './data';

const EGG_IDS: readonly number[] = Object.values(NPC.egg);
/** Wiki: "Kill Araxxor after destroying six eggs". */
const EGGS = 6;

/** Hits a protection prayer answers; every other hit on the player (pools, ball, blasts, reflection) is avoidable at any size. */
const PRAYER_LABELS = new Set(['Araxxor melee', 'Araxxor ranged', 'Araxxor magic', 'Araxxor cleave', 'Mirrorback Araxyte bite', 'Acidic Araxyte spit']);

// UNVERIFIED reading of the wiki's "damage from Araxxor's mage and range attacks, melee off prayer, araxyte minions,
// acid pools": a hit the matching prayer was on for is not counted even if it dealt some damage; one it was off for
// is, even at 0.
const avoidable = (run: AchievementRun): boolean => hitsOnPlayer(run).some((h) => !PRAYER_LABELS.has(h.label) || h.prayed === null);

/** The first tick Araxxor stands below his enrage share, or Infinity. */
const enrageTick = (run: AchievementRun): number => {
  const t = run.ticks.find((r) => r.npcs.some((n) => n.id === NPC.boss && n.hp < BOSS_HP * ENRAGE_SHARE));
  return t ? t.tick : Infinity;
};

// UNVERIFIED: an attack started counts, landed or not.
const hitEnraged = (run: AchievementRun): boolean => {
  const from = enrageTick(run);
  return playerAttacks(run).some((a) => a.tick > from && a.target.kind === 'npc' && npcIdOf(run, a.target.index) === NPC.boss);
};

/** Eggs that died to the player (an egg spoiled by hatching damage is despawned, not killed). */
const eggsDestroyed = (run: AchievementRun): number =>
  allEvents(run).filter((e) => e.kind === 'death' && e.actor.kind === 'npc' && EGG_IDS.includes(npcIdOf(run, e.actor.index) ?? -1)).length;

export const araxxorAchievements: EncounterAchievements = {
  tasks: [
    {
      id: 'relaxxor', tier: 'elite', name: 'Relaxxor', description: 'Kill Araxxor after destroying six eggs.',
      check: (run) => eggsDestroyed(run) >= EGGS,
    },
    {
      id: 'perfect_araxxor', tier: 'master', name: 'Perfect Araxxor',
      description: "Kill Araxxor perfectly, without taking damage from Araxxor's mage and range attacks, melee attack off prayer, araxyte minions or acid pools.",
      ...unless(avoidable, 'You took avoidable damage.'),
    },
    {
      id: 'perfect_araxxor_2', tier: 'grandmaster', name: 'Perfect Araxxor 2', description: 'Kill Araxxor perfectly, without hitting it during the enrage phase.',
      ...unless((run) => avoidable(run) || hitEnraged(run), 'You took avoidable damage or attacked Araxxor while enraged.'),
    },
  ],
};
