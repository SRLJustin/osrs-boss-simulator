// Phosani judges over hand-built ticks.

import { describe, expect, it } from 'vitest';
import type { CombatEvent } from '../../shared';
import type { AchievementRun, RunTick } from '../../shared/achievements';
import { NPC } from './data';
import { phosaniAchievements } from './achievements';

const task = (id: string) => phosaniAchievements.tasks.find((t) => t.id === id)!;
const npc = (index: number, id: number) => ({ index, id, name: '', hp: 10, dead: false });
const onNpc = (index: number, damage: number): CombatEvent =>
  ({ kind: 'hit', tick: 1, source: { kind: 'player', pid: 0 }, target: { kind: 'npc', index }, style: 'melee', damage, prayed: null, label: 'player' });
const onPlayer = (label: string): CombatEvent =>
  ({ kind: 'hit', tick: 1, source: { kind: 'npc', index: -1 }, target: { kind: 'player', pid: 0 }, style: 'typeless', damage: 15, prayed: null, label });
const run = (events: CombatEvent[], duration = 10): AchievementRun => {
  const t = (n: number, e: CombatEvent[]): RunTick => ({
    tick: n, events: e, hitpoints: 90, prayerPoints: 80, npcs: [npc(3, NPC.husk.magic), npc(4, NPC.parasiteWeak), npc(5, NPC.sleepwalker)],
  });
  return { encounterId: 'phosani', options: {}, ticks: [t(0, []), t(1, events)], durationTicks: duration };
};

describe('Phosani judges', () => {
  it('kill counts', () => {
    for (const [id, n] of [['phosanis_veteran', 1], ['phosanis_master', 5], ['phosanis_grandmaster', 25]] as const) {
      expect(task(id).check(run([]), { kills: n - 1 })).toBe(false);
      expect(task(id).check(run([]), { kills: n })).toBe(true);
    }
  });
  it('speed tasks', () => {
    expect(task('phosanis_speedchaser').check(run([], 750), { kills: 1 })).toBe(true);
    expect(task('phosanis_speedchaser').check(run([], 751), { kills: 1 })).toBe(false);
    expect(task('phosanis_speedrunner').check(run([], 600), { kills: 1 })).toBe(true);
    expect(task('phosanis_speedrunner').check(run([], 601), { kills: 1 })).toBe(false);
  });
  it('Crush Hour fails on a second hit on one husk or parasite only', () => {
    const t = task('crush_hour');
    expect(t.check(run([onNpc(3, 10), onNpc(4, 10), onNpc(99, 0), onNpc(99, 0)]), { kills: 1 })).toBe(true);
    const twice = run([onNpc(3, 0), onNpc(3, 10)]);
    expect(t.check(twice, { kills: 1 })).toBe(false);
    expect(t.failed!(twice)).toBeTruthy();
    expect(t.failed!(run([onNpc(4, 10)]))).toBe(false);
  });
  it('Dreamland Express fails on a sleepwalker hit on the player', () => {
    const t = task('dreamland_express');
    expect(t.check(run([onPlayer("The Nightmare's blast"), onPlayer('Surge')]), { kills: 1 })).toBe(true);
    const r = run([onPlayer('Sleepwalker')]);
    expect(t.check(r, { kills: 1 })).toBe(false);
    expect(t.failed!(r)).toBeTruthy();
  });
});
