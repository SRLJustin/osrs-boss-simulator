// Sotetseg on the real engine over a mask of the arena and the Shadow Realm (docs/bosses/sotetseg.md 1): each
// recorded timing pinned, the prayer rule, the mazes, a kill and a death.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type NpcController, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  AFTER_BIG, ARENA_START, ATTACK_EVERY, BIG, BIG_MAX, BOUNCE_AFTER, CENTRE, CREEPER_HIT, DEFENCE_FLOOR, DISABLE_TICKS, DRAIN, FIRST_ATTACK, HP,
  IMPACT_HEIGHT, LOC, MATE_TILES, MATE_WALK, MAX, MAZE, MESSAGES, NPC, ORB, ORBS_PER_BIG, PORTAL, REALM_PLANE, REALM_RETURN, REALM_START, SEQ, SOUND,
  SPOT, VORTEX_ROW, bounceEnd, cheb, creeperSw, hitDelay, inMelee, makePath, offPathDamage, partOfRow, rowOf, toRealm, type Mode,
} from './data';
import { createFight, WAKE, type SotetsegInstance } from './fight';
import { sotetsegEncounter } from '.';

const T = (x: number, y: number, plane = 0): Tile => ({ x, y, plane });

/** Arena floor x 3273..3286, y 4308..4330 on plane 0; realm floor x 3354..3367, y 4309..4330 on plane 3 (map dump). */
function room() {
  const m = createCollisionMap(3264, 4288, 128, 64);
  for (let y = 4288; y < 4352; y++) {
    for (let x = 3264; x < 3392; x++) {
      if (!(x >= 3273 && x <= 3286 && y >= 4307 && y <= 4330)) m.add(x, y, 0, Collision.Object);
      if (!(x >= 3354 && x <= 3367 && y >= 4309 && y <= 4330)) m.add(x, y, 3, Collision.Object);
    }
  }
  return m;
}

interface Call { readonly tick: number; readonly fn: string; readonly args: unknown[] }
const LOGGED = new Set(['playSeq', 'projectile', 'projectileToTile', 'queueHit', 'queueHitIf', 'addLoc', 'message', 'spawnNpc', 'despawnNpc',
  'spotAnim', 'mapAnim', 'soundAt', 'sound', 'placePlayer', 'disablePrayer']);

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
  let inst!: SotetsegInstance;
  let ctx!: EncounterContext;
  const calls: Call[] = [];
  const enc: Encounter = {
    ...sotetsegEncounter,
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
        afterPlayer: (cc) => inst.afterPlayer!(recording(cc, calls)),
      };
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, calls, s: () => inst.state, heal };
}

type Run = ReturnType<typeof start>;
let pt = 0;
const walk = (x: number, y: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'walk', x, y, ctrl: false });
const attack = (index: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'opnpc', index, op: 2 });

function runUntil(r: Run, until: () => boolean, max: number, each?: (next: number) => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < max && !until(); i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
  }
  return out;
}
const runN = (r: Run, n: number, each?: (next: number) => InputPacket[]) => {
  const end = r.engine.world.tick + n;
  return runUntil(r, () => r.engine.world.tick >= end, n, each);
};
const of = (r: Run, fn: string) => r.calls.filter((c) => c.fn === fn);
const seqTicks = (r: Run, seq: number) => of(r, 'playSeq').filter((c) => c.args[1] === seq).map((c) => c.tick);
const logOf = (r: Run, what: string) => r.s().log.filter((l) => l.what === what);
const hits = (rs: readonly TickReport[], label?: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (label === undefined || e.label === label));
const projOf = (r: Run, spot: number) => [...of(r, 'projectile'), ...of(r, 'projectileToTile')].filter((c) => (c.args[0] as { spotAnimId: number }).spotAnimId === spot);
type Spec = { prayerTick: number; applyTick: number; label: string; style: string; maxHit: number; minHit?: number };
const queued = (r: Run, label: string) => [...of(r, 'queueHit'), ...of(r, 'queueHitIf')].filter((c) => (c.args[0] as Spec).label === label);

