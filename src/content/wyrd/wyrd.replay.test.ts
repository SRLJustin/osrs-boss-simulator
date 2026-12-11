// Replay checks against the recorded fight (recorded.ts): every recorded slam's shockwave tiles and delays from
// slamFan over the ruin's floor, its hit, and every blood rain lightning strike against the scatter band and dome.

import { describe, expect, it } from 'vitest';
import type { Tile } from '../../shared';
import { ARENA, DOME_FROM, ROOM, ROOM_TOP, ROOM_X, SCATTER, SCATTER_FROM, domeRadius, scatterBand } from './data';
import { slamFan } from './fight';
import { RAINS, SLAMS } from './recorded';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const open = (t: Tile): boolean =>
  t.x >= ARENA.x0 && t.x <= ARENA.x1 && t.y >= ARENA.y0 && t.y <= ARENA.y1 && ROOM[ROOM_TOP - t.y]?.[t.x - ROOM_X] === '.';
const xy = (s: string): Tile[] => (s ? s.split(' ').map((p) => p.split(',').map(Number)).map(([x, y]) => T(x!, y!)) : []);
const k = (t: Tile) => `${t.x},${t.y}`;

describe('Wyrd replay: slams', () => {
  for (const r of SLAMS) {
    it(`t${r.tick}: the ${r.hand} slam's shockwave tiles and delays, and whether it hit`, () => {
      const centre = T(r.sw[0] + 1, r.sw[1] + 1);
      const player = T(r.player[0], r.player[1]);
      const fan = slamFan(centre, player, r.hand, r.angle, open)
        .map((f) => `${f.tile.x - centre.x},${f.tile.y - centre.y},${f.delay}`).sort();
      expect(fan).toEqual(r.tiles.split(' ').sort());
      const on = fan.some((f) => f.startsWith(`${player.x - centre.x},${player.y - centre.y},`));
      expect(on).toBe(r.hit);
    });
  }
});

describe('Wyrd replay: blood rain lightning', () => {
  for (const r of RAINS) {
    it(`t${r.tick}: every strike is the dome or a scattered strike in its band, and the dome misses none`, () => {
      const c = T(r.centre[0], r.centre[1]);
      const dist = (t: Tile) => Math.hypot(t.x - c.x, t.y - c.y);
      const live = new Map(xy(r.pools).map((t) => [k(t), t]));
      r.ages.forEach((line, i) => {
        const age = i + 1;
        const [strikes, bursts] = line.split('|').map(xy) as [Tile[], Tile[]];
        for (const b of bursts) live.delete(k(b));
        const dome = new Set([...live.values()].filter((t) => age >= DOME_FROM && dist(t) <= domeRadius(age)).map(k));
        const scattered = strikes.filter((t) => !dome.has(k(t)));
        for (const d of dome) expect(strikes.map(k), `age ${age} dome ${d}`).toContain(d);
        if (scattered.length) {
          const [lo, hi] = scatterBand(age);
          expect(age).toBeGreaterThanOrEqual(SCATTER_FROM);
          for (const t of scattered) expect(dist(t) >= lo && dist(t) < hi, `age ${age} ${k(t)}`).toBe(true);
          // SCATTER is the sim's count; the recording drew one more once (8 at age 4).
          expect(scattered.length).toBeLessThanOrEqual((SCATTER[age - SCATTER_FROM] ?? 0) + 1);
        }
        for (const t of strikes) live.delete(k(t));
      });
    });
  }
});
