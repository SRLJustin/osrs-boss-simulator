// Scurrius judges over hand-built runs.

import { describe, expect, it } from 'vitest';
import type { CombatEvent } from '../../shared';
import type { AchievementRun, RunTick } from '../../shared/achievements';
import { scurriusAchievements } from './achievements';
import { NPC } from './data';
import { LABEL } from './fight';

const PLAYER = { kind: 'player', pid: 0 } as const;
const BOSS = { kind: 'npc', index: 1 } as const;
const rat = (i: number) => ({ kind: 'npc', index: 10 + i }) as const;

const tick = (n: number, events: CombatEvent[] = []): RunTick => ({
  tick: n, events, hitpoints: 90, prayerPoints: 80,
  npcs: [
    { index: 1, id: NPC.solo, name: 'Scurrius', hp: 500, dead: false },
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ index: 10 + i, id: NPC.rat, name: 'Giant rat', hp: 1, dead: false })),
  ],
});
const run = (events: CombatEvent[], options: Record<string, unknown> = {}): AchievementRun =>
  ({ encounterId: 'scurrius', options: options as AchievementRun['options'], ticks: [tick(0), tick(1, events)], durationTicks: 1 });
const hit = (label: string, style: 'melee' | 'magic' | 'ranged' | 'typeless', damage: number, prayed: 'protect_from_magic' | null = null): CombatEvent =>
  ({ kind: 'hit', tick: 1, source: BOSS, target: PLAYER, style, damage, prayed, label });
const death = (i: number, t: number): CombatEvent => ({ kind: 'death', tick: t, actor: rat(i) });
const task = (id: string) => scurriusAchievements.tasks.find((x) => x.id === id)!;
const p = { kills: 1 };

describe('Scurrius judges', () => {
  it('kill counts', () => {
    expect(task('scurrius_novice').check(run([]), p)).toBe(true);
    expect(task('scurrius_champion').check(run([]), { kills: 9 })).toBe(false);
    expect(task('scurrius_champion').check(run([]), { kills: 10 })).toBe(true);
  });
  it('Perfect Scurrius: clean solo kill passes, a prayed bolt and rat bites are fine', () => {
    const t = task('perfect_scurrius');
    expect(t.check(run([hit(LABEL.magic, 'magic', 4, 'protect_from_magic'), hit(LABEL.rat, 'melee', 2)]), p)).toBe(true);
    expect(t.check(run([hit(LABEL.melee, 'melee', 0)]), p)).toBe(true);
  });
  it('Perfect Scurrius fails on swipe, bricks, an unprayed bolt or fur ball, and the public lair', () => {
    const t = task('perfect_scurrius');
    for (const e of [hit(LABEL.melee, 'melee', 5), hit(LABEL.bricks, 'typeless', 15), hit(LABEL.magic, 'magic', 0), hit(LABEL.ranged, 'ranged', 3)]) {
      expect(t.check(run([e]), p)).toBe(false);
      expect(t.failed!(run([e]))).toBeTruthy();
    }
    expect(t.check(run([], { lair: 'Public' }), p)).toBe(false);
    expect(t.failed!(run([], { lair: 'Public' }))).toBeTruthy();
    expect(t.failed!(run([]))).toBe(false);
  });
  it('Efficient Pest Control: six rats within 5 ticks', () => {
    const t = task('efficient_pest_control');
    expect(t.check(run([0, 1, 2, 3, 4, 5].map((i) => death(i, 1 + i))), p)).toBe(true);
    expect(t.check(run([0, 1, 2, 3, 4, 5].map((i) => death(i, 1 + i * 2))), p)).toBe(false);
    expect(t.check(run([0, 1, 2, 3, 4].map((i) => death(i, 1))), p)).toBe(false);
  });
  it('Efficient Pest Control ignores the boss death', () => {
    const boss: CombatEvent = { kind: 'death', tick: 1, actor: BOSS };
    expect(task('efficient_pest_control').check(run([boss, boss, boss, boss, boss, boss]), p)).toBe(false);
  });
});