describe('Sotetseg: attacks (sotetseg.md 3)', () => {
  it('wakes, first attack +6, then every 5; ten orbs then a big ball, the next attack 10 later', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    runN(r, 120);
    const wake = logOf(r, 'wake')[0]!.tick;
    expect(wake).toBe(WAKE);
    const attacks = r.s().log.filter((l) => l.what === 'orb' || l.what === 'melee' || l.what === 'big').map((l) => [l.tick, l.what] as const);
    expect(attacks[0]![0] - wake).toBe(FIRST_ATTACK);
    expect(attacks.slice(0, ORBS_PER_BIG).every(([, w]) => w === 'orb')).toBe(true);
    for (let i = 1; i <= ORBS_PER_BIG; i++) expect(attacks[i]![0] - attacks[i - 1]![0]).toBe(ATTACK_EVERY);
    expect(attacks[ORBS_PER_BIG]![1]).toBe('big');
    expect(attacks[ORBS_PER_BIG + 1]![0] - attacks[ORBS_PER_BIG]![0]).toBe(AFTER_BIG);
    expect(attacks[ORBS_PER_BIG + 1]![1]).toBe('orb');
  });

  it('his orb: 1606 from the centre, end 203, a magic hit 7 ticks later; solo: no bounce', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    runN(r, WAKE + FIRST_ATTACK + 10);
    const o = projOf(r, SPOT.magic)[0]!;
    const p = o.args[0] as { sourceTile: Tile; endCycle: number; startCycle: number };
    expect(p.sourceTile).toEqual(CENTRE);
    expect([p.startCycle, p.endCycle]).toEqual([ORB.start, ORB.end]);
    const h = queued(r, 'Sotetseg magic orb')[0]!;
    expect((h.args[0] as Spec).applyTick - h.tick).toBe(7);
    expect((h.args[0] as Spec).style).toBe('magic');
    expect(projOf(r, SPOT.ranged)).toHaveLength(0);
    expect(of(r, 'soundAt').some((c) => c.args[1] === SOUND.orb)).toBe(true);
    const imp = of(r, 'spotAnim').find((c) => c.args[1] === SPOT.impact)!;
    expect([imp.tick, imp.args[2], imp.args[3]]).toEqual([h.tick, IMPACT_HEIGHT.orb, ORB.end]);
  });

  it('an unprayed orb turns off protection prayers the tick before its splat, through +3, with the message; a prayed one is blocked silently', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    const rs = runN(r, WAKE + FIRST_ATTACK + 8);
    const h = hits(rs, 'Sotetseg magic orb')[0]!;
    expect(h).toBeDefined();
    const q = queued(r, 'Sotetseg magic orb')[0]!.args[0] as Spec;
    expect(q.applyTick - q.prayerTick).toBe(1);
    const msg = of(r, 'message').find((c) => c.args[0] === MESSAGES.injured)!;
    expect(msg.tick).toBe(h.tick - 1);
    const d = of(r, 'disablePrayer');
    expect(d.map((c) => c.args[0]).sort()).toEqual(['protect_from_magic', 'protect_from_melee', 'protect_from_missiles']);
    expect(d[0]!.args[1]).toBe(h.tick - 1 + DISABLE_TICKS);

    const lo = loadout({ quickPrayers: ['protect_from_magic'] });
    const p = start({ party: 'Solo', teamDamage: false, quickPrayersOn: true }, 1, lo);
    const ps = runN(p, WAKE + FIRST_ATTACK + 8);
    expect(hits(ps, 'Sotetseg magic orb')[0]!.damage).toBe(0);
    expect(of(p, 'message').some((c) => c.args[0] === MESSAGES.injured)).toBe(false);
  });

  it('duo: an orb at your teammate splits on their tile 6 ticks later; one half flies to you', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = start({ party: 'Duo', teamDamage: false }, seed);
      runN(r, 90);
      const atMate = logOf(r, 'orb').find((l) => l.target === 1);
      if (!atMate) continue;
      const b = r.s().log.find((l) => l.what.startsWith('bounce') && l.tick === atMate.tick + BOUNCE_AFTER)!;
      expect(b.tile).toEqual(MATE_TILES[0]);
      expect(b.target).toBe(0);
      const kind = b.what === 'bounce magic' ? 'magic' : 'ranged';
      const h = queued(r, kind === 'magic' ? 'Sotetseg magic orb' : 'Sotetseg ranged orb').find((c) => c.tick === b.tick)!;
      const end = bounceEnd(kind, cheb(MATE_TILES[0]!, r.engine.world.player.tile));
      expect((h.args[0] as Spec).applyTick - b.tick).toBe(hitDelay(end));
      return;
    }
    throw new Error('no orb at the teammate in 6 seeds');
  });

  it('bounce flights: magic 30 x max(3, d) + 36, ranged 216; hit at ceil(end / 30)', () => {
    expect([1, 3, 4, 5, 6, 7].map((d) => bounceEnd('magic', d))).toEqual([126, 126, 156, 186, 216, 246]);
    expect(bounceEnd('ranged', 2)).toBe(216);
    expect([203, 216, 156, 480].map(hitDelay)).toEqual([7, 8, 6, 16]);
  });

  it('melee on a side tile: 8138 and a crush hit one tick later, 22 through Protect from Melee, never turning prayers off', () => {
    const r = start({ party: 'Solo', teamDamage: false }, 3);
    const tile = T(3279, 4325);
    expect(inMelee(tile)).toBe(true);
    r.ctx().placePlayer(tile);
    const rs = runN(r, 60);
    const m = logOf(r, 'melee');
    expect(m.length).toBeGreaterThan(0);
    expect(seqTicks(r, SEQ.melee)).toContain(m[0]!.tick);
    const h = queued(r, 'Sotetseg melee')[0]!;
    const spec = h.args[0] as Spec & { prayed?: { maxHit: number }; meleeType?: string };
    expect(spec.applyTick - h.tick).toBe(1);
    expect([spec.maxHit, spec.prayed?.maxHit, spec.meleeType]).toEqual([45, 22, 'crush']);
    expect(hits(rs, 'Sotetseg melee').some((x) => x.damage > 0)).toBe(true);
    // Only orbs carry the prayer-disable check.
    expect(of(r, 'queueHitIf').some((c) => (c.args[0] as Spec).label === 'Sotetseg melee')).toBe(false);
  });

  it('the big ball lands 16 ticks later, split among the players in its 3x3', () => {
    const r = start({ party: 'Duo', teamDamage: false }, 2);
    // Stand on the teammate's west neighbour so both of you share either target's ball.
    const mate = MATE_TILES[0]!;
    runN(r, 1, () => [walk(mate.x - 1, mate.y)]);
    r.inst().practice!('big', recording(r.ctx(), r.calls));
    runN(r, 40);
    const b = logOf(r, 'big')[0]!;
    const land = logOf(r, 'bigHit')[0]!;
    expect(land.tick - b.tick).toBe(hitDelay(BIG.end));
    expect(land.target).toBe(2);
    const q = queued(r, 'Sotetseg big ball')[0]!.args[0] as Spec;
    expect(q.maxHit).toBeLessThanOrEqual(Math.floor(BIG_MAX.Normal[1]! / 2));
    expect(of(r, 'spotAnim').some((c) => c.args[1] === SPOT.bigImpact)).toBe(true);
  });

  it('hard mode throws two big balls at once', () => {
    const r = start({ party: 'Trio', mode: 'Hard', teamDamage: false });
    r.inst().practice!('big', recording(r.ctx(), r.calls));
    runN(r, 20);
    const bigs = logOf(r, 'big');
    expect(bigs).toHaveLength(2);
    expect(bigs[0]!.tick).toBe(bigs[1]!.tick);
    expect(bigs[0]!.target).not.toBe(bigs[1]!.target);
  });
});

