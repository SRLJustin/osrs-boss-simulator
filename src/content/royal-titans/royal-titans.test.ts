// The Royal Titans on the real engine over the strip (docs/bosses/royal-titans.md): each recorded timing of data.ts
// pinned, a kill and a death with Invincible off, and the manifest holding every id the fight emits.

import { describe, expect, it } from 'vitest';
import {
  Collision, type CombatEvent, type Encounter, type EncounterContext, type InputPacket, type Loadout, type NpcController,
  type NpcState, type PlayerAttackInfo, type Prayer, type TickReport, type Tile,
} from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import {
  ATTACK_SPEED, BLAST, BOX, BRANDA_ENRAGED, BRANDA_SEQ, BRANDA_SPAWN, ELDRIC_ENRAGED, ELDRIC_SEQ, ELDRIC_SPAWN, ELEMENTALS,
  EXPLODE_MAX, EXPLODE_MIN, EXPLODE_MAX_HIT, EXPLODE_MIN_HIT, FIRE_ELEMENTAL_SEQ, FIRST_BLAST, LOC, NPC, PLAYER_START, SOUND, SPOT,
  RANGED_ACCURACY, SUMMON_MIN_GAP, STOMP_MAX_HIT, STOMP_PIERCE_MAX, STRIP, SUMMON_SPAWN, TELEPORT_ARRIVE, WALL_FORM, WALL_LIFE, WALL_LINE, blastGap,
  roundsFor, wallClearDelay,
} from './data';
import { createFight, inStomp, wallRefusal, type RoyalTitansInstance, type Titan } from './fight';
import { royalTitansEncounter } from '.';

const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Region 11669's collision round the strip [CACHE]: only x 2909..2913, y 9561..9573 is open (lava / water floor elsewhere). */
function strip() {
  const m = createCollisionMap(2880, 9536, 64, 64);
  for (let y = 9536; y < 9600; y++) {
    for (let x = 2880; x < 2944; x++) {
      if (!(x >= STRIP.x0 && x <= STRIP.x1 && y >= STRIP.y0 && y <= STRIP.y1)) m.add(x, y, 0, Collision.Floor);
    }
  }
  return m;
}

interface Call { readonly t: number; readonly m: string; readonly a: readonly unknown[] }
const LOGGED = ['playSeq', 'spotAnim', 'mapAnim', 'addLoc', 'removeLoc', 'soundAt', 'sound', 'spawnNpc', 'queueHit', 'say', 'moveNpc', 'transformNpc'];

interface Keep { inst?: RoyalTitansInstance; todo: ((c: EncounterContext) => void)[] }

/** The encounter with every ctx call logged (the engine hands its own ctx to the controllers and hooks too). */
function spied(calls: Call[], keep: Keep): Encounter {
  const cache = new WeakMap<EncounterContext, EncounterContext>();
  const spy = (c: EncounterContext): EncounterContext => {
    let s = cache.get(c);
    if (s) return s;
    s = new Proxy(c, {
      get(target, prop) {
        const v = Reflect.get(target, prop) as unknown;
        if (typeof v !== 'function') return v;
        const f = v as (...x: unknown[]) => unknown;
        if (typeof prop === 'string' && LOGGED.includes(prop)) {
          return (...a: unknown[]) => {
            calls.push({ t: target.now, m: prop, a });
            return f.apply(target, a);
          };
        }
        return f.bind(target);
      },
    });
    cache.set(c, s);
    return s;
  };
  const wrapCtl = (ctl: NpcController | undefined): NpcController | undefined => ctl && {
    tick: (n, c) => ctl.tick(n, spy(c)),
    onHit: ctl.onHit && ((n, d, h, c, src) => ctl.onHit!(n, d, h, spy(c), src)),
    modifyIncoming: ctl.modifyIncoming && ((n, hit, c) => ctl.modifyIncoming!(n, hit, spy(c))),
    onDeath: ctl.onDeath && ((n, c) => ctl.onDeath!(n, spy(c))),
    refuseAttack: ctl.refuseAttack && ((n, a, c) => ctl.refuseAttack!(n, a, spy(c))),
    modifyPlayerAttack: ctl.modifyPlayerAttack && ((n, a, c) => ctl.modifyPlayerAttack!(n, a, spy(c))),
  };
  return {
    ...royalTitansEncounter,
    create: (c) => {
      const inst = createFight(spy(c));
      keep.inst = inst;
      return {
        controller: (n) => wrapCtl(inst.controller(n)),
        onTickStart: (cc) => {
          for (const f of keep.todo.splice(0)) f(spy(cc));
          inst.onTickStart!(spy(cc));
        },
        onPlayerAttack: (n, cc, sp) => inst.onPlayerAttack!(n, spy(cc), sp),
        practice: (id, cc) => inst.practice!(id, spy(cc)),
        status: (cc) => inst.status(cc),
      };
    },
  };
}

