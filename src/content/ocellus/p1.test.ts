// Ocellus P1 against the recordings (docs/bosses/ocellus.md 3; 30 unique P1 fights under replays/bosses/tfa).

import { describe, expect, it } from 'vitest';
import { transparencyAt, type InputPacket, type NpcState, type TickReport, type Tile } from '../../shared';
import {
  CORNER, CORNER_LINE_COUNT, CROSS_CENTRE, DAMAGE, FIRST_CORNER_WEIGHTS, MIDDLE, NPC, P1, P1_SPAWN, QUADRANTS, SEQ, SHOUT, SPOT, START_MESSAGE,
  SIZE, cornerLine, emptyVolleyAfter, middleLines, sameTile, t, type Quadrant,
} from './data';
import { faceToward } from '../../shared/facing';
import { start, walk } from './testutil';
import { ocellusEncounter } from '.';

type S = ReturnType<typeof start>;

interface Row {
  readonly tick: number;
  readonly seq: number | null;
  readonly tile: Tile;
  readonly overhead: string | null;
  readonly report: TickReport;
}

/** Runs to `to`, keeping the boss's seq started, tile and overhead each tick. */
function run(s: S, to: number, each?: (next: number) => void, packets: Record<number, InputPacket[]> = {}): Row[] {
  const rows: Row[] = [];
  while (s.engine.world.tick < to) {
    const next = s.engine.world.tick + 1;
    s.heal();
    each?.(next);
    const report = s.engine.runTick(packets[next] ?? []);
    const b = s.engine.world.npcs.find((n) => n.spawn.boss)!;
    const v = s.view(b.key)!;
    rows.push({ tick: next, seq: v.actionSeq && v.actionSeq.startCycle === next * 30 ? v.actionSeq.seqId : null, tile: b.tile, overhead: v.overhead, report });
  }
  return rows;
}

const seqTicks = (rows: Row[], ...ids: number[]) => rows.filter((r) => r.seq !== null && ids.includes(r.seq)).map((r) => r.tick);
const firstCharges = (rows: Row[]) => seqTicks(rows, SEQ.charge).filter((x, i, a) => i === 0 || x - a[i - 1]! > 2);
const cornerOf = (tile: Tile): Quadrant | undefined => QUADRANTS.find((q) => sameTile(CORNER[q], tile));
const setHp = (n: NpcState, hp: number) => ((n as { hp: number }).hp = hp);
const volleyTicks = (s: S) => s.queued.filter((x) => x.hit.label === 'Ocellus magic' || x.hit.label === 'Ocellus ranged').map((x) => x.tick);
const steps = (rows: Row[]) => rows.filter((r, i) => i > 0 && !sameTile(r.tile, rows[i - 1]!.tile)).map((r) => r.tick);

