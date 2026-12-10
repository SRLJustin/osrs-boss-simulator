// The running Bork and the Smorks fight, solo (docs/bosses/bork.md). Bork walks after the player and beats his drum
// twice per attack; the Smorks' cannon fires ranged / magic shots, a napalm (oil on the floor) and a big bomb in a
// 6-shot cycle. A big bomb landing on Bork stuns him, then he stomps the room four times; missed, he stomps 10 ticks
// after the shot. Only tiles the Smorks hide from him are safe. Every 25% the Smorks lose speeds both up.

import type { ActorRef, EncounterContext, EncounterInstance, HitSpec, NpcController, NpcState, Tile } from '../../shared';
import {
  BEAT2, BEAT_MAX, BEAT_PRAYED, BEAT_REACH, BOMB_FLIGHT, BOMB_LAND, BOMB_MAX, BOMB_POS, BOMB_SAY, BORK_GONE, BORK_SIZE, CYCLE, ENDLESS_STOMP_GAP,
  ENRAGE, ENRAGED_PRAYED, FIRST_GONG, FIRST_SHOT, FLAT_ARMOUR, FLOOR, LINES, MISS, NAPALM_FLIGHT, NAPALM_LAND, NAPALM_MAX, NAPALM_POS, NAPALM_SAY,
  NO_ARMOUR_TICKS, OIL_AT, OIL_HIT, OIL_LOC, OIL_ON_BORK, OIL_SHAPE, OIL_TICKS, PLAYER_START, SEQ, SHADOW, SHOT, SHOT_END, SHOT_MAX, SHOT_PRAYED,
  SLAMS, SLAM_MAX, SLAM_PRAYED, SMORKS_FLAT_ARMOUR, SMORKS_SIZE, SMORKS_TILE, SOUND, SPEEDS, SPOT, START_TICK, STUN, STUN_SMORKS, TIER_AT,
  TIER_LINES, WIN_AFTER, afterBomb, afterNapalm, borkSpawn, smorksSpawn,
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

const BOX = { x0: SMORKS_TILE.x, y0: SMORKS_TILE.y, x1: SMORKS_TILE.x + SMORKS_SIZE, y1: SMORKS_TILE.y + SMORKS_SIZE };

/** Segment p -> q crosses the Smorks' 3x3 (tile x spans [x, x + 1)). */
function crossesSmorks(px: number, py: number, qx: number, qy: number): boolean {
  let t0 = 0;
  let t1 = 1;
  for (const [d, lo, hi, s] of [[qx - px, BOX.x0, BOX.x1, px], [qy - py, BOX.y0, BOX.y1, py]] as const) {
    if (Math.abs(d) < 1e-12) {
      if (s < lo || s > hi) return false;
      continue;
    }
    let a = (lo - s) / d;
    let b = (hi - s) / d;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return false;
  }
  return true;
}

/** A slam misses this tile: the Smorks hide it from Bork standing on `bork` (data.ts SHADOW). */
export function sheltered(bork: Tile, t: Tile): boolean {
  const bx = bork.x + BORK_SIZE / 2;
  const by = bork.y + BORK_SIZE / 2;
  const vx = bx - (BOX.x0 + SMORKS_SIZE / 2);
  const vy = by - (BOX.y0 + SMORKS_SIZE / 2);
  const n = Math.hypot(vx, vy) || 1;
  const ux = vx / n;
  const uy = vy / n;
  const cx = t.x + 0.5;
  const cy = t.y + 0.5;
  for (const s of [-SHADOW.side, SHADOW.side]) {
    const px = bx + ux * SHADOW.back - uy * s;
    const py = by + uy * SHADOW.back + ux * s;
    for (const ax of [-SHADOW.half, SHADOW.half]) for (const ay of [-SHADOW.half, SHADOW.half]) if (!crossesSmorks(px, py, cx + ax, cy + ay)) return false;
  }
  return true;
}

/** Tiles a napalm splashes: a 3-wide line through its tile away from the Smorks, 2 tiles in and 3 out (data.ts; side tiles at random). */
export function napalmTiles(target: Tile, rnd: () => number): Tile[] {
  const cx = SMORKS_TILE.x + 1;
  const cy = SMORKS_TILE.y + 1;
  let ux = target.x - cx;
  let uy = target.y - cy;
  const n = Math.hypot(ux, uy);
  if (n === 0) [ux, uy] = [0, 1];
  else [ux, uy] = [ux / n, uy / n];
  const seen = new Map<string, Tile>();
  const add = (t: Tile): void => void (onFloor(t) && !seen.has(key(t)) && seen.set(key(t), t));
  for (let k = -2; k <= 3; k++) {
    const c = tile(target.x + Math.round(k * ux), target.y + Math.round(k * uy));
    add(c);
    if (k === 0) continue;
    for (const side of [-1, 1]) if (rnd() < 0.5) add(tile(c.x + Math.round(-uy * side), c.y + Math.round(ux * side)));
  }
  return [...seen.values()];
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
  enraged: boolean;
  oil: Map<string, { readonly tile: Tile; readonly until: number }>;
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
    bork, smorks, mode: 'chase', tier: 0, gongAt: Infinity, shotAt: Infinity, shots: 0, bombPos: BOMB_POS[0]!, announced: null, armourOffUntil: -1,
    enraged: false, oil: new Map(), borkDeath: -1, smorksDeath: -1, log: [],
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

  const beat = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    const dist = edgeDistance(s.bork.tile, BORK_SIZE, p);
    log(c, 'gong');
    c.face(s.bork, PLAYER);
    c.playSeq(refOf(s.bork), SEQ.gong);
    sound(c, s.bork.tile, SOUND.gong);
    // First beat: as far out as the player stands; the dust ripples out from the player's side (delays UNVERIFIED).
    dust(c, around(Math.max(1, Math.min(dist, BEAT_REACH))), (t) => 2 + Math.max(Math.abs(t.x - p.x), Math.abs(t.y - p.y)));
    if (dist <= BEAT_REACH) beatHit(c, 'Bork drum beat');
    s.gongAt = c.now + speed();
    at(c.now + BEAT2, (cc) => {
      if (!borkAlive()) return;
      // Second beat: beside him only, read on the player's tile at the end of the tick before [REC].
      const q = cc.world.player.tile;
      dust(cc, around(1), (t) => 2 + Math.min(4, Math.max(Math.abs(t.x - q.x), Math.abs(t.y - q.y))));
      if (edgeDistance(s.bork.tile, BORK_SIZE, q) <= 1) beatHit(cc, 'Bork second beat');
    });
  };

  const beatHit = (c: EncounterContext, label: string): void =>
    hit(c, s.bork, {
      style: 'melee', meleeType: 'crush', maxHit: BEAT_MAX, prayed: { minHit: 0, maxHit: BEAT_PRAYED }, prayerTick: c.now, applyTick: c.now,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label,
    });

  const stomp = (c: EncounterContext, shadow: boolean): void => {
    const b = s.bork;
    log(c, 'stomp');
    c.playSeq(refOf(b), SEQ.stomp);
    c.spotAnim(refOf(b), SPOT.stomp, 0);
    for (const k of SLAMS) at(c.now + k, (cc) => slam(cc, shadow));
    at(c.now + 6, (cc) => {
      if (!borkAlive()) return;
      cc.playSeq(refOf(b), SEQ.stompOut);
      cc.spotAnim(refOf(b), SPOT.stomp, 0);
    });
  };

  const slam = (c: EncounterContext, shadow: boolean): void => {
    if (!borkAlive()) return;
    log(c, 'slam');
    const b = s.bork.tile;
    const hitTiles = FLOOR_TILES.filter((t) => edgeDistance(b, BORK_SIZE, t) > 0 && !(shadow && sheltered(b, t)));
    dust(c, hitTiles, (t) => Math.min(19, 2 * (edgeDistance(b, BORK_SIZE, t) - 1)));
    // Read on the player's tile at the end of the tick before [REC]; under him counts as hit (UNVERIFIED).
    const p = c.world.player.tile;
    if (shadow && sheltered(b, p) && edgeDistance(b, BORK_SIZE, p) > 0) return;
    hit(c, s.bork, {
      style: 'melee', meleeType: 'crush', maxHit: SLAM_MAX, prayed: { minHit: 0, maxHit: SLAM_PRAYED }, prayerTick: c.now, applyTick: c.now,
      accuracy: 'always', blockedByPrayer: true, capped: true, label: 'Bork stomp',
    });
  };

  const stun = (c: EncounterContext): void => {
    const b = s.bork;
    log(c, 'stun');
    s.mode = 'stunned';
    s.gongAt = Infinity;
    s.armourOffUntil = c.now + NO_ARMOUR_TICKS;
    c.playSeq(refOf(b), SEQ.stun);
    c.spotAnim(refOf(b), SPOT.stun, 0);
    c.say(b, LINES.stunned);
    if (smorksAlive()) c.say(s.smorks, pick(c, LINES.smorksSorry));
    for (const snd of [SOUND.stun, SOUND.stunCrash, SOUND.stunVoice]) sound(c, b.tile, snd);
    // The Smorks hold fire until he is up again.
    if (smorksAlive() && !s.enraged) {
      s.shotAt = c.now + STUN_SMORKS + speed();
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
    at(t0 + STUN.smash, (cc) => borkAlive() && smorksAlive() && chase(cc, t0 + STUN.gong));
  };

  /** A missed big bomb: he stomps 10 ticks after the shot. */
  const missStomp = (c: EncounterContext, shot: number): void => {
    s.mode = 'stomping';
    s.gongAt = Infinity;
    at(shot + MISS.say, (cc) => borkAlive() && cc.say(s.bork, LINES.stompTime));
    at(shot + MISS.stomp, (cc) => borkAlive() && stomp(cc, smorksAlive()));
    at(shot + MISS.smash, (cc) => borkAlive() && smorksAlive() && chase(cc, shot + MISS.gong));
  };

  const chase = (c: EncounterContext, gongAt: number): void => {
    s.mode = 'chase';
    s.gongAt = gongAt;
    c.setTarget(s.bork, PLAYER);
    c.face(s.bork, PLAYER);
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
    if (c.now >= s.gongAt) return beat(c);
    if (edgeDistance(s.bork.tile, BORK_SIZE, c.world.player.tile) > 1) c.stepToward(s.bork, c.world.player.tile);
  };

  // ---- the Smorks ----

  /** 1-based position of the next shot in the 6-shot cycle. */
  const nextPos = (): number => (s.shots % CYCLE) + 1;

  const smorksTurn = (c: EncounterContext): void => {
    if (!smorksAlive() || c.now < s.shotAt || c.world.player.dead) return;
    const pos = nextPos();
    if (pos === 1 && s.announced === null) s.bombPos = pick(c, BOMB_POS);
    const special = pos === NAPALM_POS ? 'napalm' : pos === s.bombPos && !s.enraged && borkAlive() ? 'bomb' : null;
    if (special && s.announced !== special) {
      s.announced = special;
      if (special === 'napalm') {
        c.say(s.smorks, pick(c, LINES.napalm));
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
    const splash = napalmTiles(target, () => rng(c).next());
    at(c.now + NAPALM_LAND, (cc) => {
      sound(cc, target, SOUND.napalmLand);
      for (const t of splash) {
        cc.mapAnim(t, SPOT.napalmFire, 0);
        cc.mapAnim(t, pick(cc, SPOT.napalmSplat), 0);
      }
      // The blast: a player on a splashed tile (read at the end of the tick before; the area beyond its tile UNVERIFIED).
      const p = cc.world.player.tile;
      if (splash.some((t) => t.x === p.x && t.y === p.y)) {
        hit(cc, s.smorks, {
          style: 'typeless', maxHit: NAPALM_MAX, prayerTick: cc.now, applyTick: cc.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Smorks napalm',
        });
      }
      if (borkAlive() && splash.some((t) => edgeDistance(s.bork.tile, BORK_SIZE, t) === 0)) cc.damageNpc(s.bork, Math.min(s.bork.hp, between(cc, OIL_ON_BORK)), refOf(s.smorks));
    });
    at(c.now + OIL_AT, (cc) => {
      for (const t of splash) {
        if (!s.oil.has(key(t))) cc.addLoc({ id: OIL_LOC, tile: t, shape: OIL_SHAPE, rotation: rng(cc).int(3) });
        s.oil.set(key(t), { tile: t, until: cc.now + OIL_TICKS });
      }
    });
    s.shotAt = c.now + (s.enraged ? ENRAGE.afterNapalm : afterNapalm(speed()));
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
    s.shotAt = c.now + afterBomb(speed());
    at(shot + BOMB_LAND, (cc) => {
      if (!borkAlive()) return;
      if (edgeDistance(s.bork.tile, BORK_SIZE, target) === 0) return stun(cc);
      log(cc, 'bomb-miss');
      const p = cc.world.player.tile;
      if (p.x === target.x && p.y === target.y) {
        hit(cc, s.smorks, {
          style: 'typeless', maxHit: BOMB_MAX, prayerTick: cc.now, applyTick: cc.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Smorks big bomb',
        });
      }
      if (s.mode === 'chase') missStomp(cc, shot);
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
    at(c.now + BORK_GONE, (cc) => cc.world.npc(s.bork.index) && cc.despawnNpc(s.bork));
    if (!smorksAlive()) return;
    s.enraged = true;
    s.announced = null;
    at(c.now + ENRAGE.say, (cc) => smorksAlive() && cc.say(s.smorks, LINES.avenge));
    s.shotAt = c.now + ENRAGE.first;
  };

  const smorksDied = (c: EncounterContext): void => {
    s.smorksDeath = c.now;
    s.shotAt = Infinity;
    log(c, 'smorks-dead');
    c.say(s.smorks, LINES.smorksDead);
    // Death graphics two ticks on (UNVERIFIED timing).
    for (const id of SPOT.smorksDeath) c.spotAnim(refOf(s.smorks), id, 0, 60);
    if (borkAlive()) at(c.now + 1, endlessStomp);
  };

  // ---- controllers ----

  const borkController: NpcController = {
    tick: (_n, c) => borkTurn(c),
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

  const lastDeath = (): number => (s.borkDeath >= 0 && s.smorksDeath >= 0 ? Math.max(s.borkDeath, s.smorksDeath) : -1);

  return {
    state: s,
    controller: (n) => (n.index === bork.index ? borkController : n.index === smorks.index ? smorksController : undefined),
    onTickStart(c) {
      if (c.now === START_TICK) {
        log(c, 'start');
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
      if (id === 'stomp' && borkAlive() && s.mode === 'chase') missStomp(c, c.now - MISS.say + 1);
      if (id === 'enrage' && borkAlive()) c.setNpcHp(s.bork, 1);
    },
  };
}
