// The Pestilent Bloat on the real engine over a mask of the room (docs/bosses/bloat.md 1): each recorded timing
// pinned, a full fight to the kill and one to the player's death.

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type NpcController, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  BARRIER_TILE, FLESH_EVERY, FLESH_EVERY_LOW, LOOP_LENGTH, NPC, PLANE, PLAYER_START, ROOM, SEQ, SLEEP_TICKS, SOUND, SPAWN_TILE, SPOT, STOMP_AT,
  TANK, TURN_ELIGIBLE, distToBloat, hpFor, inTank, isCorner, loopIndex, loopTile, ringTiles,
} from './data';
import { createFight, type BloatInstance } from './fight';
import { bloatEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** The room floor, the tank, the east wall with its barrier and the strip outside it (map dump, bloat.md 1). */
function room() {
  const m = createCollisionMap(3264, 4416, 64, 64);
  for (let y = 4416; y < 4480; y++) {
    for (let x = 3264; x < 3328; x++) {
      const p = T(x, y);
      const floor = x >= ROOM.x0 && x <= ROOM.x1 && y >= ROOM.y0 && y <= ROOM.y1 && !inTank(p);
      const outside = x >= 3305 && x <= 3307 && y >= 4446 && y <= 4448;
      if (!floor && !outside) m.add(x, y, PLANE, Collision.Object | Collision.LosFull);
    }
  }
  return m;
}

interface Call { readonly tick: number; readonly fn: string; readonly args: unknown[] }
const LOGGED = new Set(['playSeq', 'projectileToTile', 'mapAnim', 'spotAnim', 'soundAt', 'queueHit', 'holdPlayer', 'moveNpc', 'message', 'despawnNpc', 'spawnNpc', 'damageNpc']);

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
  let inst!: BloatInstance;
  let ctx!: EncounterContext;
  const calls: Call[] = [];
  const enc: Encounter = {
    ...bloatEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(recording(c, calls));
      const wrap = (ctl: NpcController | undefined): NpcController | undefined =>
        ctl && {
          tick: (n, cc) => ctl.tick(n, recording(cc, calls)),
          onHit: (n, d, b, cc, s) => ctl.onHit?.(n, d, b, recording(cc, calls), s),
          modifyIncoming: (n, h, cc) => ctl.modifyIncoming!(n, h, cc),
          onDeath: (n, cc) => ctl.onDeath?.(n, recording(cc, calls)),
        };
      return {
        onTickStart: (cc) => inst.onTickStart!(recording(cc, calls)),
        controller: (n) => wrap(inst.controller(n)),
        status: (cc) => inst.status(cc),
        practice: (id, cc) => inst.practice!(id, recording(cc, calls)),
        onPlayerAttack: (n, cc, sp) => inst.onPlayerAttack!(n, recording(cc, calls), sp),
      };
    },
  };
  const engine = createEngine();
  engine.start({ encounter: enc, options, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, calls, s: () => inst.state, heal, healing: true };
}

type Run = ReturnType<typeof start>;
let pt = 0;
const walk = (x: number, y: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'walk', x, y, ctrl: false });
const attack = (index: number): InputPacket => ({ t: pt++, frameId: 0, kind: 'opnpc', index, op: 2 });
const pray = (prayer: 'protect_from_missiles'): InputPacket => ({ t: pt++, frameId: 0, kind: 'prayer', prayer });

function runUntil(r: Run, until: () => boolean, max: number, each?: (next: number) => InputPacket[]): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < max && !until(); i++) {
    if (r.healing) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
  }
  return out;
}
const runN = (r: Run, n: number, each?: (next: number) => InputPacket[]) => {
  const end = r.engine.world.tick + n;
  return runUntil(r, () => r.engine.world.tick >= end, n, each);
};

