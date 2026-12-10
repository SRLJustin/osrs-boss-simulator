import { describe, expect, it } from 'vitest';
import type { AchievementRun, RunTick } from '../../shared/achievements';
import { NPC } from './data';
import { hueycoatlAchievements } from './achievements';

const tick = (n: number): RunTick => ({
  tick: n, events: [], hitpoints: 90, prayerPoints: 70, npcs: [{ index: 1, id: NPC.head, name: 'The Hueycoatl', hp: 2500, dead: false }],
});
const run = (durationTicks: number): AchievementRun => ({ encounterId: 'hueycoatl', options: {}, ticks: [tick(0)], durationTicks });
const task = (id: string) => hueycoatlAchievements.tasks.find((t) => t.id === id)!;

describe('Hueycoatl judges', () => {
  it('kill counts', () => {
    expect(task('hueycoatl_champion').check(run(500), { kills: 1 })).toBe(true);
    expect(task('hueycoatl_adept').check(run(500), { kills: 9 })).toBe(false);
    expect(task('hueycoatl_adept').check(run(500), { kills: 10 })).toBe(true);
    expect(task('hueycoatl_veteran').check(run(500), { kills: 25 })).toBe(true);
  });
  it('the speed tasks take a kill in 2:30 (250 ticks)', () => {
    for (const id of ['hueycoatl_speed_trialist', 'hueycoatl_speed_chaser', 'hueycoatl_speed_runner']) {
      expect(task(id).check(run(250), { kills: 1 })).toBe(true);
      expect(task(id).check(run(251), { kills: 1 })).toBe(false);
      expect(task(id).failed!(run(251))).toBeTruthy();
    }
  });
});
