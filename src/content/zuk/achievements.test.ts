// Zuk judges over hand-built ticks.

import { describe, expect, it } from 'vitest';
import type { CombatEvent } from '../../shared';
import type { AchievementRun, RunTick } from '../../shared/achievements';
import { zukAchievements } from './achievements';
import { JAD_ID, ZEK_ID, ZUK_ID } from './data';

const PLAYER = { kind: 'player', pid: 0 } as const;
const npc = (index: number) => ({ kind: 'npc', index }) as const;
const tick = (n: number, events: CombatEvent[] = [], hitpoints = 99): RunTick => ({
  tick: n, events, hitpoints, prayerPoints: 80,
  npcs: [
    { index: 1, id: ZUK_ID, name: 'TzKal-Zuk', hp: 1000, dead: false },
    { index: 2, id: JAD_ID, name: 'JalTok-Jad', hp: 350, dead: false },
    { index: 3, id: ZEK_ID, name: 'Jal-Zek', hp: 220, dead: false },
  ],
});
const hit = (index: number, damage: number, label: string): CombatEvent =>
  ({ kind: 'hit', tick: 1, source: npc(index), target: PLAYER, style: 'magic', damage, prayed: null, label });
const death = (index: number): CombatEvent => ({ kind: 'death', tick: 1, actor: npc(index) });
const run = (ticks: RunTick[]): AchievementRun => ({ encounterId: 'zuk', options: {}, ticks, durationTicks: ticks.length - 1 });
const task = (id: string) => zukAchievements.tasks.find((t) => t.id === id)!;
const p = { kills: 1 };

describe('Zuk judges', () => {
  it('Half-Way There needs a Jal-Zek death', () => {
    expect(task('half_way_there').check(run([tick(0), tick(1)]), p)).toBe(false);
    expect(task('half_way_there').check(run([tick(0), tick(1, [death(2)])]), p)).toBe(false);
    expect(task('half_way_there').check(run([tick(0), tick(1, [death(3)])]), p)).toBe(true);
  });
  it('Inferno Grandmaster counts 5 kills', () => {
    expect(task('inferno_grandmaster').check(run([tick(0)]), { kills: 4 })).toBe(false);
    expect(task('inferno_grandmaster').check(run([tick(0)]), { kills: 5 })).toBe(true);
  });
  it('No Luck Required fails on a Zuk hit or Jad damage, not a blocked Jad hit', () => {
    const t = task('no_luck_required');
    expect(t.check(run([tick(0), tick(1, [hit(2, 0, 'JalTok-Jad magic')])]), p)).toBe(true);
    expect(t.check(run([tick(0), tick(1, [hit(1, 0, 'TzKal-Zuk')])]), p)).toBe(false);
    const bad = run([tick(0), tick(1, [hit(2, 40, 'JalTok-Jad ranged')])]);
    expect(t.check(bad, p)).toBe(false);
    expect(t.failed!(bad)).toBeTruthy();
    expect(t.failed!(run([tick(0)]))).toBe(false);
  });
  it("Wasn't Even Close fails below 50 hitpoints", () => {
    const t = task('wasnt_even_close');
    expect(t.check(run([tick(0), tick(1, [], 50)]), p)).toBe(true);
    expect(t.check(run([tick(0), tick(1, [], 49)]), p)).toBe(false);
  });
  it('the wave-69 Jad must stay alive', () => {
    const t = task('jad_what_are_you_doing_here');
    expect(t.check(run([tick(0), tick(1, [death(3)])]), p)).toBe(true);
    expect(t.check(run([tick(0), tick(1, [death(2)])]), p)).toBe(false);
  });
});
