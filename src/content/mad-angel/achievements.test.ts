// Mad Angel judges over hand-built ticks.

import { describe, expect, it } from 'vitest';
import type { CombatEvent } from '../../shared';
import type { AchievementRun, RunTick } from '../../shared/achievements';
import { madAngelAchievements } from './achievements';

const task = (id: string) => madAngelAchievements.tasks.find((t) => t.id === id)!;
const hit = (label: string, damage: number): CombatEvent =>
  ({ kind: 'hit', tick: 1, source: { kind: 'npc', index: 1 }, target: { kind: 'player', pid: 0 }, style: 'melee', damage, prayed: null, label });
const run = (events: CombatEvent[]): AchievementRun => {
  const t = (n: number, e: CombatEvent[]): RunTick => ({ tick: n, events: e, hitpoints: 90, prayerPoints: 80, npcs: [] });
  return { encounterId: 'mad-angel', options: {}, ticks: [t(0, []), t(1, events)], durationTicks: 1 };
};

describe('Mad Angel judges', () => {
  it('kill counts', () => {
    expect(task('mad_angel_adept').check(run([]), { kills: 24 })).toBe(false);
    expect(task('mad_angel_adept').check(run([]), { kills: 25 })).toBe(true);
    expect(task('mad_angel_veteran').check(run([]), { kills: 49 })).toBe(false);
    expect(task('mad_angel_veteran').check(run([]), { kills: 50 })).toBe(true);
  });
  it('Perfect Mad Angel allows her standard swing and a blocked special, fails on special damage', () => {
    const p = task('perfect_mad_angel');
    expect(p.check(run([hit('Mad Angel melee', 5), hit('Mad Angel smite', 0)]), { kills: 1 })).toBe(true);
    for (const label of ['Mad Angel sweep', 'Mad Angel explosion', 'Mad Angel smite']) {
      const r = run([hit(label, 12)]);
      expect(p.check(r, { kills: 1 })).toBe(false);
      expect(p.failed!(r)).toBeTruthy();
    }
    expect(p.failed!(run([hit('Mad Angel melee', 5)]))).toBe(false);
  });
});
