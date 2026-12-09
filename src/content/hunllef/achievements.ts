// Corrupted Hunllef combat achievements (wiki Combat Achievements/All tasks). Judged here: the three kill counts
// ("Complete the Corrupted Gauntlet" reads "kill the Corrupted Hunllef": the sim is his room alone), 3, 2, 1 - Mage and
// Perfect Corrupted Hunllef. Left out, the sim has no such mechanic or the run does not carry it: Defence Doesn't Matter II,
// Egniol Diet II, Wolf Puncher II (the Gauntlet's preparation), the two speed tasks (they time the whole Gauntlet),
// Corrupted Warrior (worn armour is not part of a run).

import { allEvents, hitsOnPlayer, killCount, npcIdOf, unless } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';
import { NPC, type Protection } from './data';

const BOSS_IDS: readonly number[] = [NPC.melee, NPC.ranged, NPC.magic];
const FORM: Readonly<Record<number, Protection>> = { [NPC.melee]: 'melee', [NPC.ranged]: 'ranged', [NPC.magic]: 'magic' };
const HAZARDS = ['Corrupted Hunllef tornado', 'Corrupted Hunllef floor', 'Corrupted Hunllef stomp'];
const STYLES = ['melee', 'ranged', 'magic'];

/** A typed boss hit that did damage with no prayer matching it. */
const offPrayer = (run: AchievementRun): boolean => hitsOnPlayer(run).some((h) => STYLES.includes(h.style) && h.damage > 0 && h.prayed === null);

const hazardHit = (run: AchievementRun): boolean => hitsOnPlayer(run).some((h) => h.damage > 0 && HAZARDS.includes(h.label));

/**
 * The player attacked while the boss protected against that style. His protection is the form he spawned in and
 * moves to the style of every sixth off-protection hit, as the fight does (hits that did 0 count too).
 */
function wrongStyleAttack(run: AchievementRun): boolean {
  const start = run.ticks[0]?.npcs.find((n) => BOSS_IDS.includes(n.id));
  if (!start) return false;
  let current = FORM[start.id]!;
  let off = 0;
  const isBoss = (index: number): boolean => BOSS_IDS.includes(npcIdOf(run, index) ?? -1);
  for (const e of allEvents(run)) {
    if (e.kind === 'attack' && e.source.kind === 'player' && e.target.kind === 'npc' && isBoss(e.target.index) && e.style === current) return true;
    if (e.kind === 'hit' && e.source.kind === 'player' && e.target.kind === 'npc' && isBoss(e.target.index) && STYLES.includes(e.style) && e.style !== current && ++off === 6) {
      current = e.style as Protection;
      off = 0;
    }
  }
  return false;
}

export const hunllefAchievements: EncounterAchievements = {
  tasks: [
    { id: 'corrupted_gauntlet_veteran', tier: 'elite', name: 'Corrupted Gauntlet Veteran', description: 'Kill the Corrupted Hunllef 5 times.', ...killCount(5) },
    {
      id: 'three_two_one_mage', tier: 'elite', name: '3, 2, 1 - Mage', description: 'Kill the Corrupted Hunllef without taking damage off prayer.',
      ...unless(offPrayer, 'You took damage off prayer.'),
    },
    {
      id: 'perfect_corrupted_hunllef', tier: 'master', name: 'Perfect Corrupted Hunllef',
      description: 'Kill the Corrupted Hunllef without taking damage from tornadoes, the damaging floor or stomp attacks, without taking damage off prayer and without attacking him with the style he protects against.',
      // UNVERIFIED: an attack counts as it starts, whether or not it lands.
      ...unless((run) => hazardHit(run) || offPrayer(run) || wrongStyleAttack(run), 'You took avoidable damage, or attacked with the style he protects against.'),
    },
    { id: 'corrupted_gauntlet_master', tier: 'master', name: 'Corrupted Gauntlet Master', description: 'Kill the Corrupted Hunllef 10 times.', ...killCount(10) },
    { id: 'corrupted_gauntlet_grandmaster', tier: 'grandmaster', name: 'Corrupted Gauntlet Grandmaster', description: 'Kill the Corrupted Hunllef 50 times.', ...killCount(50) },
  ],
};
