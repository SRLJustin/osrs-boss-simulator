// Callisto / Artio in their den (docs/bosses/callisto.md): melee in reach, ranged out of it, the knockback orb,
// roars at 2/3 and 1/3 hp and the bear traps that follow.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile } from '../../shared';
import { COMBAT_SPELLS, Collision } from '../../shared';
import {
  ATTACK_GAP, DESPAWN, FIRST_ATTACK, FLYBACK_DELAY, FLYBACK_SEQ, KNOCK, KNOCK_MOVE, KNOCK_STUN, MELEE, ORB_EVERY, ORB_FIRST,
  ORB_FLIGHT, RANGED_FLIGHT, RANGED_MAX, ROAR_ATTACK_DELAY, ROAR_FRACTIONS, ROAR_UNFREEZE, SEQ, SIZE, SOUND, SOUND_RANGE, SPOT, TRAP, TRAP_HIT,
  TRAP_HOLD, TRAP_LIFE, TRAP_LOC, TRAP_MESSAGE, TRAP_SHAPE, TRAP_SPRING_SEQ, bearSpawn, flightEnd, orbDelay, playerStart,
  rangedDelay, trapBox, type Bear, type Flight,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (t: Tile): string => `${t.x},${t.y}`;

/** The engine's freeze timers on an npc (ice spells set them; the shared NpcState type does not list them). */
interface Freeze { frozenUntil: number; freezeImmuneUntil: number }
const freezeOf = (n: NpcState): Freeze => n as unknown as Freeze;

/** Variant option id (EncounterInfo.variants). */
export const BEAR_OPTION = 'bear';

export function readBear(o: EncounterOptions): Bear {
  const v = o[BEAR_OPTION];
  return v === 'Artio' ? 'Artio' : 'Callisto';
}

export type AttackKind = 'melee' | 'ranged' | 'magic';
export interface AttackLog { readonly tick: number; readonly kind: AttackKind; readonly distance: number }

export interface Trap { readonly tile: Tile; readonly added: number }

export interface BearState {
  readonly bear: Bear;
  readonly boss: NpcState;
  attacks: AttackLog[];
  nextAttack: number;
  /** Melee + ranged attacks since the last orb, and how many make the next one due. */
  sinceOrb: number;
  orbAfter: number;
  /** Roars done (0..2) and a threshold crossed, played on the boss's next turn. */
  roars: number;
  roarPending: boolean;
  roarTicks: number[];
  /** Live traps by tile; trapDue = tick the next batch may go down (-1 before the first roar). */
  traps: Map<string, Trap>;
  trapDue: number;
  batches: number[];
  lastRanged: number;
  orbFrom: number;
  orbUntil: number;
  /** Knockbacks resolved: landing tick, tiles achieved, trapped, prayed. */
  knocks: { tick: number; tiles: number; trapped: boolean; prayed: boolean }[];
  springs: number[];
  deathTick: number;
}

export interface BearInstance extends EncounterInstance { readonly state: BearState }

export function createFight(ctx: EncounterContext): BearInstance {
  const bear = readBear(ctx.options);
  ctx.placePlayer(playerStart(bear));
  const boss = ctx.spawnNpc(bearSpawn(bear));
  ctx.setTarget(boss, PLAYER);
  ctx.playSeq(refOf(boss), SEQ.spawn);
  const rng = () => ctx.world.rng;
  const s: BearState = {
    bear, boss, attacks: [], nextAttack: ctx.now + FIRST_ATTACK, sinceOrb: 0,
    orbAfter: ORB_FIRST.min + rng().int(ORB_FIRST.max - ORB_FIRST.min),
    roars: 0, roarPending: false, roarTicks: [], traps: new Map(), trapDue: -1, batches: [], lastRanged: -100,
    orbFrom: -1, orbUntil: -1, knocks: [], springs: [], deathTick: -1,
  };
  const size = SIZE[bear];
  const box = trapBox(bear);

  // Scheduled work, run at the start of its tick (never schedule for the current tick).
  const queue: { tick: number; fn: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, fn: (c: EncounterContext) => void) => queue.push({ tick, fn });

  const foot = () => ({ ...boss.tile, size });
  const playerArea = (c: EncounterContext) => ({ ...c.world.player.tile, size: 1 });
  /** Chebyshev distance from the boss centre tile to the player (the flight formulas' d). */
  const centreDist = (c: EncounterContext): number => {
    const p = c.world.player.tile, h = (size - 1) >> 1;
    return Math.max(Math.abs(p.x - (boss.tile.x + h)), Math.abs(p.y - (boss.tile.y + h)));
  };
  const under = (p: Tile) => p.x >= boss.tile.x && p.x < boss.tile.x + size && p.y >= boss.tile.y && p.y < boss.tile.y + size;
  /**
   * Melee reach: a side tile, a corner tile diagonal to the footprint, or under him [W Callisto/Strategies "he can also
   * attack diagonally across"; R: all 4 attacks with the player on a corner tile were melee; 17 swings with the player
   * under him, splat on the swing tick, at the 6-tick melee pace].
   */
  const inReach = (c: EncounterContext): boolean => {
    const p = c.world.player.tile;
    if (under(p) || c.world.inMeleeRange(foot(), playerArea(c))) return true;
    const gx = p.x < boss.tile.x ? boss.tile.x - p.x : p.x - (boss.tile.x + size - 1);
    const gy = p.y < boss.tile.y ? boss.tile.y - p.y : p.y - (boss.tile.y + size - 1);
    return gx === 1 && gy === 1;
  };
  const alive = () => !boss.dead;
  const freeze = freezeOf(boss);

  function fly(c: EncounterContext, spot: number, f: Flight, d: number): number {
    const end = flightEnd(f, d);
    c.projectile({
      spotAnimId: spot, source: refOf(boss), sourceTile: boss.tile, target: PLAYER, startCycle: f.start, endCycle: end,
      startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: f.progress,
    });
    return end;
  }

  // ---- traps ----

  function floorTile(c: EncounterContext, t: Tile): boolean {
    return (c.world.collision.flags(t.x, t.y, t.plane) & Collision.BlockMovementFull) === 0;
  }

  function placeBatch(c: EncounterContext): void {
    const batch: Tile[] = [];
    for (let tries = 0; batch.length < TRAP.batch && tries < 50; tries++) {
      const t: Tile = { x: box.x0 + rng().int(box.x1 - box.x0), y: box.y0 + rng().int(box.y1 - box.y0), plane: 0 };
      if (!floorTile(c, t) || s.traps.has(key(t)) || batch.some((b) => b.x === t.x && b.y === t.y)) continue;
      batch.push(t);
      c.mapAnim(t, SPOT.trapAppear, 0);
      c.soundAt(t, SOUND.trapAppear, SOUND_RANGE.trapAppear);
    }
    s.batches.push(c.now);
    // The loc follows its spotanim a tick later [R].
    at(c.now + 1, (cc) => {
      if (!alive()) return;
      for (const t of batch) {
        if (s.traps.has(key(t))) continue;
        const trap: Trap = { tile: t, added: cc.now };
        s.traps.set(key(t), trap);
        cc.addLoc({ id: TRAP_LOC, tile: t, shape: TRAP_SHAPE, rotation: 0 });
        at(cc.now + TRAP_LIFE[bear], (c3) => {
          if (s.traps.get(key(t)) !== trap) return;
          s.traps.delete(key(t));
          c3.removeLoc(t, TRAP_SHAPE);
        });
      }
    });
  }

  /** A hit queued from inside a queueHitIf check is lost: queue it at the start of the next tick instead. */
  function laterHit(now: number, land: number, min: number, max: number, style: 'melee' | 'magic', label: string): void {
    at(now + 1, (cc) => {
      if (!alive() || cc.world.player.dead) return;
      cc.queueHit({
        source: refOf(boss), target: PLAYER, style, minHit: min, maxHit: max, prayerTick: land, applyTick: land,
        accuracy: 'always', blockedByPrayer: false, capped: true, label,
      });
    });
  }

  /** Snap the trap at `t` on the player at tick `now`; its hit lands `hitDelay` ticks later. */
  function spring(c: EncounterContext, t: Tile, now: number, hitDelay: number): void {
    if (!s.traps.delete(key(t))) return;
    s.springs.push(now);
    c.locAnim(t, TRAP_SPRING_SEQ);
    c.soundAt(t, SOUND.trapSpring, SOUND_RANGE.trapSpring);
    c.message(TRAP_MESSAGE);
    c.holdPlayer(now + Math.max(TRAP_HOLD, hitDelay), false);
    laterHit(now, now + hitDelay, TRAP_HIT.min, TRAP_HIT.max, 'melee', 'Bear trap');
    at(now + 1, (cc) => cc.removeLoc(t, TRAP_SHAPE));
  }

  function mayPlace(now: number): boolean {
    const ago = now - s.lastRanged;
    return now >= s.trapDue && !(ago >= TRAP.rangedHold[0] && ago <= TRAP.rangedHold[1]) && !(now >= s.orbFrom && now <= s.orbUntil);
  }

  // ---- attacks ----

  function melee(c: EncounterContext): void {
    const m = MELEE[bear];
    c.playSeq(refOf(boss), SEQ.melee);
    c.queueHit({
      source: refOf(boss), target: PLAYER, style: 'melee', meleeType: 'crush', minHit: m.min, maxHit: m.max,
      prayed: { minHit: m.prayedMin, maxHit: m.prayedMax }, prayerTick: c.now, applyTick: c.now, accuracy: 'always',
      blockedByPrayer: true, capped: true, label: `${bear} melee`,
    });
  }

  function ranged(c: EncounterContext, d: number): void {
    c.playSeq(refOf(boss), SEQ.ranged);
    c.spotAnim(refOf(boss), SPOT.stomp, 0);
    const end = fly(c, SPOT.rangedProj, RANGED_FLIGHT, d);
    c.spotAnim(PLAYER, SPOT.rangedImpact, 0, end);
    // The prayer is read on the cast [R flicks]; the splat lands with the projectile.
    c.queueHit({
      source: refOf(boss), target: PLAYER, style: 'ranged', maxHit: RANGED_MAX[bear], prayerTick: c.now, applyTick: c.now + rangedDelay(d),
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: `${bear} ranged`,
    });
    s.lastRanged = c.now;
  }

  /** Push direction away from the boss centre along the major axis, diagonal on a tie (best fit, UNVERIFIED). */
  function pushDir(p: Tile): [number, number] {
    const dx2 = 2 * p.x - (2 * boss.tile.x + size - 1), dy2 = 2 * p.y - (2 * boss.tile.y + size - 1);
    if (dx2 === 0 && dy2 === 0) return [0, -1];
    return [Math.abs(dx2) >= Math.abs(dy2) ? Math.sign(dx2) : 0, Math.abs(dy2) >= Math.abs(dx2) ? Math.sign(dy2) : 0];
  }

  function knockback(c: EncounterContext, land: number): void {
    const w = c.world;
    if (!alive() || w.player.dead) return;
    if (w.player.prayers.has('protect_from_magic')) {
      s.knocks.push({ tick: land, tiles: 0, trapped: false, prayed: true });
      laterHit(land, land + KNOCK.prayedDelay, 0, 0, 'magic', `${bear} knockback`);
      return;
    }
    const from = w.player.tile;
    const [dx, dy] = pushDir(from);
    let cur = from, n = 0, trapped = false;
    while (n < KNOCK.tiles && w.collision.canStep({ ...cur, size: 1 }, dx, dy)) {
      cur = { x: cur.x + dx, y: cur.y + dy, plane: cur.plane };
      n++;
      if (s.traps.has(key(cur))) { trapped = true; break; }
    }
    // Exact move [R: from the tile at cycle 10 to the end at 30, also when no tile is gained]; no acting until the hit.
    c.forceMovePlayer(cur, KNOCK_MOVE.start, KNOCK_MOVE.end - KNOCK_MOVE.start, { lockUntil: land + KNOCK_STUN });
    if (trapped) spring(c, cur, land, KNOCK.hitDelay);
    c.playSeq(PLAYER, FLYBACK_SEQ, FLYBACK_DELAY);
    c.sound(SOUND.knockImpact);
    c.sound(SOUND.knockFly);
    const dmg = trapped ? KNOCK.damage[KNOCK.tiles]! : KNOCK.damage[n]!;
    s.knocks.push({ tick: land, tiles: n, trapped, prayed: false });
    laterHit(land, land + KNOCK.hitDelay, dmg, dmg, 'magic', `${bear} knockback`);
  }

  function orb(c: EncounterContext, d: number): void {
    c.playSeq(refOf(boss), SEQ.magic);
    fly(c, SPOT.orb, ORB_FLIGHT, d);
    const land = c.now + Math.max(1, orbDelay(d));
    s.orbFrom = c.now + TRAP.orbHoldFrom;
    s.orbUntil = land + KNOCK.hitDelay;
    // The prayer is read as the orb reaches the player, after that tick's clicks [R flicks].
    c.queueHitIf({
      source: refOf(boss), target: PLAYER, style: 'magic', maxHit: 0, prayerTick: land, applyTick: land, accuracy: 'always',
      blockedByPrayer: true, capped: false, label: `${bear} knockback`,
    }, () => {
      knockback(c, land);
      return true;
    });
    s.sinceOrb = 0;
    s.orbAfter = ORB_EVERY.min + rng().int(ORB_EVERY.max - ORB_EVERY.min);
  }

  function roar(c: EncounterContext): void {
    s.roarPending = false;
    s.roarTicks.push(c.now);
    c.playSeq(refOf(boss), SEQ.roar);
    c.spotAnim(refOf(boss), bear === 'Callisto' ? SPOT.roarCallisto : SPOT.roarArtio, 0);
    s.nextAttack = Math.max(s.nextAttack, c.now + ROAR_ATTACK_DELAY);
    // The roar breaks a freeze: he walks again from roar + 4 and can be frozen again from then.
    if (freeze.frozenUntil > c.now + ROAR_UNFREEZE) freeze.frozenUntil = c.now + ROAR_UNFREEZE;
    if (freeze.freezeImmuneUntil > c.now + ROAR_UNFREEZE) freeze.freezeImmuneUntil = c.now + ROAR_UNFREEZE;
    // Traps start the tick after the first roar and keep their schedule through the second.
    if (s.trapDue < 0) {
      s.trapDue = c.now + 1 + TRAP.interval;
      at(c.now + 1, (cc) => { if (alive()) placeBatch(cc); });
    }
  }

  const controller: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now >= s.deathTick + DESPAWN) c.despawnNpc(n);
        return;
      }
      if (s.roarPending) roar(c);
      else if (s.trapDue >= 0 && mayPlace(c.now)) {
        placeBatch(c);
        s.trapDue = c.now + TRAP.interval;
      }
      const p = c.world.player;
      if (p.dead) return;
      if (!inReach(c)) c.stepToward(n, p.tile);
      if (c.now < s.nextAttack) return;
      const reach = inReach(c);
      const d = centreDist(c);
      let kind: AttackKind;
      if (!reach && s.sinceOrb >= s.orbAfter) {
        kind = 'magic';
        orb(c, d);
      } else {
        kind = reach ? 'melee' : 'ranged';
        if (reach) melee(c);
        else ranged(c, d);
        s.sinceOrb++;
      }
      s.attacks.push({ tick: c.now, kind, distance: d });
      s.nextAttack = c.now + ATTACK_GAP[kind];
    },
    // W Callisto / Artio: on a bear not frozen, the first ice spell that would freeze him always hits, given worn
    // magic accuracy above 0 (a cast inside the freeze immunity would not freeze, so it rolls).
    modifyPlayerAttack(_n, a, c) {
      if (a.spell === undefined || (COMBAT_SPELLS.get(a.spell)?.effect?.freeze ?? 0) <= 0) return null;
      if (c.now <= freeze.frozenUntil || c.now <= freeze.freezeImmuneUntil) return null;
      return c.playerBonuses().attack.magic > 0 ? { alwaysHit: true } : null;
    },
    onHit(n, _damage, hpBefore) {
      if (n.hp <= 0) return;
      // A hit that takes him to 2/3 or 1/3 roars on his next turn; two crossed at once roar once.
      for (let i = s.roars; i < ROAR_FRACTIONS.length; i++) {
        const lim = (n.maxHp * ROAR_FRACTIONS[i]!) / 3;
        if (n.hp <= lim && hpBefore > lim) {
          s.roars = i + 1;
          s.roarPending = true;
        }
      }
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      s.roarPending = false;
      c.playSeq(refOf(n), SEQ.death);
      for (const t of s.traps.values()) c.removeLoc(t.tile, TRAP_SHAPE);
      s.traps.clear();
    },
  };

  return {
    state: s,
    controller: (n) => (n.index === boss.index ? controller : undefined),
    onTickStart(c) {
      const due = queue.filter((q) => q.tick <= c.now);
      for (const q of due) queue.splice(queue.indexOf(q), 1);
      for (const q of due) q.fn(c);
      // A trap springs the tick after the player stands on it [R].
      const p = c.world.player;
      if (alive() && !p.dead && s.traps.has(key(p.tile))) spring(c, p.tile, c.now, TRAP_HIT.delay);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + DESPAWN ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(playerStart(bear));
      if (boss.dead) return;
      if (id === 'heal') c.setNpcHp(boss, boss.maxHp);
      if (id === 'orb') orb(c, centreDist(c));
      const roarAt: number = id === 'roar1' ? 0 : id === 'roar2' ? 1 : -1;
      if (roarAt >= 0) {
        c.setNpcHp(boss, Math.floor((boss.maxHp * (ROAR_FRACTIONS[roarAt] ?? 1)) / 3));
        s.roars = roarAt + 1;
        s.roarPending = true;
      }
    },
  };
}
