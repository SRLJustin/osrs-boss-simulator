// Yama's combat achievement judges over hand-built runs.

import { describe, expect, it } from 'vitest';
import type { AchievementRun } from '../../shared/achievements';
import { yamaAchievements } from './achievements';

const run = (options: Record<string, string | number | boolean>): AchievementRun => ({
  encounterId: 'yama', options, durationTicks: 1,
  ticks: [{ tick: 0, events: [], hitpoints: 99, prayerPoints: 99, npcs: [] }],
});
const task = (id: string) => yamaAchievements.tasks.find((t) => t.id === id)!;

describe('Yama judges', () => {
  it('Adept is one clean kill, Veteran fifty', () => {
    expect(task('yama_adept').check(run({}), { kills: 1 })).toBe(true);
    expect(task('yama_veteran').check(run({}), { kills: 49 })).toBe(false);
    expect(task('yama_veteran').check(run({}), { kills: 50 })).toBe(true);
    expect(task('yama_veteran').target!({ kills: 60 })).toEqual({ current: 50, of: 50 });
  });
  it('Contractually Unbound needs a contract', () => {
    const t = task('contractually_unbound');
    expect(t.check(run({ contract: 'Normal' }), { kills: 1 })).toBe(false);
    expect(t.check(run({}), { kills: 1 })).toBe(false);
    expect(t.check(run({ contract: 'Acquisition' }), { kills: 1 })).toBe(true);
  });
});
