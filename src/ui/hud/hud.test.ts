import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type HitsplatView } from '../../shared';
import { stackLabel, orbTextColor } from './env';
import { tickCounterColor, tickCounterValue } from './infobox';
import { HITSPLAT_CYCLES, liveSplats } from './world';
import { prayerBook, specState } from './sidePanel';
import { fakeSnapshot } from '../dev/fakes';

const splat = (target: 'n1' | 'p0', startCycle: number, value = 1): HitsplatView => ({ target, kind: 'damage', value, mine: true, startCycle });

describe('hitsplats', () => {
  it('live for 70 cycles from their start', () => {
    expect(HITSPLAT_CYCLES).toBe(70);
    const s = [splat('n1', 300)];
    expect(liveSplats(s, 299).size).toBe(0);
    expect(liveSplats(s, 300).get('n1')).toHaveLength(1);
    expect(liveSplats(s, 369.9).get('n1')).toHaveLength(1);
    expect(liveSplats(s, 370).size).toBe(0);
  });
  it('show at most 4 per actor, the newest', () => {
    const s = [1, 2, 3, 4, 5].map((v) => splat('n1', 300, v));
    expect(liveSplats(s, 310).get('n1')!.map((x) => x.value)).toEqual([2, 3, 4, 5]);
  });
});

describe('tick counter (ux.md 6)', () => {
  const tc = DEFAULT_SETTINGS.plugins.tickCounter;
  it('counts 1..cycleLength', () => {
    expect([0, 1, 2, 3, 4, 5].map((t) => tickCounterValue(t, tc.cycleLength))).toEqual([1, 2, 3, 4, 1, 2]);
  });
  it('colours per tick: 1 #d2bea0, 2 #d4a84b, 3 #dc8c33, 4 #d67c7c', () => {
    expect([1, 2, 3, 4].map((v) => tickCounterColor(v, tc.colors))).toEqual(['#d2bea0', '#d4a84b', '#dc8c33', '#d67c7c']);
  });
});

describe('hud text rules', () => {
  it('stack numbers: yellow, then K white at 100k, M green at 10M', () => {
    expect(stackLabel(85)).toEqual({ text: '85', color: '#ffff00' });
    expect(stackLabel(250_000)).toEqual({ text: '250K', color: '#ffffff' });
    expect(stackLabel(12_345_678)).toEqual({ text: '12M', color: '#00ff80' });
  });
  it('orb numbers fade from green to red', () => {
    expect(orbTextColor(1)).toBe('#00ff00');
    expect(orbTextColor(0.1)).toBe('#ff0000');
  });
});

describe('side panel content', () => {
  const hud = fakeSnapshot().hud;
  it("prayer book holds 29 slots; Deadeye and Mystic Vigour take their slots only when unlocked", () => {
    const book = prayerBook(hud);
    expect(book).toHaveLength(29);
    expect(book[19]).toBe('eagle_eye');
    expect(prayerBook({ ...hud, activePrayers: ['deadeye'] })[19]).toBe('eagle_eye');
    const unlocked = prayerBook({ ...hud, unlocks: { deadeyeMysticVigour: true } });
    expect(unlocked[19]).toBe('deadeye');
    expect(unlocked).toContain('mystic_vigour');
    expect(unlocked).not.toContain('mystic_might');
  });
  it('spec bar follows the weapon spec cost', () => {
    expect(specState({ ...hud, specCost: undefined })).toBe('none');
    expect(specState({ ...hud, specCost: 50, specEnergy: 500 })).toBe('ready');
    expect(specState({ ...hud, specCost: 55, specEnergy: 500 })).toBe('low');
  });
});
