// The Whisperer on the real engine over the arena mask (map dump of region 10595, its Shadow Realm copy 9571 the
// same): each recorded timing pinned to replays/bosses/dt2/OSRS-Whisperer-normal.bin (normal, "kill 1" = ticks
// 53-421) and the awakened kills in rsprox-3299 / rsprox-3285 (docs/bosses/whisperer.md).

import { describe, expect, it } from 'vitest';
import { Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Tile, type TickReport } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  BIND_LAND, BOSS_TILE, COLUMN_TILES, ENRAGE, FRAGMENT, NPC, PLAYER_START, SEED_LAYOUTS, SEQ, SHADOW_DX, SOUL_CHANT, SPEC,
  THRESHOLDS, columnShadow, seedLayout, toShadow, volleyGap, volleyPattern,
} from './data';
import { createFight, type WhispererInstance } from './fight';
import { whispererEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Floor rows north (6386) to south (6353) from x 2634 (map dump, docs/bosses/whisperer.md 1). */
const MASK = [
  '####################.....################', '####################.....################', '##################.........##############',
  '#################...........#############', '################.............############', '##############.................##########',
  '#############..................##########', '###########.....................#########', '##########......................#########',
  '###########.......................#######', '###########.........................#####', '###########.........................#####',
  '###########.........................#####', '###########.........................#####', '###########.........................#####',
  '###########.........................#####', '#########...........................#####', '#########...........................#####',
  '#########...........................#####', '#########...........................#####', '#########.........................#######',
  '#########.........................#######', '#########.........................#######', '#########.........................#######',
  '#########.........................#######', '#########.........................#######', '##############..................#########',
  '##############..................#########', '##############..................#########', '##############..................#########',
  '##############..................#########', '###############...............###########', '################.............############',
  '#################........################',
];

function room() {
  const m = createCollisionMap(2368, 6336, 320, 64);
  for (let y = 6336; y < 6400; y++) {
    for (let x = 2368; x < 2688; x++) {
      const rx = x < 2500 ? x - SHADOW_DX : x;
      const row = MASK[6386 - y];
      const floor = row !== undefined && rx >= 2634 && rx - 2634 < row.length && row[rx - 2634] === '.';
      if (!floor) m.add(x, y, 0, Collision.Object);
    }
  }
  return m;
}

interface Call { readonly tick: number; readonly fn: string; readonly args: unknown[] }
const LOGGED = new Set(['playSeq', 'projectile', 'projectileToTile', 'mapAnim', 'spawnNpc', 'despawnNpc', 'message', 'addLoc', 'heal', 'holdPlayer', 'say', 'spotAnim', 'sound', 'soundAt']);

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

function start(options: Record<string, boolean | string> = {}, seed = 1) {
  let inst!: WhispererInstance;
  let ctx!: EncounterContext;
  const calls: Call[] = [];
  const enc: Encounter = {
    ...whispererEncounter,
    create: (c) => {
      ctx = c;
      inst = createFight(recording(c, calls));
      const wrapCtl = (n: Parameters<WhispererInstance['controller']>[0]) => {
        const ctl = inst.controller(n);
        return ctl && {
          tick: (nn: typeof n, cc: EncounterContext) => ctl.tick(nn, recording(cc, calls)),
          onHit: ctl.onHit && ((nn: typeof n, d: number, b: number, cc: EncounterContext, s: Parameters<NonNullable<typeof ctl.onHit>>[4]) => ctl.onHit!(nn, d, b, recording(cc, calls), s)),
          modifyIncoming: ctl.modifyIncoming,
          onDeath: ctl.onDeath && ((nn: typeof n, cc: EncounterContext) => ctl.onDeath!(nn, recording(cc, calls))),
        };
      };
      return {
        onTickStart: (cc) => inst.onTickStart!(recording(cc, calls)),
        controller: wrapCtl,
        status: (cc) => inst.status(cc),
        practice: (id, cc) => inst.practice!(id, recording(cc, calls)),
        onPacket: (p, cc) => inst.onPacket!(p, recording(cc, calls)),
        onPlayerHit: (d, l, cc) => inst.onPlayerHit!(d, l, recording(cc, calls)),
      };
    },
  };
  const engine = createEngine();
  const lo = loadout({}, [{ id: FRAGMENT[0], qty: 1 }]);
  engine.start({ encounter: enc, options: { mode: 'Normal', invincible: true, ...options }, loadout: lo, collision: room(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, inst: () => inst, ctx: () => ctx, calls, s: () => inst.state, heal };
}
type Run = ReturnType<typeof start>;

let pt = 0;
const walk = (p: Tile): InputPacket => ({ t: pt++, frameId: 0, kind: 'walk', x: p.x, y: p.y, ctrl: false });
const fragment = (): InputPacket => ({ t: pt++, frameId: 0, kind: 'inv', slot: 0, obj: FRAGMENT[0], op: 0 });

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
const of = (r: Run, fn: string) => r.calls.filter((c) => c.fn === fn);
const seqs = (r: Run, ids: readonly number[]) => of(r, 'playSeq').filter((c) => ids.includes(c.args[1] as number)).map((c) => [c.tick, c.args[1]]);
const logTicks = (r: Run, what: string) => r.s().log.filter((l) => l.what === what).map((l) => l.tick);
const hits = (rs: readonly TickReport[], label?: string) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player' && (label === undefined || e.label === label));
const shotSeqs = [...SEQ.ranged, ...SEQ.magic];

/** Force the next slot to a special and run until it starts; returns its first tick. */
function special(r: Run, id: 'seeds' | 'screech' | 'souls'): number {
  r.inst().practice!(id, r.ctx());
  runUntil(r, () => r.s().special === id, 15);
  return r.s().specialStart;
}

describe('Whisperer: volleys (whisperer.md 2)', () => {
  it('normal: three shots on consecutive ticks, seqs 03/04/03, each landing 3 ticks later [REC 57-62]', () => {
    const r = start();
    const rs = runN(r, 12);
    const shots = seqs(r, shotSeqs);
    expect(shots.slice(0, 3).map(([t]) => t)).toEqual([1, 2, 3]);
    const ids = shots.slice(0, 3).map(([, id]) => id as number);
    const set = SEQ.ranged.includes(ids[0] as 10237) ? SEQ.ranged : SEQ.magic;
    expect(ids).toEqual([set[0], set[1], set[0]]);
    const landed = hits(rs).filter((h) => h.label.startsWith('The Whisperer ')).map((h) => h.tick);
    expect(landed.slice(0, 3)).toEqual([4, 5, 6]);
  });

  it('awakened: five shots AABBB, then the next volley 10 ticks on [REC rsprox-3285 23236-23246]', () => {
    const r = start({ mode: 'Awakened' });
    runN(r, 11);
    const shots = seqs(r, shotSeqs).map(([t]) => t);
    expect(shots).toEqual([1, 2, 3, 4, 5, 11]);
    const styles = r.s().log.filter((l) => l.what === 'ranged' || l.what === 'magic').slice(0, 5).map((l) => l.what);
    expect(styles[0]).toBe(styles[1]);
    expect(styles.slice(2).every((x) => x === styles[2] && x !== styles[0])).toBe(true);
  });

  it('normal patterns by hitpoints (80% / 30%), awakened by specials; the gap 10, 8 below 50% [REC 1709 hp 452 -> 10, 1719 hp 420 -> 8]', () => {
    expect([900, 720, 719, 270, 269, 94].map((hp) => volleyPattern('Normal', 0, hp, 900))).toEqual(['AAA', 'AAA', 'AAB', 'AAB', 'ABA', 'ABA']);
    // Grid Master 3281 t3821: alternating at hp 92 with two specials done.
    expect(volleyPattern('Normal', 2, 92, 900)).toBe('ABA');
    expect([0, 2, 7].map((n) => volleyPattern('Awakened', n, 2700, 2700))).toEqual(['AABBB', 'ABBAA', 'ABABA']);
    expect([900, 452, 450, 449, 420].map((hp) => volleyGap(hp, 900))).toEqual([10, 10, 10, 8, 8]);
  });

  it('a volley at hp 452 waits 10, one at hp 420 waits 8 [REC 1709 -> 1719 -> 1727]', () => {
    // Two specials done in both, as at 1709: only her hitpoints change the gap.
    const r = start();
    runN(r, 1);
    r.s().specialsDone = 2;
    r.ctx().setNpcHp(r.s().boss, 452);
    runN(r, 10);
    r.ctx().setNpcHp(r.s().boss, 420);
    runN(r, 10);
    const starts = seqs(r, shotSeqs).map(([t]) => t as number).filter((t, i, a) => i === 0 || t - a[i - 1]! > 1);
    expect(starts.slice(0, 3)).toEqual([1, 11, 21]);
    const r2 = start();
    runN(r2, 1);
    r2.s().specialsDone = 2;
    r2.ctx().setNpcHp(r2.s().boss, 420);
    runN(r2, 20);
    const s2 = seqs(r2, shotSeqs).map(([t]) => t as number).filter((t, i, a) => i === 0 || t - a[i - 1]! > 1);
    expect(s2.slice(0, 3)).toEqual([1, 11, 19]);
  });

  it('magic landings put the impact spotanim on you [REC 70-72]', () => {
    for (const seed of [1, 2, 3, 4]) {
      const r = start({}, seed);
      runN(r, 8);
      const magic = r.s().log.filter((l) => l.what === 'magic').map((l) => l.tick + 3);
      const spots = of(r, 'spotAnim').filter((c) => c.args[1] === 2446 && (c.args[0] as { kind: string }).kind === 'player').map((c) => c.tick);
      expect(spots).toEqual(magic.filter((t) => t <= 8));
    }
  });
});

describe('Whisperer: tentacles (whisperer.md 3)', () => {
  it('normal: four in an X, centres 4 out, a tick after the last shot; splash +2, gone +4 [REC 61-65]', () => {
    const r = start();
    runN(r, 10);
    const spawns = of(r, 'spawnNpc').filter((c) => (c.args[0] as { npcId: number }).npcId === NPC.tentacle);
    expect(spawns.map((c) => c.tick)).toEqual([5, 5, 5, 5]);
    const centres = spawns.map((c) => (c.args[0] as { tile: Tile }).tile).map((p) => [p.x + 1 - PLAYER_START.x, p.y + 1 - PLAYER_START.y]);
    expect(centres.sort()).toEqual([[-4, -4], [-4, 4], [4, -4], [4, 4]]);
    expect(seqs(r, [SEQ.tentacleAttack]).map(([t]) => t)).toEqual([6, 6, 6, 6]);
    expect(of(r, 'mapAnim').filter((c) => c.tick === 7).length).toBeGreaterThan(0);
    expect(of(r, 'despawnNpc').filter((c) => c.tick === 9).length).toBe(4);
  });

  it('hits the tile you ended the splash tick on: 20 on its line, none off it [REC 63/64 miss, 327/328 hit]', () => {
    // Stand still: on the target tile at the hit tick.
    const r = start();
    const rs = runN(r, 10);
    expect(hits(rs, 'Tentacle').map((h) => [h.tick, h.damage])).toEqual([[8, 20]]);
    expect(of(r, 'sound').filter((c) => c.args[0] === 7473).map((c) => c.tick)).toEqual([8]);
    expect(r.s().sanity).toBeLessThanOrEqual(80);
    // One step straight north on the splash tick: off every diagonal line.
    const r2 = start();
    const rs2 = runN(r2, 10, (t) => (t === 7 ? [walk(T(PLAYER_START.x, PLAYER_START.y + 1))] : []));
    expect(hits(rs2, 'Tentacle')).toEqual([]);
  });

  it('awakened: seven, the corners, east, west and one of north / south, 6 ticks after the volley [REC 23242, 23252]', () => {
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = start({ mode: 'Awakened' }, seed);
      // The recorded tile of 23252: every one of the eight would fit.
      r.ctx().placePlayer(T(2656, 6376));
      runN(r, 8);
      const spawns = of(r, 'spawnNpc').filter((c) => (c.args[0] as { npcId: number }).npcId === NPC.tentacle);
      expect(new Set(spawns.map((c) => c.tick))).toEqual(new Set([7]));
      const dirs = spawns.map((c) => (c.args[0] as { tile: Tile }).tile).map((p) => `${Math.sign(p.x + 1 - 2656)},${Math.sign(p.y + 1 - 6376)}`);
      expect(dirs.length).toBe(7);
      for (const d of ['-1,-1', '-1,1', '1,-1', '1,1', '-1,0', '1,0']) expect(dirs).toContain(d);
      expect(dirs.filter((d) => d === '0,1' || d === '0,-1').length).toBe(1);
      dirs.forEach((d) => seen.add(d));
    }
    expect(seen.has('0,1') && seen.has('0,-1')).toBe(true);
  });

  it('normal: the + only below 55% [REC: all 21 waves at hp 498-737 X; a + at 483 -> 413, Grid Master 5391]', () => {
    const shapes = (hp: number) => {
      const out = new Set<string>();
      for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
        const r = start({}, seed);
        r.s().specialsDone = 2;
        r.ctx().setNpcHp(r.s().boss, hp);
        runN(r, 6);
        const spawns = of(r, 'spawnNpc').filter((c) => (c.args[0] as { npcId: number }).npcId === NPC.tentacle);
        const p = (spawns[0]!.args[0] as { tile: Tile }).tile;
        out.add(p.x + 1 - PLAYER_START.x !== 0 && p.y + 1 - PLAYER_START.y !== 0 ? 'X' : '+');
      }
      return out;
    };
    expect(shapes(500)).toEqual(new Set(['X']));
    expect(shapes(480)).toEqual(new Set(['X', '+']));
  });
});

describe('Whisperer: specials (whisperer.md 4)', () => {
  it('thresholds and rotations', () => {
    expect(THRESHOLDS.Normal).toEqual([720, 495, 270]);
    expect(THRESHOLDS.Awakened.length).toBe(8);
  });

  it('a special starts on the slot after she drops below 80% [REC 116]', () => {
    const r = start();
    runN(r, 3);
    r.ctx().setNpcHp(r.s().boss, 700);
    runN(r, 12);
    expect(r.s().specialsDone).toBe(1);
    expect(seqs(r, [SEQ.teleportOut]).map(([t]) => t)).toEqual([11]);
    expect(seqs(r, [SEQ.teleportIn]).map(([t]) => t)).toEqual([12]);
  });

  it('seeds: spawn +6, a weak seed squashed the tick after you stand on it, all weak ends it [REC 122, 656/657, 148]', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = start({}, seed);
      runN(r, 2);
      const t0 = special(r, 'seeds');
      runUntil(r, () => r.engine.world.tick >= t0 + SPEC.seeds.spawn, 10);
      const sd = r.s().seeds!;
      expect(sd.spawn).toBe(t0 + SPEC.seeds.spawn);
      expect(SEED_LAYOUTS.some((_, i) => JSON.stringify(seedLayout(i).weak) === JSON.stringify(sd.weak))).toBe(true);
      // Teleport-step onto each weak seed in turn (placePlayer), one per tick.
      for (const w of [...sd.weak]) {
        r.ctx().placePlayer(w);
        runN(r, 1);
      }
      runN(r, 1);
      expect(r.s().log.some((l) => l.what === 'seeds deterred')).toBe(true);
      expect(of(r, 'message').some((c) => String(c.args[0]).includes('deter all of the shadow leeches perfectly'))).toBe(true);
    }
  });

  it('seeds: untouched they hatch after 40 ticks (26 awakened), hitting you the tick after [REC 20925 -> 20965/20966, 23370 -> 23397]', () => {
    for (const [mode, timer] of [['Normal', 40], ['Awakened', 26]] as const) {
      const r = start({ mode });
      runN(r, 2);
      const t0 = special(r, 'seeds');
      r.ctx().placePlayer(T(2667, 6378));
      const rs = runN(r, SPEC.seeds.spawn + timer + 3);
      const end = r.s().log.find((l) => l.what === 'seeds hatched')!.tick;
      expect(end).toBe(t0 + SPEC.seeds.spawn + timer);
      expect(hits(rs, 'Leeches').map((h) => h.tick)).toEqual([end + 1]);
    }
  });

  it('screech: columns +5, screeches end +17 every 6 (3 normal, 5 awakened); behind a column is safe [REC 202, 214/220/226, 23272-23296]', () => {
    for (const [mode, n] of [['Normal', 3], ['Awakened', 5]] as const) {
      const r = start({ mode });
      runN(r, 2);
      const t0 = special(r, 'screech');
      runUntil(r, () => r.engine.world.tick >= t0 + SPEC.screech.idle, 10);
      expect(r.s().columns.map((c) => c.tile)).toEqual(COLUMN_TILES);
      // Hide behind the strongest column every time.
      const strongest = [...r.s().columns].sort((a, b) => b.hp - a.hp)[0]!;
      r.ctx().placePlayer(columnShadow(strongest.tile)[0]!);
      const rs = runN(r, 40);
      expect(logTicks(r, 'screech')).toEqual(Array.from({ length: n }, (_, k) => t0 + SPEC.screech.firstEnd + 6 * k));
      // The column breaks on the screech it shields: every later one hits, 2 ticks after its end seq.
      expect(hits(rs, 'Screech').map((h) => h.tick)).toEqual(Array.from({ length: n - 1 }, (_, k) => t0 + SPEC.screech.firstEnd + 6 * (k + 1) + 2));
    }
  });

  it('normal columns: one 60, the others 40 or 20, the count of 40s varying [REC 13 screeches, 1 to 3 a screech]', () => {
    const forties = new Set<number>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const r = start({}, seed);
      runN(r, 2);
      const t0 = special(r, 'screech');
      runUntil(r, () => r.engine.world.tick >= t0 + SPEC.screech.idle, 10);
      const hp = r.s().columns.map((c) => c.hp);
      expect(hp.filter((h) => h === 60).length).toBe(1);
      expect(hp.every((h) => h === 60 || h === 40 || h === 20)).toBe(true);
      expect(r.s().columns.every((c) => c.max === 60)).toBe(true);
      forties.add(hp.filter((h) => h === 40).length);
    }
    expect(forties.size).toBeGreaterThan(1);
  });

  it('souls: phrases every 3 ticks from 7 after the start; awakened four of each phrase [REC 287-299 for 280; 3285 t23329]', () => {
    const r = start();
    runN(r, 2);
    const t0 = special(r, 'souls');
    runN(r, 25);
    const said = [...new Set(of(r, 'say').map((c) => c.tick))];
    expect(said).toEqual([7, 10, 13, 16, 19].map((d) => t0 + d));
    const a = start({ mode: 'Awakened' });
    runN(a, 2);
    special(a, 'souls');
    runN(a, 6);
    const counts = new Map<string, number>();
    for (const so of a.s().souls) counts.set(so.phrase, (counts.get(so.phrase) ?? 0) + 1);
    expect([...counts.values()]).toEqual([4, 4, 4, 4]);
  });

  it('a normal chant with no set killed: 40 and 40 sanity to you, she heals 75, "fail to disrupt" [REC Grid Master 3285 x3]', () => {
    const r = start();
    runN(r, 2);
    const t0 = special(r, 'souls');
    const b = r.engine.world.npc(r.s().boss.index)!;
    r.ctx().setNpcHp(b, 300);
    const rs = runN(r, SOUL_CHANT.Normal + 5);
    const res = t0 + SOUL_CHANT.Normal + 3;
    expect(hits(rs, 'Soul siphon').map((h) => [h.tick, h.damage])).toEqual([[res, 40]]);
    expect(of(r, 'heal').filter((c) => c.tick === res).map((c) => c.args[1])).toEqual([75]);
    expect(of(r, 'message').some((c) => c.tick === res && String(c.args[0]).includes('fail to disrupt'))).toBe(true);
    expect(r.s().sanity).toBeLessThanOrEqual(61);
  });

  it('souls: the chant ends 21 ticks after the start (37 awakened); the result 3 later [REC 280 -> 301 -> 304, 23319 -> 23356 -> 23359]', () => {
    for (const mode of ['Normal', 'Awakened'] as const) {
      const r = start({ mode });
      runN(r, 2);
      const t0 = special(r, 'souls');
      runN(r, 45);
      expect(seqs(r, [SEQ.soulsAttack]).map(([t]) => t)).toEqual([t0 + SOUL_CHANT[mode]]);
      expect(r.s().log.find((l) => l.what.startsWith('souls '))!.tick).toBe(t0 + SOUL_CHANT[mode] + 3);
    }
  });

  it('after cleared seeds: the bind 3 ticks after the end, landing 6 later, or one time in three none and a volley the tick after [REC 148 -> 151 -> 158; 880 -> 884]', () => {
    const outcomes = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const r = start({}, seed);
      runN(r, 2);
      special(r, 'seeds');
      runUntil(r, () => r.s().seeds !== null, 10);
      for (const w of [...r.s().seeds!.weak]) {
        r.ctx().placePlayer(w);
        runN(r, 1);
      }
      runN(r, 1);
      const end = r.s().log.find((l) => l.what === 'seeds deterred')!.tick;
      runN(r, 12);
      if (logTicks(r, 'bind').length > 0) {
        outcomes.add('bind');
        expect(logTicks(r, 'bind')).toEqual([end + 3]);
        expect(of(r, 'message').find((c) => String(c.args[0]).includes('binds you'))!.tick).toBe(end + 3 + BIND_LAND.Normal);
        expect(of(r, 'spotAnim').some((c) => c.tick === end + 3 && c.args[1] === 177)).toBe(true);
      } else {
        outcomes.add('skip');
        expect(logTicks(r, 'bind skipped')).toEqual([end + 3]);
        expect(seqs(r, shotSeqs).map(([t]) => t).filter((t) => (t as number) > end)[0]).toBe(end + 4);
      }
    }
    expect(outcomes).toEqual(new Set(['bind', 'skip']));
  });

  it('a chase frozen after two steps: she attacks 6 ticks after her last step [REC 236: steps +5..+7, attack +13]', () => {
    const r = start();
    runN(r, 2);
    const t0 = special(r, 'souls');
    runUntil(r, () => r.s().bind !== null, 40);
    const cast = r.s().bind!.cast;
    expect(cast).toBe(t0 + SOUL_CHANT.Normal + 8);
    runUntil(r, () => r.engine.world.tick >= cast + 6, 10);
    Object.assign(r.engine.world.npc(r.s().boss.index)!, { frozenUntil: cast + 30 });
    runN(r, 3);
    expect(r.s().phase).toBe('fight');
    expect(r.s().nextAttack).toBe(cast + 6 + 6);
  });

  it('already below the next threshold when the bind is due: the next special starts there [REC Grid Master 3281, 7 of 7]', () => {
    const r = start();
    runN(r, 2);
    const t0 = special(r, 'souls');
    runN(r, 3);
    r.ctx().setNpcHp(r.s().boss, 400);
    runUntil(r, () => r.s().specialsDone === 2, 40);
    expect(r.s().specialStart).toBe(t0 + SOUL_CHANT.Normal + 8);
    expect(logTicks(r, 'bind')).toEqual([]);
  });

  it('awakened bind: lands 5 after the cast, she walks from +3 [REC 3285 t23306 -> 23309 / 23311]', () => {
    const r = start({ mode: 'Awakened' });
    runN(r, 2);
    special(r, 'souls');
    runUntil(r, () => r.s().bind !== null, 50);
    const bd = r.s().bind!;
    expect([bd.land - bd.cast, bd.from - bd.cast]).toEqual([5, 3]);
  });
});

