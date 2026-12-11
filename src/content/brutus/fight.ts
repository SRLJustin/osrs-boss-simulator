// Brutus (docs/bosses/brutus.md): a 3x3 bull with a 5-tick crush attack and two telegraphed specials that ignore
// prayer - a cardinal charge and a set of three stomps - alternating after a few basics, plus a *huff* / charge
// through obstacles when safespotted.

import { Collision, type ActorRef, type EncounterContext, type EncounterInstance, type EncounterOptions, type NpcController, type NpcState, type Tile, type World } from '../../shared';
import {
  AFTER_SPECIAL, ANTI_SAFESPOT, ANTI_STOMP_DISTANCE, ATTACK_SPEED, BOSS_START, CHARGE_MAX, CHARGE_MIN, CHARGE_MIN_STEPS, CHARGE_PAST,
  CHARGE_SEQ_DELAY, CHARGE_SLIDE_CYCLES, DESPAWN_AFTER_DEATH, FIRST_ATTACK, FIRST_SPECIAL_AFTER, MELEE_MAX, MOO_AT, NPC, PLAYER_START,
  ROUTEFIND_TICKS, SAFESPOT, SAY, SEQ, SIZE, SOUND, SPECIAL_AFTER, SPOT, STOMPS, STOMP_GAP, STOMP_REACH, STOMP_SEQ_DELAY, WINDUP, brutusSpawn,
  specialHit,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };

export const FIRST_SPECIAL_OPTION = 'firstSpecial';
export const FIRST_SPECIALS = ['Random', 'Charge', 'Stomp'] as const;

export const LABEL = { melee: 'Brutus melee', charge: 'Brutus charge', stomp: 'Brutus stomp' } as const;

export type Special = 'charge' | 'stomp';

/** One thing he did, for the tests. */
export interface BrutusLog { readonly tick: number; readonly kind: 'melee' | Special | 'huff' | 'rush' }

/** A special between its wind-up and its landing (the add-on reads it to draw the tiles). */
export interface PendingSpecial {
  readonly kind: Special;
  readonly startTick: number;
  readonly landTick: number;
  /** Tiles it lands on: the stomped tiles, or every tile the charge sweeps. */
  readonly tiles: readonly Tile[];
}

export interface BrutusState {
  readonly boss: NpcState;
  phase: 'fight' | 'route' | 'dead';
  spawnTick: number;
  /** Next attack slot: a basic, a special or the next stomp of a set. */
  nextAttack: number;
  /** Basics still to come before the next special. */
  basicsLeft: number;
  next: Special;
  pending: PendingSpecial | null;
  /** Stomps done in the current set; 1..STOMPS-1 = the set is still open. */
  stompsDone: number;
  /** Side of the stomp winding up. */
  stompDir: { dx: number; dy: number };
  /** Charge destination (south-west tile) while one winds up. */
  chargeTo: Tile | null;
  /** Last tick he attacked or answered a safespot, or his spawn (the safespot clock). */
  lastAttack: number;
  /** No step or attack through this tick (the tick after a special lands). */
  holdUntil: number;
  routeUntil: number;
  deathTick: number;
  log: BrutusLog[];
}

export interface BrutusInstance extends EncounterInstance {
  readonly state: BrutusState;
  /** The special winding up, or null. */
  readonly pending: PendingSpecial | null;
}

export function readFirstSpecial(o: EncounterOptions): (typeof FIRST_SPECIALS)[number] {
  const v = o[FIRST_SPECIAL_OPTION];
  return v === 'Charge' || v === 'Stomp' ? v : 'Random';
}

const T = (x: number, y: number, plane: number): Tile => ({ x, y, plane });
const STRAIGHT: readonly (readonly [number, number])[] = [[0, 1], [0, -1], [1, 0], [-1, 0]];
const sgn = (v: number): number => (v > 0 ? 1 : v < 0 ? -1 : 0);
const area = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
const playerArea = (w: World) => ({ ...w.player.tile, size: 1 });
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y && a.plane === b.plane;

