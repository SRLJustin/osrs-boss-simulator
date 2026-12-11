// Replay check (docs/bosses/kril.md 3, 4): recorded kills re-run on the engine with the recorded player tiles and the
// recorded damage on K'ril as inputs; his tiles, the tick of his attack, his death seq and his removal must match the
// transcript tick for tick.

import { describe, expect, it } from 'vitest';
import { Collision, type EncounterContext, type Encounter, type Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { KRIL_SEQ, PLANE, ROOM } from './data';
import { createFight, type KrilInstance } from './fight';
import { KILLS, type RecordedKill } from './recorded';
import { krilEncounter } from '.';

function room() {
  const m = createCollisionMap(2880, 5312, 64, 64);
  for (let y = 5312; y < 5376; y++) {
    for (let x = 2880; x < 2944; x++) {
      if (!(x >= ROOM.x0 && x <= ROOM.x1 && y >= ROOM.y0 && y <= ROOM.y1)) m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

function replay(k: RecordedKill) {
  let inst!: KrilInstance;
  let ctx!: EncounterContext;
  const enc: Encounter = { ...krilEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true }, loadout: loadout(), collision: room(), items: createItemTables(), assets: NO_ASSETS, seed: 1 });
  const base = inst.onTickStart?.bind(inst);
  // Recorded damage lands inside the tick, so the death seq reaches that tick's snapshot.
  inst.onTickStart = (c) => {
    base?.(c);
    const dmg = k.ticks[c.now]?.[4] ?? 0;
    const boss = inst.state.boss!;
    if (dmg > 0 && !boss.dead) ctx.damageNpc(boss, Math.min(dmg, boss.hp), { kind: 'player', pid: 0 });
  };
  const want = { tiles: [] as string[], attacks: [] as number[], death: -1, gone: -1 };
  const got = { tiles: [] as string[], attacks: [] as number[], death: -1, gone: -1 };
  const deathAt = k.ticks.findIndex((x) => x[5] === KRIL_SEQ.death);
  for (let i = 0; i < k.ticks.length; i++) {
    const [, , bx, by, , seq] = k.ticks[i]!;
    if (i <= deathAt) want.tiles.push(`${bx},${by}`);
    if (seq === KRIL_SEQ.attack || seq === KRIL_SEQ.magic) want.attacks.push(i);
  }
  want.death = deathAt;
  // The [del] line is the last row (its coord is the tile he was removed from).
  want.gone = k.ticks.length - 1;
  const boss = inst.state.boss!;
  got.tiles.push(`${boss.tile.x},${boss.tile.y}`);
  for (let i = 1; i < k.ticks.length; i++) {
    // Npcs act before the player: the player stands where the recording ended the tick before.
    const p = k.ticks[i - 1]!;
    ctx.placePlayer(T(p[0]!, p[1]!));
    engine.runTick([]);
    if (i <= deathAt) got.tiles.push(`${boss.tile.x},${boss.tile.y}`);
    const snap = engine.snapshot();
    const seq = snap.actors.find((a) => a.kind === 'npc' && a.key === `n${boss.index}`)?.actionSeq;
    if (got.death < 0 && seq?.seqId === KRIL_SEQ.death) got.death = i;
    if (got.gone < 0 && !engine.world.npcs.some((n) => n.index === boss.index)) got.gone = i;
  }
  got.attacks = inst.state.attacks.filter((a) => a.who === 'kril').map((a) => a.tick);
  return { want, got };
}

describe("K'ril: recorded kills tick for tick (replays/community/bosses/gwd/OSRS-Kreearra-801-rev234-GridMaster.bin)", () => {
  for (const k of KILLS) {
    it(`kill at t${k.tick}: his walk in, the attack tick, the death seq and the removal 5 ticks later`, () => {
      const { want, got } = replay(k);
      expect(got).toEqual(want);
    });
  }
});
