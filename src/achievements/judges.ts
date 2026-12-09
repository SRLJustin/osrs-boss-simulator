// Helpers for a boss's judges (src/content/<id>/achievements.ts). All pure over an AchievementRun.

import type { CombatEvent } from '../shared';
import type { AchievementProgress, AchievementRun, AchievementTask } from '../shared/achievements';
import { TICK_MS } from '../shared';

type Hit = Extract<CombatEvent, { kind: 'hit' }>;
type Heal = Extract<CombatEvent, { kind: 'heal' }>;
type Attack = Extract<CombatEvent, { kind: 'attack' }>;

/** Every event of the run, in order. */
export const allEvents = (run: AchievementRun): CombatEvent[] => run.ticks.flatMap((t) => t.events);

/** Hits the player took (typeless ones from the death table included). */
export const hitsOnPlayer = (run: AchievementRun): Hit[] =>
  allEvents(run).filter((e): e is Hit => e.kind === 'hit' && e.target.kind === 'player');

/** The player's own attacks. */
export const playerAttacks = (run: AchievementRun): Attack[] =>
  allEvents(run).filter((e): e is Attack => e.kind === 'attack' && e.source.kind === 'player');

/** Heals that restored something (a heal at full hitpoints reports 0). */
export const heals = (run: AchievementRun): Heal[] => allEvents(run).filter((e): e is Heal => e.kind === 'heal' && e.amount > 0);

/** The npc id an event's npc ref had when it was last seen (undefined = never up). */
export function npcIdOf(run: AchievementRun, index: number): number | undefined {
  for (let i = run.ticks.length - 1; i >= 0; i--) {
    const n = run.ticks[i]!.npcs.find((o) => o.index === index);
    if (n) return n.id;
  }
  return undefined;
}

/** A task of `n` clean kills of the encounter, this one included. */
export const killCount = (n: number): Pick<AchievementTask, 'check' | 'target'> => ({
  check: (_run, p: AchievementProgress) => p.kills >= n,
  target: (p) => ({ current: Math.min(p.kills, n), of: n }),
});

/** A task that holds unless `happened` is true by the end: failed the tick it does, with `reason`. */
export const unless = (happened: (run: AchievementRun) => boolean, reason: string): Pick<AchievementTask, 'check' | 'failed'> => ({
  check: (run) => !happened(run),
  failed: (run) => happened(run) && reason,
});

/** Ticks of a time in seconds, rounded down (a tick is 0.6 s). */
export const ticksIn = (seconds: number): number => Math.floor((seconds * 1000) / TICK_MS + 1e-9);

/** A speed task: met by a kill that took at most `seconds`, failed as the fight runs past it. */
export const withinSeconds = (seconds: number): Pick<AchievementTask, 'check' | 'failed'> => ({
  check: (run) => run.durationTicks <= ticksIn(seconds),
  failed: (run) => run.durationTicks > ticksIn(seconds) && 'Too slow.',
});
