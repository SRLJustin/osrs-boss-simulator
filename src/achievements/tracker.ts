// Runs a boss's judges over a fight: `begin` at its start, `observe` after each tick, `finish` when it ends.
// Only a clean won kill counts: none after a death the Invincible option reset, a practice action, or a
// mechanics option changed from its default.

import type { EncounterInfo, EncounterOptions, TickReport, World } from '../shared';
import { ACHIEVEMENT_TIERS, type AchievementOutcome, type AchievementRun, type AchievementTask, type EncounterAchievements, type RunTick, type TaskResult } from '../shared/achievements';
import type { AchievementStore } from './store';

export interface AchievementTracker {
  /** A fight starts (also a restart); a boss with no tasks tracks nothing. */
  begin(info: EncounterInfo, options: EncounterOptions, world: World): void;
  /** After each tick. Returns the tasks that can no longer be met, new this tick. */
  observe(world: World, report: TickReport): readonly { readonly name: string; readonly reason: string }[];
  /** A practice action ran (Spawn healers...): the kill will not count. */
  notePractice(): void;
  /** The fight ended; null = nothing tracked. Completed tasks are saved here. */
  finish(result: 'won' | 'lost', world: World): AchievementOutcome | null;
}

const view = (world: World, tick: number, events: RunTick['events']): RunTick => ({
  tick,
  events,
  hitpoints: world.player.skills.hitpoints.current,
  prayerPoints: world.player.prayerPoints,
  npcs: world.npcs.map((n) => ({ index: n.index, id: n.spawn.npcId, name: n.spawn.name, hp: n.hp, dead: n.dead })),
});

/** Why a run does not count, or null. */
export function assistReasons(info: EncounterInfo, options: EncounterOptions, allow: readonly string[] = []): string[] {
  const out: string[] = [];
  for (const o of info.options) {
    if (o.section !== 'mechanics' || allow.includes(o.id)) continue;
    const v = options[o.id] ?? o.default;
    if (v !== o.default) out.push(`${o.label} changed`);
  }
  return out;
}

const tierRank = (t: AchievementTask): number => ACHIEVEMENT_TIERS.indexOf(t.tier);

export function createTracker(registry: Readonly<Record<string, EncounterAchievements>>, store: AchievementStore): AchievementTracker {
  let def: EncounterAchievements | null = null;
  let id = '';
  let options: EncounterOptions = {};
  let ticks: RunTick[] = [];
  let startTick = 0;
  let reasons: string[] = [];
  let practiced = false;
  let failed = new Map<string, string>();

  const run = (): AchievementRun => {
    const last = ticks[ticks.length - 1]!;
    return { encounterId: id, options, ticks, durationTicks: last.tick - startTick };
  };
  const sorted = (): AchievementTask[] => [...(def?.tasks ?? [])].sort((a, b) => tierRank(a) - tierRank(b));

  return {
    begin(info, opts, world) {
      def = registry[info.id] ?? null;
      id = info.id;
      options = opts;
      startTick = world.tick;
      ticks = [view(world, world.tick, [])];
      reasons = def ? assistReasons(info, opts, def.allowOptions) : [];
      practiced = false;
      failed = new Map();
    },
    observe(world, report) {
      if (!def) return [];
      ticks.push(view(world, report.tick, report.events));
      const fresh: { name: string; reason: string }[] = [];
      const r = run();
      for (const t of def.tasks) {
        if (failed.has(t.id) || !t.failed) continue;
        const why = t.failed(r);
        if (why) {
          failed.set(t.id, why);
          fresh.push({ name: t.name, reason: why });
        }
      }
      return fresh;
    },
    notePractice() {
      practiced = true;
    },
    finish(result, world) {
      if (!def) return null;
      const all = [...reasons, ...(practiced ? ['a practice action was used'] : []), ...(world.player.deathsAvoided > 0 ? ['Invincible reset a death'] : [])];
      const rows = (progressKills: number, counted: boolean): TaskResult[] =>
        sorted().map((t) => {
          const base = { id: t.id, tier: t.tier, name: t.name, description: t.description, already: store.isDone(id, t.id) };
          const progress = t.target?.({ kills: progressKills });
          const reason = failed.get(t.id);
          if (!counted) return { ...base, status: 'open', ...(progress ? { progress } : {}) };
          if (reason) return { ...base, status: 'failed', reason };
          if (t.check(run(), { kills: progressKills })) return { ...base, status: 'done', ...(progress ? { progress } : {}) };
          return { ...base, status: 'open', ...(progress ? { progress } : {}) };
        });
      const kills = store.kills(id);
      if (result !== 'won') return { counted: false, note: 'The fight was lost: no task counts.', results: rows(kills, false) };
      if (all.length > 0) return { counted: false, note: `No task counts: ${all.join(', ')}.`, results: rows(kills, false) };
      const results = rows(kills + 1, true);
      store.addKill(id);
      for (const r of results) if (r.status === 'done') store.complete(id, r.id);
      return { counted: true, results };
    },
  };
}