describe('Whisperer: the Shadow Realm (whisperer.md 6)', () => {
  it('the fragment is unresponsive outside a special', () => {
    const r = start();
    runN(r, 2, () => [fragment()]);
    expect(of(r, 'message').some((c) => String(c.args[0]).includes('seems unresponsive'))).toBe(true);
    expect(r.engine.world.player.tile.x).toBeGreaterThan(2500);
  });

  it('a click moves you and her 256 west on the next tick; sanity -3 then every 4 ticks [REC 126 -> 127, 131, 135]', () => {
    const r = start();
    runN(r, 2);
    special(r, 'souls');
    runUntil(r, () => r.s().realmOpen, 10);
    const before = r.engine.world.player.tile;
    const click = r.engine.world.tick + 1;
    runN(r, 1, () => [fragment()]);
    expect(r.engine.world.player.tile).toEqual(before);
    runN(r, 1);
    expect(r.engine.world.player.tile).toEqual(toShadow(before));
    expect(r.engine.world.npc(r.s().boss.index)!.tile).toEqual(toShadow(BOSS_TILE));
    expect(r.s().sanity).toBe(97);
    runN(r, 4);
    expect(r.s().sanity).toBe(94);
    expect(click + 1).toBe(r.s().realmEntered);
  });
});

describe('Whisperer: her hurt sound', () => {
  it('area sound 7487 at her centre, range 9, once on a tick she takes damage [REC 58]', () => {
    const r = start();
    runN(r, 2);
    const b = r.engine.world.npc(r.s().boss.index)!;
    r.ctx().damageNpc(b, 10, { kind: 'player', pid: 0 });
    r.ctx().damageNpc(b, 10, { kind: 'player', pid: 0 });
    const hurt = of(r, 'soundAt').filter((c) => c.args[1] === 7487);
    expect(hurt.length).toBe(1);
    expect(hurt[0]!.args[0]).toMatchObject({ x: BOSS_TILE.x + 1, y: BOSS_TILE.y + 1 });
    expect(hurt[0]!.args[2]).toBe(9);
  });
});

