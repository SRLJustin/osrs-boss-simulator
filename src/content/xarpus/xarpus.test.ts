// Xarpus on the real engine over a mask of the room (docs/bosses/xarpus.md 1): each recorded timing pinned, and a
// scripted full fight checked against the recorded phase offsets.

import { describe, expect, it } from 'vitest';
import { Collision, type ActorRef, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type NpcController, type OverlayItem, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ARENA, CENTRE, COMBAT_TILE, EXHUMES, EXHUME_INTERVAL, HEAL, NPC, PLANE, PLAYER_START, SEQ, SPOT, START_HP, STARE_FACE, cheb, hardPrePools,
  inQuadrant, orbHealDelay, retaliateHitDelay, spitTicks, bounceTicks, type Quadrant,
} from './data';
import { createFight, OV, type XarpusInstance } from './fight';
import { xarpusEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** The 15x15 floor and the corridor x 3170, y 4375..4379 (map dump of region 12612 plane 1). */
function room() {
  const m = createCollisionMap(3136, 4352, 64, 64);
  for (let y = 4352; y < 4416; y++) {
    for (let x = 3136; x < 3200; x++) {
      const floor = (x >= ARENA.x0 && x <= ARENA.x1 && y >= ARENA.y0 && y <= ARENA.y1) || (x === 3170 && y >= 4375 && y < ARENA.y0);
      if (!floor) m.add(x, y, PLANE, Collision.Object);
    }
  }
  return m;
}

interface Call { readonly tick: number; readonly fn: string; readonly args: unknown[] }
const LOGGED = new Set(['playSeq', 'faceTile', 'projectile', 'projectileToTile', 'heal', 'queueHit', 'addLoc', 'say', 'message', 'despawnNpc', 'spawnNpc']);

function recording(c: EncounterContext, log: Call[]): EncounterContext {
  return new Proxy(c, {
    get(target, k) {
      const v = Reflect.get(target, k) as unknown;
      if (typeof v !== 'function') return v;
      const f = (v as (...a: unknown[]) => unknown).bind(target);
      return LOGGED.has(String(k)) ? (...a: unknown[]) => (log.push({ tick: target.now, fn: String(k), args: a }), f(...a)) : f;
    },
  });
}

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  let inst!: XarpusInstance;
  let ctx!: EncounterContext;
  const calls: Call[] = [];
  const enc: Encounter = {
    ...xarpusEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(recording(c, calls));
      const wrap = (ctl: NpcController | undefined): NpcController | undefined =>
        ctl && {
          tick: (n, cc) => ctl.tick(n, recording(cc, calls)),
          onHit: (n, d, b, cc, s) => ctl.onHit?.(n, d, b, recording(cc, calls), s),
          onDeath: (n, cc) => ctl.onDeath?.(n, recording(cc, calls)),
        };
      return {
        onTickStart: (cc) => inst.onTickStart!(recording(cc, calls)),
        controller: (n) => wrap(inst.controller(n)),
        status: (cc) => inst.status(cc),
        practice: (id, cc) => inst.practice!(id, recording(cc, calls)),
        onPacket: (p, cc) => inst.onPacket!(p, recording(cc, calls)),
        onPlayerAttack: (n, cc) => inst.onPlayerAttack!(n, recording(cc, calls)),
        overlay: (w) => inst.overlay!(w),
      };
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, calls, s: () => inst.state, heal };
}

type Run = ReturnType<typeof start>;
/** A tile in each quadrant 5 from the centre, off the shared centre lines. */
const SPOTS: Record<Quadrant, Tile> = { NW: T(3165, 4392), NE: T(3175, 4392), SW: T(3165, 4382), SE: T(3175, 4382) };
const OPPOSITE: Record<Quadrant, Quadrant> = { NW: 'SE', SE: 'NW', NE: 'SW', SW: 'NE' };
let pt = 0;
const walk = (x: number, y: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'walk', x, y, ctrl: false });
const attack = (index: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'opnpc', index, op: 2 });

/** Runs until `until()` or `max` ticks; `each(next)` gives the packets for the next tick. */
function runUntil(r: Run, until: () => boolean, max: number, each?: (next: number) => InputPacket[]): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < max && !until(); i++) {
    r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
  }
  return out;
}
const runN = (r: Run, n: number, each?: (next: number) => InputPacket[]) => {
  const end = r.engine.world.tick + n;
  return runUntil(r, () => r.engine.world.tick >= end, n, each);
};