describe('Sotetseg: mazes (sotetseg.md 5)', () => {
  it('paths: one tile on each odd row, a run on the rows between, 15 rows, every step adjacent', () => {
    let seed = 7;
    const rand = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % (n + 1);
    for (let k = 0; k < 20; k++) {
      const p = makePath(rand);
      expect(p[0]!.y).toBe(MAZE.y0);
      expect(p[p.length - 1]!.y).toBe(MAZE.y1);
      for (let i = 1; i < p.length; i++) expect(Math.abs(p[i]!.x - p[i - 1]!.x) + Math.abs(p[i]!.y - p[i - 1]!.y)).toBe(1);
      for (let y = MAZE.y0; y <= MAZE.y1; y += 2) expect(p.filter((t) => t.y === y)).toHaveLength(1);
      expect(p.every((t) => t.x >= MAZE.x0 && t.x <= MAZE.x1)).toBe(true);
    }
  });

  it('at 2/3 hp: noncombat form and seq at once, moved into the realm 3 ticks later; the path glows there', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    runN(r, WAKE + 1);
    r.inst().practice!('maze1', recording(r.ctx(), r.calls));
    const m = r.s().mazeTick;
    expect(r.s().boss!.spawn.npcId).toBe(NPC.Normal.noncombat);
    expect(r.s().boss!.hp).toBe(Math.floor(HP.Normal[0]! * 2 / 3));
    expect(seqTicks(r, SEQ.ranged)).toContain(m);
    runN(r, 3);
    expect(r.engine.world.player.tile).toEqual(REALM_START);
    const glows = of(r, 'addLoc').filter((c) => c.tick === m + 3 && (c.args[0] as { id: number; tile: Tile }).id === LOC.glow).map((c) => (c.args[0] as { tile: Tile }).tile);
    expect(glows).toEqual(expect.arrayContaining(r.s().path.map(toRealm)));
    expect(glows).toHaveLength(r.s().path.length);
  });

  it('arena vortex: spawns on the path start, a tile a tick, catches only on its own tile that tick, back to the start next tick', () => {
    const r = start({ party: 'Duo', teamDamage: false, mazeRole: 'Arena' });
    runN(r, WAKE + 1);
    r.inst().practice!('maze1', recording(r.ctx(), r.calls));
    runN(r, 3);
    const path = r.s().path;
    // The first path tile on the fourth row (row index 3).
    const k = path.findIndex((p) => rowOf(p) === VORTEX_ROW);
    r.ctx().placePlayer(path[k]!);
    const placed = r.engine.world.tick;
    runUntil(r, () => r.s().creeper !== null, 40);
    const sp = of(r, 'spawnNpc').find((c) => (c.args[0] as { npcId: number }).npcId === NPC.Normal.creeper)!;
    expect(sp.tick).toBe(placed + 1);
    expect((sp.args[0] as { tile: Tile }).tile).toEqual(creeperSw(path[0]!));
    runUntil(r, () => logOf(r, 'vortex').length > 0, 40);
    const v = logOf(r, 'vortex')[0]!;
    // One path tile a tick from the tick after it appears: step k is your tile.
    expect(v.tick - sp.tick).toBe(k);
    expect(v.tile).toEqual(path[k]);
    const q = queued(r, 'Sotetseg vortex')[0]!.args[0] as Spec;
    expect([q.applyTick, q.minHit, q.maxHit]).toEqual([v.tick, CREEPER_HIT.min, CREEPER_HIT.max]);
    expect(of(r, 'soundAt').some((c) => c.tick === v.tick && c.args[1] === SOUND.zap)).toBe(true);
    expect(of(r, 'addLoc').some((c) => c.tick === v.tick && (c.args[0] as { id: number }).id === LOC.triggered)).toBe(false);
    runN(r, 1);
    expect(r.s().creeper!.tile).toEqual(creeperSw(path[0]!));
    runN(r, 1);
    expect(r.s().creeper!.tile).toEqual(creeperSw(path[1]!));
  });

  it('realm: a 1-3 drain every 7 ticks; the portal row sends you back next tick, combat 1 later, an attack 1 after', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    runN(r, WAKE + 1);
    r.inst().practice!('maze1', recording(r.ctx(), r.calls));
    const move = r.s().moveTick;
    const route = r.s().path.map(toRealm);
    let i = 0;
    const rs = runUntil(r, () => r.s().phase === 'combat', 200, () => {
      if (r.engine.world.tick < move + 1) return [];
      const me = r.engine.world.player.tile;
      if (me.plane !== REALM_PLANE) return [];
      while (i < route.length && me.x === route[i]!.x && me.y === route[i]!.y) i++;
      const to = i < route.length ? route[i]! : { x: route[route.length - 1]!.x, y: PORTAL.y };
      if (i >= route.length && to.x < PORTAL.x0) return [walk(PORTAL.x0, PORTAL.y)];
      if (i >= route.length && to.x > PORTAL.x1) return [walk(PORTAL.x1, PORTAL.y)];
      return [walk(to.x, to.y)];
    });
    const drains = of(r, 'spotAnim').filter((c) => c.args[1] === SPOT.drain).map((c) => c.tick);
    expect(drains[0]! - move).toBeGreaterThanOrEqual(0);
    expect(drains[0]! - move).toBeLessThan(DRAIN.every);
    expect(drains.every((t) => t % DRAIN.every === 0)).toBe(true);
    for (let k = 1; k < drains.length; k++) expect(drains[k]! - drains[k - 1]!).toBe(DRAIN.every);
    for (const h of hits(rs, 'Shadow Realm')) expect(h.damage).toBeGreaterThanOrEqual(1), expect(h.damage).toBeLessThanOrEqual(3);
    const exit = r.s().exitTick;
    expect(exit).toBeGreaterThan(move);
    const back = logOf(r, 'back')[0]!.tick;
    expect(back - exit).toBe(1);
    expect(of(r, 'placePlayer').find((c) => c.tick === back)!.args[0]).toEqual(REALM_RETURN);
    expect(logOf(r, 'combat')[0]!.tick - back).toBe(1);
    expect(r.s().boss!.spawn.npcId).toBe(NPC.Normal.combat);
    runN(r, 2);
    const next = r.s().log.find((l) => (l.what === 'orb' || l.what === 'melee' || l.what === 'big') && l.tick > back)!;
    expect(next.tick - logOf(r, 'combat')[0]!.tick).toBe(1);
  });

  it('arena: a wrong tile flares and zaps you for hp/15 + 15 a tick later; the glow walks the path from +7; over the tick after you step out', () => {
    const r = start({ party: 'Duo', teamDamage: false, mazeRole: 'Arena' });
    runN(r, WAKE + 1);
    r.inst().practice!('maze1', recording(r.ctx(), r.calls));
    runN(r, 3);
    const move = r.s().moveTick;
    expect(r.engine.world.player.tile).toEqual(ARENA_START);
    const path = r.s().path;
    const wrong = [T(MAZE.x0, MAZE.y0 + 1), T(MAZE.x1, MAZE.y0 + 1)].find((p) => !path.some((q) => q.x === p.x && q.y === p.y))!;
    r.ctx().placePlayer(wrong);
    runN(r, 2);
    const flare = logOf(r, 'wrongTile')[0]!;
    expect(flare.tile).toEqual(wrong);
    expect(of(r, 'addLoc').some((c) => c.tick === flare.tick && (c.args[0] as { id: number }).id === LOC.triggered)).toBe(true);
    const q = queued(r, 'Sotetseg maze').find((c) => c.tick === flare.tick)!.args[0] as Spec;
    expect(q.applyTick - flare.tick).toBe(1);
    expect(q.maxHit).toBe(offPathDamage(99));
    r.ctx().placePlayer(ARENA_START);
    runUntil(r, () => r.engine.world.tick >= move + MATE_WALK.start + 3, 40);
    const glow = of(r, 'addLoc').filter((c) => c.tick > move && (c.args[0] as { id: number }).id === LOC.glow);
    expect(glow[0]!.tick - move).toBe(MATE_WALK.start);
    expect(glow.slice(0, 3).map((c) => (c.args[0] as { tile: Tile }).tile)).toEqual(path.slice(0, 3));
    // You stay south of the maze: no vortex, and the maze waits for you after the glow is through.
    runUntil(r, () => r.engine.world.tick > r.s().mateDone + 3, 200);
    expect(r.s().creeper).toBeNull();
    expect(r.s().phase).toBe('maze');
    r.ctx().placePlayer(T(3279, MAZE.y1 + 2));
    const out = r.engine.world.tick;
    runN(r, 2);
    expect(logOf(r, 'combat')[0]!.tick).toBe(out + 1);
  });
});

