// Vardorvis judges over hand-built runs.

import { describe, expect, it } from 'vitest';
import type { AchievementRun } from '../../shared/achievements';
import { vardorvisAchievements } from './achievements';

const run = (durationTicks: number, options: Record<string, unknown> = {}): AchievementRun =>
  ({ encounterId: 'vardorvis', options: options as AchievementRun['options'], ticks: [], durationTicks });
const task = (id: string) => vardorvisAchievements.tasks.find((t) => t.id === id)!;
const p = { kills: 1 };

describe('Vardorvis judges', () => {
  it('speed tasks need less than the time (75 s = 125 ticks)', () => {
    const t = task('vardorvis_speed_trialist');
    expect(t.check(run(124), p)).toBe(true);
    expect(t.check(run(125), p)).toBe(false);
    expect(t.failed!(run(125))).toBeTruthy();
    expect(t.failed!(run(100))).toBe(false);
  });
  it('chaser 65 s and runner 55 s', () => {
    expect(task('vardorvis_speed_chaser').check(run(107), p)).toBe(true);
    expect(task('vardorvis_speed_chaser').check(run(108), p)).toBe(false);
    expect(task('vardorvis_speed_runner').check(run(90), p)).toBe(true);
    expect(task('vardorvis_speed_runner').check(run(91), p)).toBe(false);
  });
  it('kill counts', () => {
    expect(task('vardorvis_adept').check(run(500), p)).toBe(true);
    expect(task('vardorvis_master').check(run(500), { kills: 49 })).toBe(false);
    expect(task('vardorvis_master').check(run(500), { kills: 50 })).toBe(true);
  });
  it('Sleeper needs the awakened mode', () => {
    expect(task('vardorvis_sleeper').check(run(500, { mode: 'Awakened' }), p)).toBe(true);
    expect(task('vardorvis_sleeper').check(run(500, { mode: 'Normal' }), p)).toBe(false);
  });
});
