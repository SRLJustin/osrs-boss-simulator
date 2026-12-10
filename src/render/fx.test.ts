import { describe, expect, it } from 'vitest';
import {
  DECAL_LIFT, FX_FLOATS, FxWriter, MOTE_ALPHA, POOL_ALPHA, SIGIL, SIGIL_ALPHA, STAGE_FOG, emitMotes, moteAt, poolAlpha, sigilRadius, sigilStrokes,
  stageFogColor, type LobbyStage, type LobbyStand, type Mote,
} from './fx';
import { backdropTarget, buildLobbyFx, easeToward, lobbyScene, stageGain } from './renderer';

const decor: LobbyStand = { x: 4096, z: 4160, radius: 500, top: 600, tint: [0.66, 0.24, 0.22] };
const MOTES = 26;
const stage: LobbyStage = { stands: [decor], motes: MOTES };
const at = (f: Float32Array, v: number, k: number): number => f[v * FX_FLOATS + k]!;
const fromAxis = (f: Float32Array, v: number): number => Math.hypot(at(f, v, 0) - decor.x, at(f, v, 2) - decor.z);

describe('boss select stage fx', () => {
  it('builds one backdrop quad in clip space, then the pool and the sigil on the ground round the boss', () => {
    const { floats, ranges } = buildLobbyFx(stage);
    expect(ranges.backdrop).toEqual([0, 6]);
    for (let v = 0; v < 6; v++) expect(Math.abs(at(floats, v, 0)) + Math.abs(at(floats, v, 1))).toBe(2);
    expect(ranges.stands[0]!.pool[0]).toBe(6);
    expect(ranges.stands[0]!.sigil[0]).toBe(ranges.stands[0]!.pool[0] + ranges.stands[0]!.pool[1]);
    expect(floats.length).toBe((ranges.stands[0]!.sigil[0] + ranges.stands[0]!.sigil[1]) * FX_FLOATS);
    // Every decal vertex lies just over the ground, inside the sigil's reach, in the tint (lifted toward white).
    for (let v = ranges.stands[0]!.pool[0]; v < ranges.stands[0]!.sigil[0] + ranges.stands[0]!.sigil[1]; v++) {
      expect(at(floats, v, 1)).toBeLessThan(0);
      expect(at(floats, v, 1)).toBeGreaterThanOrEqual(-DECAL_LIFT - 1);
      expect(fromAxis(floats, v)).toBeLessThanOrEqual(decor.radius * (1 + SIGIL.rings[0].width) + 1e-3);
      expect(at(floats, v, 9)).toBeGreaterThanOrEqual(0);
    }
    expect(at(floats, ranges.stands[0]!.pool[0], 6)).toBeCloseTo(decor.tint[0], 6);
  });

  it('fades the pool from its centre to nothing at the edge with no step (no visible rim)', () => {
    expect(poolAlpha(0)).toBe(POOL_ALPHA);
    let last = poolAlpha(0);
    for (let f = 0.05; f <= 1.0001; f += 0.05) {
      const a = poolAlpha(f);
      expect(a).toBeLessThanOrEqual(last);
      expect(last - a).toBeLessThan(POOL_ALPHA * 0.15);
      last = a;
    }
    expect(poolAlpha(1)).toBe(0);
    // Flat at the edge: the last tenth adds almost nothing.
    expect(poolAlpha(0.9)).toBeLessThan(POOL_ALPHA * 0.05);
    const { floats, ranges } = buildLobbyFx(stage);
    let edge = 0;
    for (let v = ranges.stands[0]!.pool[0]; v < ranges.stands[0]!.pool[0] + ranges.stands[0]!.pool[1]; v++) if (fromAxis(floats, v) > decor.radius - 1) edge = Math.max(edge, at(floats, v, 9));
    expect(edge).toBe(0);
  });

  it('engraves three thin rings, a tick band with longer ticks and rune strokes between the rings', () => {
    const s = sigilStrokes(1);
    const rings = s.filter((x) => x.kind === 'ring');
    expect(rings.map((r) => r.r)).toEqual([1, 0.92, 0.77]);
    for (const r of rings) expect(r.width).toBeLessThan(0.02);
    const lines = s.filter((x) => x.kind === 'line');
    // Ticks (radial) between the outer two rings, every 6th the full band.
    const tickOnly = lines.filter((t) => t.kind === 'line' && t.r0 >= SIGIL.tickBand[0] - 1e-9);
    for (const t of tickOnly) if (t.kind === 'line') expect(t.a0).toBe(t.a1);
    expect(tickOnly).toHaveLength(SIGIL.ticks);
    const long = tickOnly.filter((t) => t.kind === 'line' && t.r0 === SIGIL.tickBand[0] && t.r1 === SIGIL.tickBand[1]);
    expect(long).toHaveLength(SIGIL.ticks / SIGIL.longEvery);
    for (const t of tickOnly) if (t.kind === 'line') expect(t.r0 > 0.92 && t.r1 < 1).toBe(true);
    // Glyph strokes stay in the band between the middle and inner rings and inside their own cell.
    const cell = (2 * Math.PI) / SIGIL.glyphs;
    const glyphs = lines.filter((l) => l.kind === 'line' && l.r0 < SIGIL.tickBand[0] - 1e-9 && l.r1 < SIGIL.tickBand[0]);
    expect(glyphs.length).toBeGreaterThanOrEqual(2 * SIGIL.glyphs);
    expect(glyphs.length).toBeLessThanOrEqual(3 * SIGIL.glyphs);
    for (const g of glyphs) {
      if (g.kind !== 'line') continue;
      for (const r of [g.r0, g.r1]) expect(r > 0.77 && r < 0.92).toBe(true);
      expect(Math.floor(g.a0 / cell)).toBe(Math.floor(g.a1 / cell));
    }
    // Deterministic, and varied: not every glyph the same.
    expect(sigilStrokes(1)).toEqual(s);
    const shapes = new Set<string>();
    for (let i = 0; i < SIGIL.glyphs; i++) {
      const mine = glyphs.filter((g) => g.kind === 'line' && Math.floor(g.a0 / cell) === i);
      shapes.add(mine.map((g) => (g.kind === 'line' ? [((g.a0 / cell) % 1).toFixed(3), g.r0.toFixed(3), ((g.a1 / cell) % 1).toFixed(3), g.r1.toFixed(3)].join() : '')).join('|'));
    }
    expect(shapes.size).toBeGreaterThan(4);
    expect(SIGIL_ALPHA).toBeLessThan(0.5);
  });

  it('sizes the sigil just outside the boss cylinder, never tiny', () => {
    expect(sigilRadius(400)).toBeGreaterThan(400);
    expect(sigilRadius(400)).toBeLessThan(480);
    expect(sigilRadius(20)).toBe(sigilRadius(96));
  });

  it('rises motes slowly round the boss over time, faint at birth and death, inside the stage', () => {
    const m: Mote = { x: 0, y: 0, z: 0, a: 0, size: 0 };
    for (let i = 0; i < MOTES; i++) {
      for (let t = 0; t < 30; t += 0.37) {
        moteAt(decor, i, t, m);
        const r = Math.hypot(m.x - decor.x, m.z - decor.z);
        expect(r).toBeGreaterThanOrEqual(decor.radius * 0.3 - 1e-6);
        expect(r).toBeLessThanOrEqual(decor.radius * 1.05 + 1e-6);
        expect(m.y).toBeLessThanOrEqual(-DECAL_LIFT);
        expect(-m.y).toBeLessThanOrEqual(decor.top + 0.25 * decor.radius + DECAL_LIFT + 1e-6);
        expect(m.a).toBeGreaterThanOrEqual(0);
        expect(m.a).toBeLessThanOrEqual(MOTE_ALPHA);
        expect(m.size).toBeLessThan(decor.radius * 0.04);
      }
    }
    // A mote moves up a little in a short time (slow), and the field changes over time.
    const a = moteAt(decor, 3, 10, { ...m }), b = moteAt(decor, 3, 10.1, { ...m });
    if (b.y < a.y) expect(a.y - b.y).toBeLessThan(decor.top * 0.05);
    const w1 = new FxWriter(), w2 = new FxWriter();
    emitMotes(decor, MOTES, 1, [1, 0, 0], w1);
    emitMotes(decor, MOTES, 1.5, [1, 0, 0], w2);
    expect(w1.count % 12).toBe(0);
    expect(w1.count).toBeGreaterThan(0);
    expect(Array.from(w1.floats())).not.toEqual(Array.from(w2.floats()));
    // Soft: the centre carries the alpha, the corners none.
    for (let v = 0; v < w1.count; v++) if (v % 3 !== 0) expect(at(w1.floats(), v, 9)).toBe(0);
    const none = new FxWriter();
    emitMotes(decor, 0, 1, [1, 0, 0], none);
    expect(none.count).toBe(0);
  });

  it('aims the backdrop haze at the boss axis in clip space and eases it frame-rate independently', () => {
    const out = new Float32Array(7);
    backdropTarget({ x: 960, y: 600 }, { x: 960, y: 200 }, 1280, 720, [0.1, 0.2, 0.3], out);
    expect(out[0]).toBeCloseTo(0.5, 6);
    expect(out[1]).toBeCloseTo(1 - 1200 / 720, 6);
    expect(out[2]).toBeCloseTo(1 - 400 / 720, 6);
    expect(out[3]).toBeCloseTo(1280 / 720, 6);
    expect(Array.from(out.slice(4))).toEqual([0.1, 0.2, 0.3].map((x) => Math.fround(x)));
    // Easing over 0.2 s in one step or twenty lands at the same place.
    const a = new Float32Array([0]), b = new Float32Array([0]);
    easeToward(a, [1], 0.2, 0.2);
    for (let i = 0; i < 20; i++) easeToward(b, [1], 0.01, 0.2);
    expect(a[0]).toBeCloseTo(1 - Math.exp(-1), 5);
    expect(b[0]).toBeCloseTo(a[0]!, 5);
  });

  it('gives the stage a flat pickable grid with no floor', () => {
    const s = lobbyScene({ regions: [], planes: [0], baseX: 6400, baseY: 6400, terrainPaint: null, size: 64, lobby: stage });
    expect(s.grid.width).toBe(64);
    expect(s.grid.height).toBe(64);
    expect(s.grid.heightAt(4000, 4000, 0)).toBe(0);
    expect(s.opaqueCount).toBe(0);
    expect(s.alphaCount).toBe(0);
  });

  it('builds a pool and a sigil of its own per stand, each round its own axis', () => {
    const other: LobbyStand = { x: 9000, z: 2000, radius: 300, top: 400, tint: [0.3, 0.58, 0.56] };
    const { floats, ranges } = buildLobbyFx({ stands: [decor, other], motes: 0 });
    expect(ranges.stands).toHaveLength(2);
    expect(ranges.stands[1]!.pool[0]).toBe(ranges.stands[0]!.sigil[0] + ranges.stands[0]!.sigil[1]);
    const r = ranges.stands[1]!;
    for (let v = r.pool[0]; v < r.sigil[0] + r.sigil[1]; v++) {
      expect(Math.hypot(at(floats, v, 0) - other.x, at(floats, v, 2) - other.z)).toBeLessThanOrEqual(other.radius * 1.02);
    }
    expect(at(floats, r.pool[0], 6)).toBeCloseTo(other.tint[0], 6);
  });

  it('fades stands past the front one into the dark over STAGE_FOG.depth, toward the backdrop base colour', () => {
    expect(stageGain(1000, 2000)).toBe(1);
    expect(stageGain(2000, 2000)).toBe(1);
    expect(stageGain(2000 + STAGE_FOG.depth / 2, 2000)).toBeCloseTo(0.5, 9);
    expect(stageGain(2000 + STAGE_FOG.depth * 2, 2000)).toBe(0);
    const c: [number, number, number] = [0, 0, 0];
    stageFogColor(0.66, 0.24, 0.22, c);
    expect(c[0]).toBeCloseTo(0.66 * 0.05 + 0.012, 9);
    // The same base colour as the fx shader's backdrop.
    const shader = import.meta.glob<string>('./shaders/fx.ts', { query: '?raw', import: 'default', eager: true })['./shaders/fx.ts']!;
    expect(shader).toContain('uTint * 0.05 + vec3(0.012, 0.011, 0.014)');
  });
});
