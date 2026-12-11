// The running Leviathan fight (docs/bosses/leviathan.md): the orb volley ladder with its roars and debris, the
// shadow-spell stun and the weak spot, the lightning and smoke specials, the enrage with the abyssal pathfinder,
// and (awakened) the tornado.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitSpec, NpcController, NpcState, Tile } from '../../shared';
import {
  AURA, BEAM_BEHIND, BEAM_DIRS, BEAM_HIT, BITE_DELAY, BITE_GAP, BITE_ONE_IN, BREAK_DELAYS, BREAK_ROCKS, CENTRE, DESPAWN_AFTER_DEATH, ENRAGE_FALL,
  ENRAGE_FIRST_ORB, ENRAGE_MSG, ENRAGE_SHARE, ENRAGE_VOLLEY, FIRST_ORB, FIRST_STAYS, FIRST_VOLLEY, LIGHTNING, MAX_HIT, MESSAGES, MODES,
  MODE_OPTION, NEXT_VOLLEY, ORB, ORB_FLIGHT, ORB_SOUND, PATHFINDER_CORNERS, PATHFINDER_MOVE, PATHFINDER_SIZE, PLAYER_START, PLUS, ROAR_CHIP,
  ROAR_CHIP_DELAY, ROCK_HIT, RUBBLE, RUBBLE_CLEAR_AFTER_DEATH, SEQ, SHADOW_SPELLS, SMOKE, SOUND, SPARK, SPARK_HIT, SPECIAL_REDUCTION, SPOT,
  STAY_DELAY, STUN_CAP, STUN_DELAY, STUN_TICKS, THROWN, TORNADO, TORNADO_HIT, VOLLEYS, beamTiles, bossSpawn, cheb, dirOf, fieldAfter,
  floorTiles, hpOf, inBiteReach, landAfter, lineTiles, onFloor, orbDelay, pathfinderSpawn, roarAfter, smokeHit, tornadoSpawn, type Mode,
  type Style, type Volley,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (p: Tile): string => `${p.x},${p.y}`;
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const tile = (x: number, y: number): Tile => ({ x, y, plane: 0 });
type Area = { readonly id: number; readonly range: number; readonly delay: number };
const area = (c: EncounterContext, at: Tile, snd: Area): void => c.soundAt(at, snd.id, snd.range, snd.delay);
const synth = (c: EncounterContext, snd: { readonly id: number; readonly delay: number }): void => c.sound(snd.id, snd.delay);

export interface LeviathanOptions {
  readonly mode: Mode;
  /** Awakened tornado at 50% (absent = on). */
  readonly tornado: boolean;
}

export function readOptions(o: EncounterOptions): LeviathanOptions {
  return {
    mode: MODES.find((m) => m === o[MODE_OPTION]) ?? 'Normal',
    tornado: o.tornado !== false,
  };
}

export type Phase = 'volley' | 'stunned' | 'special' | 'enrage' | 'dead' | 'gone';
export type Special = 'lightning' | 'smoke';

export interface Fall { readonly tiles: readonly Tile[]; readonly stays: readonly Tile[]; readonly land: number }
export interface Shot { readonly tile: Tile; readonly land: number }

/** Its state, for the tests and an add-on to read. */
export interface LeviathanState {
  phase: Phase;
  boss: NpcState | null;
  pathfinder: NpcState | null;
  tornado: NpcState | null;
  volley: number;
  /** Orbs left in the current volley. */
  left: number;
  /** Tick of the next orb, roar or volley start (-1 = none). */
  nextOrb: number;
  roarAt: number;
  /** The 1-tick row's debris field came a tick before its roar. */
  fieldDone: boolean;
  roars: number;
  lastOrbFlight: number;
  stunAt: number;
  stunFrom: Tile | null;
  specials: number;
  nextSpecial: Special;
  special: Special | null;
  specialAt: number;
  /** Lightning: beam direction, its last tick, whether it holds this tick, the tick-6 aim tile. */
  beamDir: number;
  beamUntil: number;
  beamHold: boolean;
  aim: Tile | null;
  enrageAt: number;
  enrageMsg: number;
  enragePending: boolean;
  pathfinderCorner: number;
  tornadoRest: number;
  deathAt: number;
  falls: Fall[];
  sparks: Shot[];
  thrown: Shot[];
  rubble: Map<string, Tile>;
  needsBarrage: boolean;
  log: { tick: number; what: string; tile?: Tile; style?: Style }[];
}

export type LeviathanInstance = EncounterInstance & { readonly state: LeviathanState; readonly opts: LeviathanOptions };

export function createFight(ctx: EncounterContext): LeviathanInstance {
  const opts = readOptions(ctx.options);
  const mode = opts.mode;
  const max = MAX_HIT[mode];
  const threshold = Math.floor(hpOf(mode) * ENRAGE_SHARE);
  const s: LeviathanState = {
    phase: 'volley', boss: null, pathfinder: null, tornado: null, volley: FIRST_VOLLEY[mode], left: 0, nextOrb: -1, roarAt: -1, fieldDone: false, roars: 0,
    lastOrbFlight: 120, stunAt: -1, stunFrom: null, specials: 0, nextSpecial: 'lightning', special: null, specialAt: -1, beamDir: 0, beamUntil: -1,
    beamHold: false, aim: null, enrageAt: -1, enrageMsg: -1, enragePending: false, pathfinderCorner: 0, tornadoRest: -1, deathAt: -1,
    falls: [], sparks: [], thrown: [], rubble: new Map(), needsBarrage: false, log: [],
  };
  /** Scheduled events; `gen` cancels a special's events when the enrage interrupts it. */
  const schedule: { tick: number; gen: number; run: (c: EncounterContext) => void }[] = [];
  let gen = 0;
  const at = (tick: number, run: (c: EncounterContext) => void, g = gen): void => void schedule.push({ tick, gen: g, run });
  const rng = () => ctx.world.rng;
  const range = (c: EncounterContext, [lo, hi]: readonly [number, number]): number => lo + c.world.rng.int(hi - lo);
  const pick = <T,>(c: EncounterContext, xs: readonly T[]): T => xs[c.world.rng.int(xs.length - 1)]!;
  const alive = (): boolean => !!s.boss && !s.boss.dead && s.phase !== 'dead' && s.phase !== 'gone';

  ctx.placePlayer(PLAYER_START);
  s.boss = ctx.spawnNpc(bossSpawn(mode));
  ctx.playSeq(refOf(s.boss), SEQ.spawn);
  synth(ctx, SOUND.spawn);
  ctx.setTarget(s.boss, PLAYER);
  ctx.face(s.boss, PLAYER);
  // The first roar's two extra stay rocks foretell the first special (W Strategies).
  s.nextSpecial = rng().int(1) === 0 ? 'lightning' : 'smoke';
  const startVolley = (idx: number, first: number): void => {
    s.volley = Math.min(idx, VOLLEYS.length - 1);
    s.left = VOLLEYS[s.volley]!.count;
    s.nextOrb = first;
  };
  startVolley(FIRST_VOLLEY[mode], ctx.now + FIRST_ORB);

  const typeless = (c: EncounterContext, label: string, r: readonly [number, number], tick: number): void => {
    c.queueHit({ source: s.boss ? refOf(s.boss) : PLAYER, target: PLAYER, style: 'typeless', minHit: r[0], maxHit: r[1], prayerTick: tick, applyTick: tick, accuracy: 'always', blockedByPrayer: false, capped: false, label });
  };
  const inAura = (p: Tile): boolean => {
    const pf = s.pathfinder;
    if (!pf) return false;
    const dx = Math.max(pf.tile.x - p.x, 0, p.x - (pf.tile.x + PATHFINDER_SIZE - 1));
    const dy = Math.max(pf.tile.y - p.y, 0, p.y - (pf.tile.y + PATHFINDER_SIZE - 1));
    return Math.max(dx, dy) <= AURA[mode];
  };

  // ---- orbs (leviathan.md 2.1) ----

  const orb = (c: EncounterContext, v: Volley, first: boolean): void => {
    const boss = s.boss!;
    const style = pick(c, v.styles);
    const o = ORB[style];
    const p = c.world.player.tile;
    const seq = v.every === 1 && !first ? SEQ.orbLoop : SEQ.orbStart;
    c.playSeq(refOf(boss), seq);
    if (v.every > 1) at(c.now + 1, (cc) => s.boss && !s.boss.dead && cc.playSeq(refOf(s.boss), SEQ.orbSingle), -1);
    // The _02 launch spot goes with the start seq, the 1-tick row's first orb too [REC N 374 of 375].
    c.spotAnim(refOf(boss), seq === SEQ.orbStart ? o.slow : o.fast, 0);
    c.sound(ORB_SOUND[style].launch);
    c.projectile({ spotAnimId: o.proj, source: refOf(boss), sourceTile: CENTRE, target: PLAYER, startCycle: ORB_FLIGHT.start, endCycle: ORB_FLIGHT.start + v.flight, startHeight: ORB_FLIGHT.startHeight, endHeight: ORB_FLIGHT.endHeight, slope: ORB_FLIGHT.slope, progress: ORB_FLIGHT.progress });
    const tick = c.now + orbDelay(v.flight);
    const spec: HitSpec = {
      source: refOf(boss), target: PLAYER, style, maxHit: max[style], prayerTick: tick, applyTick: tick, accuracy: 'roll', blockedByPrayer: true,
      capped: true, label: `The Leviathan ${style} orb`, ...(style === 'melee' ? { meleeType: 'crush' as const } : {}),
      onRoll: (r) => {
        if (r.accuracy === 'hit' && r.damage > 0) c.sound(ORB_SOUND[style].impact);
      },
    };
    if (s.phase === 'enrage' && s.pathfinder) {
      // Out of the pathfinder's aura the orbs pierce the protection prayer (W).
      c.queueHitIf(spec, () => !inAura(c.world.player.tile));
      c.queueHitIf({ ...spec, blockedByPrayer: false, label: `${spec.label} (no aura)` }, () => inAura(c.world.player.tile));
    } else c.queueHit(spec);
    s.lastOrbFlight = v.flight;
    s.needsBarrage = Math.ceil((ORB_FLIGHT.start + v.flight) / 30) <= 2 && s.phase === 'volley';
    s.log.push({ tick: c.now, what: 'orb', tile: p, style });
  };

  const bite = (c: EncounterContext): void => {
    const boss = s.boss!;
    c.playSeq(refOf(boss), SEQ.bite);
    const tick = c.now + BITE_DELAY;
    c.queueHit({ source: refOf(boss), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: max.melee, prayerTick: tick, applyTick: tick, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'The Leviathan bite' });
    s.log.push({ tick: c.now, what: 'bite' });
  };

  /** One attack slot of a volley (or the enrage): now and then a bite when you stand next to it, else an orb. */
  const attackSlot = (c: EncounterContext, v: Volley): number => {
    if (inBiteReach(c.world.player.tile) && c.world.rng.int(BITE_ONE_IN - 1) === 0) {
      bite(c);
      return BITE_GAP;
    }
    orb(c, v, s.phase === 'volley' && s.left === v.count);
    return v.every;
  };

  const volleyTick = (c: EncounterContext): void => {
    if (c.now !== s.nextOrb) return;
    const v = VOLLEYS[s.volley]!;
    if (s.left > 0) {
      const gap = attackSlot(c, v);
      s.left--;
      if (s.left > 0) s.nextOrb = c.now + gap;
      else {
        s.nextOrb = c.now + Math.max(gap, roarAfter(v.every));
        s.roarAt = s.nextOrb;
        const fieldAt = gap > v.every ? s.roarAt : c.now + fieldAfter(v.every);
        if (fieldAt < s.roarAt) {
          at(fieldAt, (cc) => {
            if (s.phase !== 'volley' || !s.boss) return;
            cc.playSeq(refOf(s.boss), SEQ.orbEnd);
            debrisField(cc);
            s.fieldDone = true;
          });
        }
      }
      return;
    }
    // The roar ends the volley; the next starts 5 ticks on.
    roar(c, !s.fieldDone);
    s.fieldDone = false;
    s.needsBarrage = false;
    startVolley(s.volley + 1, c.now + NEXT_VOLLEY);
  };

  // ---- roars and debris (leviathan.md 2.3) ----

  const randomRocks = (c: EncounterContext, n: number, avoid: Set<string>): Tile[] => {
    const all = floorTiles().filter((p) => !avoid.has(key(p)));
    const out: Tile[] = [];
    for (let i = 0; i < n && all.length; i++) out.push(all.splice(c.world.rng.int(all.length - 1), 1)[0]!);
    return out;
  };
  const inRange = (c: EncounterContext, r: { readonly x: readonly number[]; readonly y: readonly number[] }): Tile =>
    tile(r.x[0]! + c.world.rng.int(r.x[1]! - r.x[0]!), r.y[0]! + c.world.rng.int(r.y[1]! - r.y[0]!));

  /** A fall of debris: stay rocks on you (a + of five awakened), the first roar's two foretelling ones, breaks. */
  const fall = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    const stays: Tile[] = (mode === 'Awakened' ? PLUS : [[0, 0] as const]).map(([dx, dy]) => tile(p.x + dx, p.y + dy)).filter((q) => onFloor(q.x, q.y));
    if (s.roars === 0 && s.phase === 'volley') {
      const f = s.nextSpecial === 'lightning' ? [FIRST_STAYS.eastWest.west, FIRST_STAYS.eastWest.east] : [FIRST_STAYS.northSouth.north, FIRST_STAYS.northSouth.south];
      for (const r of f) stays.push(inRange(c, r));
    }
    const taken = new Set(stays.map(key));
    const breaks = randomRocks(c, range(c, BREAK_ROCKS), taken);
    for (const q of stays) c.mapAnim(q, pick(c, SPOT.rockStay), 0, STAY_DELAY);
    s.falls.push({ tiles: stays, stays, land: c.now + landAfter(STAY_DELAY) });
    const byDelay = new Map<number, Tile[]>();
    for (const q of breaks) {
      const d = pick(c, BREAK_DELAYS);
      c.mapAnim(q, pick(c, SPOT.rockBreak), 0, d);
      byDelay.set(d, [...(byDelay.get(d) ?? []), q]);
    }
    for (const [d, tiles] of byDelay) s.falls.push({ tiles, stays: [], land: c.now + landAfter(d) });
  };

  /** The debris field ending a volley: its synth, the chip a tick later, the rocks. */
  const debrisField = (c: EncounterContext): void => {
    synth(c, SOUND.field);
    typeless(c, 'The Leviathan roar', ROAR_CHIP, c.now + ROAR_CHIP_DELAY);
    fall(c);
  };

  const roar = (c: EncounterContext, withField: boolean): void => {
    const boss = s.boss!;
    c.playSeq(refOf(boss), SEQ.roar);
    synth(c, SOUND.roar);
    if (withField) debrisField(c);
    s.roars++;
    s.log.push({ tick: c.now, what: 'roar' });
  };

  const fallTick = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    for (const f of s.falls.filter((x) => x.land === c.now)) {
      for (const q of f.stays) {
        if (!s.rubble.has(key(q))) {
          s.rubble.set(key(q), q);
          c.addLoc({ id: RUBBLE.id, tile: q, shape: RUBBLE.shape, rotation: c.world.rng.int(3) });
        }
      }
      for (const q of f.tiles) {
        area(c, q, SOUND.rockA);
        area(c, q, SOUND.rockB);
      }
      if (!c.world.player.dead && f.tiles.some((q) => same(q, p))) {
        typeless(c, 'Falling debris', ROCK_HIT, c.now);
        synth(c, SOUND.rockHit);
      }
    }
    s.falls = s.falls.filter((x) => x.land > c.now);
  };

  // ---- stun and the weak spot (leviathan.md 2.2) ----

  const stun = (c: EncounterContext): void => {
    if (s.phase !== 'volley' || !alive()) return;
    s.phase = 'stunned';
    s.stunAt = c.now;
    s.stunFrom = c.world.player.tile;
    s.needsBarrage = false;
    c.message(MESSAGES.stun);
    c.playSeq(refOf(s.boss!), SEQ.orbEnd);
    at(c.now + 1, (cc) => s.boss && cc.spotAnim(refOf(s.boss), SPOT.stun, 0, 30), -1);
    s.log.push({ tick: c.now, what: 'stun' });
    const g = ++gen;
    at(c.now + STUN_TICKS[mode] + 1, (cc) => {
      if (s.phase !== 'stunned') return;
      // The volley goes on where it stopped (REC awakened); a finished one roars.
      s.phase = 'volley';
      s.nextOrb = cc.now;
    }, g);
  };

  /** Behind the boss: more than 90 degrees from where you stood when it was stunned (UNVERIFIED rule, 2/2). */
  const behind = (p: Tile): boolean => {
    const f = s.stunFrom;
    if (!f) return false;
    return (f.x - CENTRE.x) * (p.x - CENTRE.x) + (f.y - CENTRE.y) * (p.y - CENTRE.y) < 0;
  };

  const weakSpot = (c: EncounterContext): void => {
    s.phase = 'special';
    s.special = s.nextSpecial;
    s.nextSpecial = s.special === 'lightning' ? 'smoke' : 'lightning';
    s.specialAt = c.now;
    s.specials++;
    c.message(MESSAGES.weakSpot);
    c.message(s.special === 'lightning' ? MESSAGES.lightning : MESSAGES.smoke);
    c.playSeq(refOf(s.boss!), SEQ.roar);
    synth(c, SOUND.roar);
    if (s.special === 'lightning') synth(c, SOUND.lightning);
    s.log.push({ tick: c.now, what: s.special });
    const g = ++gen;
    if (s.special === 'lightning') lightning(c, g);
    else smoke(c, g);
  };

  const endSpecial = (c: EncounterContext, next: number): void => {
    s.special = null;
    if (s.enragePending) return enrage(c);
    s.phase = 'volley';
    startVolley(s.specials, next);
  };

  // ---- lightning (leviathan.md 2.5) ----

  const lightning = (c: EncounterContext, g: number): void => {
    const w = c.now;
    at(w + LIGHTNING.start, (cc) => {
      cc.playSeq(refOf(s.boss!), SEQ.beamStart);
      synth(cc, SOUND.charge);
    }, g);
    at(w + LIGHTNING.beam - 1, (cc) => void (s.aim = cc.world.player.tile), g);
    at(w + LIGHTNING.beam, () => {
      s.beamDir = dirOf(s.aim ?? ctx.world.player.tile) - BEAM_BEHIND;
      s.beamUntil = w + LIGHTNING.beam + LIGHTNING.beamTicks - 1;
      s.beamHold = false;
    }, g);
    for (let k = SPARK.first; k < LIGHTNING.beam + LIGHTNING.beamTicks; k += SPARK.every) at(w + k, (cc) => sparks(cc), g);
    at(w + LIGHTNING.end, (cc) => cc.playSeq(refOf(s.boss!), SEQ.specialEnd), g);
    at(w + LIGHTNING.next, (cc) => endSpecial(cc, cc.now), g);
  };

  const beamTick = (c: EncounterContext): void => {
    if (s.special !== 'lightning' || c.now < s.specialAt + LIGHTNING.beam || c.now > s.beamUntil) return;
    const boss = s.boss!;
    const holding = s.beamHold;
    if (c.now > s.specialAt + LIGHTNING.beam && !holding) s.beamDir = (s.beamDir + 1) % BEAM_DIRS;
    s.beamHold = false;
    const tiles = beamTiles(s.beamDir);
    c.playSeq(refOf(boss), SEQ.beamLoop);
    c.spotAnim(refOf(boss), SPOT.beam, 0);
    synth(c, SOUND.beam);
    for (const q of tiles) if (onFloor(q.x, q.y)) c.mapAnim(q, SPOT.beamTile, 0, 2 * cheb(q, CENTRE));
    const p = c.world.player.tile;
    // It holds one tick after a hit, then moves on (REC 5/5; a second hit on the hold tick UNVERIFIED: none).
    if (!holding && !c.world.player.dead && tiles.some((q) => same(q, p))) {
      typeless(c, 'The Leviathan lightning', BEAM_HIT, c.now);
      s.beamHold = true;
    }
  };

  const ring = (): Tile[] => floorTiles().filter((q) => {
    const d = cheb(q, CENTRE);
    return d >= 6 && d <= 7;
  });
  const sparks = (c: EncounterContext): void => {
    const n = SPARK.min + c.world.rng.int(SPARK.max - SPARK.min);
    const pool = ring();
    for (let i = 0; i < n && pool.length; i++) {
      const q = pool.splice(c.world.rng.int(pool.length - 1), 1)[0]!;
      const j = c.world.rng.int(SPARK.starts.length - 1);
      const st = SPARK.starts[j]!, et = SPARK.ends[j]!;
      c.projectileToTile({ spotAnimId: SPOT.spark, source: refOf(s.boss!), sourceTile: CENTRE, targetTile: q, startCycle: st, endCycle: et, startHeight: SPARK.startHeight, endHeight: 0, slope: SPARK.slope, progress: SPARK.progress });
      c.mapAnim(q, SPOT.sparkMark, 0, (st * 3) / 2);
      s.sparks.push({ tile: q, land: c.now + et / 30 });
    }
  };
  const sparkTick = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    for (const sp of s.sparks.filter((x) => x.land === c.now)) {
      c.mapAnim(sp.tile, SPOT.sparkLand, 0);
      area(c, sp.tile, SOUND.spark);
      if (!c.world.player.dead && same(sp.tile, p)) typeless(c, 'Lightning spark', SPARK_HIT, c.now);
    }
    s.sparks = s.sparks.filter((x) => x.land > c.now);
  };

  // ---- smoke blast (leviathan.md 2.6) ----

  const smoke = (c: EncounterContext, g: number): void => {
    const w = c.now;
    at(w + SMOKE.start, (cc) => {
      cc.playSeq(refOf(s.boss!), SEQ.spitStart);
      synth(cc, SOUND.spit);
    }, g);
    for (let i = 0; i < SMOKE.throws; i++) {
      at(w + SMOKE.throwFrom + i, (cc) => {
        const q = cc.world.player.tile;
        if (i < SMOKE.throws - 1) cc.playSeq(refOf(s.boss!), SEQ.spitLoop);
        synth(cc, SOUND.throw);
        cc.projectileToTile({ spotAnimId: SPOT.thrown, source: refOf(s.boss!), sourceTile: CENTRE, targetTile: q, startCycle: 0, endCycle: THROWN.end, startHeight: THROWN.startHeight, endHeight: THROWN.endHeight, slope: THROWN.slope, progress: THROWN.progress });
        s.thrown.push({ tile: q, land: cc.now + THROWN.land });
      }, g);
    }
    at(w + SMOKE.explode, (cc) => {
      cc.playSeq(refOf(s.boss!), SEQ.explode);
      cc.spotAnim(refOf(s.boss!), SPOT.explode, 0);
      synth(cc, SOUND.smokeCharge);
    }, g);
    at(w + SMOKE.blast, (cc) => blast(cc), g);
    at(w + SMOKE.next, (cc) => endSpecial(cc, cc.now), g);
  };

  const thrownTick = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    for (const th of s.thrown.filter((x) => x.land === c.now)) {
      c.mapAnim(th.tile, SPOT.thrownLand, 0);
      area(c, th.tile, SOUND.rockA);
      area(c, th.tile, SOUND.rockB);
      if (!s.rubble.has(key(th.tile))) {
        s.rubble.set(key(th.tile), th.tile);
        c.addLoc({ id: RUBBLE.id, tile: th.tile, shape: RUBBLE.shape, rotation: 0 });
      }
      if (!c.world.player.dead && same(th.tile, p)) {
        typeless(c, 'Thrown debris', ROCK_HIT, c.now);
        synth(c, SOUND.rockHit);
      }
    }
    s.thrown = s.thrown.filter((x) => x.land > c.now);
  };

  /** Safe behind rubble: a rubble tile on the line from the centre to you. */
  const shadowed = (p: Tile): boolean => lineTiles(p).some((q) => s.rubble.has(key(q)));

  const blast = (c: EncounterContext): void => {
    const boss = s.boss!;
    c.playSeq(refOf(boss), SEQ.specialEnd);
    c.spotAnim(refOf(boss), SPOT.blastEnd, 0);
    synth(c, SOUND.blast);
    for (const q of floorTiles()) if (!shadowed(q) && !s.rubble.has(key(q))) c.mapAnim(q, SPOT.blastTile, 0, 3 * cheb(q, CENTRE));
    const p = c.world.player.tile;
    if (!c.world.player.dead && !shadowed(p)) typeless(c, 'The Leviathan smoke blast', smokeHit(mode), c.now);
    s.log.push({ tick: c.now, what: 'blast' });
    // An enrage reached during the special waits for the blast (W).
    if (s.enragePending) enrage(c);
  };

  // ---- enrage (leviathan.md 2.7) ----

  const enrage = (c: EncounterContext): void => {
    s.enragePending = false;
    s.special = null;
    gen++;
    s.phase = 'enrage';
    s.enrageAt = c.now;
    s.needsBarrage = false;
    s.sparks = [];
    roar(c, true);
    // The enrage roar sends its synth twice [REC N t217, t1015].
    synth(c, SOUND.roar);
    s.enrageMsg = c.now + ENRAGE_MSG[mode];
    s.nextOrb = c.now + ENRAGE_FIRST_ORB;
    const g = gen;
    at(s.enrageMsg, (cc) => {
      cc.message(MESSAGES.enrage);
      const free = (corner: Tile): boolean => {
        for (let dy = 0; dy < PATHFINDER_SIZE; dy++) for (let dx = 0; dx < PATHFINDER_SIZE; dx++) if (s.rubble.has(key(tile(corner.x + dx, corner.y + dy)))) return false;
        return true;
      };
      const i = PATHFINDER_CORNERS.findIndex(free);
      s.pathfinderCorner = i < 0 ? 0 : i;
      s.pathfinder = cc.spawnNpc(pathfinderSpawn(PATHFINDER_CORNERS[s.pathfinderCorner]!));
      cc.playSeq(refOf(s.pathfinder), SEQ.pathfinderSpawn);
      s.log.push({ tick: cc.now, what: 'pathfinder', tile: s.pathfinder.tile });
    }, g);
    s.log.push({ tick: c.now, what: 'enrage' });
  };

  const enrageTick = (c: EncounterContext): void => {
    const v = ENRAGE_VOLLEY[mode];
    if (c.now === s.nextOrb) s.nextOrb = c.now + attackSlot(c, v);
    const since = c.now - s.enrageMsg;
    if (s.enrageMsg >= 0 && since >= ENRAGE_FALL.first && (since - ENRAGE_FALL.first) % ENRAGE_FALL.every === 0) fall(c);
    const pf = s.pathfinder;
    if (pf && since >= PATHFINDER_MOVE) {
      // Clockwise round the corners, a tile a tick.
      let target = PATHFINDER_CORNERS[(s.pathfinderCorner + 1) % PATHFINDER_CORNERS.length]!;
      if (same(pf.tile, target)) {
        s.pathfinderCorner = (s.pathfinderCorner + 1) % PATHFINDER_CORNERS.length;
        target = PATHFINDER_CORNERS[(s.pathfinderCorner + 1) % PATHFINDER_CORNERS.length]!;
      }
      c.moveNpc(pf, tile(pf.tile.x + Math.sign(target.x - pf.tile.x), pf.tile.y + Math.sign(target.y - pf.tile.y)), 'walk');
    }
  };

  // ---- tornado (awakened, leviathan.md 2.8) ----

  const tornadoTick = (c: EncounterContext): void => {
    const tn = s.tornado;
    if (!tn || c.world.player.dead) return;
    const p = c.world.player.tile;
    if (c.now < s.tornadoRest) return;
    if (same(tn.tile, p)) {
      c.spotAnim(refOf(tn), SPOT.tornado, 0);
      area(c, p, SOUND.tornado);
      typeless(c, 'Tornado', TORNADO_HIT, c.now);
      s.tornadoRest = c.now + TORNADO.rest;
      s.log.push({ tick: c.now, what: 'tornadoHit' });
      return;
    }
    c.moveNpc(tn, tile(tn.tile.x + Math.sign(p.x - tn.tile.x), tn.tile.y + Math.sign(p.y - tn.tile.y)), 'walk');
  };

  const spawnTornado = (c: EncounterContext): void => {
    if (s.tornado || mode !== 'Awakened' || !opts.tornado) return;
    s.tornado = c.spawnNpc(tornadoSpawn(pick(c, TORNADO.spawns)));
    s.log.push({ tick: c.now, what: 'tornado', tile: s.tornado.tile });
  };

  // ---- death (leviathan.md 2.9) ----

  const die = (c: EncounterContext, npc: NpcState): void => {
    s.phase = 'dead';
    s.deathAt = c.now;
    gen++;
    s.falls = [];
    s.sparks = [];
    s.thrown = [];
    s.needsBarrage = false;
    c.playSeq(refOf(npc), SEQ.death);
    area(c, CENTRE, SOUND.death);
    for (const n of [s.pathfinder, s.tornado]) if (n) c.despawnNpc(n);
    s.pathfinder = null;
    s.tornado = null;
    // The rubble goes 7 ticks after the kill (W; REC timing).
    at(c.now + RUBBLE_CLEAR_AFTER_DEATH, (cc) => {
      for (const q of s.rubble.values()) {
        cc.removeLoc(q, RUBBLE.shape);
        cc.mapAnim(q, SPOT.rubbleWipe, 0);
      }
      s.rubble.clear();
    }, -1);
    at(c.now + DESPAWN_AFTER_DEATH, (cc) => {
      cc.despawnNpc(npc);
      s.boss = null;
      s.phase = 'gone';
      cc.message(`Your Leviathan${mode === 'Awakened' ? ' (Awakened)' : ''} kill count is: <col=ff0000>1</col>.`);
    }, -1);
  };

  // ---- controller ----

  const bossController: NpcController = {
    tick() {},
    modifyIncoming(_npc, hit, c) {
      if (hit.source.kind !== 'player') return hit.damage;
      if (s.phase === 'stunned') return behind(c.world.player.tile) ? hit.damage : Math.min(hit.damage, STUN_CAP);
      if (s.phase === 'special') return hit.damage - Math.floor(hit.damage * SPECIAL_REDUCTION);
      return hit.damage;
    },
    onHit(npc, _damage, _before, c, source) {
      if (source.kind === 'player') area(c, CENTRE, SOUND.hurt);
      if (npc.hp <= 0) return;
      if (source.kind === 'player' && s.phase === 'stunned' && behind(c.world.player.tile)) weakSpot(c);
      if (mode === 'Awakened' && npc.hp <= hpOf(mode) * TORNADO.share) spawnTornado(c);
      if (npc.hp <= threshold && s.phase !== 'enrage' && s.enrageAt < 0) {
        if (s.special === 'smoke') s.enragePending = true;
        else enrage(c);
      }
    },
    onDeath(npc, c) {
      die(c, npc);
    },
  };

  return {
    state: s,
    opts,
    onTickStart(c) {
      const due = schedule.filter((ev) => ev.tick === c.now);
      for (let i = schedule.length - 1; i >= 0; i--) if (schedule[i]!.tick <= c.now) schedule.splice(i, 1);
      for (const e of due) if (e.gen === -1 || e.gen === gen) e.run(c);
      fallTick(c);
      sparkTick(c);
      thrownTick(c);
      if (!alive() || c.world.player.dead) return;
      if (s.phase === 'volley') volleyTick(c);
      if (s.phase === 'special') beamTick(c);
      if (s.phase === 'enrage') enrageTick(c);
      if (mode === 'Awakened') tornadoTick(c);
    },
    controller(npc) {
      return s.boss && npc.index === s.boss.index ? bossController : undefined;
    },
    status: () => (s.phase === 'gone' ? 'won' : 'running'),
    practice(id, c) {
      if (!alive()) return;
      if (id === 'stun') {
        if (s.phase === 'volley') stun(c);
      } else if (id === 'enrage') {
        if (s.enrageAt < 0) {
          c.setNpcHp(s.boss!, threshold);
          if (mode === 'Awakened') spawnTornado(c);
          enrage(c);
        }
      } else if (id === 'fast') {
        if (s.phase === 'volley') startVolley(5, c.now + 1);
      } else if (id === 'tornado') {
        if (s.boss!.hp > hpOf(mode) * TORNADO.share) c.setNpcHp(s.boss!, Math.floor(hpOf(mode) * TORNADO.share));
        spawnTornado(c);
      }
    },
    onPlayerAttack(target, c, spell) {
      if (!s.boss || target.index !== s.boss.index || spell === undefined || !SHADOW_SPELLS.has(spell)) return;
      at(c.now + STUN_DELAY, (cc) => stun(cc), -1);
    },
  };
}