/** Walk through the barrier to (3303,4446); returns the entry tick. */
function enter(r: Run, to: Tile = T(3303, 4446)): number {
  const first = r.engine.world.tick + 1;
  runUntil(r, () => r.s().phase !== 'waiting', 30, (t) => (t === first ? [walk(to.x, to.y)] : []));
  return r.s().entryTick;
}
/** Put him on a loop tile (no turns for a while). */
function place(r: Run, tile: Tile, dir: 1 | -1 = 1): void {
  const s = r.s();
  s.loop = loopIndex(tile);
  s.dir = dir;
  s.turnFrom = r.engine.world.tick + 10_000;
  r.ctx().moveNpc(s.boss!, tile, 'teleport');
}
const noTurns = (r: Run) => (r.s().turnFrom = r.engine.world.tick + 10_000);
const of = (r: Run, fn: string) => r.calls.filter((c) => c.fn === fn);
const logTicks = (r: Run, what: string) => r.s().log.filter((l) => l.what === what).map((l) => l.tick);
const hits = (rs: readonly TickReport[], label?: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (label === undefined || e.label === label));
const hitTicks = (rs: readonly TickReport[], label: string) => rs.filter((x) => hits([x], label).length > 0).map((x) => x.tick);

describe('Bloat: the room and his loop (bloat.md 1, 2)', () => {
  it('loop: 44 SW tiles round the tank, corners every 11, each next to the last', () => {
    expect(LOOP_LENGTH).toBe(44);
    for (let i = 0; i < LOOP_LENGTH; i++) {
      const a = loopTile(i), b = loopTile(i + 1);
      expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y)).toBe(1);
      // His 5x5 never covers the tank.
      for (let dx = 0; dx < 5; dx++) for (let dy = 0; dy < 5; dy++) expect(inTank(T(a.x + dx, a.y + dy))).toBe(false);
    }
    expect([0, 11, 22, 33].every(isCorner)).toBe(true);
    expect(ringTiles().length).toBe(220);
    expect(TANK.x1 - TANK.x0 + 1).toBe(6);
  });

  it('he spawns at (3299,4445) and walks a tile a tick before anyone enters; you wait outside the barrier', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    const boss = r.s().boss!;
    expect(boss.tile).toEqual(SPAWN_TILE);
    expect(boss.spawn.npcId).toBe(NPC.Normal);
    let last = boss.tile;
    for (let i = 0; i < 30; i++) {
      runN(r, 1);
      const now = r.s().boss!.tile;
      expect(Math.abs(now.x - last.x) + Math.abs(now.y - last.y)).toBe(1);
      last = now;
    }
    expect(r.s().phase).toBe('waiting');
    expect(of(r, 'queueHit')).toHaveLength(0);
    expect(r.engine.world.collision.canStep({ ...BARRIER_TILE, x: BARRIER_TILE.x + 1, size: 1 }, -1, 0)).toBe(true);
  });

  it('hp by party: 1500 up to a trio, 1750 in a 4-man, 2000 in a 5-man; hard 1800 / 2400 (bloat.md 6)', () => {
    expect([1, 2, 3, 4, 5].map((n) => hpFor('Normal', n))).toEqual([1500, 1500, 1500, 1750, 2000]);
    expect(hpFor('Hard', 3)).toBe(1800);
    expect(hpFor('Hard', 5)).toBe(2400);
    expect(start({ party: 'Solo' }).s().boss!.maxHp).toBe(1500);
  });
});

