// Doom judges over hand-built ticks.

import { describe, expect, it } from 'vitest';
import type { AchievementRun, RunTick } from '../../shared/achievements';
import { doomAchievements } from './achievements';
import { NPC } from './data';

const tick = (n: number, npcId: number = NPC.doom): RunTick => ({
  tick: n, events: [], hitpoints: 90, prayerPoints: 80,
  npcs: [{ index: 1, id: npcId, name: 'Doom of Mokhaiotl', hp: 500, dead: false }],
});
const run = (delve: number, ticks: RunTick[], durationTicks = ticks.length - 1): AchievementRun =>
  ({ encounterId: 'doom', options: { delve: String(delve) }, ticks, durationTicks });
const task = (id: string) => doomAchievements.tasks.find((t) => t.id === id)!;
const p = { kills: 1 };

describe('Doom judges', () => {
  it('delve tasks count a kill at that delve or deeper', () => {
    expect(task('doom_adept').check(run(2, [tick(0)]), p)).toBe(false);
    expect(task('doom_adept').check(run(3, [tick(0)]), p)).toBe(true);
    expect(task('doom_veteran').check(run(7, [tick(0)]), p)).toBe(false);
    expect(task('doom_veteran').check(run(8, [tick(0)]), p)).toBe(true);
  });
  it('Doom Crawler is delve 1 under 30 seconds (50 ticks)', () => {
    const t = task('doom_crawler');
    expect(t.check(run(1, [tick(0)], 50), p)).toBe(true);
    expect(t.check(run(1, [tick(0)], 51), p)).toBe(false);
    expect(t.failed!(run(1, [tick(0)], 51))).toBeTruthy();
    expect(t.check(run(2, [tick(0)], 10), p)).toBe(false);
    expect(t.failed!(run(2, [tick(0)], 99))).toBe(false);
  });
  it('Mokhaiotl Drift fails once he is back up from the first burrow', () => {
    const t = task('mokhaiotl_drift');
    const early = run(8, [tick(0), tick(1, NPC.burrowed), tick(2, NPC.burrowed)]);
    expect(t.check(early, p)).toBe(true);
    const late = run(8, [tick(0), tick(1, NPC.burrowed), tick(2, NPC.doom)]);
    expect(t.check(late, p)).toBe(false);
    expect(t.failed!(late)).toBeTruthy();
    expect(t.check(run(7, [tick(0)]), p)).toBe(false);
  });
});
