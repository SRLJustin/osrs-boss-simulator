// Guardians judge over hand-built runs.

import { describe, expect, it } from 'vitest';
import type { CombatEvent } from '../../shared';
import type { AchievementRun, RunTick } from '../../shared/achievements';
import { stoneGuardiansAchievements } from './achievements';
import { NPC } from './data';
import { LABEL } from './fight';

const PLAYER = { kind: 'player', pid: 0 } as const;
const LEFT = { kind: 'npc', index: 0 } as const;

const tick = (n: number, events: CombatEvent[] = []): RunTick => ({
  tick: n, events, hitpoints: 90, prayerPoints: 80,
  npcs: [{ index: 0, id: NPC.left, name: 'Guardian', hp: 250, dead: false }],
});
const run = (events: CombatEvent[]): AchievementRun => ({ encounterId: 'stone-guardians', options: {}, ticks: [tick(0), tick(1, events)], durationTicks: 1 });
const hit = (label: string, damage: number): CombatEvent => ({ kind: 'hit', tick: 1, source: LEFT, target: PLAYER, style: 'typeless', damage, prayed: null, label });
const task = stoneGuardiansAchievements.tasks.find((t) => t.id === 'dancing_with_statues')!;

describe('Dancing with Statues', () => {
  it('passes with cleave damage and no rock damage', () => {
    expect(task.check(run([hit(LABEL.cleave, 12), hit(LABEL.rock, 0)]), { kills: 1 })).toBe(true);
  });
  it('fails once a falling rock did damage', () => {
    const r = run([hit(LABEL.rock, 7)]);
    expect(task.check(r, { kills: 1 })).toBe(false);
    expect(task.failed!(r)).toBe('A falling rock hit you.');
  });
});