describe('Bloat: shut down and stomp (bloat.md 2.1, 2.3)', () => {
  it('first shut down 37..44 ticks after the entry, never within 5 of a turn', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const r = start({}, seed);
      const t0 = enter(r);
      runUntil(r, () => r.s().phase === 'down', 200);
      const d = r.s().downTick - t0;
      const lastTurn = r.s().lastTurn;
      expect(d).toBeGreaterThanOrEqual(37);
      if (d > 44) expect(r.s().downTick - lastTurn).toBe(5);
      expect(r.s().downTick - lastTurn).toBeGreaterThanOrEqual(5);
    }
  });

  it('down 33 ticks on seq 8082: still, stomp sound at +30, moving again on +33, next shut down 35..43 later', () => {
    const r = start({ party: 'Solo', teamDamage: false }, 3);
    enter(r);
    noTurns(r);
    runUntil(r, () => r.s().phase === 'down', 200);
    const d = r.s().downTick;
    expect(of(r, 'playSeq').filter((c) => c.args[1] === SEQ.sleep).map((c) => c.tick)).toEqual([d]);
    const at = r.s().boss!.tile;
    runN(r, SLEEP_TICKS - 1);
    expect(r.s().boss!.tile).toEqual(at);
    expect(of(r, 'soundAt').filter((c) => c.args[1] === SOUND.stomp).map((c) => c.tick)).toEqual([d + STOMP_AT]);
    runN(r, 1);
    expect(r.s().boss!.tile).not.toEqual(at);
    expect(logTicks(r, 'wake')).toEqual([d + SLEEP_TICKS]);
    noTurns(r);
    runUntil(r, () => r.s().phase === 'down', 200);
    const gap = r.s().downTick - (d + SLEEP_TICKS);
    expect(gap).toBeGreaterThanOrEqual(35);
    expect(gap).toBeLessThanOrEqual(43);
  });

  it('the stomp hits 40..80 a tick later within 3 tiles of his 5x5, not at 4', () => {
    for (const [dist, want] of [[1, true], [3, true], [4, false]] as const) {
      const r = start({ party: 'Solo', teamDamage: false }, 5);
      enter(r);
      place(r, T(3288, 4444));
      r.inst().practice!('down', recording(r.ctx(), r.calls));
      runN(r, 1);
      expect(r.s().phase).toBe('down');
      // East of his 5x5 on its south row (the tank starts a row higher).
      const spot = T(3292 + dist, 4444);
      expect(distToBloat(r.s().boss!.tile, spot)).toBe(dist);
      runN(r, 1, () => [walk(3299, 4442)]);
      runUntil(r, () => r.engine.world.tick >= r.s().downTick + STOMP_AT - 3, 60, () => [walk(spot.x, spot.y)]);
      const rs = runN(r, 4);
      const stomp = hits(rs, 'Bloat stomp');
      expect(stomp.length > 0).toBe(want);
      if (want) {
        expect(hitTicks(rs, 'Bloat stomp')).toEqual([r.s().downTick + STOMP_AT + 1]);
        expect(stomp[0]!.damage).toBeGreaterThanOrEqual(40);
        expect(stomp[0]!.damage).toBeLessThanOrEqual(80);
      }
    }
  });

  it('a drained Defence is back to full at the stomp', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    enter(r);
    r.inst().practice!('down', recording(r.ctx(), r.calls));
    runN(r, 1);
    Object.assign(r.s().boss!, { defence: 40 });
    runUntil(r, () => r.engine.world.tick >= r.s().downTick + STOMP_AT, 40);
    expect(r.s().boss!.defence).toBe(100);
  });
});

describe('Bloat: speed and turns (bloat.md 2.2)', () => {
  const steps = (r: Run, n: number): number[] => {
    const out: number[] = [];
    for (let i = 0; i < n; i++) { runN(r, 1); out.push(r.s().moved); }
    return out;
  };

  it('above 60% he walks; at 60% or below he runs 2 a tick, one step onto each corner', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    enter(r);
    place(r, loopTile(1));
    expect(steps(r, 5)).toEqual([1, 1, 1, 1, 1]);
    r.inst().practice!('run', recording(r.ctx(), r.calls));
    place(r, loopTile(1));
    s_downLater(r);
    // From index 1: 2, 2, 2, 2, 2 reaches 11 (a corner) exactly; then 2s from the corner, and a 1 into 22.
    const st = steps(r, 10);
    expect(st.slice(0, 5)).toEqual([2, 2, 2, 2, 2]);
    expect(r.s().loop % LOOP_LENGTH).toBe(21);
    expect(steps(r, 1)).toEqual([1]);
  });

  it('below 40% each of your attacks swaps walk and run', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    enter(r);
    r.inst().practice!('low', recording(r.ctx(), r.calls));
    place(r, loopTile(1));
    s_downLater(r);
    runN(r, 1);
    expect(r.s().moved).toBe(2);
    r.inst().onPlayerAttack!(r.s().boss!, r.ctx());
    runN(r, 1);
    expect(r.s().moved).toBe(1);
    r.inst().onPlayerAttack!(r.s().boss!, r.ctx());
    runN(r, 1);
    expect(r.s().moved).toBe(2);
  });

  it('no turn before the eligibility (32 normal, 16 hard); after a turn he walks 3 ticks', () => {
    for (const mode of ['Normal', 'Hard'] as const) {
      for (const seed of [1, 2, 3, 4]) {
        const r = start({ mode, party: 'Solo', teamDamage: false }, seed);
        const t0 = enter(r);
        runUntil(r, () => r.s().lastTurn >= 0, 400);
        if (r.s().lastTurn < 0) continue;
        expect(logTicks(r, 'turn')[0]! - t0).toBeGreaterThanOrEqual(TURN_ELIGIBLE[mode]);
        expect(r.s().walkUntil - r.s().lastTurn).toBe(3);
      }
    }
  });
});