/** Into the first maze with the given options; returns once you are moved. */
function intoMaze(options: Record<string, boolean | string>, seed = 1): Run {
  const r = start({ teamDamage: false, ...options }, seed);
  runN(r, WAKE + 1);
  r.inst().practice!('maze1', recording(r.ctx(), r.calls));
  runN(r, 3);
  return r;
}
const locsAt = (r: Run, tick: number, id: number) => of(r, 'addLoc').filter((c) => c.tick === tick && (c.args[0] as { id: number }).id === id).map((c) => (c.args[0] as { tile: Tile }).tile);

describe('Sotetseg: maze rules from the recordings (sotetseg.md 5)', () => {
  it('the vortex goes when you step back onto the first three rows and comes back when you return to the fourth', () => {
    const r = intoMaze({ party: 'Duo', mazeRole: 'Arena' });
    const path = r.s().path;
    const row3 = path.find((p) => rowOf(p) === VORTEX_ROW)!;
    const row2 = path.find((p) => rowOf(p) === VORTEX_ROW - 1)!;
    r.ctx().placePlayer(row3);
    runN(r, 2);
    expect(r.s().creeper).not.toBeNull();
    r.ctx().placePlayer(row2);
    runN(r, 1);
    expect(r.s().creeper).toBeNull();
    expect(logOf(r, 'vortexGone')).toHaveLength(1);
    r.ctx().placePlayer(row3);
    runN(r, 1);
    expect(r.s().creeper!.tile).toEqual(creeperSw(path[0]!));
  });

  it('a run passes its middle tile: a wrong middle tile flares too', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const r = intoMaze({ party: 'Duo', mazeRole: 'Arena' }, seed);
      const path = r.s().path;
      const on = (p: Tile) => path.some((q) => q.x === p.x && q.y === p.y);
      // Run two tiles along row 1 from its run's first tile, off the run's side: start on the path, middle wrong.
      const row1 = path.filter((p) => rowOf(p) === 1);
      if (row1.length < 2) continue;
      const a = row1[0]!;
      const dir = Math.sign(a.x - row1[1]!.x);
      const mid = T(a.x + dir, a.y);
      const end = T(a.x + 2 * dir, a.y);
      if (on(mid) || end.x < MAZE.x0 || end.x > MAZE.x1) continue;
      r.ctx().placePlayer(a);
      runN(r, 1);
      runN(r, 1, () => [{ ...walk(end.x, end.y), ctrl: !r.engine.world.player.running }]);
      expect(r.engine.world.player.tile).toEqual(end);
      runN(r, 1);
      const flared = logOf(r, 'wrongTile').map((l) => l.tile!);
      expect(flared).toContainEqual(mid);
      expect(flared).toContainEqual(end);
      return;
    }
    throw new Error('no run along row 1 with a wrong middle tile in 8 seeds');
  });

  it('solo realm: the vortex chases you there from the fourth row, and a wrong realm tile flares on you', () => {
    const r = intoMaze({ party: 'Solo' });
    const route = r.s().path.map(toRealm);
    const k = route.findIndex((p) => rowOf(p) === VORTEX_ROW);
    r.ctx().placePlayer(route[k]!);
    const placed = r.engine.world.tick;
    runN(r, 1);
    const sp = of(r, 'spawnNpc').find((c) => (c.args[0] as { npcId: number }).npcId === NPC.Normal.creeper)!;
    expect(sp.tick).toBe(placed + 1);
    expect((sp.args[0] as { tile: Tile }).tile).toEqual(creeperSw(route[0]!));
    expect(r.s().realmCreeper).not.toBeNull();
    const wrong = toRealm([T(MAZE.x0, MAZE.y1 - 1), T(MAZE.x1, MAZE.y1 - 1)].find((p) => !r.s().path.some((q) => q.x === p.x && q.y === p.y))!);
    r.ctx().placePlayer(wrong);
    runN(r, 1);
    expect(logOf(r, 'wrongTile').at(-1)!.tile).toEqual(wrong);
    expect(locsAt(r, r.engine.world.tick, LOC.triggered)).toEqual([wrong]);
  });

  it('duo realm: no realm vortex and a wrong realm tile does not hurt you', () => {
    const r = intoMaze({ party: 'Duo' });
    const route = r.s().path.map(toRealm);
    const wrong = toRealm([T(MAZE.x0, MAZE.y1 - 1), T(MAZE.x1, MAZE.y1 - 1)].find((p) => !r.s().path.some((q) => q.x === p.x && q.y === p.y))!);
    r.ctx().placePlayer(route.find((p) => rowOf(p) === 6)!);
    runN(r, 2);
    r.ctx().placePlayer(wrong);
    runN(r, 2);
    expect(r.s().realmCreeper).toBeNull();
    expect(logOf(r, 'wrongTile')).toHaveLength(0);
  });

  it('hard trio realm: the path is split in two by rows, only your part lit; your teammate walks it beside you', () => {
    for (const seed of [1, 2, 3, 4]) {
      const r = intoMaze({ party: 'Trio', mode: 'Hard' }, seed);
      const s = r.s();
      expect(s.parts).toBe(2);
      expect([1, 2]).toContain(s.part);
      const move = s.moveTick;
      const lit = locsAt(r, move, LOC.hardLit);
      const dim = locsAt(r, move, LOC.hardDark);
      const route = s.path.map(toRealm);
      expect(lit.length + dim.length).toBe(route.length);
      const rows = (ts: Tile[]) => [...new Set(ts.map(rowOf))].sort((a, b) => a - b);
      expect(rows(lit)).toEqual(s.part === 1 ? [0, 1, 2, 3, 4, 5, 6] : [7, 8, 9, 10, 11, 12, 13, 14]);
      expect(locsAt(r, move, LOC.glow)).toHaveLength(0);
      expect([0, 6, 7, 14].map((row) => partOfRow(row, 2))).toEqual([1, 1, 2, 2]);
      expect(s.walkers).toBe(1);
      runUntil(r, () => r.engine.world.tick >= move + MATE_WALK.start, 20);
      expect(locsAt(r, move + MATE_WALK.start, LOC.hardLit)).toContainEqual(route[0]);
    }
  });

  it('hard five arena: four runners glow at once, 2 ticks apart', () => {
    const r = intoMaze({ party: '5-man', mode: 'Hard', mazeRole: 'Arena' });
    const s = r.s();
    expect(s.walkers).toBe(4);
    runUntil(r, () => r.engine.world.tick >= s.moveTick + MATE_WALK.start + 3 * MATE_WALK.stagger, 40);
    const starts = of(r, 'addLoc').filter((c) => (c.args[0] as { id: number }).id === LOC.glow && same(c.args[0] as { tile: Tile }, s.path[0]!)).map((c) => c.tick - s.moveTick);
    expect(starts).toEqual([0, 1, 2, 3].map((i) => MATE_WALK.start + i * MATE_WALK.stagger));
  });

  it('solo arena: nobody is taken, a glow still walks the path from +7', () => {
    const r = intoMaze({ party: 'Solo', mazeRole: 'Arena' });
    expect(r.engine.world.player.tile).toEqual(ARENA_START);
    expect(r.s().walkers).toBe(1);
    runUntil(r, () => r.engine.world.tick >= r.s().moveTick + MATE_WALK.start, 20);
    expect(locsAt(r, r.s().moveTick + MATE_WALK.start, LOC.glow)).toEqual([r.s().path[0]]);
  });
});

