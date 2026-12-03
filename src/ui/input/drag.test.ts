import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../shared';
import { createItemDrag, type DragRules } from './drag';

const rules = (over: Partial<DragRules> = {}): (() => DragRules) => () => ({ ...DEFAULT_SETTINGS.plugins.antiDrag, ...over });

describe('inventory drag (anti drag defaults: 300 ms, ctrl drags now)', () => {
  it('a press and release without a drag is a click on the pressed slot', () => {
    const d = createItemDrag(rules());
    d.start(3, 100, 100, 0, false);
    d.move(110, 100, 50, false); // moved but inside the delay: ignored
    expect(d.end(4)).toEqual({ kind: 'click', slot: 3 });
  });

  it('moving after the delay drags and swaps on release over another slot', () => {
    const d = createItemDrag(rules());
    d.start(3, 100, 100, 0, false);
    d.move(110, 100, 301, false);
    expect(d.dragging).toBe(3);
    expect(d.end(7)).toEqual({ kind: 'swap', from: 3, to: 7 });
  });

  it('a drag released on its own slot or off the grid does nothing', () => {
    const d = createItemDrag(rules());
    d.start(1, 0, 0, 0, false);
    d.move(20, 0, 400, false);
    expect(d.end(1)).toEqual({ kind: 'none' });
    d.start(1, 0, 0, 0, false);
    d.move(20, 0, 400, false);
    expect(d.end(-1)).toEqual({ kind: 'none' });
  });

  it('stays a click inside the 5 px dead zone however long it is held', () => {
    const d = createItemDrag(rules());
    d.start(2, 0, 0, 0, false);
    d.move(4, 3, 5000, false);
    expect(d.end(5)).toEqual({ kind: 'click', slot: 2 });
  });

  it('ctrl drags at once; require-shift blocks drags without shift', () => {
    const d = createItemDrag(rules());
    d.start(0, 0, 0, 0, false);
    d.move(10, 0, 10, true);
    expect(d.end(1)).toEqual({ kind: 'swap', from: 0, to: 1 });
    const s = createItemDrag(rules({ requireShift: true }));
    s.start(0, 0, 0, 0, false);
    s.move(10, 0, 1000, false);
    expect(s.end(1)).toEqual({ kind: 'click', slot: 0 });
    s.start(0, 0, 0, 0, true);
    s.move(10, 0, 1000, false);
    expect(s.end(1)).toEqual({ kind: 'swap', from: 0, to: 1 });
  });
});
