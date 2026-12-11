import { describe, expect, it } from 'vitest';
import { PRESENCE, PRESENCE_SHOWN, createPresence } from './presence';

describe('stage spawn / despawn', () => {
  it('waits hidden until loaded, then grows from nothing about its feet, glowing, and rests shown', () => {
    const p = createPresence(1);
    expect(p.sync(0, true, true, 10)).toBe(true);
    expect([p.state(0), p.look(0, 10).visible]).toEqual(['waiting', false]);
    p.ready(0);
    p.sync(0, true, true, 30);
    expect(p.state(0)).toBe('spawning');
    expect(p.look(0, 30)).toEqual({ visible: true, scale: 0, glow: 1 });
    // Eased out: past half size a quarter of the way in, full at `grow`, the glow still cooling.
    expect(p.look(0, 30 + PRESENCE.grow / 4).scale).toBeGreaterThan(0.5);
    const grown = p.look(0, 30 + PRESENCE.grow);
    expect(grown.scale).toBe(1);
    expect(grown.glow).toBeGreaterThan(0);
    expect(p.look(0, 30 + PRESENCE.cool).glow).toBe(0);
    p.sync(0, true, true, 30 + Math.max(PRESENCE.grow, PRESENCE.cool));
    expect([p.state(0), p.look(0, 60)]).toEqual(['shown', PRESENCE_SHOWN]);
  });

  it('despawns by heating up at full size, then shrinking into its feet, then hides', () => {
    const p = createPresence(1);
    p.ready(0);
    p.sync(0, true, false, 0);
    expect(p.state(0)).toBe('shown');
    p.sync(0, false, true, 100);
    expect(p.look(0, 100)).toEqual({ visible: true, scale: 1, glow: 0 });
    expect(p.look(0, 100 + PRESENCE.heat)).toEqual({ visible: true, scale: 1, glow: 1 });
    // Eased in: still most of its size a quarter into the shrink.
    expect(p.look(0, 100 + PRESENCE.heat + PRESENCE.shrink / 4).scale).toBeGreaterThan(0.9);
    const end = 100 + PRESENCE.heat + PRESENCE.shrink;
    expect(p.look(0, end).scale).toBe(0);
    p.sync(0, false, true, end);
    expect([p.state(0), p.look(0, end).visible]).toEqual(['hidden', false]);
  });

  it('a despawn during a spawn starts from its size and glow, and a spawn during a despawn from its size', () => {
    const p = createPresence(1);
    p.ready(0);
    p.sync(0, true, true, 0);
    const half = p.look(0, 4);
    p.sync(0, false, true, 4);
    expect(p.look(0, 4).scale).toBeCloseTo(half.scale);
    expect(p.look(0, 4).glow).toBeCloseTo(half.glow);
    const back = p.look(0, 12);
    expect(back.scale).toBeLessThan(half.scale);
    p.sync(0, true, true, 12);
    expect(p.state(0)).toBe('spawning');
    expect(p.look(0, 12).scale).toBeCloseTo(back.scale);
  });

  it('appears and leaves at once out of view, and never spawns before it is loaded', () => {
    const p = createPresence(2);
    p.sync(0, true, false, 0);
    expect(p.state(0)).toBe('waiting');
    p.ready(0);
    p.sync(0, true, false, 5);
    expect(p.state(0)).toBe('shown');
    p.sync(0, false, false, 6);
    expect(p.state(0)).toBe('hidden');
    p.sync(1, true, true, 0);
    p.sync(1, false, true, 1);
    expect(p.state(1)).toBe('hidden');
  });

  it('nothing changes for a slot that already is as wanted', () => {
    const p = createPresence(1);
    p.ready(0);
    expect(p.sync(0, false, true, 0)).toBe(false);
    p.sync(0, true, false, 0);
    expect(p.sync(0, true, true, 10)).toBe(false);
  });
});