function same(a: { tile: Tile }, b: Tile): boolean {
  return a.tile.x === b.x && a.tile.y === b.y && a.tile.plane === b.plane;
}

describe('Sotetseg: defence and modes', () => {
  it('his Defence stops at 100 and is restored at each maze', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    runN(r, WAKE + 1);
    const boss = r.s().boss!;
    expect(boss.spawn.combat.defenceFloor).toBe(DEFENCE_FLOOR);
    r.ctx().setNpcDefence(boss, 120);
    expect(r.s().boss!.defence).toBe(120);
    r.inst().practice!('maze1', recording(r.ctx(), r.calls));
    expect(r.s().boss!.defence).toBe(200);
    expect(r.s().boss!.index).toBe(boss.index);
  });

  it('one npc through every form: noncombat, combat, noncombat in a maze, back', () => {
    const r = start({ party: 'Solo', teamDamage: false, mode: 'Hard' });
    runN(r, WAKE + 1);
    expect(r.s().boss!.spawn.npcId).toBe(NPC.Hard.combat);
    r.inst().practice!('maze1', recording(r.ctx(), r.calls));
    expect(r.s().boss!.spawn.npcId).toBe(NPC.Hard.noncombat);
    expect(of(r, 'spawnNpc').filter((c) => (c.args[0] as { name: string }).name === 'Sotetseg')).toHaveLength(1);
  });

  it('entry mode: its forms, 560 hp solo, max hits 20 / 22, a 15 big ball solo, wrong tiles + 11', () => {
    const r = start({ party: 'Solo', teamDamage: false, mode: 'Entry' });
    runN(r, WAKE + 1);
    const b = r.s().boss!;
    expect([b.spawn.npcId, b.maxHp, b.spawn.combat.defence, b.spawn.combatLevel]).toEqual([NPC.Entry.combat, 560, 150, 336]);
    expect(MAX.Entry).toEqual({ melee: 20, meleePrayed: 10, orb: 22 });
    expect(BIG_MAX.Entry[0]).toBe(15);
    expect([offPathDamage(60, 'Entry'), offPathDamage(60, 'Normal')]).toEqual([15, 19]);
    runN(r, FIRST_ATTACK + 2);
    expect((queued(r, 'Sotetseg magic orb')[0]!.args[0] as Spec).maxHit).toBe(22);
  });

  it('hp by party from the recorded kills: duo and trio 3000, four 3500, five 4000', () => {
    expect(HP.Normal).toEqual([3000, 3000, 3000, 3500, 4000]);
    expect(HP.Hard).toEqual(HP.Normal);
    expect(HP.Entry[0]).toBe(560);
  });
});