function start(options: Record<string, boolean | string> = {}, seed = 1, lo: Loadout = loadout()) {
  const calls: Call[] = [];
  const keep: Keep = { todo: [] };
  const engine = createEngine();
  engine.start({ encounter: spied(calls, keep), options: { invincible: true, ...options }, loadout: lo, collision: strip(), items: createItemTables(), assets: NO_ASSETS, seed });
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  const topUp = () => ((engine.world.player as { prayerPoints: number }).prayerPoints = 990);
  /** Run fn at the start of the next tick, with the fight's ctx. */
  const act = (fn: (c: EncounterContext) => void) => keep.todo.push(fn);
  return { engine, calls, s: () => keep.inst!.state, inst: () => keep.inst!, heal, topUp, act };
}
type Run = ReturnType<typeof start>;

function runN(r: Run, n: number, each?: (tick: number) => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    r.topUp();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
    if (out.at(-1)!.status !== 'running') break;
  }
  return out;
}
const titan = (r: Run, fire: boolean): Titan => r.s().titans.find((t) => t.fire === fire)!;
const isNpc = (a: unknown, n: NpcState) => (a as { index: number }).index === n.index;
const seqTicks = (r: Run, npc: NpcState, seq: number) => r.calls.filter((c) => c.m === 'playSeq' && isNpc(c.a[0], npc) && c.a[1] === seq).map((c) => c.t);
const hitsOnPlayer = (rs: readonly TickReport[]) =>
  rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'player');
let pt = 0;
const walk = (tile: Tile): InputPacket => ({ t: pt++, frameId: 0, kind: 'walk', x: tile.x, y: tile.y, ctrl: false } as InputPacket);
/** Hold the player on a tile: walk back there whenever moved. */
const hold = (r: Run, tile: Tile) => (): InputPacket[] => {
  const p = r.engine.world.player.tile;
  return p.x === tile.x && p.y === tile.y ? [] : [walk(tile)];
};
const pray = (p: Prayer): InputPacket => ({ t: pt++, frameId: 0, kind: 'prayer', prayer: p } as InputPacket);
const hitsQueued = (r: Run, t: number) => r.calls.filter((c) => c.t === t && c.m === 'queueHit').map((c) => c.a[0] as { label: string; applyTick: number; maxHit: number; minHit?: number; blockedByPrayer: boolean; prayed?: { maxHit: number } });
/** Push a titan to hp, landing on its onHit (enrage, summons) like a player hit. */
const setHp = (r: Run, t: Titan, hp: number) => r.act((c) => c.damageNpc(t.npc, t.npc.hp - hp, { kind: 'player', pid: 0 }));

describe('Royal Titans: spawn and movement (data.ts)', () => {
  it('the player on the crawl-in tile; Branda on tick 0 and Eldric 2 ticks later, 3x3 with 600 hp, spawn seqs', () => {
    const r = start();
    expect(r.engine.world.player.tile).toEqual(PLAYER_START);
    runN(r, 3);
    const b = titan(r, true), e = titan(r, false);
    expect([b.npc.tile, b.npc.spawn.size, b.npc.maxHp]).toEqual([BRANDA_SPAWN, 3, 600]);
    expect([e.npc.tile, e.npc.spawn.size, e.npc.maxHp]).toEqual([ELDRIC_SPAWN, 3, 600]);
    expect(seqTicks(r, b.npc, BRANDA_SEQ.spawn)).toEqual([0]);
    expect(seqTicks(r, e.npc, ELDRIC_SEQ.spawn)).toEqual([2]);
  });

  it('retreats to the back column from +5, one tile a tick, and acts 2 ticks after the last step (recorded 1269 -> 1274 -> 1277)', () => {
    const r = start();
    runN(r, 12, hold(r, PLAYER_START));
    const b = titan(r, true);
    const moves = r.calls.filter((c) => c.m === 'moveNpc' && isNpc(c.a[0], b.npc)).map((c) => [c.t, (c.a[1] as Tile).x]);
    expect(moves).toEqual([[5, 2905], [6, 2904]]);
    expect(seqTicks(r, b.npc, BRANDA_SEQ.wall)).toEqual([8]);
  });

  it('walks again 9 ticks after an action (recorded 1277 -> 1286)', () => {
    const r = start();
    runN(r, 30, hold(r, PLAYER_START));
    const b = titan(r, true);
    const moves = r.calls.filter((c) => c.m === 'moveNpc' && isNpc(c.a[0], b.npc)).map((c) => c.t);
    expect(moves[2]).toBe(8 + 9);
  });
});