describe('corner tour (3.7)', () => {
  it('each corner once per 4 and the same order again; 2nd fixed by the 1st; orders as recorded', () => {
    const seen = new Set<string>();
    const firsts = new Map<Quadrant, number>();
    for (let seed = 1; seed <= 60; seed++) {
      const s = start({ p1Middle: false, p1Volleys: false }, seed);
      const rows = run(s, 15 + 37 * 8);
      const order = firstCharges(rows).map((x) => cornerOf(rows.find((r) => r.tick === x)!.tile)!);
      expect(order).toHaveLength(9);
      for (let k = 1; k < order.length; k++) for (let j = 1; j <= 3 && j <= k; j++) expect(order[k]).not.toBe(order[k - j]);
      for (let k = 4; k < order.length; k++) expect(order[k]).toBe(order[k - 4]);
      expect(order[1]).toBe({ NW: 'SW', SE: 'NE', SW: 'NE', NE: 'NW' }[order[0]!]);
      seen.add(order.slice(0, 4).join(' '));
      firsts.set(order[0]!, (firsts.get(order[0]!) ?? 0) + 1);
    }
    for (const o of seen) expect(['NW SW NE SE', 'NW SW SE NE', 'SE NE SW NW', 'SW NE NW SE', 'NE NW SW SE']).toContain(o);
    expect(FIRST_CORNER_WEIGHTS).toEqual([['NW', 12], ['SE', 6], ['NE', 6], ['SW', 6]]);
    expect(firsts.get('NW')!).toBeGreaterThan(firsts.get('SW')!);
  });

  it('a middle does not move the tour on: after the expend he walks back to the corner whose set is next', () => {
    const s = start({ p1Volleys: true }, 2);
    const tour = s.inst().phase1!.state().tour;
    // Under 2/3 before the start's slot at +9: he teleports out on his way to the first corner.
    run(s, 8);
    setHp(s.boss(), 1600);
    const rows = run(s, 9 + 4 + 4 + 8 * 3 + 6 + 4 + 18 + 1);
    expect(seqTicks(rows, SEQ.teleportOut)).toEqual([9]);
    const charge = firstCharges(rows).at(-1)!;
    expect(cornerOf(rows.find((r) => r.tick === charge)!.tile)).toBe(tour[0]);
  });

  it('fades out over cycles 30-45 of the teleport out and back in over 0-20 of the teleport in', () => {
    const s = start({ p1Volleys: true }, 2);
    run(s, 8);
    setHp(s.boss(), 1600);
    run(s, 9);
    const out = s.bossView().transparency!;
    expect(out).toEqual({ from: 0, to: 255, startCycle: 9 * 30 + 30, endCycle: 9 * 30 + 45 });
    expect(transparencyAt(out, 9 * 30 + 29)).toBe(0);
    expect(transparencyAt(out, 9 * 30 + 45)).toBe(255);
    run(s, 9 + P1.teleportIn);
    const tin = s.bossView().transparency!;
    const c0 = (9 + P1.teleportIn) * 30;
    expect(tin).toEqual({ from: 255, to: 0, startCycle: c0, endCycle: c0 + 20 });
    expect(transparencyAt(tin, c0 + 10)).toBe(128);
  });

  it('a teleport at T+3 after a corner explosion: back to the next corner of the tour', () => {
    const s = start({ p1Volleys: true }, 3);
    const tour = s.inst().phase1!.state().tour;
    run(s, 35);
    setHp(s.boss(), 1600);
    const rows = run(s, 36 + 8 + 24 + 6 + 4 + 18 + 1);
    expect(seqTicks(rows, SEQ.teleportOut)).toEqual([36]);
    expect(cornerOf(rows.find((r) => r.tick === firstCharges(rows).at(-1))!.tile)).toBe(tour[1]);
  });

  it('with charge sets off he still walks the tour', () => {
    const s = start({ p1Charges: false, p1Middle: false }, 1);
    const rows = run(s, 120);
    const corners = rows.map((r) => cornerOf(r.tile)).filter((q, i, a) => q && q !== a[i - 1]);
    expect(corners.length).toBeGreaterThanOrEqual(4);
    expect(seqTicks(rows, SEQ.charge)).toEqual([]);
  });
});