describe('Whisperer: melee and enrage (whisperer.md 2, 7)', () => {
  it('beside her: two hits, the second the same as the first, a tick apart [REC 961/962]', () => {
    const r = start();
    r.ctx().placePlayer(T(BOSS_TILE.x + 1, BOSS_TILE.y + 3));
    const rs = runN(r, 3);
    const m = hits(rs).filter((h) => h.label.startsWith('The Whisperer melee'));
    expect(m.map((h) => h.tick)).toEqual([1, 2]);
    expect(m[0]!.damage).toBe(m[1]!.damage);
  });

  it('at 0 she heals 140, pulls you in 5 ticks later, attacks from +7 every 2 ticks [REC 380, 385, 387-413]', () => {
    const r = start();
    runN(r, 2);
    r.inst().practice!('enrage', r.ctx());
    runN(r, 1);
    const h = r.s().enrageStart;
    expect(r.engine.world.npc(r.s().boss.index)!.hp).toBe(140);
    runN(r, ENRAGE.firstAttack + 6);
    expect(logTicks(r, 'shadow')).toEqual([h + ENRAGE.pull]);
    const after = seqs(r, shotSeqs).map(([t]) => t).filter((t) => (t as number) > h);
    expect(after.slice(0, 4)).toEqual([h + 7, h + 9, h + 11, h + 13]);
    const styles = r.s().log.filter((l) => l.tick > h && (l.what === 'ranged' || l.what === 'magic')).map((l) => l.what);
    expect(styles.slice(0, 4)).toEqual(['ranged', 'ranged', 'magic', 'magic']);
  });
});

describe('Whisperer: a whole kill', () => {
  it('every special in rotation, the enrage and her death; you end outside at full sanity', () => {
    for (const mode of ['Normal', 'Awakened'] as const) {
      for (const seed of [1, 2]) {
        const r = start({ mode }, seed);
        let ticks = 0;
        for (; ticks < 3000 && r.s().phase !== 'won'; ticks++) {
          const b = r.engine.world.npc(r.s().boss.index);
          if (b && !b.dead && ticks % 4 === 0) r.ctx().damageNpc(b, mode === 'Normal' ? 12 : 20, { kind: 'player', pid: 0 });
          runN(r, 1);
        }
        expect(r.s().phase).toBe('won');
        expect(r.s().specialsDone).toBe(THRESHOLDS[mode].length);
        const kinds = r.s().log.filter((l) => l.what.startsWith('special ')).map((l) => l.what.slice(8));
        expect(kinds.slice(0, 3).sort()).toEqual(['screech', 'seeds', 'souls']);
        expect(r.engine.world.player.tile.x).toBeGreaterThan(2500);
        expect(r.s().sanity).toBe(100);
      }
    }
  });
});