/** Keep him walking (no shut down) for a while. */
function s_downLater(r: Run): void {
  r.s().downAt = r.engine.world.tick + 10_000;
}

describe('Bloat: flies (bloat.md 3)', () => {
  it('while he moves and sees you: 10..20 that tick, 7..15 with protect from missiles', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    enter(r, T(3301, 4447));
    runN(r, 3);
    s_downLater(r);
    // He walks down the east side toward you: you are in sight.
    place(r, T(3299, 4440), -1);
    let rs = runN(r, 1);
    expect(r.s().moved).toBe(1);
    expect(hitTicks(rs, 'Bloat flies')).toEqual([r.engine.world.tick]);
    rs = runN(r, 20);
    for (const h of hits(rs, 'Bloat flies')) { expect(h.damage).toBeGreaterThanOrEqual(10); expect(h.damage).toBeLessThanOrEqual(20); }
    const fly = of(r, 'projectileToTile').filter((c) => (c.args[0] as { spotAnimId: number }).spotAnimId === SPOT.fliesLarge);
    expect(fly.length).toBeGreaterThan(0);
    expect((fly[0]!.args[0] as { endCycle: number }).endCycle).toBe(30);
    runN(r, 1, () => [pray('protect_from_missiles')]);
    place(r, T(3299, 4440), -1);
    rs = runN(r, 3);
    const prayed = hits(rs, 'Bloat flies');
    expect(prayed.length).toBeGreaterThan(0);
    for (const h of prayed) { expect(h.damage).toBeGreaterThanOrEqual(7); expect(h.damage).toBeLessThanOrEqual(15); }
  });

  it('the tank hides you; no flies while he is down', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    enter(r, T(3301, 4447));
    runN(r, 3);
    s_downLater(r);
    place(r, T(3288, 4445), 1);
    const rs = runN(r, 3);
    expect(hits(rs, 'Bloat flies')).toHaveLength(0);
    place(r, T(3299, 4440), -1);
    r.inst().practice!('down', recording(r.ctx(), r.calls));
    expect(hits(runN(r, 20), 'Bloat flies')).toHaveLength(0);
  });
});