describe('volleys, walk and the empty slot (3.1, 3.2, 3.7)', () => {
  it('exactly 3 real volleys after a corner explosion (T+3, +8, +13); the empty 14807 at T+18 only by the corners', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = start({ p1Middle: false }, seed);
      const tour = s.inst().phase1!.state().tour;
      const rows = run(s, 33 + 19);
      expect(volleyTicks(s).filter((x) => x > 33)).toEqual([36, 41, 46]);
      const empty = emptyVolleyAfter(tour[0]!, tour[1]!);
      expect(rows.find((r) => r.tick === 51)!.seq).toBe(empty ? SEQ.volleyLast : null);
      expect(rows.find((r) => r.tick === 46)!.seq).toBe(empty ? SEQ.volley : SEQ.volleyLast);
      // The empty one fires nothing.
      expect(s.engine.snapshot().projectiles.filter((p) => p.startCycle >= 51 * 30)).toEqual([]);
    }
  });

  it('walks from the first volley: start +4, T+3 after an explosion, X+7 after the expend, 1 tile a tick', () => {
    const s = start({ p1Middle: true }, 1);
    const a = run(s, 33 + 3 + 12);
    expect(steps(a)[0]).toBe(4);
    expect(steps(a).filter((x) => x > 33)).toEqual(Array.from({ length: 12 }, (_, i) => 36 + i));
    const s2 = start({ p1Charges: false, p1Volleys: false });
    s2.inst().practice!('forceMiddle', s2.ctx());
    const b = run(s2, 60);
    const ex = seqTicks(b, SEQ.expend)[0]!;
    expect(steps(b).filter((x) => x > ex).slice(0, 6)).toEqual([0, 1, 2, 3, 4, 5].map((i) => ex + 7 + i));
  });

  it('start path: straight, then diagonal (spawn to NW: N3 NW6; to SW: W3 SW3)', () => {
    const want: Record<Quadrant, [number, number][]> = {
      NW: [[0, 1], [0, 1], [0, 1], ...Array(6).fill([-1, 1])], NE: [[0, 1], [0, 1], [0, 1], ...Array(6).fill([1, 1])],
      SW: [[-1, 0], [-1, 0], [-1, 0], ...Array(3).fill([-1, -1])], SE: [[1, 0], [1, 0], [1, 0], ...Array(3).fill([1, -1])],
    };
    const done = new Set<Quadrant>();
    for (let seed = 1; seed <= 30 && done.size < 4; seed++) {
      const s = start({ p1Middle: false }, seed);
      const q = s.inst().phase1!.state().tour[0]!;
      const rows = run(s, 14);
      const d = rows.map((r, i) => [r.tile.x - (i ? rows[i - 1]!.tile.x : P1_SPAWN.x), r.tile.y - (i ? rows[i - 1]!.tile.y : P1_SPAWN.y)]).filter(([x, y]) => x || y);
      expect(d).toEqual(want[q]);
      done.add(q);
    }
    expect(done.size).toBe(4);
  });

  it('faces the room centre a tick after arriving, not on the arrival tick', () => {
    const rows = run(start({ p1Middle: false, p1Volleys: false }, 1), 14);
    const arrive = rows.find((r) => cornerOf(r.tile))!.tick;
    const s3 = start({ p1Middle: false, p1Volleys: false }, 1);
    run(s3, arrive);
    const q = cornerOf(s3.boss().tile)!;
    const want = faceToward(CORNER[q], SIZE, CROSS_CENTRE, 1);
    expect(s3.bossView().orientation).not.toBe(want);
    run(s3, arrive + 1);
    expect(s3.bossView().orientation).toBe(want);
  });
});

describe('Protect from Melee while walking (3.7)', () => {
  it('up from the transform and from T+3, down a tick after he settles on the corner', () => {
    const s = start({ p1Middle: false, p1Volleys: false }, 1);
    expect(s.bossView().overhead).toBe('melee');
    const rows = run(s, 52);
    const arrive = rows.find((r) => cornerOf(r.tile))!.tick;
    expect(rows.filter((r) => r.tick <= arrive).every((r) => r.overhead === 'melee')).toBe(true);
    expect(rows.find((r) => r.tick === arrive + 1)!.overhead).toBeNull();
    expect(rows.find((r) => r.tick === 35)!.overhead).toBeNull();
    expect(rows.find((r) => r.tick === 36)!.overhead).toBe('melee');
  });

  it('melee does nothing while it is up; ranged does', () => {
    const s = start({ p1Middle: false, p1Volleys: false }, 1);
    run(s, 2);
    const b = s.boss();
    const ctl = s.inst().controller(b)!;
    expect(ctl.modifyIncoming!(b, { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 30 }, s.ctx())).toBe(0);
    expect(ctl.modifyIncoming!(b, { source: { kind: 'player', pid: 0 }, style: 'ranged', damage: 30 }, s.ctx())).toBe(30);
    run(s, 20);
    expect(ctl.modifyIncoming!(b, { source: { kind: 'player', pid: 0 }, style: 'melee', damage: 30 }, s.ctx())).toBe(30);
  });

  it('drops it on the teleport out', () => {
    const s = start({ p1Volleys: false, p1Charges: false });
    s.inst().practice!('forceMiddle', s.ctx());
    const rows = run(s, 5);
    expect(rows.find((r) => r.tick === 4)!.overhead).toBeNull();
  });
});

