// Replay check of one recorded kill: replays/bosses/OSRS-ShellbaneGryphon transcript, the second kill (boss added
// t126, death seq t179, gone t184; sim tick = recorded tick - 126). The recorded player tile at the end of each tick
// is placed before the next (npcs act before the player); each recorded attack's kind is forced on its tick. The
// fight must attack on the recorded ticks, stay on the recorded tile, and form, grow and turn active the whirlwinds
// on the recorded ticks, tiles, loc ids and loc seqs.

import { describe, expect, it } from 'vitest';
import { Collision, type Encounter, type EncounterContext, type Tile } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { PLANE, ROOM } from './data';
import { createFight, type AttackKind, type GryphonInstance } from './fight';
import { shellbaneGryphonEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
const ADDED = 126;

/** Recorded player tile at the end of each tick (set_npc_update_origin / player walk lines). */
function recordedPlayer(t: number): Tile {
  if (t <= 168) return T(3177, 8876);
  if (t <= 173) return T(3177, 8875);
  if (t === 174) return T(3178, 8874);
  return T(3177, 8874);
}

/** Recorded boss seqs: 12554 ranged, 12552 melee, 12555 whirlwind. */
const ATTACKS: readonly (readonly [number, AttackKind])[] = [
  [129, 'ranged'], [134, 'melee'], [139, 'melee'], [144, 'melee'], [149, 'melee'], [154, 'melee'], [159, 'whirlwind'],
  [164, 'ranged'], [169, 'melee'], [174, 'melee'],
];
const DEATH_SEQ_TICK = 179;
const GONE_TICK = 184;

/** Recorded loc_add_change_v2 per tick: [tick, x, y, loc id]. */
const LOC_ADDS: readonly (readonly [number, number, number, number])[] = [
  [161, 3177, 8876, 57917], [164, 3177, 8876, 57919], [167, 3177, 8876, 57921], [170, 3177, 8875, 57917], [173, 3177, 8875, 57919],
  [179, 3177, 8876, 57922], [179, 3177, 8875, 57920],
];
/** Recorded loc_anim per tick: [tick, x, y, seq]. */
const LOC_ANIMS: readonly (readonly [number, number, number, number])[] = [
  [161, 3177, 8876, 12560], [164, 3177, 8876, 12562], [166, 3177, 8876, 12567], [167, 3177, 8876, 12563], [169, 3177, 8876, 12568],
  [170, 3177, 8875, 12560], [173, 3177, 8875, 12562], [175, 3177, 8875, 12567], [179, 3177, 8876, 12573], [179, 3177, 8875, 12572],
  [181, 3177, 8876, 12578], [181, 3177, 8875, 12577],
];

function cave() {
  const m = createCollisionMap(3136, 8832, 64, 64);
  for (let y = 8832; y < 8896; y++) {
    for (let x = 3136; x < 3200; x++) {
      if (!(x >= ROOM.x0 && x <= ROOM.x1 && y >= ROOM.y0 && y <= ROOM.y1)) m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

describe('Shellbane Gryphon: recorded kill 2 (t126..t184)', () => {
  it('attacks, stands, forms whirlwinds and dies on the recorded ticks', () => {
    let inst!: GryphonInstance;
    let ctx!: EncounterContext;
    const enc: Encounter = { ...shellbaneGryphonEncounter, create: (c) => ((ctx = c), (inst = createFight(c))) };
    const engine = createEngine();
    engine.start({
      encounter: enc, options: { invincible: true, quickPrayersOn: true }, loadout: loadout({ quickPrayers: ['protect_from_melee'] }),
      collision: cave(), items: createItemTables(), assets: NO_ASSETS, seed: 3,
    });
    const s = inst.state;
    // A direct kill inside the tick plays the death seq that tick (the player's recorded hit splat came a tick earlier).
    const base = inst.onTickStart!.bind(inst);
    inst.onTickStart = (c) => {
      base(c);
      if (c.now === DEATH_SEQ_TICK - ADDED) c.damageNpc(s.boss, s.boss.hp, { kind: 'player', pid: 0 });
    };
    ctx.placePlayer(recordedPlayer(ADDED));
    const forced = new Map(ATTACKS.map(([t, k]) => [t - ADDED, k]));
    const adds: [number, number, number, number][] = [];
    const anims: [number, number, number, number][] = [];
    const bossTiles = new Set<string>();
    let prev = new Map<string, { id: number; seq: string }>();
    for (let t = ADDED + 1; t <= GONE_TICK; t++) {
      ctx.placePlayer(recordedPlayer(t - 1));
      (engine.world.player.skills.hitpoints as { current: number }).current = 99;
      const k = forced.get(t - ADDED);
      if (k) s.forced = k;
      engine.runTick([]);
      const snap = engine.snapshot();
      const now = new Map<string, { id: number; seq: string }>();
      for (const l of snap.locs ?? []) {
        const key = `${l.tile.x},${l.tile.y}`;
        const seq = l.seq ? `${l.seq.seqId}@${l.seq.startCycle}` : '';
        now.set(key, { id: l.id, seq });
        const was = prev.get(key);
        if (!was || was.id !== l.id) adds.push([t, l.tile.x, l.tile.y, l.id]);
        if (l.seq && (!was || was.seq !== seq)) anims.push([t, l.tile.x, l.tile.y, l.seq.seqId]);
      }
      prev = now;
      if (!s.boss.dead) bossTiles.add(`${s.boss.tile.x},${s.boss.tile.y}`);
    }
    expect(s.attacks.map((a) => [a.tick + ADDED, a.kind])).toEqual(ATTACKS.map(([t, k]) => [t, k]));
    expect([...bossTiles]).toEqual(['3178,8874']);
    expect(s.deathTick + ADDED).toBe(DEATH_SEQ_TICK);
    expect(adds).toEqual(LOC_ADDS);
    expect(anims).toEqual(LOC_ANIMS);
    // Gone on the despawn tick, the whirlwinds with him [REC t184].
    expect(engine.snapshot().locs ?? []).toEqual([]);
  });
});