export function under(sw: Tile, p: Tile): boolean {
  return p.plane === sw.plane && p.x >= sw.x && p.x < sw.x + SIZE && p.y >= sw.y && p.y < sw.y + SIZE;
}

/** Stomp side: the sign of the player's offset from his centre, per axis (R / RS: 16 of 16 stomps). */
export function stompDir(sw: Tile, p: Tile): { dx: number; dy: number } {
  const dx = sgn(p.x - (sw.x + 1));
  const dy = sgn(p.y - (sw.y + 1));
  // A player on his centre tile: no side to read; south (UNVERIFIED).
  return dx === 0 && dy === 0 ? { dx: 0, dy: -1 } : { dx, dy };
}

/** The stomped tiles: the 3 along a side, or the corner and the 2 nearest it on each side (R t215, t359, t367). */
export function stompTiles(sw: Tile, dir: { dx: number; dy: number }): Tile[] {
  const z = sw.plane;
  const ex = dir.dx > 0 ? sw.x + SIZE : sw.x - 1;
  const ey = dir.dy > 0 ? sw.y + SIZE : sw.y - 1;
  if (dir.dx === 0) return [0, 1, 2].map((i) => T(sw.x + i, ey, z));
  if (dir.dy === 0) return [0, 1, 2].map((i) => T(ex, sw.y + i, z));
  const nearX = dir.dx > 0 ? [sw.x + 2, sw.x + 1] : [sw.x, sw.x + 1];
  const nearY = dir.dy > 0 ? [sw.y + 2, sw.y + 1] : [sw.y, sw.y + 1];
  return [T(ex, ey, z), ...nearY.map((y) => T(ex, y, z)), ...nearX.map((x) => T(x, ey, z))];
}

/**
 * A player under him is hit on the two rows (and, round a corner, also the two columns) nearest the stomped side, not
 * on his tail end (W: "Both slam attacks also deal damage on adjacent tiles beneath Brutus"; "walk forward into Brutus
 * to his tail end"). R: hit t231 (north stomp, middle row), t367 (north-west, near column and middle row); not hit t359
 * (south-west, near column but the far row). Three samples: the tile set is UNVERIFIED beyond them.
 */
export function stompHitsUnder(sw: Tile, dir: { dx: number; dy: number }, p: Tile): boolean {
  if (!under(sw, p)) return false;
  const ox = p.x - sw.x;
  const oy = p.y - sw.y;
  const hx = dir.dx > 0 ? ox >= 1 : dir.dx < 0 ? ox <= 1 : true;
  const hy = dir.dy > 0 ? oy >= 1 : dir.dy < 0 ? oy <= 1 : true;
  return hx && hy;
}

/** Charge line: the axis of the larger offset from his centre (R / RS 7 of 7 charges; a tie goes north / south, UNVERIFIED). */
export function chargeDir(sw: Tile, p: Tile): { dx: number; dy: number; dist: number } {
  const ox = p.x - (sw.x + 1);
  const oy = p.y - (sw.y + 1);
  if (Math.abs(ox) > Math.abs(oy)) return { dx: sgn(ox), dy: 0, dist: Math.abs(ox) };
  return { dx: 0, dy: oy === 0 ? -1 : sgn(oy), dist: Math.abs(oy) };
}

const WALL_OUT: Record<string, number> = { '1,0': Collision.WallEast, '-1,0': Collision.WallWest, '0,1': Collision.WallNorth, '0,-1': Collision.WallSouth };
const WALL_IN: Record<string, number> = { '1,0': Collision.WallWest, '-1,0': Collision.WallEast, '0,1': Collision.WallSouth, '0,-1': Collision.WallNorth };

