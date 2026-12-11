// Forced movement drawing and the movement seq guard after an npc form change (docs/engine.md 16).

import { describe, expect, it } from 'vitest';
import type { ActorView } from '../shared';
import { forcedPoint, ownMoveSeq, type MoveSeqs } from './motion';

const T = (x: number, y: number) => ({ x, y, plane: 0 });

describe('forcedPoint', () => {
  it('draws the footprint centre on a straight line from the start tile, held at both ends', () => {
    const a = { tile: T(3014, 3010), size: 2, forceMove: { from: T(3010, 3010), startCycle: 30, endCycle: 120 } } as ActorView;
    expect(forcedPoint(a, 0, 3000, 3000)).toEqual([10 * 128 + 128, 10 * 128 + 128]);
    expect(forcedPoint(a, 75, 3000, 3000)).toEqual([12 * 128 + 128, 10 * 128 + 128]);
    expect(forcedPoint(a, 500, 3000, 3000)).toEqual([14 * 128 + 128, 10 * 128 + 128]);
    expect(forcedPoint({ ...a, forceMove: undefined } as ActorView, 75, 3000, 3000)).toBeNull();
  });
});

describe('ownMoveSeq', () => {
  it('accepts the form own move and turn seqs only, so an older form seq never poses the new model', () => {
    const seqs: MoveSeqs = { stand: 1, walk: 2, back: -1, left: -1, right: -1, run: 3, runBack: -1, runLeft: -1, runRight: -1, turnLeft: 4, turnRight: 5 };
    expect([1, 2, 3, 4, 5].every((q) => ownMoveSeq(q, seqs))).toBe(true);
    expect(ownMoveSeq(9, seqs)).toBe(false);
    expect(ownMoveSeq(-1, seqs)).toBe(false);
  });
});