describe('Royal Titans: stomp', () => {
  // In Branda's front rows from the start: she comes to the player and stomps until the phase ends.
  const near = T(2909, 9566);

  it('covers the 5 columns x 3 rows in front with map anim delays +2 a tile, a 26 max splat 1 tick later, 7 ticks apart', () => {
    const r = start({ walls: false, elementals: false });
    const rs = runN(r, 120, hold(r, near));
    const b = titan(r, true);
    const stomps = seqTicks(r, b.npc, BRANDA_SEQ.stomp);
    expect(stomps.length).toBeGreaterThanOrEqual(4);
    expect(stomps.slice(1, 4).map((x, i) => x - stomps[i]!)).toEqual([ATTACK_SPEED, ATTACK_SPEED, ATTACK_SPEED]);
    const t0 = stomps[0]!;
    const anims = r.calls.filter((c) => c.t === t0 && c.m === 'mapAnim' && c.a[1] === SPOT.stomp);
    expect(anims).toHaveLength(15);
    expect([...new Set(anims.map((c) => c.a[3] as number))].sort((x, y) => x - y)).toEqual([0, 2, 4, 6, 8]);
    const hit = hitsQueued(r, t0).find((h) => h.label.includes('stomp'))!;
    expect([hit.applyTick - t0, hit.maxHit, hit.blockedByPrayer, hit.prayed]).toEqual([1, STOMP_MAX_HIT, true, undefined]);
    expect(hitsOnPlayer(rs).some((h) => h.tick === t0 + 1 && h.label.includes('stomp'))).toBe(true);
  });

  it('is a 5 x 3 box in front of each titan', () => {
    expect(inStomp(true, T(2906, 9562), T(2909, 9562))).toBe(true);
    expect(inStomp(true, T(2906, 9562), T(2913, 9564))).toBe(true);
    expect(inStomp(true, T(2906, 9562), T(2913, 9565))).toBe(false);
    expect(inStomp(false, T(2914, 9563), T(2909, 9563))).toBe(true);
    expect(inStomp(false, T(2914, 9563), T(2914, 9566))).toBe(false);
  });

  it('a front titan with the player off its rows casts a wall and retreats (recorded 6 of 6)', () => {
    const r = start({ elementals: false });
    const b = titan(r, true);
    for (let i = 0; i < 80 && !seqTicks(r, b.npc, BRANDA_SEQ.stomp).length; i++) runN(r, 1, hold(r, near));
    const first = seqTicks(r, b.npc, BRANDA_SEQ.stomp)[0]!;
    expect(first).toBeDefined();
    // Step off her rows right after the first stomp.
    const off = T(2911, 9573);
    r.act((c) => c.placePlayer(off));
    runN(r, 20);
    const walls = seqTicks(r, b.npc, BRANDA_SEQ.wall).filter((t) => t > first);
    expect(walls[0]).toBe(first + ATTACK_SPEED);
  });

  it('Protect from Melee blocks it while the other titan fights; once one is subdued it pierces up to 12', () => {
    const r = start({ walls: false, elementals: false });
    const rs = runN(r, 120, (t) => (t === 1 ? [pray('protect_from_melee')] : hold(r, near)()));
    const stomps = hitsOnPlayer(rs).filter((h) => h.label.includes('stomp'));
    expect(stomps.length).toBeGreaterThan(0);
    expect(stomps.every((h) => h.damage === 0)).toBe(true);
    const e = titan(r, false);
    r.act((c) => c.damageNpc(e.npc, e.npc.hp, { kind: 'player', pid: 0 }));
    const rs2 = runN(r, 200, hold(r, near));
    expect(e.subdued).toBe(true);
    const b = titan(r, true);
    const later = r.calls.filter((c) => c.m === 'queueHit' && isNpc((c.a[0] as { source: unknown }).source, b.npc) && (c.a[0] as { label: string }).label.includes('stomp') && c.t > rs[rs.length - 1]!.tick);
    expect(later.length).toBeGreaterThan(0);
    for (const c of later) expect((c.a[0] as { prayed?: { maxHit: number } }).prayed?.maxHit).toBe(STOMP_PIERCE_MAX);
    const dealt = hitsOnPlayer(rs2).filter((h) => h.label.includes('stomp')).map((h) => h.damage);
    expect(Math.max(...dealt)).toBeLessThanOrEqual(STOMP_PIERCE_MAX);
  });
});

