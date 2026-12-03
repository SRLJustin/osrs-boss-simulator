import { describe, expect, it } from 'vitest';
import { createTickClock } from './clock';
import { createInputQueue } from './input';
import type { InputPacket } from '../shared';

const walk = (t: number, x = 0): InputPacket => ({ kind: 'walk', t, frameId: 0, x, y: 0, ctrl: false });

describe('tick clock (engine.md 1, 13)', () => {
  it('runs exact 600 ms boundaries without drift', () => {
    const c = createTickClock();
    c.start(1000.25);
    let boundary = 0;
    for (let i = 1; i <= 1000; i++) {
      expect(c.due(1000.25 + i * 600)).toBe(1);
      boundary = c.advance();
    }
    expect(boundary).toBe(1000.25 + 1000 * 600);
    expect(c.tick).toBe(1000);
    expect(c.due(1000.25 + 1000 * 600 + 599.9)).toBe(0);
  });

  it('reports nothing due before the first boundary and alpha/cycle inside the tick', () => {
    const c = createTickClock();
    c.start(0);
    expect(c.due(599)).toBe(0);
    expect(c.alpha(300)).toBeCloseTo(0.5);
    expect(c.cycle(300)).toBeCloseTo(15);
    expect(c.due(600)).toBe(1);
    c.advance();
    expect(c.cycle(600)).toBe(30);
  });

  it('catches up at most maxCatchUp ticks, then resyncs', () => {
    const c = createTickClock({ maxCatchUp: 5 });
    c.start(0);
    expect(c.due(60_000)).toBe(5);
    for (let i = 0; i < 5; i++) c.advance();
    expect(c.due(60_000)).toBe(0);
    expect(c.due(60_600)).toBe(1);
  });

  it('does not run paused time', () => {
    const c = createTickClock();
    c.start(0);
    c.pause(300);
    expect(c.due(10_000)).toBe(0);
    c.resume(10_000);
    expect(c.due(10_299)).toBe(0);
    expect(c.due(10_300)).toBe(1);
    // The boundary maps to the real time the 600th sim ms passed.
    expect(c.advance()).toBe(10_300);
  });

  it('switches speed at the time setSpeed is given, not the last time it saw', () => {
    const c = createTickClock();
    c.start(0);
    c.due(0);
    c.setSpeed(2, 300); // 300 ms at 1x, then 2x
    expect(c.due(449)).toBe(0);
    expect(c.due(450)).toBe(1);
    expect(c.advance()).toBe(450);
  });

  it('scales by playback speed', () => {
    const c = createTickClock();
    c.start(0);
    c.due(0);
    c.setSpeed(2, 0);
    expect(c.due(299)).toBe(0);
    expect(c.due(300)).toBe(1);
    expect(c.advance()).toBe(300);
  });
});

describe('input queue (engine.md 3.2, 12.4, 14)', () => {
  it('hands a tick every packet stamped before its boundary, in order, and keeps the rest', () => {
    const q = createInputQueue();
    q.push(walk(100, 1));
    q.push(walk(599.9, 2));
    q.push(walk(600, 3));
    q.push(walk(700, 4));
    const first = q.take(600, 0);
    expect(first.map((p) => (p.kind === 'walk' ? p.x : -1))).toEqual([1, 2]);
    expect(q.pending()).toHaveLength(2);
    expect(q.take(1200, 0)).toHaveLength(2);
    expect(q.pending()).toHaveLength(0);
  });

  it('never drops a click that lands while a tick is being processed', () => {
    const q = createInputQueue();
    q.push(walk(590));
    const taken = q.take(600, 0);
    q.push(walk(601)); // pushed after the tick read the queue
    expect(taken).toHaveLength(1);
    expect(q.take(1200, 0)).toHaveLength(1);
  });

  it('defers clicks inside the input lag window to the next tick', () => {
    const q = createInputQueue();
    q.push(walk(500));
    q.push(walk(560));
    expect(q.take(600, 50)).toHaveLength(1);
    expect(q.take(1200, 50)).toHaveLength(1);
  });
});