/** Scythe in hand (a hand item row), Protect from Magic as the quick prayer. */
const lo = loadout({ equipment: { weapon: { id: 22325, qty: 1 } }, quickPrayers: ['protect_from_magic'] }, []);

/** Attacks him in combat; in a maze walks the path one tile a tick, then the portal row (realm) or out north (arena). */
function fight(r: Run): InputPacket[] {
  const s = r.s();
  const me = r.engine.world.player.tile;
  if (s.phase === 'maze') {
    if (r.engine.world.tick < s.moveTick) return [];
    const realm = me.plane === REALM_PLANE;
    const route = realm ? s.path.map(toRealm) : s.path;
    const last = route[route.length - 1]!;
    if (me.y > last.y || (me.x === last.x && me.y === last.y)) {
      if (!realm) return me.y > MAZE.y1 + 1 ? [] : [walk(me.x, MAZE.y1 + 2)];
      return me.y >= PORTAL.y ? [] : [walk(Math.min(PORTAL.x1, Math.max(PORTAL.x0, me.x)), PORTAL.y)];
    }
    const at = route.findIndex((p) => p.x === me.x && p.y === me.y);
    const next = at >= 0 ? route[at + 1]! : route[0]!;
    return [walk(next.x, next.y)];
  }
  if (s.phase !== 'combat' || !s.boss) return [];
  return r.engine.world.player.interaction?.npcIndex === s.boss.index ? [] : [attack(s.boss.index)];
}

