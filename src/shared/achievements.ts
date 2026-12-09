// Combat achievements contract (docs/achievements.md): what a boss's tasks are judged over, and what comes out.

import type { CombatEvent } from './engine';
import type { EncounterOptions } from './encounter';

export const ACHIEVEMENT_TIERS = ['easy', 'medium', 'hard', 'elite', 'master', 'grandmaster'] as const;
export type AchievementTier = (typeof ACHIEVEMENT_TIERS)[number];

/** One tick of a fight as the judges see it. */
export interface RunTick {
  readonly tick: number;
  readonly events: readonly CombatEvent[];
  /** The player's current hitpoints and prayer points after the tick. */
  readonly hitpoints: number;
  readonly prayerPoints: number;
  /** Every npc up after the tick (`id` = npc id, `index` = what events refer to). */
  readonly npcs: readonly { readonly index: number; readonly id: number; readonly name: string; readonly hp: number; readonly dead: boolean }[];
}

/** What the tracker kept of one fight. `ticks[0]` is the state before the first tick (no events). */
export interface AchievementRun {
  readonly encounterId: string;
  readonly options: EncounterOptions;
  readonly ticks: readonly RunTick[];
  /** Ticks from the fight's start to now (to its end once it has one). */
  readonly durationTicks: number;
}

/** The player's record of the boss kept in this browser, this kill included when the judges run on a kill. */
export interface AchievementProgress {
  /** Clean kills of the encounter. */
  readonly kills: number;
}

/** One task of a boss. Judges are pure over the run, so a test replays hand-built ticks. */
export interface AchievementTask {
  /** Unique within the encounter; stored with the encounter id, so never rename one. */
  readonly id: string;
  readonly tier: AchievementTier;
  readonly name: string;
  readonly description: string;
  /** Asked on a clean kill: is the task met? */
  check(run: AchievementRun, progress: AchievementProgress): boolean;
  /** Asked every tick: a reason once the task can no longer be met this fight, false while it can. */
  failed?(run: AchievementRun): string | false;
  /** How far along a task over several kills is. */
  target?(progress: AchievementProgress): { readonly current: number; readonly of: number };
}

/** A boss's tasks: the export of `src/content/<id>/achievements.ts`. */
export interface EncounterAchievements {
  readonly tasks: readonly AchievementTask[];
  /** Ids of 'mechanics' options that stay allowed in a counting run (the others changed from default void it). */
  readonly allowOptions?: readonly string[];
}

/** A task's outcome of one fight. */
export interface TaskResult {
  readonly id: string;
  readonly tier: AchievementTier;
  readonly name: string;
  readonly description: string;
  /** done = met this fight; failed = lost with a reason; open = not met (yet, for a task over several kills). */
  readonly status: 'done' | 'failed' | 'open';
  /** Done before this fight too. */
  readonly already: boolean;
  readonly reason?: string;
  readonly progress?: { readonly current: number; readonly of: number };
}

/** The tasks' outcome of a fight, for the summary. */
export interface AchievementOutcome {
  /** False when no task counted (lost, or an aid was used); `note` says why. */
  readonly counted: boolean;
  readonly note?: string;
  readonly results: readonly TaskResult[];
}
