// Npc face commands (docs/facing.md 10): face an actor, reset, face a tile, face an angle, instant, death.
// Commands run inside the tick (the npc script), as content issues them.

import { describe, expect, it } from 'vitest';
import type { EncounterContext, NpcState } from '../shared';
import { faceToward } from '../shared/facing';
import { createCollisionMap } from './collision';
import { createEngine } from './engine';
import { loadout, scripted, spawnAt } from './enginetest';
import { createItemTables } from './items/table';
import { NO_ASSETS } from './state';

const START = { x: 3010, y: 3010, plane: 0 };
const NPC_AT = { x: 3020, y: 3020, plane: 0 };
const PLAYER = { kind: 'player', pid: 0 } as const;

type Cmd = (n: NpcState, c: EncounterContext) => void;

function setup() {
  let next: Cmd | null = null;
  const engine = createEngine();
  engine.start({
    encounter: scripted({ start: START, npc: spawnAt(NPC_AT, 1), script: (n, c) => (next?.(n, c), (next = null)) }),
    options: {}, loadout: loadout(), collision: createCollisionMap(3000, 3000, 64, 64), items: createItemTables(), assets: NO_ASSETS, seed: 7,
  });
  const npc = () => engine.world.npcs[0]!;
  const view = () => engine.snapshot().actors.find((a) => a.key === npc().key)!;
  /** One tick, running `cmd` in the npc phase. */
  const tick = (cmd?: Cmd) => ((next = cmd ?? null), engine.runTick([]), view());
  return { engine, npc, tick };
}

describe('npc facing', () => {
  it('reset keeps the angle to the actor it faced, not the step direction from before', () => {
    const s = setup();
    expect(s.tick((n, c) => c.stepToward(n, { x: 3030, y: 3020, plane: 0 })).orientation).toBe(1536);
    s.tick((n, c) => c.face(n, PLAYER));
    const v = s.tick((n, c) => c.face(n, null));
    expect(v.facing).toBeNull();
    expect(v.orientation).toBe(faceToward(s.npc().tile, 1, START, 1));
  });

  it('a reset with nothing faced keeps the angle it holds', () => {
    const s = setup();
    s.tick((n, c) => c.faceAngle(n, 700));
    expect(s.tick((n, c) => c.face(n, null)).orientation).toBe(700);
  });

  it('faceTile aims at the tile, and is re-aimed from each tile it steps to', () => {
    const s = setup();
    const tile = { x: 3020, y: 3030, plane: 0 };
    const v = s.tick((n, c) => c.faceTile(n, tile));
    expect(v.facing).toBeNull();
    expect(v.orientation).toBe(1024);
    expect(v.instantTurn).toBeUndefined();
    const w = s.tick((n, c) => c.stepToward(n, { x: 3030, y: 3020, plane: 0 }));
    expect(w.steps).toHaveLength(1);
    expect(w.orientation).toBe(faceToward(s.npc().tile, 1, tile, 1));
  });

  it('faceAngle sets the angle; instant snaps on that tick only', () => {
    const s = setup();
    s.tick();
    const v = s.tick((n, c) => c.faceAngle(n, 512 + 2048, true));
    expect(v.orientation).toBe(512);
    expect(v.instantTurn).toBe(true);
    expect(s.tick().instantTurn).toBeUndefined();
  });

  it('death resets the face and keeps the angle', () => {
    const s = setup();
    s.tick((n, c) => c.face(n, PLAYER));
    const v = s.tick((n, c) => c.damageNpc(n, 10_000, PLAYER));
    expect(s.npc().dead).toBe(true);
    expect(v.facing).toBeNull();
    expect(v.orientation).toBe(faceToward(s.npc().tile, 1, START, 1));
  });
});
