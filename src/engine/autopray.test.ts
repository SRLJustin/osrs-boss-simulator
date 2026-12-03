// Auto pray's click rules.

import { describe, expect, it } from 'vitest';
import { AUTO_PRAY_OPTION, withAutoPray, type EncounterInfo, type OverlayItem, type Prayer } from '../shared';
import { createAutoPray, windowTop } from './autopray';
import { createRng } from './rng';

const item = (prayer: Prayer, ticks: number, extra: Partial<Extract<OverlayItem, { kind: 'prayer' }>> = {}): OverlayItem => ({ kind: 'prayer', prayer, ticks, color: '#fff', ...extra });

/** Counts an entry first seen at `ticks` clicks on, over many seeds. */
function clickCounts(ticks: number, extra = {}): Set<number> {
  const out = new Set<number>();
  for (let seed = 1; seed <= 200; seed++) {
    const ap = createAutoPray(createRng(seed));
    for (let k = ticks, tick = 0; k >= 1; k--, tick++) {
      if (ap.decide(tick, [item('protect_from_magic', k, extra)], [], true)) {
        out.add(k);
        break;
      }
    }
  }
  return out;
}

describe('auto pray', () => {
  it("clicks a counted entry at a random count of its window: 1..n, above 3 ticks 1..n - ceil(n/5) (IP)", () => {
    expect([1, 2, 3, 4, 5, 6, 10].map(windowTop)).toEqual([1, 2, 3, 3, 4, 4, 8]);
    expect([...clickCounts(3)].sort()).toEqual([1, 2, 3]);
    expect([...clickCounts(6)].sort()).toEqual([1, 2, 3, 4]);
  });

  it('clicks an exact entry only on its 1', () => {
    expect([...clickCounts(6, { exact: true })]).toEqual([1]);
  });

  it('clicks a hold 0 to 2 ticks after it appears', () => {
    const delays = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) {
      const ap = createAutoPray(createRng(seed));
      for (let tick = 10; tick < 20; tick++) {
        if (ap.decide(tick, [item('protect_from_melee', 0, { hold: true })], [], true)) {
          delays.add(tick - 10);
          break;
        }
      }
    }
    expect([...delays].sort()).toEqual([0, 1, 2]);
  });

  it('clicks nothing with no boss alive, nor a prayer already on', () => {
    const ap = createAutoPray(createRng(1));
    expect(ap.decide(0, [item('protect_from_magic', 1)], [], false)).toBeNull();
    expect(ap.decide(1, [item('protect_from_magic', 1)], ['protect_from_magic'], true)).toBeNull();
  });

  it('turns nothing off on an empty queue', () => {
    expect(createAutoPray(createRng(1)).decide(0, [], ['protect_from_melee'], true)).toBeNull();
  });

  it('takes the lowest due count (POMPlugin)', () => {
    const ap = createAutoPray(createRng(1));
    expect(ap.decide(0, [item('protect_from_missiles', 2, { exact: true }), item('protect_from_magic', 1)], [], true)).toEqual({ prayer: 'protect_from_magic', on: true });
  });

  it('drops a dropBetween prayer on ticks none of its entries reads 1 (Colosseum triple)', () => {
    const ap = createAutoPray(createRng(1));
    const triple = (ks: number[]): OverlayItem[] => ks.map((k) => item('protect_from_melee', k, { exact: true, dropBetween: true }));
    expect(ap.decide(0, triple([2, 5, 8]), ['protect_from_melee'], true)).toEqual({ prayer: 'protect_from_melee', on: false });
    expect(ap.decide(1, triple([1, 4, 7]), [], true)).toEqual({ prayer: 'protect_from_melee', on: true });
    expect(ap.decide(2, triple([3, 6]), ['protect_from_melee'], true)).toEqual({ prayer: 'protect_from_melee', on: false });
  });

  it('picks the same ticks for the same seed', () => {
    const run = (): number[] => {
      const ap = createAutoPray(createRng(7));
      const out: number[] = [];
      for (let tick = 0; tick < 40; tick++) {
        const k = 8 - (tick % 8);
        if (ap.decide(tick, [item('protect_from_magic', k)], [], true)) out.push(tick);
      }
      return out;
    };
    expect(run()).toEqual(run());
  });
});

describe('Auto pray option', () => {
  const info = { options: [] } as unknown as EncounterInfo;
  it('is added once to the helpers, off', () => {
    const once = withAutoPray(withAutoPray(info));
    expect(once.options.filter((o) => o.id === AUTO_PRAY_OPTION)).toEqual([expect.objectContaining({ section: 'assists', default: false, label: 'Auto pray' })]);
  });
});
