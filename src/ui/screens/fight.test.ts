import { describe, expect, it } from 'vitest';
import type { RunSummary } from '../../shared';
import { countdownTrack, damageRows, fightTime } from './fight';

describe('countdown', () => {
  it('counts down the configured ticks then GO (default 3)', () => {
    expect(countdownTrack(3)).toEqual(['3', '2', '1', 'GO']);
    expect(countdownTrack(1)).toEqual(['1', 'GO']);
  });
});

describe('summary', () => {
  const hit = (tick: number, style: 'ranged' | 'typeless', prayed: 'protect_from_magic' | null, label: string) =>
    ({ kind: 'hit', tick, source: { kind: 'npc', index: 1 }, target: { kind: 'player', pid: 0 }, style, damage: tick, prayed, label }) as const;
  const s: RunSummary = { result: 'lost', ticks: 100, damageTaken: [hit(10, 'ranged', null, 'TzTok-Jad ranged'), hit(20, 'typeless', null, 'Fireball'), hit(15, 'ranged', 'protect_from_magic', 'TzTok-Jad ranged')] };
  it('lists damage newest first with the prayer used, "-" for prayer-ignoring hits', () => {
    expect(damageRows(s)).toEqual([
      { tick: 20, source: 'Fireball', hit: 20, prayer: '-' },
      { tick: 15, source: 'TzTok-Jad ranged', hit: 15, prayer: 'protect from magic' },
      { tick: 10, source: 'TzTok-Jad ranged', hit: 10, prayer: 'None' },
    ]);
  });
  it('formats the fight time from ticks', () => {
    expect(fightTime(100)).toBe('1:00');
    expect(fightTime(485)).toBe('4:51');
  });
});
