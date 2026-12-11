// Crazy archaeologist judges over hand-built runs.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, CombatStyle } from '../../shared';
import type { AchievementRun, RunTick } from '../../shared/achievements';
import { crazyArchaeologistAchievements } from './achievements';
import { NPC } from './data';
import { LABEL } from './fight';

const PLAYER = { kind: 'player', pid: 0 } as const;
const BOSS = { kind: 'npc', index: 1 } as const;
const tick = (n: number, events: CombatEvent[] = []): RunTick => ({
  tick: n, events, hitpoints: 90, prayerPoints: 80, npcs: [{ index: 1, id: NPC.boss, name: 'Crazy archaeologist', hp: 225, dead: false }],
});
const run = (events: CombatEvent[]): AchievementRun => ({ encounterId: 'crazy-archaeologist', options: {}, ticks: [tick(0), tick(1, events)], durationTicks: 1 });
const hit = (label: string, damage: number): CombatEvent => ({ kind: 'hit', tick: 1, source: BOSS, target: PLAYER, style: 'typeless', damage, prayed: null, label });
const attack = (style: CombatStyle): CombatEvent => ({ kind: 'attack', tick: 1, source: PLAYER, target: BOSS, style, maxHit: 30, expected: 5 });
const task = (id: string) => crazyArchaeologistAchievements.tasks.find((x) => x.id === id)!;
const p = { kills: 1 };

describe('Crazy archaeologist judges', () => {
  it('has the four wiki tasks', () => {
    expect(crazyArchaeologistAchievements.tasks.map((t) => t.name)).toEqual([
      'Crazy Archaeologist Champion', "I'd Rather Not Learn", 'Mage of the Ruins', 'Crazy Archaeologist Adept',
    ]);
  });
  it('kill counts 10 and 25', () => {
    expect(task('crazy_archaeologist_champion').check(run([]), { kills: 9 })).toBe(false);
    expect(task('crazy_archaeologist_champion').check(run([]), { kills: 10 })).toBe(true);
    expect(task('crazy_archaeologist_adept').check(run([]), { kills: 25 })).toBe(true);
  });
  it("I'd Rather Not Learn: any Rain of knowledge! splat fails it, a 0 too; throws do not", () => {
    const t = task('id_rather_not_learn');
    expect(t.check(run([hit(LABEL.ranged, 12), hit(LABEL.melee, 3)]), p)).toBe(true);
    expect(t.check(run([hit(LABEL.book, 0)]), p)).toBe(false);
    expect(t.failed!(run([hit(LABEL.book, 7)]))).toBeTruthy();
  });
  it('Mage of the Ruins: only magic attacks', () => {
    const t = task('mage_of_the_ruins');
    expect(t.check(run([attack('magic'), attack('magic')]), p)).toBe(true);
    expect(t.check(run([attack('magic'), attack('ranged')]), p)).toBe(false);
    expect(t.failed!(run([attack('melee')]))).toBeTruthy();
    expect(t.check(run([]), p)).toBe(false);
  });
});