describe('cracks (3.3)', () => {
  it('a blocked crack hits 3-5 and stores a healing charge; the next attack heals it on its own tick', () => {
    expect(DAMAGE.crack).toEqual({ min: 3, max: 5 });
    const s = start({ p1Middle: false, p1Volleys: false });
    run(s, 15);
    const line = s.engine.snapshot().mapAnims.filter((m) => m.spotAnimId >= 4236 && m.spotAnimId <= 4259).map((m) => m.tile);
    const rows = run(s, 20, (next) => next === 19 && s.ctx().placePlayer(line[7]!));
    const hit = rows.flatMap((r) => r.report.events).find((e) => e.kind === 'hit' && e.label === 'Ocellus crack')!;
    expect(hit.kind === 'hit' && hit.damage).toBeGreaterThanOrEqual(3);
    const stored = s.inst().phase1!.state().healCharges;
    expect(stored).toBe(hit.kind === 'hit' ? hit.damage : -1);
    const hp = s.engine.world.player.skills.hitpoints as { current: number };
    hp.current = 50;
    const atk: InputPacket = { t: 0, frameId: 0, kind: 'opnpc', index: s.boss().index, op: 2 };
    let report: TickReport | undefined;
    for (let k = 0; k < 12 && !report; k++) {
      const r = s.engine.runTick(k === 0 ? [atk] : []);
      if (r.events.some((e) => e.kind === 'attack')) report = r;
    }
    expect(report!.events.find((e) => e.kind === 'heal')).toMatchObject({ amount: stored });
    expect(s.inst().phase1!.state().healCharges).toBe(0);
  });

  it('corner lines: never one of the last 2, nor 4 or 5 back; 3 back about half the time', () => {
    let kept = 0;
    let chances = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const s = start({ p1Middle: false, p1Volleys: false }, seed);
      const shapes: number[][] = [];
      let set: number[] = [];
      run(s, 15 + 37 * 3, (next) => {
        const snap = s.engine.snapshot();
        const far = snap.mapAnims.filter((m) => m.startCycle === (next - 1) * 30 + P1.crackDelay && m.spotAnimId >= 4236 && m.spotAnimId <= 4259);
        if (!far.length) return;
        const q = cornerOf(s.boss().tile)!;
        const shape = Array.from({ length: CORNER_LINE_COUNT }, (_, i) => i).find((i) => sameTile(cornerLine(q, i).tiles[0]!, far[0]!.tile))!;
        set.push(shape);
        if (set.length === P1.cornerCharges) {
          shapes.push(set);
          set = [];
        }
      });
      for (const sh of shapes) {
        for (let k = 1; k < sh.length; k++) {
          for (const back of [1, 2, 4, 5]) if (k >= back) expect(sh[k]).not.toBe(sh[k - back]);
          if (k >= 3) {
            chances++;
            if (sh[k] === sh[k - 3]) kept++;
          }
        }
      }
    }
    expect(chances).toBeGreaterThan(200);
    expect(kept / chances).toBeGreaterThan(0.4);
    expect(kept / chances).toBeLessThan(0.65);
  });
});