describe('Royal Titans: walls', () => {
  it('cast on a row x 2909..2913, formed 4 ticks later as loc + Douse npc, gone 39 ticks after forming', () => {
    const r = start({ elementals: false });
    runN(r, 60, hold(r, PLAYER_START));
    const b = titan(r, true);
    const cast = seqTicks(r, b.npc, BRANDA_SEQ.wall)[0]!;
    const castAnims = r.calls.filter((c) => c.t === cast && c.m === 'mapAnim' && c.a[1] === SPOT.fireCast).map((c) => (c.a[0] as Tile));
    expect(castAnims.map((x) => x.x)).toEqual([2909, 2910, 2911, 2912, 2913]);
    const row = castAnims[0]!.y;
    const sounds = r.calls.filter((c) => c.t === cast && c.m === 'soundAt').map((c) => [c.a[1], c.a[3]]);
    expect(sounds).toContainEqual([SOUND.fireCast, 5]);
    expect(sounds).toContainEqual([SOUND.fireCast2, 120]);
    const formed = r.calls.filter((c) => c.m === 'addLoc' && (c.a[0] as { id: number; tile: Tile }).id === LOC.fire && (c.a[0] as { tile: Tile }).tile.y === row);
    expect(formed.length).toBeGreaterThan(0);
    expect(formed[0]!.t).toBe(cast + WALL_FORM);
    runN(r, 40, hold(r, PLAYER_START));
    const gone = r.calls.filter((c) => c.m === 'removeLoc' && (c.a[0] as Tile).y === row && c.a[1] === 10).map((c) => c.t);
    // The other titan's wall can put it out early, else it goes at form + 39.
    const putOut = r.calls.some((c) => c.m === 'addLoc' && (c.a[0] as { id: number; tile: Tile }).id === LOC.putOut && (c.a[0] as { tile: Tile }).tile.y === row);
    if (!putOut) expect(gone[0]).toBe(cast + WALL_FORM + WALL_LIFE);
  });

  it('a player on a forming tile takes 6..12 and the tile stays open', () => {
    const r = start({ elementals: false });
    let row = -1;
    for (let i = 0; i < 60 && row < 0; i++) {
      runN(r, 1, hold(r, PLAYER_START));
      const c = r.calls.find((x) => x.m === 'mapAnim' && x.a[1] === SPOT.fireCast);
      if (c) row = (c.a[0] as Tile).y;
    }
    expect(row).toBeGreaterThan(0);
    const tile = T(2911, row);
    r.act((c) => c.placePlayer(tile));
    const rs = runN(r, WALL_FORM + 1, hold(r, tile));
    const h = hitsOnPlayer(rs).find((x) => x.label === 'Fire wall');
    expect(h).toBeDefined();
    expect(h!.damage).toBeGreaterThanOrEqual(6);
    expect(h!.damage).toBeLessThanOrEqual(12);
    expect([...r.s().walls.values()].some((w) => w.tile.x === tile.x && w.tile.y === tile.y)).toBe(false);
    expect([...r.s().walls.values()].filter((w) => w.tile.y === row && w.element === 'fire')).toHaveLength(4);
  });

  it('Water Wave on a fire wall clears the tile and its row neighbours on landing (2 + (1 + d) / 3), ready to attack again', () => {
    expect([wallClearDelay(1), wallClearDelay(3), wallClearDelay(6)]).toEqual([2, 3, 4]);
    const lo = loadout({ spellbook: 'standard', runePouch: [{ id: 565, qty: 1000 }, { id: 555, qty: 1000 }, { id: 556, qty: 1000 }] }, [{ id: 27281, qty: 1 }]);
    const r = start({ elementals: false }, 1, lo);
    let wall: { tile: Tile; npc: NpcState } | undefined;
    for (let i = 0; i < 80 && !wall; i++) {
      runN(r, 1, hold(r, PLAYER_START));
      wall = [...r.s().walls.values()].find((w) => w.element === 'fire' && w.tile.x === 2911);
    }
    expect(wall).toBeDefined();
    // 3 tiles off (in spell range, the player casts without stepping): recorded 1345 d3 -> cleared 1348.
    const from = T(2911, wall!.tile.y < 9567 ? wall!.tile.y + 3 : wall!.tile.y - 3);
    r.act((c) => c.placePlayer(from));
    const d = 3;
    const rs = runN(r, 1, () => [{ t: pt++, frameId: 0, kind: 'cast', spell: 3315, index: wall!.npc.index } as InputPacket]);
    expect(rs[0]!.refused).toEqual([]);
    rs.push(...runN(r, 6));
    const castAt = rs.flatMap((x) => x.events).find((e) => e.kind === 'attack' && e.target.kind === 'npc' && e.target.index === wall!.npc.index)!.tick;
    const out = r.calls.filter((c) => c.m === 'addLoc' && (c.a[0] as { id: number }).id === LOC.putOut && (c.a[0] as { tile: Tile }).tile.y === wall!.tile.y);
    expect(out.map((c) => (c.a[0] as { tile: Tile }).tile.x).sort()).toEqual([2910, 2911, 2912]);
    expect(out[0]!.t).toBe(castAt + wallClearDelay(d));
  });
});

describe('Royal Titans: elementals', () => {
  it('3 in a north-south line 2 ticks after the summon seq; explode 16..40 ticks after spawning, 3..10 a tick later in the 3x3', () => {
    const r = start({ walls: false });
    runN(r, 9, hold(r, PLAYER_START));
    // Practice: the next action of both titans is a summon.
    r.act((c) => r.inst().practice!('summon', c));
    const rs = runN(r, 80, hold(r, T(2911, 9567)));
    const b = titan(r, true);
    const s = seqTicks(r, b.npc, BRANDA_SEQ.summon)[0]!;
    expect(s).toBeDefined();
    const spawns = r.calls.filter((c) => c.m === 'spawnNpc' && (c.a[0] as { npcId: number }).npcId === NPC.fireElemental);
    expect(spawns.length).toBe(ELEMENTALS);
    expect(spawns[0]!.t).toBe(s + SUMMON_SPAWN);
    const tiles = spawns.map((c) => (c.a[0] as { tile: Tile }).tile);
    expect(new Set(tiles.map((x) => x.x)).size).toBe(1);
    expect(tiles.map((x) => x.y - tiles[0]!.y)).toEqual([0, 1, 2]);
    const explodes = r.calls.filter((c) => c.m === 'playSeq' && c.a[1] === FIRE_ELEMENTAL_SEQ.explode).map((c) => c.t - spawns[0]!.t);
    for (const e of explodes) {
      expect(e).toBeGreaterThanOrEqual(EXPLODE_MIN);
      expect(e).toBeLessThanOrEqual(EXPLODE_MAX);
    }
    const blasts = hitsOnPlayer(rs).filter((h) => h.label.endsWith('explosion'));
    for (const h of blasts) {
      expect(h.damage).toBeGreaterThanOrEqual(EXPLODE_MIN_HIT);
      expect(h.damage).toBeLessThanOrEqual(EXPLODE_MAX_HIT);
    }
  });
});

