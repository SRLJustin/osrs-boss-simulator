import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type PlayerHud, type Skill } from '../../shared';
import { fakeSnapshot } from '../dev/fakes';
import { xpDropLines } from './infobox';
import { counterNumber, counterText, createXpTracker, xpForLevel } from './xp';

const hud = (xpDrops: Partial<Record<Skill, number>>, extra: object = {}): PlayerHud => ({ ...fakeSnapshot().hud, xpDrops, ...extra });
const opts = DEFAULT_SETTINGS.plugins.xpDrops;

describe('xp drops', () => {
  it('are whole xp, with the fractions carried (3 hits of 1: hp 1, 1, 2)', () => {
    const t = createXpTracker();
    const hp = [1, 2, 3].map(() => t.ingest(hud({ ranged: 4, hitpoints: 4 / 3 })).hitpoints);
    expect(hp).toEqual([1, 1, 2]);
  });

  it('a 16 hit on rapid drops ranged 64, hitpoints 21; grouped "85 (16)"', () => {
    const t = createXpTracker();
    const g = t.ingest(hud({ ranged: 64, hitpoints: 21.333333333333332 }));
    expect(g).toEqual({ ranged: 64, hitpoints: 21 });
    expect(xpDropLines(g, 16, opts)).toEqual([{ skills: ['ranged', 'hitpoints'], text: '85 (16)' }]);
    expect(xpDropLines(g, 16, { ...opts, group: false })).toEqual([
      { skills: ['ranged'], text: '64 (16)' },
      { skills: ['hitpoints'], text: '21 (16)' },
    ]);
    expect(xpDropLines(g, 16, { ...opts, group: false, icons: false, predictedHit: false })[0]!.text).toBe('Rng 64');
  });

  it('never prints a decimal point', () => {
    const t = createXpTracker();
    for (let i = 0; i < 20; i++) for (const l of xpDropLines(t.ingest(hud({ hitpoints: (4 / 3) * (i % 7), magic: 2.6 })), null, opts)) expect(l.text).not.toMatch(/\./);
  });

  it('counter starts at the xp for the base levels and adds the drops', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(99)).toBe(13_034_431);
    const t = createXpTracker();
    t.ingest(hud({ ranged: 64 }));
    expect(t.total()).toBe(8 * 13_034_431 + 64);
    expect(counterText(t.total())).toBe('XP: 104,275,512');
    expect(counterNumber(t.total())).toBe('104,275,512');
  });

  it("uses the engine's running totals when it reports them", () => {
    const t = createXpTracker();
    const base = { attack: 0, strength: 0, defence: 0, ranged: 1000, magic: 0, prayer: 0, hitpoints: 500, agility: 0 };
    expect(t.ingest(hud({ ranged: 64 }, { xpTotals: base }))).toEqual({ ranged: 64 });
    expect(t.ingest(hud({ ranged: 32, hitpoints: 10.6 }, { xpTotals: { ...base, ranged: 1032, hitpoints: 510 } }))).toEqual({ ranged: 32, hitpoints: 10 });
    expect(t.total()).toBe(1542);
  });
});
