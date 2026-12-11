// The Chaos Fanatic (docs/bosses/chaos-fanatic.md): a red bolt every 2 ticks, now and then a disarming green orb,
// and the explosion: three green orbs on and next to your tile, then 12 red bolts in a row.

import { Collision, type ActorRef, type EncounterContext, type EncounterInstance, type EncounterOptions, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  ATTACK_SPEED, BOLT, CHOICE, DESPAWN, DISARM_MESSAGE, EXPLOSION_COOLDOWN, FIRST_ATTACK, L_SHAPES, MAX_HIT, ORB, PLAYER_START, RANGE, SEQ, SHOUTS, SPOT,
  boltEnd, bossSpawn, landTicks, orbEnd,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const chebyshev = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Option ids (index.ts lists them). */
export const EXPLOSION_OPTION = 'explosion';
export const DISARM_OPTION = 'disarm';

export const LABEL = { bolt: 'Chaos Fanatic magic', explosion: 'Chaos Fanatic explosion', disarm: 'Chaos Fanatic disarm' } as const;

export type Attack = 'bolt' | 'explosion' | 'disarm';

export interface FanaticOptions { readonly explosion: boolean; readonly disarm: boolean }
export function readOptions(o: EncounterOptions): FanaticOptions {
  return { explosion: o[EXPLOSION_OPTION] !== false, disarm: o[DISARM_OPTION] !== false };
}

/**
 * The attack for a roll of 0..14 [W]: 0..9 bolt, 10..13 explosion, 14 disarm; only bolts while `cooldown` > 0.
 * A turned-off special throws a bolt in its place.
 */
export function pickAttack(cooldown: number, roll: number, o: FanaticOptions = { explosion: true, disarm: true }): Attack {
  if (cooldown > 0 || roll < CHOICE.bolt) return 'bolt';
  if (roll < CHOICE.bolt + CHOICE.explosion) return o.explosion ? 'explosion' : 'bolt';
  return o.disarm ? 'disarm' : 'bolt';
}
/** Bolts still owed after this attack. */
export const cooldownAfter = (cooldown: number, a: Attack): number => (a === 'explosion' ? EXPLOSION_COOLDOWN : Math.max(0, cooldown - 1));

/** One explosion waiting to land. */
export interface PendingBlast { readonly tiles: readonly Tile[]; readonly lands: number }

export interface FanaticState {
  boss: NpcState | null;
  nextAttack: number;
  /** Bolts owed before a special may come again. */
  cooldown: number;
  /** Practice: the next attack. */
  force: Attack | null;
  blasts: PendingBlast[];
  /** Landing ticks of disarm orbs in the air. */
  disarms: number[];
  deathTick: number;
  /** Every attack in order, for tests: [tick, kind]. */
  log: [number, Attack][];
}

export interface FanaticInstance extends EncounterInstance {
  readonly state: FanaticState;
  /** The boss npc (null once gone). */
  readonly boss: NpcState | null;
  /** Explosions in the air: their tiles (the centre first) and landing ticks. */
  readonly pendingBlasts: readonly PendingBlast[];
  /** Tick of his next attack. */
  readonly nextAttack: number;
}

export function createFight(ctx: EncounterContext): FanaticInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bossSpawn());
  const bossRef = refOf(boss);
  ctx.setTarget(boss, PLAYER);
  const s: FanaticState = { boss, nextAttack: ctx.now + FIRST_ATTACK, cooldown: 0, force: null, blasts: [], disarms: [], deathTick: -1, log: [] };

  const shout = (c: EncounterContext, n: NpcState): void => c.say(n, SHOUTS[c.world.rng.int(SHOUTS.length - 1)]!);

  function bolt(c: EncounterContext, n: NpcState, d: number): void {
    const end = boltEnd(d);
    c.projectile({
      spotAnimId: SPOT.bolt, source: bossRef, sourceTile: n.tile, target: PLAYER, startCycle: BOLT.start, endCycle: end,
      startHeight: BOLT.startHeight, endHeight: BOLT.endHeight, slope: BOLT.slope, progress: BOLT.progress,
    });
    c.spotAnim(PLAYER, SPOT.boltImpact, 0, end);
    const at = c.now + landTicks(end);
    // Ranged magic: his Magic roll against the player's ranged defence, Protect from Magic blocks it.
    c.queueHit({
      source: bossRef, target: PLAYER, style: 'magic', defenceStyle: 'ranged', maxHit: MAX_HIT.bolt, prayerTick: at, applyTick: at,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.bolt,
    });
  }

  function explosion(c: EncounterContext, n: NpcState): void {
    const centre = { ...c.world.player.tile };
    const turn = L_SHAPES[c.world.rng.int(L_SHAPES.length - 1)]!;
    const tiles = [centre, ...turn.map(([dx, dy]) => ({ x: centre.x + dx, y: centre.y + dy, plane: centre.plane }))];
    const end = orbEnd(chebyshev(n.tile, centre));
    for (const q of tiles) {
      c.projectileToTile({
        spotAnimId: SPOT.orb, source: bossRef, sourceTile: n.tile, targetTile: q, startCycle: ORB.start, endCycle: end,
        startHeight: ORB.startHeight, endHeight: ORB.endHeight, slope: ORB.slope, progress: ORB.progress,
      });
    }
    s.blasts.push({ tiles, lands: c.now + landTicks(end) });
  }

  /** An explosion lands: the gfx on each tile, a hit when the player stands on one (their tile at the last tick's end). */
  function land(c: EncounterContext, b: PendingBlast): void {
    b.tiles.forEach((q, i) => c.mapAnim(q, i === 0 ? SPOT.centreBurst : SPOT.outerBurst, 0));
    const me = c.world.player;
    if (me.dead || !s.boss || s.boss.dead || !b.tiles.some((q) => same(q, me.tile))) return;
    c.queueHit({
      source: bossRef, target: PLAYER, style: 'typeless', maxHit: MAX_HIT.explosion, prayerTick: c.now, applyTick: c.now,
      accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.explosion,
    });
  }

  function disarm(c: EncounterContext, n: NpcState, d: number): void {
    const end = orbEnd(d);
    c.projectile({
      spotAnimId: SPOT.orb, source: bossRef, sourceTile: n.tile, target: PLAYER, startCycle: ORB.start, endCycle: end,
      startHeight: ORB.startHeight, endHeight: ORB.endHeight, slope: ORB.slope, progress: ORB.progress,
    });
    s.disarms.push(c.now + landTicks(end));
  }

  /** A disarm orb lands: the weapon goes to a free inventory slot; a full inventory (or no weapon) stops it. */
  function disarmLands(c: EncounterContext): void {
    if (c.world.player.dead || !s.boss || s.boss.dead) return;
    if (c.takeWorn('weapon', 'inventory')) c.message(DISARM_MESSAGE);
  }

  /** The player stands under him: step one free side tile off, at random (he cannot cast from 0 tiles). */
  function stepOff(c: EncounterContext, n: NpcState): void {
    const sides = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([dx, dy]) => ({ x: n.tile.x + dx!, y: n.tile.y + dy!, plane: n.tile.plane }))
      .filter((q) => (c.world.collision.flags(q.x, q.y, q.plane) & Collision.BlockMovementFull) === 0);
    if (sides.length) c.moveNpc(n, sides[c.world.rng.int(sides.length - 1)]!, 'walk');
  }

  const controller: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now >= s.deathTick + DESPAWN && s.boss) {
          c.despawnNpc(n);
          s.boss = null;
        }
        return;
      }
      const p = c.world.player;
      if (p.dead) return;
      if (same(n.tile, p.tile)) return stepOff(c, n);
      if (c.now < s.nextAttack) return;
      const d = chebyshev(n.tile, p.tile);
      if (d > RANGE || !c.world.collision.hasLineOfSight({ ...n.tile, size: 1 }, { ...p.tile, size: 1 })) return;
      s.nextAttack = c.now + ATTACK_SPEED;
      const roll = c.world.rng.int(CHOICE.of - 1);
      const a = s.force ?? pickAttack(s.cooldown, roll, o);
      s.force = null;
      s.cooldown = cooldownAfter(s.cooldown, a);
      c.playSeq(bossRef, SEQ.cast);
      shout(c, n);
      if (a === 'bolt') bolt(c, n, d);
      else if (a === 'explosion') explosion(c, n);
      else disarm(c, n, d);
      s.log.push([c.now, a]);
    },
    onHit(n, _damage, _before, c) {
      if (n.hp > 0 && s.log.at(-1)?.[0] !== c.now) c.playSeq(bossRef, SEQ.defend);
    },
    onDeath(_n, c) {
      s.deathTick = c.now;
      c.playSeq(bossRef, SEQ.death);
    },
  };

  return {
    state: s,
    get boss() { return s.boss; },
    get pendingBlasts() { return s.blasts; },
    get nextAttack() { return s.nextAttack; },
    onTickStart(c) {
      const due = s.blasts.filter((b) => b.lands <= c.now);
      s.blasts = s.blasts.filter((b) => b.lands > c.now);
      for (const b of due) land(c, b);
      const disarmNow = s.disarms.some((t) => t <= c.now);
      s.disarms = s.disarms.filter((t) => t > c.now);
      if (disarmNow) disarmLands(c);
    },
    controller: (n) => (n.index === boss.index ? controller : undefined),
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + DESPAWN ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (id === 'explosion') s.force = 'explosion';
      if (id === 'disarm') s.force = 'disarm';
      if (id === 'heal' && !boss.dead) c.setNpcHp(boss, boss.maxHp);
    },
  };
}
