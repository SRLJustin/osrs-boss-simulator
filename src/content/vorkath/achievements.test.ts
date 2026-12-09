import { describe, expect, it } from 'vitest';
import type { CombatEvent } from '../../shared';
import type { AchievementRun, RunTick } from '../../shared/achievements';
import { NPC } from './data';
import { vorkathAchievements } from './achievements';

const PLAYER = { kind: 'player', pid: 0 } as const;
const BOSS = { kind: 'npc', index: 1 } as const;
const SPAWN = { kind: 'npc', index: 2 } as const;

const tick = (n: number, events: CombatEvent[] = [], prayerPoints = 70): RunTick => ({
  tick: n, events, hitpoints: 90, prayerPoints,
  npcs: [{ index: 1, id: NPC.boss, name: 'Vorkath', hp: 700, dead: false }, { index: 2, id: NPC.spawn, name: 'Zombified Spawn', hp: 38, dead: false }],
});
const attack = (style: 'melee' | 'ranged' | 'magic', target: typeof BOSS | typeof SPAWN = BOSS): CombatEvent =>
  ({ kind: 'attack', tick: 1, source: PLAYER, target, style, maxHit: 10, expected: 5 });
const run = (ticks: RunTick[], durationTicks = ticks.length - 1): AchievementRun => ({ encounterId: 'vorkath', options: {}, ticks, durationTicks });
const task = (id: string) => vorkathAchievements.tasks.find((t) => t.id === id)!;

describe('Vorkath judges', () => {
  it('kill counts', () => {
    expect(task('vorkath_veteran').check(run([tick(0)]), { kills: 50 })).toBe(true);
    expect(task('vorkath_veteran').check(run([tick(0)]), { kills: 49 })).toBe(false);
    expect(task('vorkath_master').check(run([tick(0)]), { kills: 99 })).toBe(false);
    expect(task('vorkath_master').check(run([tick(0)]), { kills: 100 })).toBe(true);
  });
  it('melee only needs an attack and fails on another style', () => {
    const t = task('stick_em_with_the_pointy_end');
    expect(t.check(run([tick(0)]), { kills: 1 })).toBe(false);
    expect(t.check(run([tick(0), tick(1, [attack('melee')])]), { kills: 1 })).toBe(true);
    const bad = run([tick(0), tick(1, [attack('melee'), attack('ranged')])]);
    expect(t.check(bad, { kills: 1 })).toBe(false);
    expect(t.failed!(bad)).toBeTruthy();
  });
  it('Faithless Encounter fails on a prayer point lost', () => {
    const t = task('faithless_encounter');
    expect(t.check(run([tick(0), tick(1), tick(2)]), { kills: 1 })).toBe(true);
    const lost = run([tick(0), tick(1, [], 69)]);
    expect(t.check(lost, { kills: 1 })).toBe(false);
    expect(t.failed!(lost)).toBeTruthy();
  });
  it('Zombie Destroyer needs the spawn killed without a magic attack at it', () => {
    const t = task('zombie_destroyer');
    const dead: CombatEvent = { kind: 'death', tick: 2, actor: SPAWN };
    expect(t.check(run([tick(0), tick(1, [attack('melee', SPAWN)]), tick(2, [dead])]), { kills: 1 })).toBe(true);
    expect(t.check(run([tick(0), tick(1, [attack('magic', SPAWN)]), tick(2, [dead])]), { kills: 1 })).toBe(false);
    expect(t.check(run([tick(0), tick(1, [attack('magic', BOSS)]), tick(2, [dead])]), { kills: 1 })).toBe(true);
    expect(t.check(run([tick(0), tick(1)]), { kills: 1 })).toBe(false);
  });
  it('speed tasks are less than the time', () => {
    const chaser = task('vorkath_speed_chaser');
    expect(chaser.check(run([tick(0)], 124), { kills: 1 })).toBe(true);
    expect(chaser.check(run([tick(0)], 125), { kills: 1 })).toBe(false);
    expect(chaser.failed!(run([tick(0)], 126))).toBeTruthy();
    expect(task('vorkath_speed_runner').check(run([tick(0)], 89), { kills: 1 })).toBe(true);
    expect(task('vorkath_speed_runner').check(run([tick(0)], 90), { kills: 1 })).toBe(false);
  });
});