describe('Sotetseg: whole fights', () => {
  it('a solo kill: wake, two realm mazes, a big ball, death 3 ticks before he is gone', () => {
    const r = start({ party: 'Solo', teamDamage: false, invincible: true, quickPrayersOn: true }, 5, lo);
    const rs = runUntil(r, () => r.s().phase === 'gone', 8000, () => fight(r));
    const s = r.s();
    expect(s.phase).toBe('gone');
    expect(rs[rs.length - 1]!.status).toBe('won');
    expect(s.mazes).toBe(2);
    expect(logOf(r, 'maze')).toHaveLength(2);
    expect(logOf(r, 'big').length).toBeGreaterThan(0);
    expect(seqTicks(r, SEQ.death)).toEqual([s.deathTick]);
    expect(of(r, 'message').find((c) => c.args[0] === MESSAGES.complete('Normal'))!.tick - s.deathTick).toBe(3);
  });

  it('you die standing unprayed in front of him with Invincible off', () => {
    const r = start({ party: 'Duo', teamDamage: false, invincible: false }, 3);
    runN(r, 1, () => [walk(3279, 4325)]);
    let lost = false;
    for (let i = 0; i < 3000 && !lost; i++) lost = r.engine.runTick([]).status === 'lost' || r.engine.world.player.dead;
    expect(lost).toBe(true);
  });
});

