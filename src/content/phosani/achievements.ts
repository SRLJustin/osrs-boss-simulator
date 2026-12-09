// Phosani's Nightmare combat achievements (wiki Combat Achievements/All tasks). Left out as the fight cannot judge them:
// Perfect Phosani's Nightmare (the spore slow leaves no event: only a message and a prayer drain), I Would Simply React
// (her prayer disable leaves no event), Can't Wake Up (five kills in a row without leaving the dream: the record
// keeps clean kills, not streaks).

import { allEvents, killCount, npcIdOf, unless, withinSeconds } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';
import { NPC } from './data';

/** Husks and parasites, the two kinds Crush Hour counts. */
const MINIONS: readonly number[] = [NPC.husk.magic, NPC.husk.ranged, NPC.parasite, NPC.parasiteWeak];

/** Some husk or parasite took more than one hit (a miss, a thrall's hit and a hit that did not kill all count). */
function minionHitTwice(run: AchievementRun): boolean {
  const seen = new Set<number>();
  for (const e of allEvents(run)) {
    if (e.kind !== 'hit' || e.target.kind !== 'npc') continue;
    const id = npcIdOf(run, e.target.index);
    if (id === undefined || !MINIONS.includes(id)) continue;
    if (seen.has(e.target.index)) return true;
    seen.add(e.target.index);
  }
  return false;
}

/** A sleepwalker's hit on the player: only one that reached her in the desperation phase deals one. */
const sleepwalkerReached = (run: AchievementRun): boolean =>
  allEvents(run).some((e) => e.kind === 'hit' && e.target.kind === 'player' && e.label === 'Sleepwalker');

export const phosaniAchievements: EncounterAchievements = {
  tasks: [
    { id: 'phosanis_veteran', tier: 'elite', name: "Phosani's Veteran", description: "Kill Phosani's Nightmare once.", ...killCount(1) },
    { id: 'phosanis_master', tier: 'master', name: "Phosani's Master", description: "Kill Phosani's Nightmare 5 times.", ...killCount(5) },
    { id: 'phosanis_grandmaster', tier: 'grandmaster', name: "Phosani's Grandmaster", description: "Kill Phosani's Nightmare 25 times.", ...killCount(25) },
    {
      id: 'phosanis_speedchaser', tier: 'master', name: "Phosani's Speedchaser", description: "Kill Phosani's Nightmare within 7 minutes and 30 seconds.",
      // UNVERIFIED: the wiki gives no start for the timer; the fight's whole length is judged, wake-up countdown included.
      ...withinSeconds(450),
    },
    {
      id: 'phosanis_speedrunner', tier: 'grandmaster', name: "Phosani's Speedrunner", description: "Kill Phosani's Nightmare within 6 minutes.",
      // UNVERIFIED: same timer start as the Speedchaser.
      ...withinSeconds(360),
    },
    {
      id: 'crush_hour', tier: 'master', name: 'Crush Hour', description: "Kill Phosani's Nightmare while killing every parasite and husk in one hit.",
      ...unless(minionHitTwice, 'A husk or parasite took more than one hit.'),
    },
    {
      id: 'dreamland_express', tier: 'master', name: 'Dreamland Express', description: "Kill Phosani's Nightmare without a sleepwalker reaching her during her desperation phase.",
      ...unless(sleepwalkerReached, "A sleepwalker reached Phosani's Nightmare."),
    },
  ],
};
