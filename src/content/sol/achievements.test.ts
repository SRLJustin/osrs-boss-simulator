// Sol's combat achievement judges over hand-built runs.

import { describe, expect, it } from 'vitest';
import type { CombatEvent } from '../../shared';
import type { AchievementRun } from '../../shared/achievements';
import { solAchievements } from './achievements';

const hit = (label: string, damage: number): CombatEvent =>
  ({ kind: 'hit', tick: 1, source: { kind: 'npc', index: 1 }, target: { kind: 'player' }, style: 'typeless', damage, prayed: null, label }) as CombatEvent;
const run = (events: CombatEvent[]): AchievementRun => ({
  encounterId: 'sol', options: {}, durationTicks: 1,
  ticks: [{ tick: 0, events: [], hitpoints: 99, prayerPoints: 99, npcs: [] }, { tick: 1, events, hitpoints: 99, prayerPoints: 99, npcs: [] }],
});
const task = (id: string) => solAchievements.tasks.find((t) => t.id === id)!;

describe('Sol judges', () => {
  it('Sportsmanship is one clean kill, Grand Champion ten', () => {
    expect(task('sportsmanship').check(run([]), { kills: 1 })).toBe(true);
    expect(task('colosseum_grand_champion').check(run([]), { kills: 9 })).toBe(false);
    expect(task('colosseum_grand_champion').check(run([]), { kills: 10 })).toBe(true);
  });
  it('Perfect Footwork fails on damage from his four attacks only', () => {
    const t = task('perfect_footwork');
    expect(t.check(run([]), { kills: 1 })).toBe(true);
    expect(t.check(run([hit('Sol Heredit spear', 0)]), { kills: 1 })).toBe(true);
    expect(t.check(run([hit('Molten sand', 20), hit('Light beam', 10)]), { kills: 1 })).toBe(true);
    for (const l of ['Sol Heredit spear', 'Sol Heredit shield', 'Sol Heredit grapple', 'Sol Heredit triple']) {
      expect(t.check(run([hit(l, 5)]), { kills: 1 })).toBe(false);
      expect(t.failed!(run([hit(l, 5)]))).toBeTruthy();
    }
    expect(t.failed!(run([]))).toBe(false);
  });
});