describe('Bloat: falling flesh (bloat.md 4)', () => {
  const volleys = (r: Run) => logTicks(r, 'flesh');

  it('normal: none at full hp; under 90% one volley as he walks, then every 6, splat 3 later; none while down', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    enter(r);
    noTurns(r);
    runN(r, 20);
    expect(volleys(r)).toHaveLength(0);
    r.ctx().setNpcHp(r.s().boss!, 1300);
    s_downLater(r);
    runN(r, 13);
    const v = volleys(r);
    expect(v.length).toBe(3);
    expect(v[1]! - v[0]!).toBe(FLESH_EVERY);
    const fall = of(r, 'mapAnim').filter((c) => c.tick === v[0] && (SPOT.flesh as readonly number[]).includes(c.args[1] as number));
    // 16 different tiles, none shared with the next volley (bloat.md 4.2).
    const tilesAt = (tick: number) => of(r, 'mapAnim').filter((c) => c.tick === tick && (SPOT.flesh as readonly number[]).includes(c.args[1] as number))
      .map((c) => { const p = c.args[0] as Tile; return `${p.x},${p.y}`; });
    expect(new Set(tilesAt(v[0]!)).size).toBe(16);
    for (let i = 1; i < v.length; i++) {
      const prev = new Set(tilesAt(v[i - 1]!));
      expect(tilesAt(v[i]!).filter((k) => prev.has(k))).toEqual([]);
    }
    const splat = of(r, 'mapAnim').filter((c) => c.tick === v[0]! + 3 && c.args[1] === SPOT.splat);
    expect(splat.map((c) => c.args[0])).toEqual(fall.map((c) => c.args[0]));
    expect(of(r, 'soundAt').filter((c) => c.tick === v[0]! + 3 && c.args[1] === SOUND.splat)).toHaveLength(splat.length);
    for (const c of fall) expect(inTank(c.args[0] as Tile)).toBe(false);
    r.inst().practice!('down', recording(r.ctx(), r.calls));
    runN(r, 1);
    const n = volleys(r).length;
    runN(r, 30);
    expect(volleys(r).length).toBe(n);
  });

  it('every 4 below 40%; hard: from the entry, all fight long, through the shut down', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    enter(r);
    r.ctx().setNpcHp(r.s().boss!, 500);
    s_downLater(r);
    runN(r, 9);
    const v = volleys(r);
    expect(v[1]! - v[0]!).toBe(FLESH_EVERY_LOW);
    const h = start({ mode: 'Hard', party: 'Solo', teamDamage: false });
    const t0 = enter(h);
    runUntil(h, () => h.s().phase === 'down', 200);
    runN(h, 20);
    const hv = volleys(h);
    expect(hv[0]).toBe(t0);
    for (let i = 1; i < hv.length; i++) expect(hv[i]! - hv[i - 1]!).toBe(FLESH_EVERY);
    expect(hv.some((t) => t > h.s().downTick && t < h.s().downTick + SLEEP_TICKS)).toBe(true);
  });

  it('standing on a splat tile as it lands: 30..50, the stun gfx and 3 ticks without a step', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    enter(r, T(3301, 4441));
    runN(r, 3);
    place(r, T(3288, 4451));
    s_downLater(r);
    const me = r.engine.world.player.tile;
    // A volley right on you.
    const s = r.s();
    s.falling.push({ tick: r.engine.world.tick + 2, tiles: [me] });
    const rs = runN(r, 2);
    const fh = hits(rs, 'Falling flesh');
    expect(fh).toHaveLength(1);
    expect(fh[0]!.damage).toBeGreaterThanOrEqual(30);
    expect(fh[0]!.damage).toBeLessThanOrEqual(50);
    const t = r.engine.world.tick;
    expect(of(r, 'spotAnim').filter((c) => c.args[1] === SPOT.stunned).map((c) => c.tick)).toEqual([t]);
    runN(r, 3, () => [walk(3303, 4443)]);
    expect(r.engine.world.player.tile).toEqual(me);
    runN(r, 2, () => [walk(3303, 4443)]);
    expect(r.engine.world.player.tile).not.toEqual(me);
  });

  it('a step onto the tile on the landing tick is safe (the tile at the start of the tick counts)', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    enter(r, T(3301, 4441));
    runN(r, 3);
    place(r, T(3288, 4451));
    s_downLater(r);
    const target = T(3302, 4441);
    r.s().falling.push({ tick: r.engine.world.tick + 1, tiles: [target] });
    const rs = runN(r, 1, () => [walk(target.x, target.y)]);
    expect(r.engine.world.player.tile).toEqual(target);
    expect(hits(rs, 'Falling flesh')).toHaveLength(0);
  });
});