describe('Royal Titans: pre-enrage summons', () => {
  it('each 100 hp lost makes both owe a summon, taken at a non-stomp action at least 45 ticks after their last', () => {
    const r = start({ walls: false });
    runN(r, 10, hold(r, PLAYER_START));
    const b = titan(r, true), e = titan(r, false);
    expect(seqTicks(r, b.npc, BRANDA_SEQ.summon)).toEqual([]);
    setHp(r, b, 499);
    runN(r, 40, hold(r, PLAYER_START));
    const first = [seqTicks(r, b.npc, BRANDA_SEQ.summon), seqTicks(r, e.npc, ELDRIC_SEQ.summon)];
    expect(first.map((x) => x.length)).toEqual([1, 1]);
    setHp(r, b, 399);
    runN(r, 120, hold(r, PLAYER_START));
    for (const [t, s] of [[b, BRANDA_SEQ.summon], [e, ELDRIC_SEQ.summon]] as const) {
      const ticks = seqTicks(r, t.npc, s);
      expect(ticks.length).toBe(2);
      expect(ticks[1]! - ticks[0]!).toBeGreaterThanOrEqual(SUMMON_MIN_GAP);
    }
  });
});

describe('Royal Titans: enrage and Elemental Blast', () => {
  it('at 35% both teleport in (+3 to the box ends), the first blast 8 ticks after the last arrival, waves at +7/+9/+11', () => {
    const r = start({ walls: false, elementals: false });
    runN(r, 10, hold(r, T(2911, 9567)));
    const b = titan(r, true), e = titan(r, false);
    setHp(r, b, 200);
    runN(r, 12, hold(r, T(2911, 9567)));
    expect(r.s().enraged).toBe(true);
    const tb = seqTicks(r, b.npc, BRANDA_SEQ.teleport)[0]!;
    const te = seqTicks(r, e.npc, ELDRIC_SEQ.teleport)[0]!;
    expect(seqTicks(r, b.npc, BRANDA_SEQ.spawn).at(-1)).toBe(tb + TELEPORT_ARRIVE);
    expect(b.npc.tile).toEqual(BRANDA_ENRAGED);
    expect(e.npc.tile).toEqual(ELDRIC_ENRAGED);
    runN(r, 40, hold(r, T(2911, 9567)));
    const charge = seqTicks(r, b.npc, BRANDA_SEQ.charge)[0]!;
    expect(charge).toBe(Math.max(tb, te) + TELEPORT_ARRIVE + FIRST_BLAST);
    expect(seqTicks(r, b.npc, BRANDA_SEQ.blast)[0]).toBe(charge + BLAST.release);
    const waveTicks = [...new Set(r.calls.filter((c) => c.m === 'mapAnim' && (c.a[1] === SPOT.fireTile || c.a[1] === SPOT.iceTile)).map((c) => c.t))].slice(0, 3);
    expect(waveTicks).toEqual(BLAST.waves.map((w) => charge + w));
    const one = r.calls.filter((c) => c.t === charge + 7 && c.m === 'mapAnim' && (c.a[1] === SPOT.fireTile || c.a[1] === SPOT.iceTile));
    expect(one).toHaveLength(BOX.w * BOX.h - 1);
    const safe = r.calls.find((c) => c.t === charge && c.m === 'addLoc' && (c.a[0] as { id: number }).id === LOC.safe)!.a[0] as { tile: Tile; shape: number };
    expect(safe.shape).toBe(22);
    expect(safe.tile.y).toBeGreaterThanOrEqual(BOX.y0 + 2);
    expect(safe.tile.y).toBeLessThanOrEqual(BOX.y0 + 4);
    expect(one.some((c) => (c.a[0] as Tile).x === safe.tile.x && (c.a[0] as Tile).y === safe.tile.y)).toBe(false);
    expect(r.calls.find((c) => c.m === 'removeLoc' && c.a[1] === 22)!.t).toBe(charge + BLAST.safeGone);
  });

  it('the safe tile takes no blast, any other box tile 0..30; blast to blast is 22, 29 or 36', () => {
    expect([1, 2, 3].map(blastGap)).toEqual([22, 29, 36]);
    // 1:2:1 from a 0..3 roll (recorded 5 / 11 / 6 gaps).
    expect([0, 1, 2, 3].map(roundsFor)).toEqual([1, 2, 2, 3]);
    const r = start({ walls: false, elementals: false });
    runN(r, 10);
    setHp(r, titan(r, true), 200);
    runN(r, 30);
    const s = r.s();
    let rs: TickReport[] = [];
    const sit = (): InputPacket[] => (s.safe ? hold(r, s.safe)() : []);
    rs = runN(r, 200, sit);
    const charges = seqTicks(r, titan(r, true).npc, BRANDA_SEQ.charge);
    expect(charges.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < charges.length; i++) expect([22, 29, 36]).toContain(charges[i]! - charges[i - 1]!);
    expect(hitsOnPlayer(rs).filter((h) => h.label === 'Elemental Blast')).toEqual([]);
    const away = start({ walls: false, elementals: false }, 2);
    runN(away, 10);
    setHp(away, titan(away, true), 200);
    const rs2 = runN(away, 120, () => {
      const safe = away.s().safe;
      const tile = safe && safe.x === 2909 ? T(2913, 9567) : T(2909, 9567);
      return hold(away, tile)();
    });
    const blastHits = hitsOnPlayer(rs2).filter((h) => h.label === 'Elemental Blast');
    expect(blastHits.length).toBeGreaterThan(0);
    for (const h of blastHits) expect(h.damage).toBeLessThanOrEqual(30);
  });

  it('with one titan subdued the safe tile is on the row furthest from the other', () => {
    const r = start({ walls: false, elementals: false });
    runN(r, 10);
    const b = titan(r, true);
    setHp(r, b, 200);
    runN(r, 25);
    r.act((c) => c.damageNpc(b.npc, b.npc.hp, { kind: 'player', pid: 0 }));
    runN(r, 120);
    expect(b.subdued).toBe(true);
    expect(b.npc.spawn.npcId).toBe(NPC.brandaDown);
    const down = r.calls.find((c) => c.m === 'transformNpc')!.t;
    const safes = r.calls.filter((c) => c.m === 'addLoc' && (c.a[0] as { id: number }).id === LOC.safe && c.t > down).map((c) => (c.a[0] as { tile: Tile }).tile.y);
    expect(safes.length).toBeGreaterThan(0);
    expect(safes.every((y) => y === BOX.y0 + BOX.h - 1)).toBe(true);
  });
});

