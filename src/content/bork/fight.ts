// The running Bork and the Smorks fight, solo (docs/bosses/bork.md). Bork walks after the player and beats his drum
// twice per attack; the Smorks' cannon fires ranged / magic shots, a napalm (oil on the floor) and a big bomb in a
// 6-shot cycle. A big bomb landing on Bork stuns him, then he stomps the room four times; missed, he stomps 10 ticks
// after the shot. Tiles the Smorks hide from him are safe from beats and slams. Every 25% the Smorks lose speeds both up.
// Napalm and oil burn; unprayed ranged shots can bleed, unprayed magic shots can boost a style; melee on the stunned Bork always hits.

import type { ActorRef, EncounterContext, EncounterInstance, HitSpec, NpcController, NpcState, Tile } from '../../shared';
import {
  BEAT2, BEAT_MAX, BEAT_MIN, BEAT_ORIGIN, BEAT_PRAYED, BEAT_REACH, BOMB_FLIGHT, BOMB_SPLASH_SIZES, FEET, FIRE_DELAY_PER_TILE, GONG_AFTER_STOMP, NAPALM_CORE,
  NAPALM_SIDES, NAPALM_VOICES, SHOT_SYNTH, SMORKS_DEATH_SPOTS, SMORKS_HOLD_FROM, BOMB_LAND, BOMB_MAX, BOMB_POS, BOMB_SAY, BORK_GONE, BORK_SIZE, CYCLE,
  ENDLESS_STOMP_GAP, ENRAGE, ENRAGED_PRAYED, FIRST_GONG, FIRST_SHOT, FLAT_ARMOUR, FLOOR, LINES, MISS, NAPALM_FLIGHT, NAPALM_LAND, NAPALM_MAX, NAPALM_MIN,
  NAPALM_POS, NAPALM_SAY, NO_ARMOUR_TICKS, OIL_HIT, OIL_LOC, OIL_ON_BORK, OIL_SHAPE, OIL_TICKS, PLAYER_START, SEQ, SHOT, SHOT_END, SHOT_MAX,
  SHOT_PRAYED, SLAMS, SLAM_MAX, SLAM_MIN, SLAM_PRAYED, SMORKS_FLAT_ARMOUR, SMORKS_SIZE, SMORKS_TILE, SOUND, SPEEDS, SPOT, START_TICK, STUN, TIER_AT,
  TIER_LINES, WIN_AFTER, afterBomb, afterNapalm, borkSpawn, smorksSpawn, ALWAYS_HIT_TICKS, BLEED, BUFF, BURN,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const tile = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const key = (t: Tile): string => `${t.x},${t.y}`;

/** Edge to edge, Chebyshev: 0 under the footprint, 1 beside it (diagonals too). */
export const edgeDistance = (sw: Tile, size: number, p: Tile): number =>
  Math.max(sw.x - p.x, 0, p.x - (sw.x + size - 1), sw.y - p.y, 0, p.y - (sw.y + size - 1));

/** A tile of the open floor (the corners and the Smorks' 3x3 are not). */
export function onFloor(t: Tile): boolean {
  if (t.x < FLOOR.x0 || t.x > FLOOR.x1 || t.y < FLOOR.y0 || t.y > FLOOR.y1) return false;
  if ((t.x === FLOOR.x0 || t.x === FLOOR.x1) && (t.y === FLOOR.y0 || t.y === FLOOR.y1)) return false;
  return edgeDistance(SMORKS_TILE, SMORKS_SIZE, t) > 0;
}

const FLOOR_TILES: readonly Tile[] = (() => {
  const out: Tile[] = [];
  for (let x = FLOOR.x0; x <= FLOOR.x1; x++) for (let y = FLOOR.y0; y <= FLOOR.y1; y++) if (onFloor(tile(x, y))) out.push(tile(x, y));
  return out;
})();

const onSmorks = (x: number, y: number): boolean =>
  x >= SMORKS_TILE.x && x < SMORKS_TILE.x + SMORKS_SIZE && y >= SMORKS_TILE.y && y < SMORKS_TILE.y + SMORKS_SIZE;

/** The game's projectile line of sight from tile s to tile d (fixed-point ray, 16-bit fraction), the Smorks' 3x3 the only blocker. */
export function lineOfSight(sx: number, sy: number, dx: number, dy: number): boolean {
  if (sx === dx && sy === dy) return true;
  if (onSmorks(sx, sy)) return false;
  const blocks = (x: number, y: number): boolean => (x !== dx || y !== dy) && onSmorks(x, y);
  const ddx = dx - sx;
  const ddy = dy - sy;
  // The major axis steps a tile at a time; the minor axis carries a 16.16 position started on the tile's middle.
  const run = (major0: number, major1: number, minor0: number, dMajor: number, dMinor: number, at: (major: number, minor: number) => boolean): boolean => {
    const step = dMajor >= 0 ? 1 : -1;
    let scaled = minor0 * 65536 + 0x8000 + (dMinor >= 0 ? 0 : -1);
    const tangent = Math.trunc((dMinor * 65536) / Math.abs(dMajor));
    for (let m = major0; m !== major1;) {
      m += step;
      const c = scaled >>> 16;
      if (at(m, c)) return false;
      scaled += tangent;
      const n = scaled >>> 16;
      if (n !== c && at(m, n)) return false;
    }
    return true;
  };
  return Math.abs(ddx) > Math.abs(ddy)
    ? run(sx, dx, sy, ddx, ddy, (x, y) => blocks(x, y))
    : run(sy, dy, sx, ddy, ddx, (y, x) => blocks(x, y));
}

/** The Smorks hide tile t from Bork on `bork`: no line of sight either way between it and any tile of his middle 2x2 (data.ts shadow). */
export function sheltered(bork: Tile, t: Tile): boolean {
  for (let a = 1; a <= 2; a++) {
    for (let b = 1; b <= 2; b++) {
      const x = bork.x + a;
      const y = bork.y + b;
      if (lineOfSight(x, y, t.x, t.y) || lineOfSight(t.x, t.y, x, y)) return false;
    }
  }
  return true;
}

const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** The napalm's flight from the Smorks' centre tile to `target` as one of 8 directions, 0 = north, clockwise. */
export function flightOctant(target: Tile): number {
  const fx = SMORKS_TILE.x + 1;
  const fy = SMORKS_TILE.y + 1;
  return (((Math.round(Math.atan2(target.x - fx, target.y - fy) / (Math.PI / 4)) % 8) + 8) % 8);
}

/** Tiles a napalm splashes round `target` (data.ts NAPALM_CORE / NAPALM_SIDES; rnd in [0, 1)); `oiled` tiles drop out. */
export function napalmTiles(target: Tile, rnd: () => number, oiled: ReadonlySet<string> = new Set()): Tile[] {
  const o = flightOctant(target);
  const diagonal = o % 2 === 1;
  const offsets: (readonly [number, number])[] = [...(diagonal ? NAPALM_CORE.diagonal : NAPALM_CORE.straight)];
  for (const [x, y, pct] of diagonal ? NAPALM_SIDES.diagonal : NAPALM_SIDES.straight) if (rnd() * 100 < pct) offsets.push([x, y]);
  const out = new Map<string, Tile>();
  for (const [ox, oy] of offsets) {
    let x = ox;
    let y = oy;
    // A quarter turn clockwise per two directions.
    for (let i = 0; i < o >> 1; i++) [x, y] = [y, -x];
    const t = tile(target.x + x, target.y + y);
    if (onFloor(t) && !oiled.has(key(t))) out.set(key(t), t);
  }
  return [...out.values()];
}

/** A missed big bomb's splash: its tile and random free tiles of the 3x3 round it, 3-6 in all (data.ts BOMB_SPLASH_SIZES). */
export function bombTiles(target: Tile, rnd: () => number, oiled: ReadonlySet<string> = new Set()): Tile[] {
  const total = BOMB_SPLASH_SIZES.reduce((n, [, w]) => n + w, 0);
  let roll = rnd() * total;
  let size = BOMB_SPLASH_SIZES[BOMB_SPLASH_SIZES.length - 1]![0];
  for (const [n, w] of BOMB_SPLASH_SIZES) {
    if (roll < w) { size = n; break; }
    roll -= w;
  }
  const ring: Tile[] = [];
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    const t = tile(target.x + dx, target.y + dy);
    if ((dx || dy) && onFloor(t) && !oiled.has(key(t))) ring.push(t);
  }
  for (let i = ring.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [ring[i], ring[j]] = [ring[j]!, ring[i]!];
  }
  return [target, ...ring.slice(0, size - 1)];
}

