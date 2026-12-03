// The tile safespots and the LOS rule they use (safespots.ts).

import { describe, expect, it } from 'vitest';
import { Collision, type Area, type OverlayItem, type Tile, type World } from '../../shared';
import { CHECK_HALF, RANGE, canAttack, losRay, safespotAreas, safespotMap, threatens, type SafespotNpc } from './safespots';

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** A 40x40 open floor with LOS-blocking pillars at the given tiles. */
function world(player: Tile, npcs: { tile: Tile; size: number }[], pillars: Tile[] = []): World {
  const flags = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= 40 || y >= 40) return 0xffffff;
    return pillars.some((p) => p.x === x && p.y === y) ? Collision.LosFull | Collision.Object : 0;
  };
  return {
    player: { tile: player },
    npcs: npcs.map((n, i) => ({ index: i, tile: n.tile, spawn: { size: n.size }, dead: false })),
    collision: { flags: (x: number, y: number) => flags(x, y) },
  } as unknown as World;
}
const flagsOf = (w: World) => (x: number, y: number) => w.collision.flags(x, y, 0);
const area = (x: number, y: number, size: number): Area => ({ x, y, plane: 0, size });

describe('LOS rule', () => {
  it('a full LOS blocker on the ray or at either end blocks sight', () => {
    const w = world(t(10, 10), [], [t(13, 10)]);
    expect(losRay(flagsOf(w), 10, 10, 16, 10)).toBe(false);
    expect(losRay(flagsOf(w), 10, 11, 16, 11)).toBe(true);
    expect(losRay(flagsOf(w), 13, 10, 16, 12)).toBe(false);
  });

  it('melee is the cardinal edges only; ranged needs 1..range and sight to the nearest footprint tile', () => {
    const w = world(t(0, 0), []);
    const jad = area(10, 10, 3);
    expect(canAttack(flagsOf(w), jad, t(9, 11), 1)).toBe(true);
    expect(canAttack(flagsOf(w), jad, t(9, 9), 1)).toBe(false);
    expect(canAttack(flagsOf(w), jad, t(11, 11), 15)).toBe(false); // under it
    expect(canAttack(flagsOf(w), jad, t(30, 11), 15)).toBe(false); // 18 out
    expect(canAttack(flagsOf(w), jad, t(25, 11), 15)).toBe(true);
    expect(canAttack(flagsOf(w), jad, t(5, 5), 0)).toBe(false); // the Jad healers' range 0
  });

  it('counts one predicted step: a mager behind a pillar that steps into sight threatens the tile', () => {
    // Mager at (20,10) with a pillar west of it hiding (10,12); the pillar blocks its diagonal and west steps, so
    // it steps north to (20,11), which sees the tile.
    const w = world(t(10, 12), [{ tile: t(20, 10), size: 1 }], [t(19, 10)]);
    const mager: SafespotNpc = { area: area(20, 10, 1), attack: 'magic', range: RANGE.mager, jad: false };
    expect(canAttack(flagsOf(w), mager.area, t(10, 12), RANGE.mager)).toBe(false);
    expect(canAttack(flagsOf(w), area(20, 11, 1), t(10, 12), RANGE.mager)).toBe(true);
    expect(threatens(flagsOf(w), mager, t(10, 12), [])).toBe(true);
    expect(threatens(flagsOf(w), mager, t(10, 12), [t(20, 11)])).toBe(false);
  });
});

describe('tile safespots (InfernoPlugin.calculateSafespots)', () => {
  it('maps the 7x7 round the player minus npc tiles, white where nothing counted reaches', () => {
    const w = world(t(10, 10), [{ tile: t(30, 30), size: 1 }]);
    const m = safespotMap(w, [{ area: area(30, 30, 1), attack: 'unknown', range: RANGE.healer, jad: false }]);
    expect(m.size).toBe((2 * CHECK_HALF + 1) ** 2);
    expect([...m.values()].every((v) => v.id === 0)).toBe(true);
    expect(safespotMap(w, []).size).toBe(0);
  });

  it('marks ranger green, mager blue, both cyan; Jad red only in melee distance', () => {
    const w = world(t(10, 10), [{ tile: t(20, 8), size: 1 }, { tile: t(20, 12), size: 1 }, { tile: t(12, 10), size: 3 }], [t(15, 8)]);
    const npcs: SafespotNpc[] = [
      { area: area(20, 8, 1), attack: 'ranged', range: RANGE.ranger, jad: false },
      { area: area(20, 12, 1), attack: 'magic', range: RANGE.mager, jad: false },
      { area: area(12, 10, 3), attack: 'unknown', range: RANGE.jad, jad: true },
    ];
    const m = safespotMap(w, npcs);
    const id = (x: number, y: number) => m.get(`${x},${y}`)?.id;
    expect(m.has('12,10')).toBe(false); // under Jad: an obstacle
    expect(id(11, 11)).toBe(7); // both styles plus Jad's melee: not drawn
    expect(id(9, 13)).toBe(6); // ranger and mager, out of Jad's melee
    const items = safespotAreas(w, npcs);
    expect(items.every((o: OverlayItem) => o.kind === 'safeArea')).toBe(true);
    expect(items.some((o) => o.kind === 'safeArea' && o.fill === '#00ffff' && o.edge === '#00ff00' && o.edge2 === '#0000ff')).toBe(true);
  });
});
