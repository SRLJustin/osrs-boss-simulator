import { describe, expect, it } from 'vitest';
import { PRESENCE, PRESENCE_SHOWN, createPresence } from './presence';

const SEQS = { spawn: { id: 100, cycles: 60 }, despawn: { id: 200, cycles: 150 } };

describe('stage spawn / despawn', () => {
  it('waits hidden for its seqs, then plays the spawn seq from that cycle and rests shown', () => {
    const p = createPresence([300]);
    expect(p.sync(0, true, true, 10)).toBe(true);
    expect([p.state(0), p.look(0, 10).visible]).toEqual(['waiting', false]);
    p.sync(0, true, true, 20);
    expect(p.state(0)).toBe('waiting');
    p.ready(0, SEQS);
    p.sync(0, true, true, 30);
    expect(p.state(0)).toBe('spawning');
    const l = p.look(0, 30 + PRESENCE.fadeIn / 2);
    expect(l).toMatchObject({ visible: true, seq: { seqId: 100, startCycle: 30 }, lift: 0, spot: null });
    expect(l.opacity).toBeCloseTo(0.5);
    expect(p.look(0, 50).opacity).toBe(1);
    p.sync(0, true, true, 90);
    expect([p.state(0), p.look(0, 90)]).toEqual(['shown', PRESENCE_SHOWN]);
  });

  it('cuts a long despawn seq at despawnMax, fading out over its end, then hides', () => {
    const p = createPresence([300]);
    p.ready(0, SEQS);
    p.sync(0, true, false, 0);
    expect(p.state(0)).toBe('shown');
    p.sync(0, false, true, 100);
    expect(p.look(0, 100)).toMatchObject({ visible: true, seq: { seqId: 200, startCycle: 100 }, opacity: 1 });
    const end = 100 + PRESENCE.despawnMax;
    expect(p.look(0, end - PRESENCE.fadeOut / 2).opacity).toBeCloseTo(0.5);
    p.sync(0, false, true, end);
    expect([p.state(0), p.look(0, end).visible]).toEqual(['hidden', false]);
  });

  it('with no seqs rises out of the floor in a summoning ring and sinks back into it in a puff', () => {
    const p = createPresence([300]);
    p.ready(0, {});
    p.sync(0, true, true, 0);
    const start = p.look(0, 0);
    expect(start).toMatchObject({ visible: true, seq: null, lift: 300 + PRESENCE.under, opacity: 0, spot: { id: PRESENCE.riseSpot, startCycle: 0 } });
    const mid = p.look(0, PRESENCE.rise / 2);
    expect(mid.lift).toBeGreaterThan(0);
    expect(mid.lift).toBeLessThan(start.lift / 2);
    p.sync(0, true, true, PRESENCE.rise);
    expect(p.look(0, PRESENCE.rise)).toBe(PRESENCE_SHOWN);
    p.sync(0, false, true, 200);
    expect(p.look(0, 200)).toMatchObject({ lift: 0, opacity: 1, spot: { id: PRESENCE.sinkSpot, startCycle: 200 } });
    expect(p.look(0, 200 + PRESENCE.sink).lift).toBe(300 + PRESENCE.under);
    p.sync(0, false, true, 200 + PRESENCE.sink);
    expect(p.state(0)).toBe('hidden');
  });

  it('a sink during a rise starts where the model is, and a rise during a sink too', () => {
    const p = createPresence([300]);
    p.ready(0, {});
    p.sync(0, true, true, 0);
    const half = p.look(0, 20);
    p.sync(0, false, true, 20);
    expect(p.look(0, 20)).toMatchObject({ lift: half.lift, opacity: half.opacity });
    const back = p.look(0, 30);
    p.sync(0, true, true, 30);
    expect(p.state(0)).toBe('spawning');
    expect(p.look(0, 30).lift).toBeCloseTo(back.lift);
  });

  it('appears and leaves at once out of view, and never spawns before its seqs are in', () => {
    const p = createPresence([100, 100]);
    p.sync(0, true, false, 0);
    expect(p.state(0)).toBe('waiting');
    p.ready(0, SEQS);
    p.sync(0, true, false, 5);
    expect(p.state(0)).toBe('shown');
    p.sync(0, false, false, 6);
    expect(p.state(0)).toBe('hidden');
    p.sync(1, true, true, 0);
    p.sync(1, false, true, 1);
    expect(p.state(1)).toBe('hidden');
  });

  it('nothing changes for a slot that already is as wanted', () => {
    const p = createPresence([100]);
    p.ready(0, SEQS);
    expect(p.sync(0, false, true, 0)).toBe(false);
    p.sync(0, true, false, 0);
    expect(p.sync(0, true, true, 10)).toBe(false);
  });
});