describe('middle (3.5)', () => {
  it('checked on the empty slot too: under the threshold at T+18 he teleports instead of the charge', () => {
    const s = start({ p1Volleys: true }, 1);
    run(s, 50);
    setHp(s.boss(), 1600);
    const rows = run(s, 60);
    expect(seqTicks(rows, SEQ.teleportOut)).toEqual([51]);
    expect(seqTicks(rows, SEQ.charge).filter((x) => x <= 56)).toEqual([]);
  });

  it('decided on the slot tick itself, with no shout: a crossing on the slot tick still teleports', () => {
    const s = start({ p1Volleys: true, p1Charges: false });
    const chat: string[] = [];
    const rows = run(s, 10, (next) => {
      if (next === 9) setHp(s.boss(), 1600);
      chat.push(...s.engine.snapshot().chat.map((l) => l.text));
    });
    expect(seqTicks(rows, SEQ.teleportOut)).toEqual([9]);
    expect(chat).not.toContain(SHOUT.disappear);
  });

  it('first set rotation crosses the quadrant he teleported from; then +1 clockwise', () => {
    const cross: Record<Quadrant, number[]> = { NE: [2, 3], NW: [1, 2], SE: [0, 3], SW: [0, 1] };
    for (let seed = 1; seed <= 16; seed++) {
      const s = start({ p1Volleys: true }, seed);
      run(s, 35);
      const q = cornerOf(s.boss().tile)!;
      setHp(s.boss(), 1600);
      run(s, 36 + 8);
      const tiles = s.engine.snapshot().mapAnims.filter((m) => m.startCycle >= 44 * 30 && m.spotAnimId >= 4248 && m.spotAnimId <= 4259 && m.startCycle - 44 * 30 < 60).map((m) => m.tile);
      const r = [0, 1, 2, 3].find((x) => middleLines(x).a.tiles.some((tl) => tiles.some((u) => sameTile(u, tl))))!;
      expect(cross[q]).toContain(r);
    }
  });

  it('expend: N = max(1, floor(meter / 16)) graphics 4307; near (within 3) delays 39, 45, ... land +1, +2, +2', () => {
    const s = start({ p1Volleys: false, p1Charges: false });
    s.inst().practice!('forceMiddle', s.ctx());
    // Stand 1 from his middle footprint, off every line: 8 lines x 8 = 64 -> 4 hits, delays 39, 45, 51, 57.
    const near = t(MIDDLE.x - 1, MIDDLE.y + 1);
    run(s, 49, () => s.ctx().placePlayer(near));
    const ex = s.queued.filter((x) => x.hit.label === 'Ocellus expend');
    expect(ex.map((x) => x.hit.applyTick - 46)).toEqual([1, 2, 2, 2]);
    expect(s.engine.snapshot().actors[0]!.spotAnims.filter((x) => x.spotAnimId === SPOT.expendHit).map((x) => x.startCycle - 46 * 30)).toEqual([39, 45, 51, 57]);
  });
});

describe('end of P1 and the P2 transform (3.8)', () => {
  it('his hp stops at 1; the shout, the teleport, 14814, then npc 16675 plays 14837 with 4268', () => {
    const s = start({ p1Volleys: false, p1Middle: false }, 1);
    run(s, 2);
    const b = s.boss();
    setHp(b, 10);
    const ctl = s.inst().controller(b)!;
    expect(ctl.modifyIncoming!(b, { source: { kind: 'player', pid: 0 }, style: 'ranged', damage: 30 }, s.ctx())).toBe(9);
    const rows = run(s, 2 + 14);
    expect(b.dead).toBe(false);
    expect(seqTicks(rows, SEQ.teleportOut)).toEqual([4]);
    expect(seqTicks(rows, SEQ.p1End)).toEqual([9]);
    const p2 = s.inst().phase1!.state().p2!;
    expect(p2.spawn.npcId).toBe(NPC.p2);
    expect(p2.tile).toEqual(MIDDLE);
    const v = s.view(p2.key)!;
    expect(v.actionSeq).toMatchObject({ seqId: SEQ.p2Start, startCycle: 16 * 30 });
    expect(v.spotAnims.map((x) => x.spotAnimId)).toContain(SPOT.toP2);
    expect(s.engine.world.npcs.some((n) => n.spawn.npcId === NPC.p1)).toBe(false);
    expect(s.engine.snapshot().bossBar).toMatchObject({ hp: p2.maxHp, maxHp: p2.maxHp });
    expect(rows.at(-1)!.report.status).toBe('won');
    expect(ocellusEncounter.assets({}).npcs).toContain(NPC.p2);
  });

  it('a middle explosion still fires after his hp reaches 0; the expend does not', () => {
    const s = start({ p1Volleys: false, p1Charges: false });
    s.inst().practice!('forceMiddle', s.ctx());
    run(s, 40);
    s.inst().practice!('p1End', s.ctx());
    const rows = run(s, 52);
    expect(seqTicks(rows, SEQ.explode)).toEqual([42]);
    expect(seqTicks(rows, SEQ.expend)).toEqual([]);
  });
});

