import { describe, expect, it } from 'vitest';
import type { CombatEvent } from '../../shared';
import type { AchievementRun, RunTick } from '../../shared/achievements';
import { BOSS_HP, NPC } from './data';
import { araxxorAchievements } from './achievements';

const PLAYER = { kind: 'player', pid: 0 } as const;
const BOSS = { kind: 'npc', index: 1 } as const;
const task = (id: string) => araxxorAchievements.tasks.find((t) => t.id === id)!;

const tick = (n: number, events: CombatEvent[] = [], bossHp = BOSS_HP): RunTick => ({
  tick: n, events, hitpoints: 90, prayerPoints: 70,
  npcs: [
    { index: 1, id: NPC.boss, name: 'Araxxor', hp: bossHp, dead: false },
    ...[10, 11, 12, 13, 14, 15].map((i) => ({ index: i, id: NPC.egg.acidic, name: 'Acidic egg', hp: 0, dead: true })),
  ],
});
const run = (ticks: RunTick[]): AchievementRun => ({ encounterId: 'araxxor', options: {}, ticks, durationTicks: ticks.length - 1 });
const hit = (label: string, damage: number, prayed: 'protect_from_melee' | null, style: 'melee' | 'typeless' = 'melee'): CombatEvent =>
  ({ kind: 'hit', tick: 1, source: BOSS, target: PLAYER, style, damage, prayed, label });
const swing = (t: number): CombatEvent => ({ kind: 'attack', tick: t, source: PLAYER, target: BOSS, style: 'melee', maxHit: 40, expected: 20 });
const P = { kills: 1 };

describe('Araxxor judges', () => {
  it('Relaxxor needs six egg deaths', () => {
    const death = (i: number): CombatEvent => ({ kind: 'death', tick: 1, actor: { kind: 'npc', index: i } });
    expect(task('relaxxor').check(run([tick(0), tick(1, [10, 11, 12, 13, 14].map(death))]), P)).toBe(false);
    expect(task('relaxxor').check(run([tick(0), tick(1, [10, 11, 12, 13, 14, 15].map(death))]), P)).toBe(true);
    expect(task('relaxxor').check(run([tick(0), tick(1, [1, 1, 1, 1, 1, 1].map(death))]), P)).toBe(false);
  });

  it('Perfect Araxxor fails on an unprayed hit or any pool hit, not on a prayed one', () => {
    const t = task('perfect_araxxor');
    expect(t.check(run([tick(0), tick(1, [hit('Araxxor melee', 3, 'protect_from_melee')])]), P)).toBe(true);
    expect(t.check(run([tick(0), tick(1, [hit('Araxxor melee', 20, null)])]), P)).toBe(false);
    const pool = run([tick(0), tick(1, [hit('Acid pool', 4, null, 'typeless')])]);
    expect(t.check(pool, P)).toBe(false);
    expect(t.failed!(pool)).toBe('You took avoidable damage.');
    expect(t.failed!(run([tick(0)]))).toBe(false);
  });

  it('Perfect Araxxor 2 also fails on an attack after the enrage', () => {
    const t = task('perfect_araxxor_2');
    const low = Math.floor(BOSS_HP * 0.25) - 1;
    expect(t.check(run([tick(0), tick(1, [swing(1)], low), tick(2, [], low)]), P)).toBe(true);
    const late = run([tick(0), tick(1, [], low), tick(2, [swing(2)], low)]);
    expect(t.check(late, P)).toBe(false);
    expect(t.failed!(late)).toBeTruthy();
  });
});