/** Beat dust delay (cycles) on tile t for Bork standing on sw [REC]. */
export const beatDelay = (sw: Tile, t: Tile): number => Math.abs(t.x - sw.x - BEAT_ORIGIN) + Math.abs(t.y - sw.y - BEAT_ORIGIN);

/** The foot tile slam `i` (0..3) comes down on, Bork on sw facing the Smorks [REC]. */
export function slamFoot(sw: Tile, i: number): Tile {
  const ang = Math.atan2(SMORKS_TILE.y + SMORKS_SIZE / 2 - (sw.y + BORK_SIZE / 2), SMORKS_TILE.x + SMORKS_SIZE / 2 - (sw.x + BORK_SIZE / 2));
  const dir = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
  const [dx, dy] = FEET[dir]![i % 2]!;
  return tile(sw.x + dx, sw.y + dy);
}

export type BorkMode = 'chase' | 'stunned' | 'stomping' | 'dead';

/** Everything the tests read. */
export interface BorkState {
  bork: NpcState;
  smorks: NpcState;
  mode: BorkMode;
  /** 0..3: how many quarters of their hitpoints the Smorks have lost. */
  tier: number;
  gongAt: number;
  shotAt: number;
  /** Smork shots fired so far (the 6-shot cycle counts from the first). */
  shots: number;
  /** Cycle position of this cycle's big bomb. */
  bombPos: number;
  /** A napalm or big bomb announced, fired at shotAt. */
  announced: 'napalm' | 'bomb' | null;
  /** Bork's flat armour is 0 until this tick (stunned). */
  armourOffUntil: number;
  /** Every melee hit on Bork lands before this tick (stunned). */
  alwaysHitUntil: number;
  /** The Smorks wait for his beats to come back (a stun, or 11+ ticks into a stomp). */
  smorksHeld: boolean;
  /** A missed big bomb's stomp is on its way. */
  stompDue: boolean;
  /** Bumped by a stun and the stomp line: a second beat queued before it is dropped. */
  ringEpoch: number;
  enraged: boolean;
  oil: Map<string, { readonly tile: Tile; readonly until: number; readonly rotation: number }>;
  borkDeath: number;
  smorksDeath: number;
  /** Log of what happened, for the tests: tick and name. */
  log: { tick: number; what: string }[];
}