describe('text and the HUD', () => {
  it('start: "Now... ascension..." over him and the challenge message; corner shouts are overhead text', () => {
    const s = start({ p1Middle: false, p1Volleys: false });
    expect(s.bossView().overheadText).toBe(SHOUT.start);
    expect(s.engine.snapshot().chat.map((l) => l.text)).toContain(START_MESSAGE);
    run(s, 30);
    expect(SHOUT.corner).toContain(s.bossView().overheadText);
  });

  it('the boss bar carries his charge meter (out of 96)', () => {
    const s = start({ p1Middle: false, p1Volleys: false });
    run(s, 1);
    expect(s.engine.snapshot().bossBar!.extra).toEqual({ value: 0, max: 96 });
    run(s, 22, () => s.ctx().placePlayer(t(4127, 5663)));
    expect(s.engine.snapshot().bossBar!.extra!.value).toBeGreaterThan(0);
  });

  it('practice offers the 2/3 and 1/4 middles and the end of P1 as phase jumps', () => {
    const ids = ocellusEncounter.info.practice.filter((p) => p.kind === 'phase').map((p) => p.id);
    expect(ids).toEqual(['p1TwoThirds', 'p1Quarter', 'p1End']);
    const s = start({ p1Volleys: true, p1Charges: false });
    s.inst().practice!('p1Quarter', s.ctx());
    const rows = run(s, 5);
    expect(seqTicks(rows, SEQ.teleportOut)).toEqual([4]);
  });
});

/**
 * A whole P1 on the engine with recorded timings (ocellus.md 3, e.g.
 * replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-Ocellus-05.bin: transform 1555, first step 1559,
 * explosion 1588 first step 1591, expend 1685 first step 1692): the player stands still and the hp is set at
 * fixed ticks.
 */
describe('scripted full P1', () => {
  it('runs the recorded cycle from the transform to P2', () => {
    const s = start({}, 5);
    const rows = run(s, 400, (next) => {
      if (next === 60) setHp(s.boss(), 1500); // under 66% before the next slot, crack heals included
      if (next === 200) setHp(s.boss(), 500); // under 25%
      if (next === 330) s.inst().practice!('p1End', s.ctx());
    }, { 1: [walk(4127, 5663)] });
    const c = firstCharges(rows);
    const x = seqTicks(rows, SEQ.explode);
    const to = seqTicks(rows, SEQ.teleportOut);
    const tin = seqTicks(rows, SEQ.teleportIn);
    const ex = seqTicks(rows, SEQ.expend);
    // Start: first step +4, first charge +15, explosion +18 after a set's first charge.
    expect(steps(rows)[0]).toBe(4);
    expect(c[0]).toBe(15);
    // (A corner explosion still due at the P1 end is dropped.)
    for (const c0 of c.filter((v) => v + 18 < 330 && !sameTile(rows.find((r) => r.tick === v)!.tile, MIDDLE))) expect(x).toContain(c0 + 18);
    // Two middles at slot ticks, each: in +4, 4 sets 8 apart from in +4, explosions +6, expend 4 after the 4th.
    expect(to.length).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < 2; i++) {
      expect(tin[i]).toBe(to[i]! + 4);
      const mc = seqTicks(rows, SEQ.charge).filter((v) => v > tin[i]! && v <= tin[i]! + 4 + 24);
      expect(mc).toEqual([0, 8, 16, 24].map((k) => tin[i]! + 4 + k));
      expect(ex[i]).toBe(tin[i]! + 4 + 24 + 6 + 4);
      // After the expend: walks from +7, next corner charge at +18.
      expect(steps(rows).find((v) => v > ex[i]!)).toBe(ex[i]! + 7);
      expect(c.find((v) => v > ex[i]!)).toBe(ex[i]! + 18);
    }
    // After a corner explosion: walk from T+3, next charge T+19 (when no middle came between).
    const xc = x.filter((v) => cornerOf(rows.find((r) => r.tick === v)!.tile));
    for (const tx of xc) {
      const nextCharge = c.find((v) => v > tx)!;
      if (nextCharge && !to.some((v) => v > tx && v < nextCharge)) {
        expect(nextCharge).toBe(tx + 19);
        expect(steps(rows).find((v) => v > tx)).toBe(tx + 3);
      }
    }
    // End: hp 1 at 330 -> P2.
    expect(rows.at(-1)!.report.status).toBe('won');
    expect(s.inst().phase1!.state().p2).not.toBeNull();
  });
});