describe('Royal Titans: player-side rules (wiki strategy page)', () => {
  const RANGED: PlayerAttackInfo = { style: 'ranged', category: 'bow', weapon: 25865, special: false };
  const MELEE: PlayerAttackInfo = { style: 'melee', meleeType: 'slash', category: 'scythe', weapon: 22325, special: false };
  /** The titan controller's attack change for an attack, read at the start of the next tick. */
  const modOf = (r: Run, t: Titan, a: PlayerAttackInfo) => {
    let out: unknown = 'unset';
    r.act((c) => { out = r.inst().controller(t.npc)!.modifyPlayerAttack!(t.npc, a, c) ?? null; });
    runN(r, 1, hold(r, PLAYER_START));
    return out;
  };

  it('ranged x6 on a titan off its front column, none on the front column, from its walk back in, or for melee', () => {
    const r = start({ walls: false, elementals: false });
    const b = titan(r, true);
    expect(modOf(r, b, RANGED)).toBeNull();
    runN(r, 7, hold(r, PLAYER_START));
    expect(b.npc.tile.x).toBe(2904);
    expect(modOf(r, b, RANGED)).toEqual({ accuracy: RANGED_ACCURACY });
    expect(modOf(r, b, MELEE)).toBeNull();
    for (let i = 0; i < 80 && !(b.move.walk === 'approach' && r.engine.world.tick + 1 >= b.move.walkFrom); i++) runN(r, 1, hold(r, PLAYER_START));
    expect(b.move.walk).toBe('approach');
    expect(b.npc.tile.x).not.toBe(2906);
    expect(modOf(r, b, RANGED)).toBeNull();
  });

  it('enraged: ranged x6 only while an Elemental Blast runs', () => {
    const r = start({ walls: false, elementals: false });
    runN(r, 10, hold(r, T(2911, 9567)));
    const b = titan(r, true);
    setHp(r, b, 200);
    for (let i = 0; i < 60 && !r.s().blastActive; i++) runN(r, 1, hold(r, T(2911, 9567)));
    expect(r.s().blastActive).toBe(true);
    expect(modOf(r, b, RANGED)).toEqual({ accuracy: RANGED_ACCURACY });
    for (let i = 0; i < 20 && r.s().blastActive; i++) runN(r, 1, hold(r, T(2911, 9567)));
    expect(modOf(r, b, RANGED)).toBeNull();
  });

  it('a wall refuses what does not clear it, with the recorded lines', () => {
    expect([wallRefusal(true, 3315), wallRefusal(true, 4633), wallRefusal(false, 3321)]).toEqual([null, null, null]);
    expect(wallRefusal(true, undefined)).toBe(WALL_LINE.fireWeak);
    expect(wallRefusal(true, 3285)).toBe(WALL_LINE.fireWeak);
    expect(wallRefusal(true, 3321)).toBe(WALL_LINE.fireWrong);
    expect(wallRefusal(false, 3291)).toBe(WALL_LINE.iceWeak);
    expect(wallRefusal(false, 3315)).toBe(WALL_LINE.iceWrong);
    expect(wallRefusal(false, 4650)).toBe(WALL_LINE.notElemental);
  });

  it('a melee attack on a wall is refused before any step and does nothing', () => {
    const r = start({ elementals: false }, 1, loadout({ equipment: { weapon: { id: 22325, qty: 1 } } }));
    let wall: { element: string; tile: Tile; npc: NpcState } | undefined;
    for (let i = 0; i < 80 && !wall; i++) {
      runN(r, 1, hold(r, PLAYER_START));
      wall = [...r.s().walls.values()].find((w) => w.tile.x === 2911 && Math.abs(w.tile.y - 9567) <= 3);
    }
    expect(wall).toBeDefined();
    const from = T(2911, wall!.tile.y + (wall!.tile.y < 9567 ? 1 : -1));
    r.act((c) => c.placePlayer(from));
    runN(r, 1);
    const rs = runN(r, 3, (t) => (t === r.engine.world.tick + 1 ? [{ t: pt++, frameId: 0, kind: 'opnpc', index: wall!.npc.index, op: 1 } as InputPacket] : []));
    expect(rs.flatMap((x) => x.events).filter((e) => e.kind === 'attack')).toEqual([]);
    expect(r.engine.snapshot().chat.map((c) => c.text)).toContain(wall!.element === 'fire' ? WALL_LINE.fireWeak : WALL_LINE.iceWeak);
    expect(r.engine.world.player.tile).toEqual(from);
  });

  /** Eldric's ice trio stacked next to the player, then one Fire or Water Wave on the middle one. */
  function trio(lo: Loadout, spell: number) {
    const r = start({ walls: false }, 1, lo);
    runN(r, 9, hold(r, PLAYER_START));
    r.act((c) => r.inst().practice!('summon', c));
    for (let i = 0; i < 40 && [...r.s().elementals.values()].filter((e) => !e.fire).length < ELEMENTALS; i++) runN(r, 1, hold(r, PLAYER_START));
    const ice = [...r.s().elementals.values()].filter((e) => !e.fire);
    expect(ice).toHaveLength(ELEMENTALS);
    const p = T(2911, 9569);
    r.act((c) => {
      c.placePlayer(p);
      for (const e of ice) c.moveNpc(e.npc, T(2911, 9568), 'teleport');
    });
    runN(r, 1);
    const rs = runN(r, 1, () => [{ t: pt++, frameId: 0, kind: 'cast', spell, index: ice[1]!.npc.index } as InputPacket]);
    const castAt = rs[0]!.tick;
    const timers = [r.engine.world.player.attackTimer];
    for (let i = 0; i < 4; i++) {
      rs.push(...runN(r, 1));
      timers.push(r.engine.world.player.attackTimer);
    }
    const splats = rs.flatMap((x) => x.events).filter((e): e is Extract<CombatEvent, { kind: 'hit' }> => e.kind === 'hit' && e.target.kind === 'npc' && ice.some((i) => i.npc.index === (e.target as { index: number }).index));
    return { r, ice, splats, castAt, timers };
  }
  const POUCH_RUNES = { spellbook: 'standard' as const, runePouch: [565, 555, 554, 556].map((id) => ({ id, qty: 1000 })) };
  const ANCESTRAL = { head: { id: 21018, qty: 1 }, body: { id: 21021, qty: 1 }, legs: { id: 21024, qty: 1 }, amulet: { id: 12002, qty: 1 } };

  it('Fire Wave on an elemental hits the 3x3 too; +70 magic attack makes every one a max hit; each kill takes a tick off the attack delay', () => {
    const lo = loadout({ ...POUCH_RUNES, equipment: ANCESTRAL }, [{ id: 27281, qty: 1 }]);
    const { ice, splats, timers } = trio(lo, 3321);
    expect(splats).toHaveLength(ELEMENTALS);
    expect(new Set(splats.map((s) => s.damage)).size).toBe(1);
    expect(splats[0]!.damage).toBeGreaterThanOrEqual(40);
    expect(ice.every((e) => e.npc.dead || e.goneAt >= 0)).toBe(true);
    // Water Wave: no weakness, nobody dies, the delay is the cast's own.
    const ctl = trio(lo, 3315);
    expect(ctl.splats).toHaveLength(ELEMENTALS);
    expect(ctl.ice.some((e) => e.npc.dead)).toBe(false);
    // Landing 2 ticks after the cast: 3 kills take the delay from 2 to 0, so the next cast can go on cast + 3
    // (recorded 1503 cast, 1505 kills, 1506 next Wave), 2 ticks before the plain one.
    expect({ kill: timers, plain: ctl.timers }).toEqual({ kill: [4, 3, 0, 0, 0], plain: [4, 3, 2, 1, 0] });
  });

  it('+50 magic attack: max hits in full void mage (+39 is enough), rolls without the helm; other spells get no 3x3', () => {
    const MAGE_50 = { amulet: { id: 12002, qty: 1 }, cape: { id: 21791, qty: 1 }, feet: { id: 13235, qty: 1 }, ring: { id: 28313, qty: 1 } };
    const VOID_BODY = { body: { id: 13072, qty: 1 }, legs: { id: 13073, qty: 1 }, hands: { id: 8842, qty: 1 } };
    const modFor = (equipment: Loadout['equipment'], spell: number) => {
      const { r, ice } = trio(loadout({ ...POUCH_RUNES, equipment }, [{ id: 27281, qty: 1 }]), spell);
      let out: { mod: unknown; bonus: number } | undefined;
      const live = ice.find((e) => !e.npc.dead && e.goneAt < 0) ?? ice[0]!;
      r.act((c) => {
        const info: PlayerAttackInfo = { style: 'magic', category: 'unarmed', special: false, spell };
        out = { mod: r.inst().controller(live.npc)!.modifyPlayerAttack!(live.npc, info, c) ?? null, bonus: c.playerBonuses().attack.magic };
      });
      runN(r, 1);
      return out!;
    };
    const v = modFor({ ...MAGE_50, ...VOID_BODY, head: { id: 11663, qty: 1 } }, 3315);
    expect(v.bonus).toBe(50);
    expect(v.mod).toMatchObject({ alwaysHit: true, maxHit: true });
    const n = modFor({ ...MAGE_50, ...VOID_BODY }, 3315);
    expect(n.mod).toHaveProperty('alsoHit');
    expect(n.mod).not.toHaveProperty('alwaysHit');
    expect(modFor({ ...MAGE_50 }, 4650).mod).toBeNull();
  });
});

