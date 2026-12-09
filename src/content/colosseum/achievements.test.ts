// Colosseum judges over hand-built ticks.

import { describe, expect, it } from 'vitest';
import type { CombatEvent } from '../../shared';
import type { AchievementRun, RunTick } from '../../shared/achievements';
import { MONSTERS } from './data';
import { colosseumAchievements } from './achievements';

const PLAYER = { kind: 'player', pid: 0 } as const;
const task = (id: string) => colosseumAchievements.tasks.find((t) => t.id === id)!;
const progress = { kills: 1 };

const npc = (index: number, kind: keyof typeof MONSTERS, dead = false) => ({ index, id: MONSTERS[kind].npcId, name: kind, hp: 10, dead });
const tick = (n: number, npcs: ReturnType<typeof npc>[], events: CombatEvent[] = []): RunTick => ({ tick: n, events, hitpoints: 99, prayerPoints: 70, npcs });
const hitBy = (index: number, damage: number, prayed: 'protect_from_missiles' | null): CombatEvent =>
  ({ kind: 'hit', tick: 1, source: { kind: 'npc', index }, target: PLAYER, style: 'ranged', damage, prayed, label: 'x' });
const healed: CombatEvent = { kind: 'heal', tick: 1, target: { kind: 'npc', index: 2 }, amount: 40 };
const run = (ticks: RunTick[], options = {}): AchievementRun => ({ encounterId: 'colosseum', options, ticks, durationTicks: ticks.length - 1 });
const empty = (n: number) => tick(n, []);

/** Waves 1-3 as one-tick fights, then wave 4 holding `during`, then clear. */
const upTo4 = (during: CombatEvent[]): RunTick[] => [
  empty(0), tick(1, [npc(1, 'shaman')]), empty(2), tick(3, [npc(1, 'shaman')]), empty(4), tick(5, [npc(1, 'shaman')]), empty(6),
  tick(7, [npc(1, 'manticore')]), tick(8, [npc(1, 'manticore')], during), empty(9),
];

describe('Colosseum judges', () => {
  it('Furball: a prayed manticore hit keeps it, an unprayed one fails it', () => {
    expect(task('furball').check(run(upTo4([hitBy(1, 30, 'protect_from_missiles')])), progress)).toBe(true);
    expect(task('furball').check(run(upTo4([hitBy(1, 0, null)])), progress)).toBe(true);
    const bad = run(upTo4([hitBy(1, 30, null)]));
    expect(task('furball').check(bad, progress)).toBe(false);
    expect(task('furball').failed!(bad)).toBeTruthy();
  });
  it('Furball needs wave 4 cleared, counted from the start wave', () => {
    expect(task('furball').check(run(upTo4([]).slice(0, 9)), progress)).toBe(false);
    const from4 = run([empty(0), tick(1, [npc(1, 'manticore')]), empty(2)], { startWave: 4 });
    expect(task('furball').check(from4, progress)).toBe(true);
    expect(task('furball').check(run([empty(0), tick(1, [npc(1, 'manticore')]), empty(2)]), progress)).toBe(false);
  });
  it('Denied: a heal on a monster in wave 7 fails it', () => {
    const w7 = (events: CombatEvent[]) => run([empty(0), tick(1, [npc(2, 'minotaur')], events), empty(2)], { startWave: 7 });
    expect(task('denied').check(w7([]), progress)).toBe(true);
    const bad = w7([healed]);
    expect(task('denied').check(bad, progress)).toBe(false);
    expect(task('denied').failed!(bad)).toBeTruthy();
  });
  it('Denied ignores heals in other waves', () => {
    expect(task('denied').check(run([empty(0), tick(1, [npc(2, 'minotaur')], [healed]), empty(2)], { startWave: 8 }), progress)).toBe(false);
    expect(task('denied').failed!(run([empty(0), tick(1, [npc(2, 'minotaur')], [healed]), empty(2)], { startWave: 8 }))).toBe(false);
  });
});
