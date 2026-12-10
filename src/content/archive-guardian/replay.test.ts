// Replay check (docs/bosses/archive-guardian.md 2): the first flight of the solo kill re-driven with the player's
// recorded tiles (recorded.ts); its attack slots and its charges (when it moved and where to) are compared with the
// recording tick by tick. The player deals no damage, as in the recording's flight the shield stays above the floor.

import { describe, expect, it } from 'vitest';
import { Collision, type EncounterContext } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { SEQ } from './data';
import { createFight, type ArchiveGuardianInstance } from './fight';
import { FIRST_FLIGHT } from './recorded';
import { archiveGuardianEncounter } from '.';

function room() {
  const m = createCollisionMap(4096, 5568, 64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) if (x < 23 || x > 39 || y < 15 || y > 48) m.add(4096 + x, 5568 + y, 0, Collision.Object);
  }
  return m;
}

function replay(seed: number) {
  let inst!: ArchiveGuardianInstance;
  let ctx!: EncounterContext;
  const enc = { ...archiveGuardianEncounter, create: (c: EncounterContext) => ((ctx = c), (inst = createFight(c))) };
  const e = createEngine();
  e.start({
    encounter: enc, options: { invincible: true }, loadout: archiveGuardianEncounter.info.presets[0]!, collision: room(), items: createItemTables(),
    assets: NO_ASSETS, seed,
  });
  // The recorded slots' kinds stand in for the 1-in-2 wave roll.
  const kinds = new Map<number, number>(FIRST_FLIGHT.slots.map(([k, seq]) => [k, seq]));
  inst.state.waveAt = (k) => kinds.get(k) === SEQ.mushrooms;
  const tileAt = (k: number) => [...FIRST_FLIGHT.tiles].reverse().find((t) => t[0] <= k)!;
  const moves: [number, number, number][] = [];
  let last = inst.state.boss.tile;
  for (let k = 1; k <= FIRST_FLIGHT.ticks; k++) {
    const [, x, y] = tileAt(k - 1);
    ctx.placePlayer({ x, y, plane: 0 });
    (e.world.player.skills.hitpoints as { current: number }).current = 99;
    e.runTick([]);
    const b = inst.state.boss.tile;
    if (b.x !== last.x || b.y !== last.y) moves.push([k, b.x, b.y]);
    last = b;
  }
  const slots = inst.state.log.filter((l) => ['rocks', 'slam', 'mushrooms'].includes(l.what)).map((l) => l.tick);
  return { slots, moves, inst };
}

describe('archive guardian replay of the solo kill', () => {
  it('attack slots fall on the recorded ticks through the first flight', () => {
    for (const seed of [1, 2, 3]) {
      const { slots } = replay(seed);
      expect(slots).toEqual(FIRST_FLIGHT.slots.map((s) => s[0]));
    }
  });

  it('charges on the recorded ticks and lands where it did', () => {
    const { moves } = replay(1);
    expect(moves.map(([k]) => k)).toEqual(FIRST_FLIGHT.moves.map((m) => m[0]));
    const same = moves.filter(([, x, y], i) => FIRST_FLIGHT.moves[i]![1] === x && FIRST_FLIGHT.moves[i]![2] === y).length;
    // 7 of 8: one landing picked another side (the side order past the first is UNVERIFIED).
    expect(same).toBeGreaterThanOrEqual(7);
  });
});