export type BorkInstance = EncounterInstance & { readonly state: BorkState };

export function createFight(ctx: EncounterContext): BorkInstance {
  const tasks: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void): void => void tasks.push({ tick, run });

  ctx.placePlayer(PLAYER_START);
  const bork = ctx.spawnNpc(borkSpawn());
  const smorks = ctx.spawnNpc(smorksSpawn());
  const s: BorkState = {
    bork, smorks, mode: 'chase', tier: 0, gongAt: Infinity, shotAt: Infinity, shots: 0, bombPos: BOMB_POS[0]!, announced: null, armourOffUntil: -1, alwaysHitUntil: -1,
    smorksHeld: false, stompDue: false, ringEpoch: 0, enraged: false, oil: new Map(), borkDeath: -1, smorksDeath: -1, log: [],
  };

  const rng = (c: EncounterContext) => c.world.rng;
  const between = (c: EncounterContext, [lo, hi]: readonly [number, number]): number => lo + rng(c).int(hi - lo);
  const pick = <T>(c: EncounterContext, list: readonly T[]): T => list[rng(c).int(list.length - 1)]!;
  const log = (c: EncounterContext, what: string): void => void s.log.push({ tick: c.now, what });
  const speed = (): number => SPEEDS[s.tier]!;
  const borkAlive = (): boolean => !s.bork.dead && s.borkDeath < 0;
  const smorksAlive = (): boolean => !s.smorks.dead && s.smorksDeath < 0;
  const centre = tile(SMORKS_TILE.x + 1, SMORKS_TILE.y + 1);
  const sound = (c: EncounterContext, at: Tile, [id, range]: readonly [number, number], delay = 0): void => c.soundAt(at, id, range, delay);
  const hit = (c: EncounterContext, from: NpcState, spec: Omit<HitSpec, 'source' | 'target'>): void => c.queueHit({ source: refOf(from), target: PLAYER, ...spec });

  // ---- Bork ----

  const dust = (c: EncounterContext, tiles: readonly Tile[], delayOf: (t: Tile) => number): void => {
    for (const t of tiles) c.mapAnim(t, SPOT.dust, 0, delayOf(t));
  };

  /** Floor tiles within `r` of Bork's footprint, not under it. */
  const around = (r: number): Tile[] => FLOOR_TILES.filter((t) => {
    const d = edgeDistance(s.bork.tile, BORK_SIZE, t);
    return d > 0 && d <= r;
  });

  /** Bork's middle tile: where the recorded beat and slam sounds play. */
  const mid = (): Tile => tile(s.bork.tile.x + BORK_SIZE / 2, s.bork.tile.y + BORK_SIZE / 2);

  const beat = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    const dist = edgeDistance(s.bork.tile, BORK_SIZE, p);
    const sw = s.bork.tile;
    log(c, 'gong');
    c.face(s.bork, PLAYER);
    c.playSeq(refOf(s.bork), SEQ.gong);
    sound(c, mid(), SOUND.gong);
    // First beat: every ring out to the player's distance (data.ts BEAT_REACH), less the Smorks' shadow.
    const tiles = around(Math.max(1, Math.min(dist, BEAT_REACH))).filter((t) => !sheltered(sw, t));
    dust(c, tiles, (t) => beatDelay(sw, t));
    // Under him counts as hit (UNVERIFIED, one recorded case).
    if (dist === 0 || tiles.some((t) => t.x === p.x && t.y === p.y)) beatHit(c, 'Bork drum beat');
    s.gongAt = c.now + speed();
    const epoch = s.ringEpoch;
    at(c.now + BEAT2, (cc) => {
      if (!borkAlive() || epoch !== s.ringEpoch) return;
      // Second beat: beside him only, read on the player's tile at the end of the tick before [REC].
      const q = cc.world.player.tile;
      const sw2 = s.bork.tile;
      sound(cc, mid(), SOUND.gong);
      dust(cc, around(1), (t) => beatDelay(sw2, t));
      if (edgeDistance(sw2, BORK_SIZE, q) <= 1) beatHit(cc, 'Bork second beat');
    });
  };

  const beatHit = (c: EncounterContext, label: string): void =>
    hit(c, s.bork, {
      style: 'melee', meleeType: 'crush', minHit: BEAT_MIN, maxHit: BEAT_MAX, prayed: { minHit: BEAT_PRAYED[0], maxHit: BEAT_PRAYED[1] }, prayerTick: c.now,
      applyTick: c.now, accuracy: 'always', blockedByPrayer: true, capped: true, label,
    });

  const stomp = (c: EncounterContext, shadow: boolean): void => {
    const b = s.bork;
    log(c, 'stomp');
    c.playSeq(refOf(b), SEQ.stomp);
    c.spotAnim(refOf(b), SPOT.stomp, 0);
    SLAMS.forEach((k, i) => at(c.now + k, (cc) => slam(cc, shadow, i)));
    at(c.now + 6, (cc) => {
      if (!borkAlive()) return;
      cc.playSeq(refOf(b), SEQ.stompOut);
      cc.spotAnim(refOf(b), SPOT.stomp, 0);
    });
    if (!shadow) return;
    // The Smorks wait from 11 in; solo there is no new target and the beats come back 15 after the stomp.
    at(c.now + SMORKS_HOLD_FROM, () => void (!s.enraged && (s.smorksHeld = true)));
    at(c.now + GONG_AFTER_STOMP, (cc) => borkAlive() && smorksAlive() && chase(cc, cc.now));
  };

  const slam = (c: EncounterContext, shadow: boolean, i: number): void => {
    if (!borkAlive()) return;
    log(c, 'slam');
    const b = s.bork.tile;
    const foot = slamFoot(b, i);
    // Dust under him too [REC every slam]; the room's open floor includes his tiles.
    const hitTiles = FLOOR_TILES.filter((t) => edgeDistance(b, BORK_SIZE, t) === 0 || !(shadow && sheltered(b, t)));
    sound(c, mid(), SOUND.gong);
    dust(c, hitTiles, (t) => Math.abs(t.x - foot.x) + Math.abs(t.y - foot.y));
    // Read on the player's tile at the end of the tick before [REC]; under him is dusted, so hit.
    const p = c.world.player.tile;
    if (shadow && sheltered(b, p) && edgeDistance(b, BORK_SIZE, p) > 0) return;
    hit(c, s.bork, {
      style: 'melee', meleeType: 'crush', minHit: SLAM_MIN, maxHit: SLAM_MAX, prayed: { minHit: SLAM_PRAYED[0], maxHit: SLAM_PRAYED[1] }, prayerTick: c.now,
      applyTick: c.now, accuracy: 'always', blockedByPrayer: true, capped: true, label: 'Bork stomp',
    });
  };

  const stun = (c: EncounterContext): void => {
    const b = s.bork;
    log(c, 'stun');
    s.mode = 'stunned';
    s.gongAt = Infinity;
    s.ringEpoch++;
    s.armourOffUntil = c.now + NO_ARMOUR_TICKS;
    s.alwaysHitUntil = c.now + ALWAYS_HIT_TICKS;
    c.playSeq(refOf(b), SEQ.stun);
    c.spotAnim(refOf(b), SPOT.stun, 0);
    c.say(b, LINES.stunned);
    if (smorksAlive()) c.say(s.smorks, pick(c, LINES.smorksSorry));
    for (const snd of [SOUND.stun, SOUND.stunCrash, SOUND.stunVoice, SOUND.stunRumble]) sound(c, mid(), snd);
    // The Smorks hold fire until his beats come back.
    if (smorksAlive() && !s.enraged) {
      s.smorksHeld = true;
      s.announced = null;
    }
    const t0 = c.now;
    at(t0 + STUN.angry, (cc) => {
      if (!borkAlive()) return;
      s.mode = 'stomping';
      cc.say(b, LINES.angry);
      cc.playSeq(refOf(b), SEQ.stompIn);
    });
    at(t0 + STUN.stomp, (cc) => borkAlive() && stomp(cc, smorksAlive()));
  };

  /** A missed big bomb: he walks and beats on until the line 7 after the shot, and stomps 10 after it. */
  const missStomp = (c: EncounterContext, shot: number): void => {
    s.stompDue = true;
    at(shot + MISS.say, (cc) => {
      if (!borkAlive()) return;
      cc.say(s.bork, LINES.stompTime);
      s.gongAt = Infinity;
      s.ringEpoch++;
    });
    at(shot + MISS.say + 1, () => void (s.mode = 'stomping'));
    at(shot + MISS.stomp, (cc) => {
      s.stompDue = false;
      if (borkAlive()) stomp(cc, smorksAlive());
    });
  };

  const chase = (c: EncounterContext, gongAt: number): void => {
    s.mode = 'chase';
    s.gongAt = gongAt;
    c.setTarget(s.bork, PLAYER);
    c.face(s.bork, PLAYER);
    if (!s.smorksHeld) return;
    // The Smorks' next shot is one beat after his.
    s.smorksHeld = false;
    if (smorksAlive() && !s.enraged) {
      s.shotAt = gongAt + speed();
      s.announced = null;
    }
  };

  /** The Smorks are dead and he is not: one stomp after another, no shelter [W]. */
  const endlessStomp = (c: EncounterContext): void => {
    if (!borkAlive()) return;
    s.mode = 'stomping';
    s.gongAt = Infinity;
    stomp(c, false);
    at(c.now + ENDLESS_STOMP_GAP, endlessStomp);
  };

  const borkTurn = (c: EncounterContext): void => {
    if (!borkAlive() || s.mode !== 'chase') return;
    // He beats and steps on the same tick; the beat reads his tile before the step [REC 12 of 12 beats 2+ tiles off].
    if (c.now >= s.gongAt) beat(c);
    if (edgeDistance(s.bork.tile, BORK_SIZE, c.world.player.tile) > 1) c.stepToward(s.bork, c.world.player.tile);
  };

  // ---- the Smorks ----

  /** 1-based position of the next shot in the 6-shot cycle. */
  const nextPos = (): number => (s.shots % CYCLE) + 1;

  const smorksTurn = (c: EncounterContext): void => {
    if (!smorksAlive() || s.smorksHeld || c.now < s.shotAt || c.world.player.dead) return;
    const pos = nextPos();
    if (pos === 1 && s.announced === null) s.bombPos = pick(c, BOMB_POS);
    const special = pos === NAPALM_POS ? 'napalm' : pos === s.bombPos && !s.enraged && borkAlive() ? 'bomb' : null;
    if (special && s.announced !== special) {
      s.announced = special;
      if (special === 'napalm') {
        c.say(s.smorks, pick(c, LINES.napalm));
        sound(c, centre, [pick(c, NAPALM_VOICES), 15]);
        s.shotAt = c.now + NAPALM_SAY;
      } else {
        c.say(s.smorks, LINES.bomb);
        s.shotAt = c.now + BOMB_SAY;
      }
      return;
    }
    s.announced = null;
    s.shots++;
    c.face(s.smorks, PLAYER);
    if (special === 'napalm') return fireNapalm(c);
    if (special === 'bomb') return fireBomb(c);
    fireShot(c);
  };

  const shotFlight = (): number => (s.enraged ? SHOT_END[ENRAGE.speed]! : SHOT_END[speed()]!);

  const fireShot = (c: EncounterContext): void => {
    const magic = rng(c).int(1) === 1;
    log(c, magic ? 'magic' : 'ranged');
    c.playSeq(refOf(s.smorks), SEQ.cannon);
    const end = shotFlight();
    c.projectile({
      spotAnimId: magic ? SPOT.magicShot : SPOT.rangedShot, source: refOf(s.smorks), sourceTile: centre, target: PLAYER, startCycle: SHOT.start,
      endCycle: end, startHeight: SHOT.startHeight, endHeight: SHOT.endHeight, slope: SHOT.slope, progress: SHOT.progress,
    });
    if (magic) c.spotAnim(PLAYER, SPOT.magicHit, 0, end);
    c.sound(magic ? SHOT_SYNTH.magic : SHOT_SYNTH.ranged);
    c.sound(SHOT_SYNTH.impact, end);
    const land = c.now + Math.floor(end / 30);
    hit(c, s.smorks, {
      style: magic ? 'magic' : 'ranged', maxHit: SHOT_MAX, prayed: { minHit: 0, maxHit: s.enraged ? ENRAGED_PRAYED : SHOT_PRAYED }, prayerTick: land,
      applyTick: land, accuracy: 'roll', blockedByPrayer: true, capped: true, label: magic ? 'Smorks magic' : 'Smorks ranged',
    });
    s.shotAt = c.now + (s.enraged ? ENRAGE.speed : speed());
  };

  const fireNapalm = (c: EncounterContext): void => {
    log(c, 'napalm');
    const target = c.world.player.tile;
    c.playSeq(refOf(s.smorks), SEQ.cannon);
    c.projectileToTile({
      spotAnimId: SPOT.napalm, source: refOf(s.smorks), sourceTile: centre, targetTile: target, startCycle: NAPALM_FLIGHT.start, endCycle: NAPALM_FLIGHT.end,
      startHeight: NAPALM_FLIGHT.startHeight, endHeight: NAPALM_FLIGHT.endHeight, slope: NAPALM_FLIGHT.slope, progress: NAPALM_FLIGHT.progress,
    });
    sound(c, centre, SOUND.napalmLaunch);
    c.mapAnim(target, SPOT.napalmShadow, 0);
    at(c.now + NAPALM_LAND, (cc) => {
      const splash = napalmTiles(target, () => rng(cc).next(), new Set(s.oil.keys()));
      at(cc.now + 1, (c2) => oil(c2, splash));
      sound(cc, target, SOUND.napalmLand);
      fire(cc, splash, (t) => FIRE_DELAY_PER_TILE * cheb(t, target));
      // The blast: a player on any splashed tile, read at the end of the tick before [REC].
      const p = cc.world.player.tile;
      if (splash.some((t) => t.x === p.x && t.y === p.y)) {
        hit(cc, s.smorks, {
          style: 'typeless', minHit: NAPALM_MIN, maxHit: NAPALM_MAX, prayerTick: cc.now, applyTick: cc.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Smorks napalm',
        });
      }
      if (borkAlive() && splash.some((t) => edgeDistance(s.bork.tile, BORK_SIZE, t) === 0)) cc.damageNpc(s.bork, Math.min(s.bork.hp, between(cc, OIL_ON_BORK)), refOf(s.smorks));
    });
    s.shotAt = c.now + (s.enraged ? ENRAGE.afterNapalm : afterNapalm(speed()));
  };

  /** Each splashed tile's turn, picked with its fire; its oil loc keeps it. */
  const turns = new Map<string, number>();

  /** Fire and the splat of the tile's turn on each splashed tile. */
  const fire = (c: EncounterContext, tiles: readonly Tile[], delayOf: (t: Tile) => number = () => 0): void => {
    for (const t of tiles) {
      const r = rng(c).int(3);
      turns.set(key(t), r);
      c.mapAnim(t, SPOT.napalmFire, 0, delayOf(t));
      c.mapAnim(t, SPOT.napalmSplat[r]!, 0, delayOf(t));
    }
  };

  const oil = (c: EncounterContext, tiles: readonly Tile[]): void => {
    for (const t of tiles) {
      const rotation = turns.get(key(t)) ?? 0;
      if (!s.oil.has(key(t))) c.addLoc({ id: OIL_LOC, tile: t, shape: OIL_SHAPE, rotation });
      s.oil.set(key(t), { tile: t, until: c.now + OIL_TICKS, rotation });
    }
  };

  /** The room is won: every oil tile left goes with the despawn splat of its turn [REC]. */
  const clearOil = (c: EncounterContext): void => {
    for (const [k, o] of s.oil) {
      c.mapAnim(o.tile, SPOT.oilGone[o.rotation]!, 0);
      c.removeLoc(o.tile, OIL_SHAPE);
      s.oil.delete(k);
    }
  };

  const fireBomb = (c: EncounterContext): void => {
    log(c, 'bomb');
    const target = c.world.player.tile;
    const shot = c.now;
    c.playSeq(refOf(s.smorks), SEQ.bigCannon);
    c.projectileToTile({
      spotAnimId: SPOT.bigBomb, source: refOf(s.smorks), sourceTile: centre, targetTile: target, startCycle: BOMB_FLIGHT.start, endCycle: BOMB_FLIGHT.end,
      startHeight: BOMB_FLIGHT.startHeight, endHeight: BOMB_FLIGHT.endHeight, slope: BOMB_FLIGHT.slope, progress: BOMB_FLIGHT.progress,
    });
    sound(c, centre, SOUND.bombLaunch, 15);
    c.mapAnim(target, SPOT.bombShadow, 0);
    s.shotAt = c.now + afterBomb(speed());
    at(shot + BOMB_LAND, (cc) => {
      if (!borkAlive()) return;
      if (edgeDistance(s.bork.tile, BORK_SIZE, target) === 0) return stun(cc);
      log(cc, 'bomb-miss');
      // Missed, it splashes round its tile and leaves oil a tick later [REC].
      const splash = bombTiles(target, () => rng(cc).next(), new Set(s.oil.keys()));
      sound(cc, target, SOUND.stun);
      sound(cc, target, SOUND.bombMissEcho, 30);
      fire(cc, splash);
      at(cc.now + 1, (c2) => oil(c2, splash));
      const p = cc.world.player.tile;
      if (p.x === target.x && p.y === target.y) {
        hit(cc, s.smorks, {
          style: 'typeless', maxHit: BOMB_MAX, prayerTick: cc.now, applyTick: cc.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Smorks big bomb',
        });
      }
      if (s.mode === 'chase' && !s.stompDue) missStomp(cc, shot);
    });
  };

  // ---- oil, tiers ----

  const tickOil = (c: EncounterContext): void => {
    for (const [k, o] of s.oil) {
      if (c.now < o.until) continue;
      c.removeLoc(o.tile, OIL_SHAPE);
      s.oil.delete(k);
    }
    // A player on oil at the end of the tick before burns now [REC].
    const p = c.world.player.tile;
    if (s.oil.has(key(p)) && !c.world.player.dead) {
      const n = between(c, OIL_HIT);
      hit(c, s.smorks, { style: 'typeless', minHit: n, maxHit: n, prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Napalm oil' });
    }
  };

  const tickTier = (c: EncounterContext): void => {
    if (!smorksAlive() || s.tier >= TIER_AT.length) return;
    if (s.smorks.hp >= s.smorks.maxHp * TIER_AT[s.tier]!) return;
    const [borkLine, smorksLine] = TIER_LINES[s.tier]!;
    s.tier++;
    log(c, `tier-${s.tier}`);
    if (borkAlive()) c.say(s.bork, borkLine);
    c.say(s.smorks, smorksLine);
  };

  // ---- deaths ----

  const borkDied = (c: EncounterContext): void => {
    s.borkDeath = c.now;
    s.mode = 'dead';
    s.gongAt = Infinity;
    log(c, 'bork-dead');
    c.playSeq(refOf(s.bork), SEQ.death);
    c.spotAnim(refOf(s.bork), SPOT.borkDeath, 0);
    c.say(s.bork, LINES.borkDead);
    at(c.now + BORK_GONE, (cc) => cc.world.npc(s.bork.index) && cc.despawnNpc(s.bork));
    if (!smorksAlive()) return void at(c.now + WIN_AFTER, clearOil);
    s.enraged = true;
    s.smorksHeld = false;
    s.announced = null;
    at(c.now + ENRAGE.say, (cc) => smorksAlive() && cc.say(s.smorks, LINES.avenge));
    s.shotAt = c.now + ENRAGE.first;
  };

  const smorksDied = (c: EncounterContext): void => {
    s.smorksDeath = c.now;
    s.shotAt = Infinity;
    log(c, 'smorks-dead');
    c.say(s.smorks, LINES.smorksDead);
    sound(c, centre, SOUND.smorksDeath);
    at(c.now + SMORKS_DEATH_SPOTS, (cc) => {
      for (const id of SPOT.smorksDeath) cc.spotAnim(refOf(s.smorks), id, 0);
      sound(cc, centre, SOUND.smorksCollapse);
    });
    if (borkAlive()) at(c.now + 1, endlessStomp);
    else at(c.now + WIN_AFTER, clearOil);
  };

  // ---- controllers ----

  const borkController: NpcController = {
    tick: (_n, c) => borkTurn(c),
    modifyPlayerAttack: (_n, a, c) => (a.style === 'melee' && c.now < s.alwaysHitUntil ? { alwaysHit: true } : null),
    modifyIncoming(_n, h, c) {
      if (h.damage <= 0) return h.damage;
      // Flat armour 8 + 2 per tier (0 while stunned) on melee and ranged, magic resistance 2 per tier [W].
      if (h.style === 'magic') return Math.max(0, h.damage - 2 * s.tier);
      if (h.style === 'typeless') return h.damage;
      const armour = c.now < s.armourOffUntil ? 0 : FLAT_ARMOUR + 2 * s.tier;
      return Math.max(0, h.damage - armour);
    },
    onDeath: (_n, c) => borkDied(c),
  };

  const smorksController: NpcController = {
    tick() {},
    modifyIncoming(_n, h) {
      if (h.damage <= 0 || h.style === 'magic' || h.style === 'typeless') return h.damage;
      return Math.max(0, h.damage - SMORKS_FLAT_ARMOUR);
    },
    onDeath: (_n, c) => smorksDied(c),
  };

  /** An unprayed magic shot's potions: one style's levels up, never past base + the boost, never lowered (data.ts BUFF). */
  const buff = (c: EncounterContext): void => {
    const style = pick(c, ['melee', 'ranged', 'magic'] as const);
    const skills = style === 'melee' ? (['attack', 'strength'] as const) : ([style] as const);
    for (const k of skills) {
      const lv = c.world.player.skills[k];
      const up = Math.max(lv.current, Math.min(lv.current + BUFF[style], lv.base + BUFF[style]));
      c.setPlayerSkill(k, up);
    }
    log(c, `buff-${style}`);
  };

  const onPlayerHit = (dmg: number, label: string, c: EncounterContext, h?: { readonly prayed: unknown }): void => {
    if (label === 'Smorks napalm') return c.burnPlayer(BURN.blast, BURN.ticks);
    if (label === 'Napalm oil') return c.burnPlayer(BURN.oil, BURN.ticks);
    if (dmg <= 0 || h?.prayed) return;
    if (label === 'Smorks ranged' && rng(c).int(BLEED.oneIn - 1) === 0) c.bleedPlayer(BLEED.damage, BLEED.every);
    if (label === 'Smorks magic' && rng(c).int(BUFF.oneIn - 1) === 0) buff(c);
  };

  const lastDeath = (): number => (s.borkDeath >= 0 && s.smorksDeath >= 0 ? Math.max(s.borkDeath, s.smorksDeath) : -1);

  return {
    state: s,
    controller: (n) => (n.index === bork.index ? borkController : n.index === smorks.index ? smorksController : undefined),
    onPlayerHit,
    onTickStart(c) {
      if (c.now === START_TICK) {
        log(c, 'start');
        sound(c, tile(s.bork.tile.x + BEAT_ORIGIN, s.bork.tile.y + BEAT_ORIGIN), SOUND.start);
        chase(c, c.now + FIRST_GONG);
        s.shotAt = c.now + FIRST_SHOT;
      }
      for (;;) {
        const i = tasks.findIndex((t) => t.tick <= c.now);
        if (i < 0) break;
        tasks.splice(i, 1)[0]!.run(c);
      }
      tickTier(c);
      tickOil(c);
      smorksTurn(c);
      if (smorksAlive()) c.setBossBarExtra({ value: s.smorks.hp, max: s.smorks.maxHp });
      else c.setBossBarExtra(null);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      const last = lastDeath();
      return last >= 0 && c.now >= last + WIN_AFTER ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (s.mode === 'dead' || !smorksAlive()) return;
      // The Smorks' next shot is the napalm / the big bomb, a tick from now.
      if (id === 'napalm' || id === 'bomb') {
        const want = id === 'napalm' ? NAPALM_POS : BOMB_POS[0]!;
        s.shots = Math.floor(s.shots / CYCLE) * CYCLE + want - 1;
        if (id === 'bomb') s.bombPos = want;
        s.announced = null;
        s.shotAt = c.now + 1;
      }
      if (id === 'stomp' && borkAlive() && s.mode === 'chase' && !s.stompDue) missStomp(c, c.now - MISS.say + 1);
      if (id === 'enrage' && borkAlive()) c.setNpcHp(s.bork, 1);
    },
  };
}
