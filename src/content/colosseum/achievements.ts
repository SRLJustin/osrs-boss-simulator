// Fortis Colosseum combat achievements (wiki Combat Achievements/All tasks), waves 1-11. Left out, not modelled or not
// visible to a judge: "I was here first!" (attack events carry no special-attack flag), "One-off" (modifiers taken
// in the fight are not in the run, and Red Flag does not exist here), "Colosseum Speed-Chaser / Speed-Runner" (time
// the whole run including Sol's fight), and the tasks that are Sol Heredit's own.
// A wave task is met with the run's clean kill, though the game grants it as the wave ends.

import { heals, hitsOnPlayer, npcIdOf } from '../../achievements/judges';
import type { AchievementRun, EncounterAchievements } from '../../shared/achievements';
import { MONSTERS } from './data';

const WAVE_IDS: ReadonlySet<number> = new Set(Object.values(MONSTERS).map((m) => m.npcId));
const MANTICORE_ID = MONSTERS.manticore.npcId;

interface WaveSpan {
  readonly wave: number;
  /** Tick indexes of the run: the first with a monster up to the one that saw the last one gone (or the run's end). */
  readonly from: number;
  readonly to: number;
  readonly cleared: boolean;
}

/** A wave runs from the first tick any wave monster is up to the first tick none is; numbered from the start wave. */
function waveSpans(run: AchievementRun): WaveSpan[] {
  const start = Number(run.options.startWave);
  let wave = Number.isInteger(start) && start >= 1 ? start - 1 : 0;
  const spans: WaveSpan[] = [];
  let from = -1;
  run.ticks.forEach((t, i) => {
    const up = t.npcs.some((n) => !n.dead && WAVE_IDS.has(n.id));
    if (up && from < 0) {
      wave++;
      from = i;
    } else if (!up && from >= 0) {
      spans.push({ wave, from, to: i, cleared: true });
      from = -1;
    }
  });
  if (from >= 0) spans.push({ wave, from, to: run.ticks.length - 1, cleared: false });
  return spans;
}

const spanOf = (run: AchievementRun, wave: number): WaveSpan | undefined => waveSpans(run).find((s) => s.wave === wave);
const eventsOf = (run: AchievementRun, s: WaveSpan) => new Set(run.ticks.slice(s.from, s.to + 1).flatMap((t) => t.events));

/** A manticore hit that did damage and met no matching protection prayer, in wave 4. */
const manticoreUnprayed = (run: AchievementRun): boolean => {
  const s = spanOf(run, 4);
  if (!s) return false;
  const events = eventsOf(run, s);
  return hitsOnPlayer(run).some((h) => events.has(h) && h.source.kind === 'npc' && npcIdOf(run, h.source.index) === MANTICORE_ID && h.damage > 0 && h.prayed === null);
};

/** Any monster healed in wave 7 (only the Minotaur heals). */
const healedInWave7 = (run: AchievementRun): boolean => {
  const s = spanOf(run, 7);
  if (!s) return false;
  const events = eventsOf(run, s);
  return heals(run).some((h) => events.has(h) && h.target.kind === 'npc');
};

export const colosseumAchievements: EncounterAchievements = {
  tasks: [
    {
      id: 'furball', tier: 'elite', name: 'Furball', description: 'Complete Wave 4 without taking avoidable damage from a Manticore.',
      // UNVERIFIED: "avoidable" is read as damage from a manticore hit that no matching protection prayer met.
      check: (run) => Boolean(spanOf(run, 4)?.cleared) && !manticoreUnprayed(run),
      failed: (run) => manticoreUnprayed(run) && 'You took avoidable damage from a Manticore.',
    },
    {
      id: 'denied', tier: 'elite', name: 'Denied', description: 'Complete Wave 7 without the Minotaur ever healing other enemies.',
      check: (run) => Boolean(spanOf(run, 7)?.cleared) && !healedInWave7(run),
      failed: (run) => healedInWave7(run) && 'The Minotaur healed another enemy.',
    },
  ],
};
