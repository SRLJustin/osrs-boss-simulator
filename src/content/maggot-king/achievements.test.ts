// Maggot King achievement judges over hand-built ticks.

import { describe, expect, it } from 'vitest';
import type { CombatEvent } from '../../shared';
import type { AchievementRun, RunTick } from '../../shared/achievements';
import { NPC } from './data';
import { maggotKingAchievements } from './achievements';

const PLAYER = { kind: 'player', pid: 0 } as const;
const KING = { kind: 'npc', index: 1 } as const;
const tick = (n: number, events: CombatEvent[] = []): RunTick => ({
  tick: n, events, hitpoints: 90, prayerPoints: 80, npcs: [{ index: 1, id: NPC.king, name: 'Maggot King', hp: 900, dead: false }],
});
const hit = (label: string, damage = 5): CombatEvent => ({ kind: 'hit', tick: 1, source: KING, target: PLAYER, style: 'typeless', damage, prayed: null, label });
const run = (events: CombatEvent[]): AchievementRun => ({ encounterId: 'maggot-king', options: {}, ticks: [tick(0), tick(1, events)], durationTicks: 1 });
const task = (id: string) => maggotKingAchievements.tasks.find((t) => t.id === id)!;

describe('Maggot King achievements', () => {
  it('counts kills', () => {
    expect(task('maggot_squasher').check(run([]), { kills: 1 })).toBe(true);
    expect(task('maggot_exterminator').check(run([]), { kills: 24 })).toBe(false);
    expect(task('maggot_exterminator').check(run([]), { kills: 25 })).toBe(true);
    expect(task('maggot_exterminator').target!({ kills: 30 })).toEqual({ current: 25, of: 25 });
  });
  it('Perfect fails on any avoidable hit, even for 0', () => {
    const t = task('perfect_maggot_king');
    expect(t.check(run([hit('Maggot King ranged'), hit('Maggot King screech'), hit('Poison')]), { kills: 1 })).toBe(true);
    for (const label of ['Poisonous bile', 'Sticky bile', 'Maggot King carrion', 'Maggot King slam', 'Ur-maggot larvae']) {
      expect(t.check(run([hit(label, 0)]), { kills: 1 })).toBe(false);
      expect(t.failed!(run([hit(label)]))).toBeTruthy();
    }
  });
  it('Perfect fails when the king is healed', () => {
    const t = task('perfect_maggot_king');
    expect(t.check(run([{ kind: 'heal', tick: 1, target: KING, amount: 1 }]), { kills: 1 })).toBe(false);
    expect(t.check(run([{ kind: 'heal', tick: 1, target: KING, amount: 0 }]), { kills: 1 })).toBe(true);
  });
});
