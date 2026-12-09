// Duke judges over hand-built runs.

import { describe, expect, it } from 'vitest';
import type { AchievementRun } from '../../shared/achievements';
import { dukeAchievements } from './achievements';

const run = (durationTicks: number, options: Record<string, unknown> = {}): AchievementRun =>
  ({ encounterId: 'duke', options: options as AchievementRun['options'], ticks: [], durationTicks });
const task = (id: string) => dukeAchievements.tasks.find((t) => t.id === id)!;
const p = { kills: 1 };

describe('Duke judges', () => {
  it('trialist needs less than 1:00 (59.4 s = 99 ticks)', () => {
    const t = task('duke_speed_trialist');
    expect(t.check(run(99), p)).toBe(true);
    expect(t.check(run(100), p)).toBe(false);
    expect(t.failed!(run(100))).toBeTruthy();
    expect(t.failed!(run(50))).toBe(false);
  });
  it('chaser 50 s and runner 40 s', () => {
    expect(task('duke_speed_chaser').check(run(82), p)).toBe(true);
    expect(task('duke_speed_chaser').check(run(83), p)).toBe(false);
    expect(task('duke_speed_runner').check(run(65), p)).toBe(true);
    expect(task('duke_speed_runner').check(run(66), p)).toBe(false);
  });
  it('kill counts', () => {
    expect(task('duke_adept').check(run(500), p)).toBe(true);
    expect(task('duke_master').check(run(500), { kills: 49 })).toBe(false);
    expect(task('duke_master').check(run(500), { kills: 50 })).toBe(true);
  });
  it('Sleeper needs the awakened mode', () => {
    expect(task('duke_sleeper').check(run(500, { mode: 'Awakened' }), p)).toBe(true);
    expect(task('duke_sleeper').check(run(500, {}), p)).toBe(true);
    expect(task('duke_sleeper').check(run(500, { mode: 'Normal' }), p)).toBe(false);
  });
});
