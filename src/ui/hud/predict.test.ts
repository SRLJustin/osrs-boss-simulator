import { describe, expect, it } from 'vitest';
import type { PlayerHud } from '../../shared';
import { fakeSnapshot } from '../dev/fakes';
import { createHudPredictor, NO_PRAYER_POINTS } from './predict';

const hud = (over: Partial<PlayerHud> = {}): PlayerHud => ({ ...fakeSnapshot().hud, ...over });

describe('hud prediction (client scripts change the button on the press)', () => {
  it('lights a prayer at once and keeps it until the server answers next tick', () => {
    const p = createHudPredictor();
    const h = hud({ activePrayers: [] });
    expect(p.pressPrayer('protect_from_missiles', h, 10)).toBeNull();
    expect(p.apply(h).activePrayers).toContain('protect_from_missiles');
    p.reconcile(10); // same tick: not answered yet
    expect(p.apply(h).activePrayers).toContain('protect_from_missiles');
    p.reconcile(11);
    expect(p.apply(h).activePrayers).toEqual([]); // the server state wins (here: refused)
    expect(p.apply(hud({ activePrayers: ['protect_from_missiles'] })).activePrayers).toEqual(['protect_from_missiles']);
  });

  it('turns an active prayer off at once; two presses in one tick cancel out', () => {
    const p = createHudPredictor();
    const h = hud({ activePrayers: ['protect_from_magic'] });
    p.pressPrayer('protect_from_magic', h, 3);
    expect(p.apply(h).activePrayers).toEqual([]);
    p.pressPrayer('protect_from_magic', h, 3);
    expect(p.apply(h).activePrayers).toEqual(['protect_from_magic']);
  });

  it('sets only the pressed bit, as script 462 does (both overheads lit until the server resolves it)', () => {
    const p = createHudPredictor();
    const h = hud({ activePrayers: ['protect_from_magic'] });
    p.pressPrayer('protect_from_melee', h, 3);
    expect([...p.apply(h).activePrayers].sort()).toEqual(['protect_from_magic', 'protect_from_melee']);
  });

  it('refuses on the client with no prayer points or too low a level', () => {
    const p = createHudPredictor();
    expect(p.pressPrayer('piety', hud({ activePrayers: [], prayerPoints: 0 }), 1)).toBe(NO_PRAYER_POINTS);
    const low = hud({ activePrayers: [], skills: { ...hud().skills, prayer: { base: 40, current: 40 } } });
    expect(p.pressPrayer('piety', low, 1)).toMatch(/Prayer level of 70/);
    expect(p.apply(low).activePrayers).toEqual([]);
  });

  it('waits the input lag ticks before trusting the snapshot', () => {
    const p = createHudPredictor(() => 700); // 2 ticks of lag
    const h = hud({ running: false });
    p.pressRun(h, 5);
    p.reconcile(6);
    p.reconcile(7);
    expect(p.apply(h).running).toBe(true);
    p.reconcile(8);
    expect(p.apply(h).running).toBe(false);
  });

  it('quick prayers, run, combat style and spec switch on the press', () => {
    const p = createHudPredictor();
    const h = hud({ quickPrayersOn: false, running: true, styleIndex: 1, specEnergy: 1000, specCost: 50 });
    p.pressQuickPrayers(h, 1);
    p.pressRun(h, 1);
    p.pressStyle(2, 1);
    p.pressSpec(h, 1);
    const e = p.apply(h);
    expect([e.quickPrayersOn, e.running, e.styleIndex, e.specArmed]).toEqual([true, false, 2, true]);
    p.reconcile(2);
    const s = p.apply(h);
    expect([s.quickPrayersOn, s.running, s.styleIndex, s.specArmed]).toEqual([false, true, 1, false]);
  });

  it('does not arm a spec without the energy for it', () => {
    const p = createHudPredictor();
    const h = hud({ specEnergy: 200, specCost: 50 });
    p.pressSpec(h, 1);
    expect(p.apply(h).specArmed).toBe(false);
  });
});
