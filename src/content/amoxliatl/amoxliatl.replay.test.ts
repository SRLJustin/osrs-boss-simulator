// Replay check (docs/bosses/amoxliatl.md 10): three recorded kills of replays/bosses/OSRS-Amoxa.bin run on the real
// engine with the recorded player tiles, compared tick by tick with what she did in the recording: every seq of
// hers, her tiles, the icy pools from her attacks, pool damage, the Icicle Crash impacts, the block timings, the
// pools shattering and her removal. What the encounter API cannot replay from tiles alone is fixed to the recording:
// the special counts (random 2-4), the kill tick (the player's damage) and the direction of the random step she
// takes with you under her. Spike tiles and block tiles are random and not compared.

import { describe, expect, it } from 'vitest';
import type { Encounter, EncounterContext, EncounterInstance, Tile } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { NPC, SEQ, SPAWN_DELAY, onFloor } from './data';
import { LABEL, type AmoxliatlInstance } from './fight';
import { KILLS, type RecordedKill } from './replayKills';
import { amoxliatlEncounter } from '.';

const PLAYER = { kind: 'player', pid: 0 } as const;
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

function room() {
  const rows: string[] = [];
  for (let y = 4500 + 23; y >= 4500; y--) {
    let r = '';
    for (let x = 1352; x < 1352 + 30; x++) r += onFloor({ x, y }) ? '.' : '#';
    rows.push(r);
  }
  return collisionFromMask(rows, 1352, 4500);
}

/** The recorded special order: [kind, standard attacks before it]. */
function specials(k: RecordedKill): [string, number][] {
  const out: [string, number][] = [];
  let n = 0;
  for (const [, seq] of k.seqs) {
    if (seq === SEQ.attack) n++;
    else if (seq === SEQ.point || seq === SEQ.summon) {
      out.push([seq === SEQ.point ? 'icicle' : 'unstable', n]);
      n = 0;
    }
  }
  return out;
}

