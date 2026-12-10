// The Nightmare judges over hand-built runs.

import { describe, expect, it } from 'vitest';
import type { AchievementRun } from '../../shared/achievements';
import { nightmareAchievements } from './achievements';

const task = (id: string) => nightmareAchievements.tasks.find((t) => t.id === id)!;
const run = (duration: number): AchievementRun => ({ encounterId: 'nightmare', options: {}, ticks: [], durationTicks: duration });

describe('Nightmare judges', () => {
  it('ids are unique', () => {
    const ids = nightmareAchievements.tasks.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('kill counts', () => {
    for (const [id, n] of [['nightmare_adept', 1], ['nightmare_veteran', 25], ['nightmare_master', 50], ['sleep_tight', 1]] as const) {
      expect(task(id).check(run(10), { kills: n - 1 })).toBe(false);
      expect(task(id).check(run(10), { kills: n })).toBe(true);
    }
  });
  it('solo speed tasks: 23, 19 and 16 minutes', () => {
    expect(task('nightmare_solo_speed_trialist').check(run(2300), { kills: 1 })).toBe(true);
    expect(task('nightmare_solo_speed_trialist').check(run(2301), { kills: 1 })).toBe(false);
    expect(task('nightmare_solo_speed_chaser').check(run(1900), { kills: 1 })).toBe(true);
    expect(task('nightmare_solo_speed_runner').check(run(1601), { kills: 1 })).toBe(false);
  });
});
