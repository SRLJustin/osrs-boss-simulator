// Ocellus facing per tick (docs/bosses/ocellus.md 3.9, 4.8) on the real engine: what the boss's ActorView says.

import { describe, expect, it } from 'vitest';
import type { ActorView } from '../../shared';
import { faceToward } from '../../shared/facing';
import { CORNER, CROSS_CENTRE, MIDDLE, SEQ, SIZE, middleFaceTile } from './data';
import { start } from './testutil';

type S = ReturnType<typeof start>;

interface Row {
  readonly tick: number;
  readonly view: ActorView;
  readonly seq: number | null;
}

/** Runs to `to`, keeping the boss's view after every tick and the action seq started on it. */
function run(s: S, to: number): Row[] {
  const rows: Row[] = [];
  while (s.engine.world.tick < to) {
    const next = s.engine.world.tick + 1;
    s.heal();
    s.engine.runTick([]);
    const v = s.bossView();
    rows.push({ tick: next, view: v, seq: v.actionSeq && v.actionSeq.startCycle === next * 30 ? v.actionSeq.seqId : null });
  }
  return rows;
}

const at = (rows: Row[], seq: number): Row[] => rows.filter((r) => r.seq === seq);

describe('Ocellus P1 facing (ocellus.md 3.9)', () => {
  it('spawns facing north and does not face the player', () => {
    const s = start({ p1Volleys: true, p1Charges: true, p1Middle: false });
    const v = s.bossView();
    expect(v.facing).toBeNull();
    expect(v.orientation).toBe(1024);
    expect(v.instantTurn).toBe(true);
  });

  it('never faces the player through volleys, the walk and a corner set', () => {
    const s = start({ p1Volleys: true, p1Charges: true, p1Middle: false });
    const rows = run(s, 60);
    expect(at(rows, SEQ.charge).length).toBeGreaterThan(0);
    expect(rows.filter((r) => r.view.facing !== null)).toEqual([]);
  });

  it('faces the room centre once on a corner, through the charges and the explosion', () => {
    const s = start({ p1Volleys: true, p1Charges: true, p1Middle: false });
    const rows = run(s, 40);
    const c = at(rows, SEQ.charge)[0]!;
    const q = Object.values(CORNER).find((t) => t.x === c.view.tile.x && t.y === c.view.tile.y)!;
    expect(q).toBeDefined();
    const want = faceToward(q, SIZE, CROSS_CENTRE, 1);
    for (const r of rows.filter((x) => x.tick >= c.tick && x.tick <= at(rows, SEQ.explode)[0]!.tick)) expect(r.view.orientation).toBe(want);
  });

  it('middle: teleport-in faces the first set at once, each set turns 512, the expend faces the player', () => {
    const s = start({ p1Volleys: false, p1Charges: false });
    s.inst().practice!('forceMiddle', s.ctx());
    const rows = run(s, 52);
    const tin = at(rows, SEQ.teleportIn)[0]!;
    expect(tin.view.tile).toEqual(MIDDLE);
    expect(tin.view.instantTurn).toBe(true);
    expect(tin.view.facing).toBeNull();
    const charges = at(rows, SEQ.charge).map((r) => r.view.orientation);
    expect(charges).toHaveLength(4);
    expect(charges[0]).toBe(tin.view.orientation);
    expect([0, 512, 1024, 1536]).toContain(charges[0]);
    for (let i = 1; i < 4; i++) expect((charges[i]! - charges[i - 1]!) & 2047).toBe(512);
    expect(faceToward(MIDDLE, SIZE, middleFaceTile(charges[0]! / 512), 1)).toBe(charges[0]);
    const ex = at(rows, SEQ.expend)[0]!;
    expect(ex.view.facing).toBe('p0');
    expect(rows.filter((r) => r.tick < ex.tick && r.view.facing !== null)).toEqual([]);
  });

  it('the next volley after the expend resets: he stops tracking the player and faces his first step (X+7)', () => {
    const s = start({ p1Volleys: true, p1Charges: false });
    s.inst().practice!('forceMiddle', s.ctx());
    const rows = run(s, 60);
    const ex = at(rows, SEQ.expend)[0]!;
    const v = rows.find((r) => r.tick > ex.tick && (r.seq === SEQ.volley || r.seq === SEQ.volleyLast))!;
    expect(v.tick).toBe(ex.tick + 7);
    const before = rows.find((r) => r.tick === v.tick - 1)!;
    expect(before.view.facing).toBe('p0');
    expect(before.view.tile).toEqual(MIDDLE);
    expect(v.view.facing).toBeNull();
    // He steps diagonally out of the middle on the volley's tick and faces the step.
    const dx = v.view.tile.x - MIDDLE.x;
    const dy = v.view.tile.y - MIDDLE.y;
    expect([Math.abs(dx), Math.abs(dy)]).toEqual([1, 1]);
    expect(v.view.orientation).toBe(faceToward(MIDDLE, SIZE, { x: MIDDLE.x + 1 + dx * 5, y: MIDDLE.y + 1 + dy * 5, plane: MIDDLE.plane }, 1));
  });

  it('lands from the end-of-P1 teleport facing north at once', () => {
    const s = start({ p1Volleys: false, p1Charges: false, p1Middle: false });
    run(s, 2);
    const b = s.boss();
    s.inst().controller(b)!.onDeath!(b, s.ctx());
    const rows = run(s, 8);
    const tin = at(rows, SEQ.teleportIn)[0]!;
    expect(tin.view.orientation).toBe(1024);
    expect(tin.view.instantTurn).toBe(true);
  });
});

describe('Ocellus P4 facing (ocellus.md 4.8)', () => {
  const p4 = () => start({ phase: 'Phase 4', quadrant: 'SW', p4Void: false, p4Rifts: false, p4Wind: false });

  it('arrives facing the room centre at once', () => {
    const s = p4();
    const v = s.bossView();
    expect(v.facing).toBeNull();
    expect(v.instantTurn).toBe(true);
    expect(v.orientation).toBe(faceToward(CORNER.SW, SIZE, CROSS_CENTRE, 1));
  });

  it('faces the player from deflect in to deflect out only, then holds the angle to the next deflect', () => {
    const s = p4();
    const x0 = s.inst().phase4!.view().x0;
    const rows = run(s, x0 + 125);
    for (const r of rows) {
      const o = r.tick < x0 ? -1 : (r.tick - x0) % 60;
      expect([r.tick, r.view.facing]).toEqual([r.tick, o >= 0 && o < 21 ? 'p0' : null]);
    }
    for (const k of [0, 1]) {
      const out = rows.find((r) => r.tick === x0 + 60 * k + 21)!;
      for (const r of rows.filter((x) => x.tick > out.tick && x.tick < out.tick + 39)) expect(r.view.orientation).toBe(out.view.orientation);
    }
  });
});