describe('Bloat: damage and the whole fight (bloat.md 5, 6)', () => {
  it('half damage while he moves, full while down', () => {
    const r = start({ party: 'Solo', teamDamage: false });
    enter(r);
    const b = r.s().boss!;
    const ctl = r.inst().controller(b)!;
    const hit = { source: { kind: 'player', pid: 0 } as const, style: 'melee' as const, damage: 41 };
    expect(ctl.modifyIncoming!(b, hit, r.ctx())).toBe(20);
    r.inst().practice!('down', recording(r.ctx(), r.calls));
    runN(r, 1);
    expect(ctl.modifyIncoming!(b, hit, r.ctx())).toBe(41);
  });

  it('a scythe kill: dies on seq 8085, gone 3 ticks later, the room is won', () => {
    const lo = loadout({ equipment: { weapon: { id: 22325, qty: 1 } }, styleIndex: 1 });
    const r = start({ party: 'Solo', teamDamage: false }, 11, lo);
    enter(r);
    const idx = r.s().boss!.index;
    runUntil(r, () => r.s().phase === 'gone', 3000, () => (r.engine.world.player.interaction ? [] : [attack(idx)]));
    expect(r.s().phase).toBe('gone');
    const death = logTicks(r, 'death')[0]!;
    expect(of(r, 'playSeq').filter((c) => c.args[1] === SEQ.death).map((c) => c.tick)).toEqual([death]);
    expect(of(r, 'despawnNpc').map((c) => c.tick)).toEqual([death + 3]);
    expect(of(r, 'message').some((c) => String(c.args[0]).startsWith("Wave 'The Pestilent Bloat' (Normal Mode) complete!"))).toBe(true);
    expect(logTicks(r, 'down').length).toBeGreaterThanOrEqual(1);
  });

  it('Invincible off: standing in his sight with no prayer kills you', () => {
    const r = start({ party: '5-man', teamDamage: false }, 2);
    r.healing = false;
    enter(r, T(3301, 4447));
    s_downLater(r);
    runUntil(r, () => r.engine.world.player.dead, 600);
    expect(r.engine.world.player.dead).toBe(true);
  });

  it('teammates hit him while he is down only', () => {
    const r = start({ party: '4-man' });
    enter(r);
    noTurns(r);
    runUntil(r, () => r.s().phase === 'down', 200);
    const before = of(r, 'damageNpc').length;
    expect(before).toBe(0);
    runN(r, SLEEP_TICKS);
    const team = of(r, 'damageNpc');
    expect(team.length).toBe(3 * Math.floor(SLEEP_TICKS / 5));
    expect(team.every((c) => c.tick > r.s().downTick && c.tick < r.s().downTick + SLEEP_TICKS)).toBe(true);
  });

  it('the asset manifest holds every id the fight emits', () => {
    for (const mode of ['Normal', 'Hard'] as const) {
      const r = start({ mode, party: 'Solo', teamDamage: false }, 4);
      enter(r, T(3301, 4447));
      const idx = r.s().boss!.index;
      r.ctx().setNpcHp(r.s().boss!, 400);
      runUntil(r, () => r.s().phase === 'gone', 3000, () => (r.engine.world.player.interaction ? [] : [attack(idx)]));
      r.s().falling.push({ tick: r.engine.world.tick + 1, tiles: [r.engine.world.player.tile] });
      const m = bloatEncounter.assets({ mode });
      const ids = (fn: string, i: number) => of(r, fn).map((c) => c.args[i] as number);
      const spots = [...ids('mapAnim', 1), ...ids('spotAnim', 1), ...of(r, 'projectileToTile').map((c) => (c.args[0] as { spotAnimId: number }).spotAnimId)];
      for (const id of spots) expect(m.spotAnims).toContain(id);
      for (const id of ids('playSeq', 1)) expect(m.seqs).toContain(id);
      for (const id of ids('soundAt', 1)) expect(m.sounds).toContain(id);
      expect(m.npcs).toContain(NPC[mode]);
      expect(m.npcs).toContain(bloatEncounter.info.lobbyNpcId);
      expect(spots.length).toBeGreaterThan(0);
    }
  });
});