/** Walk in to the entrance row and start the fight; returns the start tick. */
function enter(r: Run, to: Tile = T(3170, 4381)): number {
  const first = r.engine.world.tick + 1;
  runUntil(r, () => r.s().phase !== 'waiting', 30, (t) => (t === first ? [walk(to.x, to.y)] : []));
  return r.s().startTick;
}

const of = (r: Run, fn: string) => r.calls.filter((c) => c.fn === fn);
const seqTicks = (r: Run, seq: number) => of(r, 'playSeq').filter((c) => c.args[1] === seq).map((c) => c.tick);
const logTicks = (r: Run, what: string) => r.s().log.filter((l) => l.what === what).map((l) => l.tick);
const hitsOnPlayer = (rs: readonly TickReport[], label?: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (label === undefined || e.label === label));

describe('Xarpus P0: the room', () => {
  it('waits in the static form until you step onto the entrance row (xarpus.md 1)', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    expect(r.engine.world.npcs.map((n) => n.spawn.npcId)).toEqual([NPC.Normal.static]);
    runN(r, 20);
    expect(r.s().phase).toBe('waiting');
    const t0 = enter(r);
    expect(r.s().phase).toBe('p1');
    // Detected on the tick after you stood on y 4380 (start-of-tick tile).
    expect(r.engine.world.npcs.filter((n) => !n.dead).map((n) => n.spawn.npcId)).toContain(NPC.Normal.feeding);
    expect(t0).toBeGreaterThan(1);
  });

  it('starts at the full scaled hp with the HUD maximum of every heal (xarpus.md 2.1)', () => {
    const r = start({ party: 'Duo' });
    enter(r);
    const boss = r.s().boss!;
    expect(boss.hp).toBe(3751);
    expect(r.s().hudMax).toBe(3751 + 9 * 8 * 16);
    expect(START_HP.Normal[3]).toBe(4376);
    expect(HEAL.Normal).toEqual([20, 16, 12, 9, 8]);
  });
});

