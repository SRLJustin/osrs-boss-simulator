// Hydra judges over hand-built runs.

import { describe, expect, it } from 'vitest';
import type { CombatEvent } from '../../shared';
import type { AchievementRun } from '../../shared/achievements';
import { hydraAchievements } from './achievements';

const hit = (label: string, damage: number): CombatEvent =>
  ({ kind: 'hit', tick: 1, source: { kind: 'npc', index: 1 }, target: { kind: 'player', pid: 0 }, style: 'typeless', damage, prayed: null, label });
const run = (events: CombatEvent[], durationTicks = 300): AchievementRun => ({
  encounterId: 'hydra', options: {} as AchievementRun['options'], durationTicks,
  ticks: [{ tick: 0, events: [], hitpoints: 99, prayerPoints: 99, npcs: [] }, { tick: 1, events, hitpoints: 99, prayerPoints: 99, npcs: [] }],
});
const task = (id: string) => hydraAchievements.tasks.find((t) => t.id === id)!;
const p = { kills: 1 };

describe('Hydra judges', () => {
  it.each([
    ['unrequired_antipoisons', 'Poison pool'],
    ['lightning_lure', 'Hydra lightning'],
    ['dont_flame_me', 'Hydra fire'],
  ])('%s fails on a %s hit only', (id, label) => {
    expect(task(id).check(run([hit('Hydra ranged', 20), hit('Burn', 5)]), p)).toBe(true);
    expect(task(id).check(run([hit(label, 20)]), p)).toBe(false);
    expect(task(id).failed!(run([hit(label, 0)]))).toBeTruthy();
    expect(task(id).failed!(run([]))).toBe(false);
  });
  it('Alcleanical needs no damage (a 0 splat is fine)', () => {
    expect(task('alcleanical_hydra').check(run([hit('Hydra magic', 0)]), p)).toBe(true);
    expect(task('alcleanical_hydra').check(run([hit('Hydra magic', 1)]), p)).toBe(false);
  });
  it('speed tasks are strictly under 105 s (175 ticks) and 80 s (133 ticks)', () => {
    expect(task('alchemical_speed_chaser').check(run([], 174), p)).toBe(true);
    expect(task('alchemical_speed_chaser').check(run([], 175), p)).toBe(false);
    expect(task('alchemical_speed_chaser').failed!(run([], 175))).toBeTruthy();
    expect(task('alchemical_speed_runner').check(run([], 132), p)).toBe(true);
    expect(task('alchemical_speed_runner').check(run([], 133), p)).toBe(false);
  });
  it('kill counts', () => {
    expect(task('alchemical_veteran').check(run([]), { kills: 74 })).toBe(false);
    expect(task('alchemical_veteran').check(run([]), { kills: 75 })).toBe(true);
    expect(task('alchemical_master').check(run([]), { kills: 150 })).toBe(true);
  });
});
