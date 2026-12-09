// Leviathan judges over hand-built runs.

import { describe, expect, it } from 'vitest';
import type { AchievementRun } from '../../shared/achievements';
import { leviathanAchievements } from './achievements';

const run = (durationTicks: number, options: Record<string, unknown> = {}): AchievementRun =>
  ({ encounterId: 'leviathan', options: options as AchievementRun['options'], ticks: [], durationTicks });
const task = (id: string) => leviathanAchievements.tasks.find((t) => t.id === id)!;
const p = { kills: 1 };

describe('Leviathan judges', () => {
  it('trialist needs less than 1:50 (109.4 s = 182 ticks)', () => {
    const t = task('leviathan_speed_trialist');
    expect(t.check(run(182), p)).toBe(true);
    expect(t.check(run(183), p)).toBe(false);
    expect(t.failed!(run(183))).toBeTruthy();
    expect(t.failed!(run(100))).toBe(false);
  });
  it('chaser 1:25 and runner 1:10', () => {
    expect(task('leviathan_speed_chaser').check(run(140), p)).toBe(true);
    expect(task('leviathan_speed_chaser').check(run(141), p)).toBe(false);
    expect(task('leviathan_speed_runner').check(run(115), p)).toBe(true);
    expect(task('leviathan_speed_runner').check(run(116), p)).toBe(false);
  });
  it('kill counts', () => {
    expect(task('leviathan_adept').check(run(500), p)).toBe(true);
    expect(task('leviathan_master').check(run(500), { kills: 49 })).toBe(false);
    expect(task('leviathan_master').check(run(500), { kills: 50 })).toBe(true);
  });
  it('Sleeper needs the awakened mode', () => {
    expect(task('leviathan_sleeper').check(run(500, { mode: 'Awakened' }), p)).toBe(true);
    expect(task('leviathan_sleeper').check(run(500, { mode: 'Normal' }), p)).toBe(false);
  });
});