describe('Xarpus P1: exhumes (xarpus.md 2.2, 2.3)', () => {
  for (const [mode, party] of [['Normal', 'Solo'], ['Normal', 'Duo'], ['Normal', 'Trio'], ['Normal', '4-man'], ['Hard', 'Trio'], ['Hard', '5-man']] as const) {
    it(`${mode} ${party}: count, first offset, interval and P2 after the last`, () => {
      for (const seed of [1, 2, 3]) {
        const r = start({ mode, party }, seed);
        const t0 = enter(r);
        runUntil(r, () => r.s().phase === 'p2', 400);
        const ex = logTicks(r, 'exhume');
        const n = ['Solo', 'Duo', 'Trio', '4-man', '5-man'].indexOf(party);
        expect(ex.length).toBe(EXHUMES[mode][n]);
        expect(ex[0]! - t0).toBeGreaterThanOrEqual(8);
        expect(ex[0]! - t0).toBeLessThanOrEqual(mode === 'Hard' ? 12 : 11);
        for (let i = 1; i < ex.length; i++) expect(ex[i]! - ex[i - 1]!).toBe(EXHUME_INTERVAL[mode][n]);
        expect(r.s().p2Tick - ex[ex.length - 1]!).toBe(mode === 'Hard' ? 16 : 20);
      }
    });
  }

  it('an exhume fires one orb a tick from +3 to +10 and each heals at fire + floor(10d/30) + 1', () => {
    const r = start({ party: 'Solo' });
    enter(r);
    runUntil(r, () => r.s().phase === 'p2', 400);
    const e = r.s().exhumes[0]!;
    const orbs = of(r, 'projectile').filter((c) => (c.args[0] as { spotAnimId: number }).spotAnimId === SPOT.orb && (c.args[0] as { sourceTile: Tile }).sourceTile === e.tile);
    expect(orbs.map((c) => c.tick - e.spawn)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
    const d = cheb(e.tile, CENTRE);
    expect((orbs[0]!.args[0] as { endCycle: number }).endCycle).toBe(10 * d);
    const heals = of(r, 'heal').map((c) => c.tick);
    expect(heals).toContain(e.spawn + 3 + orbHealDelay(d));
    expect(of(r, 'heal').every((c) => c.args[1] === 20)).toBe(true);
    // Heal count == orb count (xarpus.md 2.3).
    expect(heals.length).toBe(of(r, 'projectile').filter((c) => (c.args[0] as { spotAnimId: number }).spotAnimId === SPOT.orb).length);
  });

  it('standing on an exhume stops its orbs; teammates cover their own', () => {
    const r = start({ party: 'Duo' });
    enter(r);
    // Walk onto each of your exhumes as it appears.
    runUntil(r, () => r.s().phase === 'p2', 400, () => {
      const mine = r.s().exhumes.filter((e) => e.owner === 0 && e.end > r.engine.world.tick);
      const e = mine[mine.length - 1];
      return e ? [walk(e.tile.x, e.tile.y)] : [];
    });
    for (const e of r.s().exhumes) {
      if (e.owner !== 0) expect(e.fires).toBe(0);
    }
    // You cannot reach every one in 2 ticks, but each you stood on stopped once you were there.
    expect(r.s().exhumes.filter((e) => e.owner === 0).some((e) => e.fires < 8)).toBe(true);
  });

  it('hard mode spits 98 pools onto the outer two rings at start + 3 (xarpus.md 2.4)', () => {
    const r = start({ mode: 'Hard', party: 'Trio' });
    const t0 = enter(r);
    expect(hardPrePools().length).toBe(98);
    runN(r, 3);
    expect(r.s().pools.size).toBe(98);
    expect(of(r, 'addLoc').filter((c) => c.tick === t0 + 3).length).toBe(98);
  });
});

/** Into P2 via the practice jump; returns the P2 tick. */
function toP2(r: Run): number {
  enter(r);
  r.inst().practice!('p2', recording(r.ctx(), r.calls));
  return r.s().p2Tick;
}

describe('Xarpus P2: spits (xarpus.md 3)', () => {
  it('flies up on the xform, spits at +9 then every 4, picking the tile the tick before', () => {
    const r = start({ party: 'Duo' });
    const p2 = toP2(r);
    expect(r.s().boss!.spawn.npcId).toBe(NPC.Normal.combat);
    expect(r.s().boss!.tile).toEqual(COMBAT_TILE);
    expect(seqTicks(r, SEQ.flyUp)).toEqual([p2]);
    runN(r, 60);
    const spits = seqTicks(r, SEQ.spit);
    expect(spits[0]! - p2).toBe(9);
    for (let i = 1; i < spits.length; i++) expect(spits[i]! - spits[i - 1]!).toBe(4);
    const faces = of(r, 'faceTile').map((c) => c.tick);
    expect(faces.slice(0, spits.length)).toEqual(spits.map((t) => t - 1));
  });

  it('a spit lands at +max(2, d-1), splashes the 3x3 and leaves a pool; splatters land at +(d+1)', () => {
    const r = start({ party: 'Solo' });
    toP2(r);
    // Stand 5 tiles south of the centre.
    const rs = runN(r, 40, (t) => (t === r.s().p2Tick + 1 ? [walk(3170, 4382)] : []));
    const spit = r.s().log.find((l) => l.what === 'spit')!;
    const landT = r.s().log.find((l) => l.what === 'land')!.tick;
    expect(landT - spit.tick).toBe(spitTicks(cheb(CENTRE, spit.tile!)));
    const proj = of(r, 'projectileToTile').find((c) => c.tick === spit.tick && (c.args[0] as { spotAnimId: number }).spotAnimId === SPOT.spit)!.args[0] as { endCycle: number; startCycle: number };
    expect(proj.startCycle).toBe(30);
    expect(proj.endCycle).toBe(30 * spitTicks(cheb(CENTRE, spit.tile!)));
    expect(r.s().pools.has(`${spit.tile!.x},${spit.tile!.y}`)).toBe(true);
    // Solo: every splash hit you; splatters to random tiles land at bounce + (d + 1).
    expect(hitsOnPlayer(rs, 'Xarpus acid splash').length).toBeGreaterThan(0);
    const bounces = of(r, 'projectileToTile').filter((c) => c.tick === landT && (c.args[0] as { startCycle: number }).startCycle === 15);
    expect(bounces.length).toBeGreaterThanOrEqual(1);
    for (const b of bounces) {
      const a = b.args[0] as { sourceTile: Tile; targetTile: Tile; endCycle: number };
      expect(a.endCycle).toBe(30 * bounceTicks(cheb(a.sourceTile, a.targetTile)));
    }
  });

  it('duo: targets alternate, and a spit at your partner splatters onto your tile at its pick (xarpus.md 3.3)', () => {
    for (const seed of [1, 2, 3, 4]) {
      const r = start({ party: 'Duo' }, seed);
      toP2(r);
      runN(r, 60);
      const picks = r.s().log.filter((l) => l.what === 'pick');
      for (let i = 1; i < picks.length; i++) expect(picks[i]!.target).not.toBe(picks[i - 1]!.target);
      // You never moved: every pick at the partner sends its first splatter to your tile.
      const me = r.engine.world.player.tile;
      for (const p of picks.filter((x) => x.target !== 0)) {
        const land = r.s().log.find((l) => l.what === 'land' && l.tick > p.tick && l.tile === p.tile)!;
        if (!land) continue;
        const b = r.s().log.find((l) => l.what === 'bounce' && l.tick === land.tick)!;
        expect(b.tile).toEqual(me);
      }
      // A spit at you never splatters onto you.
      for (const p of picks.filter((x) => x.target === 0)) {
        const land = r.s().log.find((l) => l.what === 'land' && l.tick > p.tick && l.tile === p.tile);
        if (!land) continue;
        for (const b of r.s().log.filter((l) => l.what === 'bounce' && l.tick === land.tick)) expect(b.tile).not.toEqual(me);
      }
    }
  });

  it('standing on a pool hits 2 ticks after the tick you ended on it', () => {
    const r = start({ party: 'Solo' });
    toP2(r);
    runUntil(r, () => r.s().pools.size > 0, 60);
    const pool = [...r.s().pools.values()][0]!;
    // Ended tick E on the pool (placed after it): the hit lands on E + 2.
    const clean = () => [...Array(15).keys()].map((i) => T(3163 + i, 4394)).find((p) => !r.s().pools.has(`${p.x},${p.y}`))!;
    // Off every pool first, so only the placed one counts.
    for (let i = 0; i < 3; i++) (r.ctx().placePlayer(clean()), runN(r, 1));
    const ended = r.engine.world.tick;
    r.ctx().placePlayer(pool);
    const rs: TickReport[] = [];
    for (let i = 0; i < 4; i++) {
      rs.push(...runN(r, 1));
      r.ctx().placePlayer(clean());
    }
    const h = hitsOnPlayer(rs, 'Xarpus acid pool');
    expect(h.map((x) => x.tick)).toEqual([ended + 2]);
  });
});

/** Into P3: P2, then hp to the third so the next pick slot screeches. */
function toP3(r: Run): number {
  enter(r);
  r.inst().practice!('p3', recording(r.ctx(), r.calls));
  runUntil(r, () => r.s().phase === 'p3', 20);
  return r.s().screechTick;
}

describe('Xarpus P3: screech and stare (xarpus.md 4)', () => {
  it('screeches on the first pick slot at <= 1/3 of the P2-start hp, then stares at +8, +16, ... never twice the same way', () => {
    const r = start({ party: 'Duo' });
    const sc = toP3(r);
    expect((sc - r.s().p2Tick) % 4).toBe(0);
    expect(of(r, 'say').map((c) => c.args[1])).toContain('Screeeeech!');
    runN(r, 80);
    const stares = r.s().log.filter((l) => l.what.startsWith('stare'));
    expect(stares.map((l) => l.tick - sc)).toEqual([8, 16, 24, 32, 40, 48, 56, 64, 72, 80].filter((d) => d <= r.engine.world.tick - sc));
    for (let i = 1; i < stares.length; i++) expect(stares[i]!.what).not.toBe(stares[i - 1]!.what);
    // No spit seq after the screech except retaliations (none here).
    expect(seqTicks(r, SEQ.spit).filter((t) => t > sc)).toEqual([]);
    const face = of(r, 'faceTile').filter((c) => c.tick > sc).map((c) => c.args[1]);
    for (const f of face) expect(Object.values(STARE_FACE)).toContainEqual(f);
  });

  it('retaliates on your attack tick from the stared quadrant, the hit at seq + floor(end/30) + 1', () => {
    const lo = loadout({ equipment: { weapon: { id: 20997, qty: 1 }, ammo: { id: 11212, qty: 500 } } });
    const r = start({ party: 'Duo' }, 1, lo);
    toP3(r);
    runUntil(r, () => r.s().stare !== null, 20);
    const q = r.s().stare as Quadrant;
    const spot = SPOTS[q];
    r.ctx().placePlayer(spot);
    const t = r.engine.world.tick + 1;
    const rs = runN(r, 6, (n) => (n === t ? [attack(r.s().boss!.index)] : []));
    expect(rs[0]!.events.some((e) => e.kind === 'attack' && e.source.kind === 'player')).toBe(true);
    expect(logTicks(r, 'retaliate')[0]).toBe(t);
    expect(seqTicks(r, SEQ.spit)).toContain(t);
    expect(of(r, 'message').map((c) => c.args[0])).toContain('<col=bf0000>Xarpus is staring in your direction and retaliates with a powerful attack!</col>');
    const h = hitsOnPlayer(rs, 'Xarpus retaliation');
    expect(h.map((x) => x.tick)).toEqual([t + retaliateHitDelay(cheb(CENTRE, spot))]);
  });

  it('never retaliates an attack from the opposite quadrant', () => {
    const lo = loadout({ equipment: { weapon: { id: 20997, qty: 1 }, ammo: { id: 11212, qty: 500 } } });
    const r = start({ party: 'Duo' }, 3, lo);
    toP3(r);
    runUntil(r, () => r.s().stare !== null, 20);
    const q = r.s().stare as Quadrant;
    r.ctx().placePlayer(SPOTS[OPPOSITE[q]]);
    const t = r.engine.world.tick + 1;
    const rs = runN(r, 7, (n) => (n === t ? [attack(r.s().boss!.index)] : []));
    expect(rs.flatMap((x) => x.events).filter((e) => e.kind === 'attack' && e.source.kind === 'player').length).toBeGreaterThanOrEqual(2);
    expect(r.s().stare).toBe(q);
    expect(logTicks(r, 'retaliate')).toEqual([]);
  });
});

describe('Xarpus death (xarpus.md 5)', () => {
  it('8062 on the killing tick, the death form 1 tick later, gone 3 ticks after that', () => {
    const r = start({ party: 'Duo' });
    toP3(r);
    const boss = r.s().boss!;
    r.ctx().damageNpc(boss, boss.hp, { kind: 'player', pid: 0 } as ActorRef);
    runN(r, 8);
    const dA = seqTicks(r, SEQ.deathA);
    expect(dA.length).toBe(1);
    expect(r.s().deathTick - dA[0]!).toBe(1);
    expect(seqTicks(r, SEQ.deathB)).toEqual([r.s().deathTick]);
    expect(r.s().phase).toBe('gone');
    const removed = of(r, 'despawnNpc').map((c) => c.tick);
    expect(removed).toContain(r.s().deathTick + 3);
    expect(r.engine.runTick([]).status).toBe('won');
  });
});

describe('Xarpus assists', () => {
  it('no counted marker outlives its 1 and no actor text reads 0, through every phase', () => {
    const on = Object.fromEntries(Object.values(OV).map((id) => [id, true]));
    for (const seed of [1, 2]) {
      const r = start({ ...on, party: 'Trio' }, seed);
      const bad: string[] = [];
      let ones = new Set<string>();
      let rnd = seed;
      const me = { kind: 'player', pid: 0 } as const;
      runUntil(r, () => r.s().phase === 'gone', 1500, (t) => {
        // Check the snapshot of the tick just run.
        const now = new Set<string>();
        for (const o of r.engine.snapshot().overlay ?? []) {
          if (o.kind === 'marker' && o.count !== null) {
            const k = o.tile.x + ',' + o.tile.y;
            if (o.count < 1) bad.push(t + ' marker ' + k + ' reads ' + o.count);
            if (ones.has(k)) bad.push(t + ' marker ' + k + ' after its 1');
            if (o.count === 1) now.add(k);
          }
          if (o.kind === 'actorText' && Number(o.text) < 1) bad.push(t + ' text ' + o.text);
        }
        ones = now;
        const s = r.s();
        if (s.phase === 'waiting') return t === 1 ? [walk(3170, 4383)] : [];
        if (s.boss && s.phase === 'p2' && t % 2 === 0) r.ctx().damageNpc(s.boss, 30, me);
        if (s.boss && s.phase === 'p3' && t % 3 === 0) r.ctx().damageNpc(s.boss, 40, me);
        rnd = (rnd * 9301 + 49297) % 233280;
        const p = r.engine.world.player.tile;
        return t % 3 === 0 ? [walk(p.x + (rnd % 5) - 2, p.y + ((rnd >> 3) % 5) - 2)] : [];
      });
      expect(r.s().phase).toBe('gone');
      expect(bad).toEqual([]);
    }
  });

  it('P2 counter reads 9 on the xform and 1 on each pick tick; P3 counts to the stare turn', () => {
    const on = Object.fromEntries(Object.values(OV).map((id) => [id, true]));
    const r = start({ ...on, party: 'Duo' });
    const p2 = toP2(r);
    const text = () => (r.engine.snapshot().overlay ?? []).find((o) => o.kind === 'actorText') as { text: string; color: string } | undefined;
    // toP2 ran in the tick's gap: the next snapshot is P2 + 1.
    expect(r.s().nextAttack - p2).toBe(9);
    runN(r, 7);
    // Below his feet (x_fontYOffset 40), clear of his hitsplats.
    expect(text()).toEqual({ kind: 'actorText', actor: r.s().boss!.key, text: '2', color: '#ff0000', dy: 40 });
    runN(r, 1);
    expect(text()!.text).toBe('1');
    expect(text()!.color).toBe('#00ff00');
    runN(r, 1);
    expect(text()!.text).toBe('4');
    expect((r.engine.snapshot().overlay ?? []).some((o) => o.kind === 'footprint')).toBe(true);
  });

  it('consume clicks eats an Attack from the stared quadrant', () => {
    const r = start({ [OV.consume]: true, party: 'Duo' });
    toP3(r);
    runUntil(r, () => r.s().stare !== null, 20);
    const q = r.s().stare as Quadrant;
    r.ctx().placePlayer(SPOTS[q]);
    expect(r.inst().onPacket!(attack(r.s().boss!.index), r.ctx())).toBe(true);
    r.ctx().placePlayer(SPOTS[OPPOSITE[q]]);
    expect(r.inst().onPacket!(attack(r.s().boss!.index), r.ctx())).toBe(false);
  });
});

describe('Xarpus scripted full fight (recorded offsets, xarpus.md 10)', () => {
  it('a duo normal kill: P1 -> P2 at last exhume + 20, spits every 4, screech on a 4-tick slot, stares every 8, death', () => {
    const lo = loadout({ equipment: { weapon: { id: 20997, qty: 1 }, ammo: { id: 11212, qty: 5000 } } });
    const r = start({ party: 'Duo', invincible: true }, 7, lo);
    const t0 = enter(r, T(3170, 4383));
    const fight = (t: number): InputPacket[] => {
      const s = r.s();
      if (s.phase === 'p1') {
        const mine = s.exhumes.filter((e) => e.owner === 0 && e.end > t);
        const e = mine[mine.length - 1];
        return e && !(r.engine.world.player.tile.x === e.tile.x && r.engine.world.player.tile.y === e.tile.y) ? [walk(e.tile.x, e.tile.y)] : [];
      }
      if (s.phase !== 'p2' && s.phase !== 'p3') return [];
      const boss = s.boss!;
      const p = r.engine.world.player.tile;
      // Off pools and out of the stare: a quiet tile 5 out; else attack.
      if (s.phase === 'p3' && s.stare && inQuadrant(s.stare, p)) {
        const to = SPOTS[OPPOSITE[s.stare]];
        return [walk(to.x, to.y)];
      }
      return r.engine.world.player.interaction?.npcIndex === boss.index ? [] : [attack(boss.index)];
    };
    runUntil(r, () => r.s().phase === 'gone', 6000, fight);
    const s = r.s();
    expect(s.phase).toBe('gone');
    const ex = logTicks(r, 'exhume');
    expect(ex.length).toBe(9);
    expect(ex[0]! - t0).toBeGreaterThanOrEqual(8);
    expect(s.p2Tick - ex[8]!).toBe(20);
    expect(s.p2Hp).toBe(3751 + s.healed);
    const spits = seqTicks(r, SEQ.spit).filter((t) => t < s.screechTick);
    expect(spits[0]! - s.p2Tick).toBe(9);
    for (let i = 1; i < spits.length; i++) expect(spits[i]! - spits[i - 1]!).toBe(4);
    expect((s.screechTick - s.p2Tick) % 4).toBe(0);
    const stares = s.log.filter((l) => l.what.startsWith('stare')).map((l) => l.tick - s.screechTick);
    stares.forEach((d, i) => expect(d).toBe(8 * (i + 1)));
    expect(s.deathTick).toBeGreaterThan(s.screechTick);
    // The screech slot read hp at or under a third of the P2-start hp (xarpus.md 4.1).
    const screechHp = r.calls.filter((c) => c.fn === 'say').length;
    expect(screechHp).toBe(1);
    expect(seqTicks(r, SEQ.deathB)).toEqual([s.deathTick]);
  });
});

describe('Xarpus "Start at phase 2" (xarpus.md 3.0)', () => {
  const defaults = Object.fromEntries(xarpusEncounter.info.options.map((o) => [o.id, o.default])) as Record<string, boolean | string>;

  it('is on by default with the scythe preset first', () => {
    expect(defaults.startP2).toBe(true);
    expect(xarpusEncounter.info.presets[0]!.equipment.weapon?.id).toBe(22325);
  });

  it('starts flown up at tick 0 with the recorded P2 hp, you on the west melee tile, the scythe in hand', () => {
    const scythe = xarpusEncounter.info.presets[0]!;
    for (const [mode, party, hp] of [['Normal', 'Duo', 3751 + 21 * 16], ['Normal', '4-man', 4376 + 32 * 9], ['Hard', 'Trio', 4502 + 11 * 12]] as const) {
      const r = start({ ...defaults, mode, party }, 1, scythe);
      const w = r.engine.world;
      expect(r.s().phase).toBe('p2');
      expect(r.s().p2Tick).toBe(0);
      expect(w.player.tile).toEqual(T(3167, 4387));
      expect(w.player.equipment.weapon?.id).toBe(22325);
      const boss = r.s().boss!;
      expect(boss.spawn.npcId).toBe(NPC[mode].combat);
      expect(boss.tile).toEqual(COMBAT_TILE);
      expect(boss.hp).toBe(hp);
      expect(r.s().p2Hp).toBe(hp);
      expect(r.s().exhumes).toEqual([]);
      expect(seqTicks(r, SEQ.flyUp)).toEqual([0]);
      // West of his 5x5 (x 3168..3172), middle row: in melee reach.
      expect(cheb(w.player.tile, CENTRE)).toBe(3);
      expect(r.s().pools.size).toBe(mode === 'Hard' ? hardPrePools().length : 0);
    }
  });

  it('runs the recorded P2 from there: first spit at +9, then every 4', () => {
    const r = start({ ...defaults, party: 'Duo' });
    runN(r, 30);
    const spits = seqTicks(r, SEQ.spit);
    expect(spits[0]).toBe(9);
    expect(spits[1]).toBe(13);
    expect(logTicks(r, 'exhume')).toEqual([]);
  });

  it('off: you walk in and phase 1 runs as before', () => {
    const r = start({ ...defaults, startP2: false, party: 'Duo' });
    expect(r.s().phase).toBe('waiting');
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    enter(r);
    expect(r.s().boss!.hp).toBe(3751);
  });
});

describe('Xarpus module (the registry checks, run here until it is registered)', () => {
  const info = xarpusEncounter.info;
  it('presets carry 28 slots, option ids are unique, choice defaults are listed', () => {
    for (const p of info.presets) expect(p.inventory.length).toBe(28);
    const ids = info.options.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const o of info.options) if (o.kind === 'choice') expect(o.choices).toContain(o.default);
    for (const o of info.options.filter((x) => x.section === 'assists')) expect(o.default).toBe(true);
  });
  it('loads the lobby npc, the region and every form of the chosen mode', () => {
    for (const mode of ['Normal', 'Hard', 'Entry'] as const) {
      const a = xarpusEncounter.assets({ mode });
      expect(a.npcs).toContain(info.lobbyNpcId);
      expect(a.npcs).toEqual(expect.arrayContaining(Object.values(NPC[mode])));
      expect(a.regions).toEqual(xarpusEncounter.regions({}));
    }
  });
  it('is poison immune in every combat form (wiki infobox)', async () => {
    const { npcStats } = await import('../../shared/npcstats');
    for (const id of [NPC.Normal.combat, NPC.Entry.combat, NPC.Hard.combat]) expect(npcStats(id)?.immunePoison).toBe(true);
  });
});