describe('Sotetseg: setup and manifest', () => {
  it('presets carry 28 slots and the lobby npc is the combat form', () => {
    for (const p of sotetsegEncounter.info.presets) expect(p.inventory).toHaveLength(28);
    expect(sotetsegEncounter.info.lobbyNpcId).toBe(NPC.Normal.combat);
    expect(sotetsegEncounter.info.tags).toContain('Available');
  });

  it('the manifest holds every npc, seq, spotanim, loc and sound the fight emits', () => {
    for (const [mode, party] of [['Normal', 'Trio'], ['Hard', 'Trio'], ['Entry', 'Solo'], ['Normal', 'Solo']] as const) {
      for (const mazeRole of ['Shadow Realm', 'Arena'] as const) {
        const r = start({ party, mode, mazeRole, invincible: true, quickPrayersOn: true }, 4, lo);
        runUntil(r, () => r.s().phase === 'gone', 8000, () => fight(r));
        expect(r.s().phase).toBe('gone');
        const m = sotetsegEncounter.assets({ mode, mazeRole, party });
        const npcs = of(r, 'spawnNpc').map((c) => (c.args[0] as { npcId: number }).npcId);
        const seqs = of(r, 'playSeq').map((c) => c.args[1] as number);
        const spots = [...of(r, 'projectile'), ...of(r, 'projectileToTile')].map((c) => (c.args[0] as { spotAnimId: number }).spotAnimId)
          .concat(of(r, 'spotAnim').map((c) => c.args[1] as number), of(r, 'mapAnim').map((c) => c.args[1] as number));
        const locs = of(r, 'addLoc').map((c) => (c.args[0] as { id: number }).id);
        const sounds = of(r, 'soundAt').map((c) => c.args[1] as number);
        for (const id of npcs) expect(m.npcs).toContain(id);
        for (const id of seqs) expect(m.seqs).toContain(id);
        for (const id of spots) expect(m.spotAnims).toContain(id);
        for (const id of locs) expect(m.locs).toContain(id);
        for (const id of sounds) expect(m.sounds).toContain(id);
        expect(m.regions).toEqual(expect.arrayContaining([...sotetsegEncounter.regions({})]));
        expect(m.npcs).toContain(sotetsegEncounter.info.lobbyNpcId);
        for (const id of sotetsegEncounter.info.showcase!.seqs) expect(m.seqs).toContain(id);
      }
    }
  });
});