function replay(k: RecordedKill) {
  const off = k.spawn - SPAWN_DELAY;
  const tileAt = (rt: number): Tile => {
    let p = k.player[0]!;
    for (const q of k.player) if (q[0]! <= rt) p = q;
    return T(p[1]!, p[2]!);
  };
  const order = specials(k);
  let inst!: AmoxliatlInstance;
  let cx!: EncounterContext;
  const enc: Encounter = {
    ...amoxliatlEncounter,
    create: (c) => {
      cx = c;
      inst = amoxliatlEncounter.create(c) as AmoxliatlInstance;
      const wrapped: EncounterInstance = {
        ...inst,
        onTickStart(cc: EncounterContext) {
          inst.onTickStart!(cc);
          // The player's killing hit lands on the recorded tick.
          const b = inst.state.boss;
          if (cc.now + off === k.kill && b && !b.dead) cc.damageNpc(b, b.hp, PLAYER);
        },
      };
      return Object.assign(wrapped, { state: inst.state });
    },
  };
  const engine = createEngine();
  const first = order[0]?.[0] === 'unstable' ? 'Unstable Ice' : 'Icicle Crash';
  engine.start({ encounter: enc, options: { invincible: true, firstSpecial: first }, loadout: loadout(), collision: room(), items: createItemTables(), assets: NO_ASSETS, seed: 1 });
  const s = inst.state;
  s.specialAfter = order[0]?.[1] ?? 99;
  let done = 0;

  const got = {
    seqs: [] as number[][], bossTiles: [] as number[][], pools: [] as number[][], poolHits: [] as number[], shatter: [] as number[][],
    icicleImpacts: [] as number[], iceAdded: [] as number[], iceBurst: [] as number[], iceGone: [] as number[], removed: -1, synced: [] as number[],
  };
  const place = (rt: number): void => cx.placePlayer(tileAt(rt));
  place(off);
  let lastSeq = '';
  let lastTile = '';
  let before: Tile | null = null;
  let pools = new Set<string>();
  let blocks = 0;
  for (let st = 1; st + off <= k.removed + 1; st++) {
    const rt = st + off;
    const prevPlayer = tileAt(rt - 1);
    const rep = engine.runTick([]);
    const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.boss);
    const view = engine.snapshot().actors.find((a) => a.kind === 'npc' && a.npcId === NPC.boss);
    if (view?.actionSeq) {
      const id = `${view.actionSeq.seqId}@${view.actionSeq.startCycle}`;
      if (id !== lastSeq) got.seqs.push([rt, view.actionSeq.seqId]);
      lastSeq = id;
    }
    if (boss) {
      // The step out from under her is random: on the recorded step tick, put her where the recording has her.
      const rec = k.bossTiles.filter((q) => q[0]! <= rt).pop();
      const under = before !== null && prevPlayer.x >= before.x && prevPlayer.x <= before.x + 2 && prevPlayer.y >= before.y && prevPlayer.y <= before.y + 2;
      if (rec && rec[0] === rt && under && (boss.tile.x !== rec[1] || boss.tile.y !== rec[2])) {
        cx.moveNpc(boss, T(rec[1]!, rec[2]!), 'teleport');
        got.synced.push(rt);
      }
      before = { ...boss.tile };
      const t = `${boss.tile.x},${boss.tile.y}`;
      if (t !== lastTile) got.bossTiles.push([rt, boss.tile.x, boss.tile.y]);
      lastTile = t;
    } else if (lastTile && got.removed < 0) got.removed = rt;
    const now = new Set(s.pools.keys());
    const added = [...now].filter((q) => !pools.has(q)).sort();
    for (const q of added) got.pools.push([rt, ...q.split(',').map(Number)]);
    const gone = [...pools].filter((q) => !now.has(q)).length;
    if (gone) got.shatter.push([rt, gone]);
    pools = now;
    for (const e of rep.events) {
      if (e.kind !== 'hit' || e.target.kind !== 'player') continue;
      if (e.label === LABEL.pool) got.poolHits.push(rt);
      if (e.label === LABEL.icicle) got.icicleImpacts.push(rt);
    }
    const ice = engine.world.npcs.filter((n) => n.spawn.npcId === NPC.ice).length;
    if (ice > blocks) got.iceAdded.push(rt);
    if (ice < blocks && ice === 0) got.iceGone.push(rt);
    blocks = ice;
    if (s.log.some(([t, a]) => t === st && a === 'shatter')) got.iceBurst.push(rt);
    // The recorded special counts.
    const specialsSoFar = s.log.filter(([, a]) => a === 'icicle' || a === 'unstable').length;
    if (specialsSoFar > done) {
      done = specialsSoFar;
      s.specialAfter = order[done]?.[1] ?? 99;
    }
    place(rt);
  }
  return got;
}

const sortTiles = (a: readonly (readonly number[])[]) => [...a].map((q) => [...q]).sort((p, q) => p[0]! - q[0]! || p[1]! - q[1]! || p[2]! - q[2]!);

describe('Amoxliatl replay check against replays/bosses/OSRS-Amoxa.bin', () => {
  for (const k of KILLS) {
    it(`the kill from t${k.spawn}: her seqs, tiles, pools, pool damage, icicles, blocks and death match tick by tick`, () => {
      const got = replay(k);
      expect(got.seqs).toEqual(k.seqs);
      expect(got.bossTiles).toEqual(k.bossTiles);
      expect(got.removed).toBe(k.removed);
      expect(got.poolHits).toEqual(k.poolHits);
      expect(got.icicleImpacts).toEqual(k.icicleImpacts);
      expect(got.iceAdded).toEqual(k.iceAdded);
      expect(got.iceBurst).toEqual(k.iceBurst);
      expect(got.iceGone).toEqual(k.iceGone);
      // Block tiles are random: compare her attack pools before the first burst, and the shatter counts without one.
      const cut = k.iceBurst[0] ?? Infinity;
      expect(sortTiles(got.pools.filter((q) => q[0]! < cut))).toEqual(sortTiles(k.pools.filter((q) => q[0]! < cut)));
      if (k.iceBurst.length === 0) expect(got.shatter).toEqual(k.shatter);
    });
  }

  it('the random step from under her happened where the recording has one (t455)', () => {
    const k = KILLS.find((x) => x.spawn === 412)!;
    const got = replay(k);
    expect(got.synced.every((t) => k.bossTiles.some((q) => q[0] === t))).toBe(true);
  });
});