/** One cardinal step of his 3x3 that only walls (fences) and the map edge stop: scenery objects are run through. */
function wallFreeStep(w: World, sw: Tile, dx: number, dy: number): boolean {
  const m = w.collision;
  const k = `${dx},${dy}`;
  for (let i = 0; i < SIZE; i++) {
    const from = dx !== 0 ? T(dx > 0 ? sw.x + SIZE - 1 : sw.x, sw.y + i, sw.plane) : T(sw.x + i, dy > 0 ? sw.y + SIZE - 1 : sw.y, sw.plane);
    const to = T(from.x + dx, from.y + dy, sw.plane);
    if (to.x < m.baseX || to.y < m.baseY || to.x >= m.baseX + m.width || to.y >= m.baseY + m.height) return false;
    if (m.flags(from.x, from.y, sw.plane) & WALL_OUT[k]!) return false;
    const f = m.flags(to.x, to.y, sw.plane);
    if (f & WALL_IN[k]! || f & Collision.Floor) return false;
  }
  return true;
}

/** Wall-free steps along a charge line, up to `max` (scenery is run through). */
export function wallFreeSteps(w: World, sw: Tile, dx: number, dy: number, max: number): number {
  let at = sw;
  let n = 0;
  while (n < max && wallFreeStep(w, at, dx, dy)) {
    at = T(at.x + dx, at.y + dy, at.plane);
    n++;
  }
  return n;
}

function footprintBlocked(w: World, sw: Tile): boolean {
  for (let x = sw.x; x < sw.x + SIZE; x++) {
    for (let y = sw.y; y < sw.y + SIZE; y++) if (w.collision.flags(x, y, sw.plane) & Collision.BlockMovementFull) return true;
  }
  return false;
}

/** Steps a charge takes: up to `max` through scenery, stopped by walls, backed off a blocked end (RS t245). */
export function chargeSteps(w: World, sw: Tile, dx: number, dy: number, max: number): number {
  let n = wallFreeSteps(w, sw, dx, dy, max);
  while (n > 0 && footprintBlocked(w, T(sw.x + dx * n, sw.y + dy * n, sw.plane))) n--;
  return n;
}

/** The player is ahead of him inside the strip his footprint sweeps along the line. */
export function inLane(sw: Tile, d: { dx: number; dy: number }, p: Tile): boolean {
  return d.dx !== 0
    ? p.y >= sw.y && p.y < sw.y + SIZE && (p.x - sw.x) * d.dx >= 0
    : p.x >= sw.x && p.x < sw.x + SIZE && (p.y - sw.y) * d.dy >= 0;
}

/** Charge length before walls: the centre ends CHARGE_PAST past the player, CHARGE_MIN..CHARGE_MAX. */
export const chargeLength = (dist: number): number => Math.min(CHARGE_MAX, Math.max(CHARGE_MIN, dist + CHARGE_PAST));

/** Shortest walk for his footprint to a melee tile of the player (the routefind form), as SW tiles; [] = none. */
export function routeTo(w: World, sw: Tile, maxNodes = 4000): Tile[] {
  const p = playerArea(w);
  const key = (t: Tile) => `${t.x},${t.y}`;
  const prev = new Map<string, Tile | null>([[key(sw), null]]);
  const queue: Tile[] = [sw];
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const;
  while (queue.length && prev.size < maxNodes) {
    const at = queue.shift()!;
    if (!same(at, sw) && w.inMeleeRange({ ...at, size: SIZE }, p) && !under(at, w.player.tile)) {
      const path: Tile[] = [];
      for (let q: Tile | null = at; q && !same(q, sw); q = prev.get(key(q)) ?? null) path.unshift(q);
      return path;
    }
    for (const [dx, dy] of dirs) {
      const next = T(at.x + dx, at.y + dy, at.plane);
      if (prev.has(key(next)) || !w.collision.canStep({ ...at, size: SIZE }, dx, dy)) continue;
      prev.set(key(next), at);
      queue.push(next);
    }
  }
  return [];
}

