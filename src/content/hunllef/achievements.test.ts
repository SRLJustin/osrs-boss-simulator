// Hunllef judges over hand-built ticks.

import { describe, expect, it } from 'vitest';
import type { CombatEvent } from '../../shared';
import type { AchievementRun, RunTick } from '../../shared/achievements';
import { hunllefAchievements } from './achievements';
import { NPC } from './data';

const PLAYER = { kind: 'player', pid: 0 } as const;
const BOSS = { kind: 'npc', index: 1 } as const;

const tick = (n: number, events: CombatEvent[] = [], id: number = NPC.melee): RunTick => ({
  tick: n, events, hitpoints: 99, prayerPoints: 90, npcs: [{ index: 1, id, name: 'Corrupted Hunllef', hp: 1000, dead: false }],
});
const run = (ticks: RunTick[]): AchievementRun => ({ encounterId: 'hunllef', options: {}, ticks, durationTicks: ticks.length - 1 });
const task = (id: string) => hunllefAchievements.tasks.find((t) => t.id === id)!;
const onMe = (damage: number, style: 'magic' | 'ranged' | 'typeless', prayed: 'protect_from_magic' | null, label: string): CombatEvent =>
  ({ kind: 'hit', tick: 1, source: BOSS, target: PLAYER, style, damage, prayed, label });
const mine = (kind: 'attack' | 'hit', style: 'melee' | 'ranged' | 'magic'): CombatEvent =>
  kind === 'attack'
    ? { kind, tick: 1, source: PLAYER, target: BOSS, style, maxHit: 40, expected: 20 }
    : { kind, tick: 1, source: PLAYER, target: BOSS, style, damage: 10, prayed: null, label: 'x' };

describe('Hunllef judges', () => {
  it('kill counts', () => {
    const r = run([tick(0)]);
    expect(task('corrupted_gauntlet_veteran').check(r, { kills: 5 })).toBe(true);
    expect(task('corrupted_gauntlet_master').check(r, { kills: 9 })).toBe(false);
    expect(task('corrupted_gauntlet_grandmaster').check(r, { kills: 50 })).toBe(true);
  });
  it('3, 2, 1 - Mage fails on damage with no prayer, not on a prayed or zero hit', () => {
    const t = task('three_two_one_mage');
    expect(t.check(run([tick(0), tick(1, [onMe(30, 'magic', 'protect_from_magic', 'x'), onMe(0, 'magic', null, 'x')])]), { kills: 1 })).toBe(true);
    const bad = run([tick(0), tick(1, [onMe(12, 'ranged', null, 'x')])]);
    expect(t.check(bad, { kills: 1 })).toBe(false);
    expect(t.failed!(bad)).toBeTruthy();
  });
  it('Perfect fails on a hazard hit', () => {
    const t = task('perfect_corrupted_hunllef');
    expect(t.check(run([tick(0), tick(1, [onMe(20, 'typeless', null, 'Corrupted Hunllef floor')])]), { kills: 1 })).toBe(false);
    expect(t.check(run([tick(0), tick(1, [onMe(0, 'typeless', null, 'Corrupted Hunllef stomp')])]), { kills: 1 })).toBe(true);
  });
  it('Perfect fails on an attack in the protected style, and follows a switch after six off hits', () => {
    const t = task('perfect_corrupted_hunllef');
    expect(t.check(run([tick(0), tick(1, [mine('attack', 'melee')])]), { kills: 1 })).toBe(false);
    expect(t.check(run([tick(0), tick(1, [mine('attack', 'ranged')])]), { kills: 1 })).toBe(true);
    const six = Array.from({ length: 6 }, () => mine('hit', 'ranged'));
    expect(t.check(run([tick(0), tick(1, six), tick(2, [mine('attack', 'melee')])]), { kills: 1 })).toBe(true);
    expect(t.check(run([tick(0), tick(1, six), tick(2, [mine('attack', 'ranged')])]), { kills: 1 })).toBe(false);
    expect(t.check(run([tick(0), tick(1, six.slice(0, 5)), tick(2, [mine('attack', 'ranged')])]), { kills: 1 })).toBe(true);
  });
});