describe('Royal Titans: whole fights', () => {
  it('a kill: both titans subdued with the Bow of Faerdhinen -> won', () => {
    const r = start({}, 1, loadout({ equipment: { weapon: { id: 25865, qty: 1 } } }));
    const rs = runN(r, 4000, () => {
      const t = r.s().titans.find((x) => !x.subdued);
      const p = r.engine.world.player;
      if (!t || (p.interaction && p.interaction.npcIndex === t.npc.index)) return [];
      return [{ t: pt++, frameId: 0, kind: 'opnpc', index: t.npc.index, op: 2 } as InputPacket];
    });
    expect(rs.at(-1)!.status).toBe('won');
    expect(r.s().titans.every((t) => t.subdued)).toBe(true);
  });

  it('a death with Invincible off: standing in the stomps with no prayer', () => {
    const r = start({ invincible: false });
    const rs = runN(r, 3000, hold(r, T(2909, 9566)), false);
    expect(rs.at(-1)!.status).toBe('lost');
  });

  it('is tagged Available: every mechanic a player meets is built (docs/bosses/royal-titans.md 9)', () => {
    expect(royalTitansEncounter.info.tags).toContain('Available');
    expect(royalTitansEncounter.info.tags).not.toContain('Unfinished');
  });

  it('the manifest holds every npc, seq, spotanim, loc and sound the fight emits', () => {
    const r = start({}, 1, loadout({ equipment: { weapon: { id: 25865, qty: 1 } } }));
    runN(r, 10);
    r.act((c) => r.inst().practice!('summon', c));
    runN(r, 200, hold(r, T(2911, 9566)));
    setHp(r, titan(r, true), 200);
    runN(r, 200, hold(r, T(2911, 9566)));
    r.act((c) => { for (const t of r.s().titans) c.damageNpc(t.npc, t.npc.hp, { kind: 'player', pid: 0 }); });
    runN(r, 5);
    const m = royalTitansEncounter.assets({});
    const npcIds = new Set(r.calls.filter((c) => c.m === 'spawnNpc' || c.m === 'transformNpc').map((c) => (c.a[c.m === 'spawnNpc' ? 0 : 1] as { npcId: number }).npcId));
    const seqs = new Set(r.calls.filter((c) => c.m === 'playSeq').map((c) => c.a[1] as number));
    const spots = new Set(r.calls.filter((c) => c.m === 'spotAnim' || c.m === 'mapAnim').map((c) => c.a[1] as number));
    const locs = new Set(r.calls.filter((c) => c.m === 'addLoc').map((c) => (c.a[0] as { id: number }).id));
    const sounds = new Set(r.calls.filter((c) => c.m === 'soundAt').map((c) => c.a[1] as number));
    for (const id of npcIds) expect(m.npcs, `npc ${id}`).toContain(id);
    for (const id of seqs) expect(m.seqs, `seq ${id}`).toContain(id);
    for (const id of spots) expect(m.spotAnims, `spot ${id}`).toContain(id);
    for (const id of locs) expect(m.locs, `loc ${id}`).toContain(id);
    for (const id of sounds) expect(m.sounds, `sound ${id}`).toContain(id);
    expect(seqs.size).toBeGreaterThan(10);
    expect(m.regions).toContain(11669);
  });
});