export function createFight(ctx: EncounterContext): BrutusInstance {
  const first = readFirstSpecial(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(brutusSpawn(BOSS_START));
  const ref: ActorRef = { kind: 'npc', index: boss.index };
  ctx.setTarget(boss, PLAYER);
  ctx.playSeq(ref, SEQ.spawn);
  ctx.faceTile(boss, PLAYER_START, true);
  ctx.sound(SOUND.spawn);
  ctx.face(boss, PLAYER);

  const s: BrutusState = {
    boss, phase: 'fight', spawnTick: ctx.now, nextAttack: ctx.now + FIRST_ATTACK, basicsLeft: FIRST_SPECIAL_AFTER,
    // W: the first special is random, then they alternate.
    next: first === 'Charge' ? 'charge' : first === 'Stomp' ? 'stomp' : ctx.world.rng.int(1) === 0 ? 'charge' : 'stomp',
    pending: null, stompsDone: 0, stompDir: { dx: 0, dy: -1 }, chargeTo: null, lastAttack: ctx.now, holdUntil: -1, routeUntil: -1,
    deathTick: -1, log: [],
  };

  const hpLevel = (c: EncounterContext): number => c.world.player.skills.hitpoints.base;

  function specialDamage(c: EncounterContext, label: string): void {
    const h = specialHit(hpLevel(c));
    c.queueHit({
      source: ref, target: PLAYER, style: 'typeless', minHit: h.min, maxHit: h.max, prayerTick: c.now, applyTick: c.now,
      accuracy: 'always', blockedByPrayer: false, capped: false, label,
    });
  }

  function startStomp(n: NpcState, c: EncounterContext): void {
    const dir = stompDir(n.tile, c.world.player.tile);
    // Tiles a loc blocks are not stomped (RS t330: the trough's two tiles left out of the L).
    const tiles = stompTiles(n.tile, dir).filter((q) => (c.world.collision.flags(q.x, q.y, q.plane) & Collision.BlockMovementFull) === 0);
    c.playSeq(ref, SEQ.stomp, STOMP_SEQ_DELAY);
    c.say(n, SAY.stomp);
    c.faceTile(n, T(n.tile.x + 1 + 5 * dir.dx, n.tile.y + 1 + 5 * dir.dy, n.tile.plane));
    c.sound(SOUND.stomp);
    s.pending = { kind: 'stomp', startTick: c.now, landTick: c.now + WINDUP, tiles };
    s.stompDir = dir;
    s.stompsDone++;
    s.nextAttack = c.now + STOMP_GAP;
    s.lastAttack = c.now;
    s.log.push({ tick: c.now, kind: 'stomp' });
  }

  /** A new set of STOMPS stomps. */
  function startStompSet(n: NpcState, c: EncounterContext): void {
    s.stompsDone = 0;
    startStomp(n, c);
  }

  function landStomp(n: NpcState, c: EncounterContext, pend: PendingSpecial): void {
    const dir = s.stompDir;
    c.spotAnim(ref, SPOT.stompBody, 0);
    for (const q of pend.tiles) c.mapAnim(q, SPOT.stompTile, 0);
    const p = c.world.player.tile;
    if (pend.tiles.some((q) => same(q, p)) || stompHitsUnder(n.tile, dir, p)) specialDamage(c, LABEL.stomp);
    s.holdUntil = c.now + 1;
    c.face(n, PLAYER);
  }

  /** A charge along the player's line; false when the line has too few steps. */
  function startCharge(n: NpcState, c: EncounterContext, kind: 'charge' | 'rush'): boolean {
    const d = chargeDir(n.tile, c.world.player.tile);
    if (d.dist > CHARGE_MAX) return false;
    const steps = chargeSteps(c.world, n.tile, d.dx, d.dy, chargeLength(d.dist));
    if (steps < (kind === 'charge' ? CHARGE_MIN_STEPS : 1)) return false;
    const to = T(n.tile.x + d.dx * steps, n.tile.y + d.dy * steps, n.tile.plane);
    const tiles: Tile[] = [];
    const x0 = Math.min(n.tile.x, to.x), x1 = Math.max(n.tile.x, to.x) + SIZE - 1;
    const y0 = Math.min(n.tile.y, to.y), y1 = Math.max(n.tile.y, to.y) + SIZE - 1;
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) tiles.push(T(x, y, n.tile.plane));
    c.playSeq(ref, SEQ.charge, CHARGE_SEQ_DELAY);
    c.say(n, SAY.charge);
    c.faceTile(n, T(n.tile.x + 1 + 5 * d.dx, n.tile.y + 1 + 5 * d.dy, n.tile.plane));
    c.sound(SOUND.charge);
    s.chargeTo = to;
    s.pending = { kind: 'charge', startTick: c.now, landTick: c.now + WINDUP, tiles };
    s.nextAttack = c.now + AFTER_SPECIAL;
    s.lastAttack = c.now;
    s.log.push({ tick: c.now, kind });
    return true;
  }

  function landCharge(n: NpcState, c: EncounterContext, pend: PendingSpecial): void {
    // The hit reads where the player stood before this tick's steps (RS t537, t648: hit while running out).
    if (pend.tiles.some((q) => same(q, c.world.player.tile))) specialDamage(c, LABEL.charge);
    if (s.chargeTo) c.forceMoveNpc(n, s.chargeTo, 0, CHARGE_SLIDE_CYCLES);
    s.chargeTo = null;
    s.holdUntil = c.now + 1;
    c.face(n, PLAYER);
  }

  /** The due special in melee reach, the other if that cannot go (a stomp always can). */
  function special(n: NpcState, c: EncounterContext): void {
    const used: Special = s.next === 'charge' && startCharge(n, c, 'charge') ? 'charge' : 'stomp';
    if (used === 'stomp') startStompSet(n, c);
    // W: they alternate; a charge that could not go is tried again next time.
    s.next = used === 'charge' ? 'stomp' : 'charge';
    s.basicsLeft = SPECIAL_AFTER[0] + c.world.rng.int(SPECIAL_AFTER[1] - SPECIAL_AFTER[0]);
  }

  function basic(n: NpcState, c: EncounterContext): void {
    c.playSeq(ref, SEQ.attack);
    c.queueHit({
      source: ref, target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: MELEE_MAX, prayerTick: c.now, applyTick: c.now,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.melee,
    });
    s.basicsLeft--;
    s.nextAttack = c.now + ATTACK_SPEED;
    s.lastAttack = c.now;
    s.log.push({ tick: c.now, kind: 'melee' });
  }

  /**
   * Safespotted (ANTI_SAFESPOT): a stomp set on a corner, a charge through scenery when the whole charge is wall-free
   * and the player is in its lane, else *huff* and a real path (RS t274 / 386 / 562 huff, t303 / 504 / 533 / 644 charge).
   */
  function antiSafespot(n: NpcState, c: EncounterContext): void {
    s.lastAttack = c.now;
    const p = c.world.player.tile;
    if (c.world.distance(area(n), playerArea(c.world)) === ANTI_STOMP_DISTANCE) {
      startStompSet(n, c);
      return;
    }
    const d = chargeDir(n.tile, p);
    const len = chargeLength(d.dist);
    if (d.dist <= CHARGE_MAX && inLane(n.tile, d, p) && wallFreeSteps(c.world, n.tile, d.dx, d.dy, len) >= len && startCharge(n, c, 'rush')) return;
    c.transformNpc(n, { npcId: NPC.routefind });
    c.playSeq(ref, SEQ.huff);
    c.say(n, SAY.huff);
    s.phase = 'route';
    s.routeUntil = c.now + ROUTEFIND_TICKS;
    s.log.push({ tick: c.now, kind: 'huff' });
    routeStep(n, c);
  }

  /** One step of the routefind form's path (RS t274 -> 277: a step every tick, the huff tick included). */
  function routeStep(n: NpcState, c: EncounterContext): void {
    const path = routeTo(c.world, n.tile);
    if (path.length) c.moveNpc(n, path[0]!, 'walk');
  }

  /** The player under him: one step in a random straight direction (R t361, t369). */
  function stepOut(n: NpcState, c: EncounterContext): void {
    const [dx, dy] = STRAIGHT[c.world.rng.int(STRAIGHT.length - 1)]!;
    c.stepToward(n, T(n.tile.x + 1 + dx * SIZE * 2, n.tile.y + 1 + dy * SIZE * 2, n.tile.plane));
  }

  const controller: NpcController = {
    tick(n, c) {
      if (s.phase === 'dead') {
        if (c.now === s.deathTick + DESPAWN_AFTER_DEATH) c.despawnNpc(n);
        return;
      }
      const p = c.world.player;
      if (p.dead) return;

      const pend = s.pending;
      if (pend && c.now === pend.landTick) {
        s.pending = null;
        if (pend.kind === 'stomp') landStomp(n, c, pend);
        else landCharge(n, c, pend);
        return;
      }
      if (s.pending) return;

      // He stands still from a special's cast to the tick after it lands (R t432 -> 438, t283 -> 289; RS t346 -> 352, t472 -> 478, t303 -> 309).
      if (c.now <= s.holdUntil) return;

      if (s.phase === 'route') {
        if (!c.world.inMeleeRange(area(n), playerArea(c.world))) routeStep(n, c);
        if (c.now < s.routeUntil) return;
        c.transformNpc(n, { npcId: NPC.brutus });
        s.phase = 'fight';
      }

      if (c.now === s.spawnTick + MOO_AT) c.say(n, SAY.moo);
      if (c.now < s.spawnTick + FIRST_ATTACK) return;

      const reach = (): boolean => c.world.inMeleeRange(area(n), playerArea(c.world)) && !under(n.tile, p.tile);
      const dist = (): number => c.world.distance(area(n), playerArea(c.world));
      const setOpen = s.stompsDone > 0 && s.stompsDone < STOMPS;
      const strike = (): boolean => (setOpen ? dist() <= STOMP_REACH : reach());

      // An open set's next stomp starts before any step (RS t357: in reach after the t356 step, cast a tick later).
      if (setOpen && strike() && c.now >= s.nextAttack) {
        startStomp(n, c);
        return;
      }
      if (!reach()) {
        if (!strike() && c.now - s.lastAttack >= ANTI_SAFESPOT) {
          antiSafespot(n, c);
          return;
        }
        if (under(n.tile, p.tile)) stepOut(n, c);
        else if (!strike()) c.stepToward(n, p.tile);
        if (setOpen || !reach()) return;
      }
      if (c.now < s.nextAttack) return;
      if (setOpen) return;
      if (s.basicsLeft <= 0) special(n, c);
      else basic(n, c);
    },
    onDeath(n, c) {
      s.phase = 'dead';
      s.pending = null;
      s.deathTick = c.now;
      c.playSeq(ref, SEQ.death);
      c.say(n, SAY.death);
    },
  };

  return {
    state: s,
    get pending() {
      return s.pending;
    },
    controller: (n) => (n.index === boss.index ? controller : undefined),
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + DESPAWN_AFTER_DEATH ? 'won' : 'running';
    },
    practice(id, c) {
      if (boss.dead) return;
      if (id === 'start') {
        c.placePlayer(PLAYER_START);
        return;
      }
      if (id === 'safespot') {
        c.placePlayer(SAFESPOT);
        return;
      }
      if (id === 'charge' || id === 'stomp') {
        if (s.pending || s.phase !== 'fight') return;
        s.next = id;
        s.basicsLeft = 0;
        s.nextAttack = c.now;
      }
    },
  };
}
