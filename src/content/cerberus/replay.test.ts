// Replay check (docs/bosses/cerberus.md 9): two recorded kills of replays/bosses/OSRS-Cerberus.bin re-run in the sim
// with the recorded player tiles and her recorded hitpoints, each turn's choice forced to the recorded one. What she
// emits (turn ticks, shot heads and flights, seqs, spotanims, pool anims, sounds, hit ticks) must match the recording.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type Tile, type WorldSnapshot } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { ROOM, SOULS_EVERY, LAVA_EVERY, TRIPLE_EVERY, WAKE_DELAY, flameEnd, fromFootprint } from './data';
import type { CerberusInstance } from './fight';
import { KILLS, type RecordedKill } from './replay.fixture';
import { cerberusEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
type Row = readonly number[];
const last = (rows: readonly Row[], t: number): Row => rows.filter((r) => r[0]! <= t).at(-1) ?? rows[0]!;
const sorted = (rows: Row[]): string[] => rows.map((r) => r.join(',')).sort();

function room() {
  const m = createCollisionMap(1280, 1280, 64, 64);
  for (let y = 1280; y < 1344; y++) {
    for (let x = 1280; x < 1344; x++) {
      if (!(x >= ROOM.x0 && x <= ROOM.x1 && y >= ROOM.y0 && y <= ROOM.y1)) m.add(x, y, 0, Collision.Object);
    }
  }
  return m;
}

const BOSS_SEQS = new Set([4486, 4490, 4491, 4493, 4494, 4495]);
const SHOTS = new Set([1242, 1245]);
const SOULS = new Set([1248, 100, 34]);
const SPOTS = new Set([1243, 1244, 101]);
const SOUNDS = new Set([162, 163, 10027, 10028, 10029, 1736, 3714]);

/** Re-run a recorded kill; every list holds recorded ticks. */
function replay(k: RecordedKill) {
  let ctx!: EncounterContext;
  let inst!: CerberusInstance;
  const enc: Encounter = { ...cerberusEncounter, create: (c) => ((ctx = c), (inst = cerberusEncounter.create(c) as CerberusInstance)) };
  const engine = createEngine();
  engine.start({ encounter: enc, options: { invincible: true }, loadout: loadout(), collision: room(), items: createItemTables(), assets: NO_ASSETS, seed: 1 });
  const off = k.rise - WAKE_DELAY;
  const forced = new Map(k.turns.map(([t, kind]) => [t, kind]));
  const lastRec = k.seqs.find((s) => s[1] === 4495)![0]! + 3;
  const out = { turns: [] as Row[], proj: [] as Row[], seqs: [] as Row[], spots: [] as Row[], maps: [] as Row[], sounds: [] as Row[], hits: [] as Row[] };
  const seenProj = new Set<number>(), seenMap = new Set<number>();
  let lastSeq = -1;
  const lastSpot = new Map<string, number>();
  for (let rec = off + 1; rec <= lastRec; rec++) {
    const s = inst.state;
    const p = last(k.player, rec - 1);
    ctx.placePlayer(T(p[1]!, p[2]!));
    // Her hitpoints as she saw them (the hits of the tick before); the killing hit lands in its own tick, as a player's does.
    const hp = last(k.hp, rec - 1)[1]!;
    if (s.phase === 'fighting' && !s.boss.dead) {
      if (last(k.hp, rec)[1]! <= 0) ctx.damageNpc(s.boss, s.boss.hp, { kind: 'player', pid: 0 });
      else ctx.setNpcHp(s.boss, hp);
    }
    const kind = forced.get(rec);
    if (kind) s.forced = kind;
    const before = s.turn;
    ctx.healPlayer(99, false);
    const report = engine.runTick([]);
    if (s.turn !== before) out.turns.push([rec, s.turn]);
    const snap: WorldSnapshot = engine.snapshot();
    const base = snap.cycleBase;
    for (const pr of snap.projectiles) {
      if (seenProj.has(pr.id)) continue;
      seenProj.add(pr.id);
      out.proj.push([rec, pr.spotAnimId, pr.sourceTile.x, pr.sourceTile.y, pr.targetTile.x, pr.targetTile.y, pr.endCycle - base]);
    }
    for (const m of snap.mapAnims) {
      if (seenMap.has(m.id)) continue;
      seenMap.add(m.id);
      out.maps.push([rec, m.spotAnimId, m.tile.x, m.tile.y, m.startCycle - base]);
    }
    for (const a of snap.actors) {
      if (a.kind === 'npc' && a.key === `n${s.boss.index}` && a.actionSeq && a.actionSeq.startCycle !== lastSeq) {
        lastSeq = a.actionSeq.startCycle;
        if (BOSS_SEQS.has(a.actionSeq.seqId)) out.seqs.push([rec, a.actionSeq.seqId]);
      }
      if (a.kind !== 'player') continue;
      for (const sp of a.spotAnims) {
        const key = `${sp.spotAnimId}:${sp.startCycle}`;
        if (!SPOTS.has(sp.spotAnimId) || lastSpot.has(key)) continue;
        lastSpot.set(key, rec);
        out.spots.push([rec, sp.spotAnimId, sp.startCycle - base]);
      }
    }
    for (const so of snap.sounds) if (SOUNDS.has(so.soundId)) out.sounds.push([rec, so.soundId, so.startCycle - base]);
    for (const e of report.events as readonly CombatEvent[]) {
      if (e.kind === 'hit' && e.target.kind === 'player' && !e.label.startsWith('Summoned soul')) out.hits.push([rec, e.label === 'Lava pool' ? 10 : -1]);
    }
  }
  return { out, lastRec };
}

describe('Cerberus replay check (replays/bosses/OSRS-Cerberus.bin)', () => {
  for (const k of KILLS) {
    describe(k.name, () => {
      const { out, lastRec } = replay(k);
      const inRange = (rows: readonly Row[]) => rows.filter((r) => r[0]! <= lastRec) as Row[];

      it('takes every turn on the recorded tick, the triples and specials on the turn count', () => {
        expect(out.turns.map((r) => r[0])).toEqual(k.turns.map((r) => r[0]));
        const n = new Map(out.turns.map((r) => [r[0]!, r[1]!]));
        for (const [t, kind] of k.turns) {
          const turn = n.get(t)!;
          if (kind === 'triple') expect(turn % TRIPLE_EVERY).toBe(1);
          if (kind === 'souls') expect(turn % SOULS_EVERY).toBe(0);
          if (kind === 'lava') expect(turn % LAVA_EVERY).toBe(0);
        }
      });

      it('her attack seqs, rise and death on the recorded ticks', () => {
        expect(out.seqs).toEqual(inRange(k.seqs));
      });

      it('magic and ranged shots leave the recorded head on the recorded tick with the recorded flight', () => {
        const shot = (rows: readonly Row[]) => sorted(rows.filter((r) => SHOTS.has(r[1]!)).map((r) => [r[0]!, r[1]!, r[2]!, r[3]!, r[6]!]));
        expect(shot(out.proj)).toEqual(shot(inRange(k.proj)));
      });

      it('souls attack from the recorded tiles and ticks with the recorded flights', () => {
        const soul = (rows: readonly Row[]) => rows.filter((r) => SOULS.has(r[1]!));
        expect(sorted(soul(out.proj).map((r) => [r[0]!, r[2]!, r[3]!]))).toEqual(sorted(soul(inRange(k.proj)).map((r) => [r[0]!, r[2]!, r[3]!])));
        expect(sorted(soul(out.proj).map((r) => [r[1]!, r[6]!]))).toEqual(sorted(soul(inRange(k.proj)).map((r) => [r[1]!, r[6]!])));
      });

      it('lava: the player flame as recorded; the random ones from the other two heads, 2-3 tiles off, end 30 a tile from her', () => {
        const lava = (rows: readonly Row[]) => rows.filter((r) => r[1] === 1247);
        const sim = lava(out.proj), rec = lava(inRange(k.proj));
        expect(sim.length).toBe(rec.length);
        const atPlayer = (rows: Row[]) => rows.filter((r) => {
          const p = last(k.player, r[0]! - 1);
          return r[4] === p[1] && r[5] === p[2];
        });
        expect(sorted(atPlayer(sim))).toEqual(sorted(atPlayer(rec)));
        const others = (rows: Row[]) => sorted(rows.filter((r) => !atPlayer([r]).length).map((r) => [r[0]!, r[2]!, r[3]!]));
        expect(others(sim)).toEqual(others(rec));
        for (const r of sim) {
          const p = last(k.player, r[0]! - 1);
          const d = Math.max(Math.abs(r[4]! - p[1]!), Math.abs(r[5]! - p[2]!));
          if (d > 0) expect([2, 3]).toContain(d);
        }
        // Her tile on those kills: the rest tile (no step), so the footprint rule reads the recorded ends too.
        for (const r of rec) expect(r[6]).toBe(flameEnd(fromFootprint(T(1302, 1314), T(r[4]!, r[5]!))));
      });

      // The soul order is random, so ticks a soul attacks are left to the slot test in cerberus.test.ts.
      const soulTicks = new Set(k.proj.filter((r) => SOULS.has(r[1]!)).map((r) => r[0]));
      const noSoul = (rows: readonly Row[]) => rows.filter((r) => !soulTicks.has(r[0]!)) as Row[];

      it('impact spotanims on the player with the recorded delays', () => {
        expect(sorted(noSoul(out.spots))).toEqual(sorted(noSoul(inRange(k.spots))));
      });

      it('the player pool anims on the recorded ticks, going out with the flame on landing + 14', () => {
        const flame = inRange(k.proj).filter((r) => r[1] === 1247 && atTile(r, k));
        expect(flame.length).toBe(1);
        for (const f of flame) {
          const pick = (rows: readonly Row[]) => sorted(rows.filter((m) => m[2] === f[4] && m[3] === f[5] && m[0]! >= f[0]! && m[0]! <= f[0]! + 25) as Row[]);
          expect(pick(out.maps)).toEqual(pick(inRange(k.maps)));
        }
      });

      it('her sounds on the recorded ticks', () => {
        const soul = new Set([10027, 10028, 10029]);
        const hers = (rows: readonly Row[]) => sorted(rows.filter((r) => !soul.has(r[1]!)) as Row[]);
        const souls = (rows: readonly Row[]) => rows.filter((r) => soul.has(r[1]!));
        expect(hers(out.sounds)).toEqual(hers(inRange(k.sounds)));
        // Per soul: melee at once, magic and ranged 10 cycles in, on the soul attack ticks.
        expect(sorted(souls(out.sounds).map((r) => [r[1]!, r[2]!]))).toEqual(sorted(souls(inRange(k.sounds)).map((r) => [r[1]!, r[2]!])));
        expect(souls(out.sounds).map((r) => r[0]).sort()).toEqual(souls(inRange(k.sounds)).map((r) => r[0]).sort());
      });

      it('her hits land on the recorded splat ticks', () => {
        const recTicks = new Set(k.hits.map((h) => h[0]));
        for (const h of out.hits) expect(recTicks.has(h[0]!)).toBe(true);
        expect(out.hits.length).toBeGreaterThan(10);
      });
    });
  }
});

/** The flame aimed at the player's tile (her tile at the end of the tick before). */
function atTile(r: Row, k: RecordedKill): boolean {
  const p = last(k.player, r[0]! - 1);
  return r[4] === p[1] && r[5] === p[2];
}
