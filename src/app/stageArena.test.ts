import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../content';
import { arenaOf } from './stageArena';

describe('stage boss arenas', () => {
  it('finds where each boss stands in its own fight, round its footprint', () => {
    const none: string[] = [];
    for (const e of ENCOUNTERS) {
      const a = arenaOf(e);
      if (!a) {
        none.push(e.info.id);
        continue;
      }
      const p = a.place;
      // The boss's footprint inside the patch, a ring of arena round it.
      expect(a.tile.x - p.from.x, e.info.id).toBeGreaterThan(0);
      expect(p.from.x + p.w - (a.tile.x + a.size), e.info.id).toBeGreaterThan(0);
      expect(p.w).toBeLessThanOrEqual(48);
      expect(p.planes ?? [], e.info.id).toContain(p.from.plane);
    }
    for (const id of (globalThis as { process?: { env: Record<string, string> } }).process?.env.SHOW?.split(',') ?? []) console.log(id, JSON.stringify(arenaOf(ENCOUNTERS.find((e) => e.info.id === id)!)));
    expect(none).toEqual([]);
  });

  it('puts the Wardens in their P3 / P4 room', () => {
    const a = arenaOf(ENCOUNTERS.find((e) => e.info.id === 'wardens')!)!;
    // Region 15696 (wardens.md), plane 1.
    expect(((a.tile.x >> 6) << 8) | (a.tile.y >> 6)).toBe(15696);
    expect(a.place.from.plane).toBe(1);
  });
});
