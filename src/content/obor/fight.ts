// Obor in his lair (docs/bosses/obor.md): melee beside him, a rockfall stamp from anywhere, knockdowns and flybacks.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile, World } from '../../shared';
import {
  APPROACH_CHANCE, ATTACK_SPEED, DESPAWN_AFTER_DEATH, FIRST_ATTACK, FLYBACK_CHANCE, FLYBACK_TILES, HIT_DELAY, KNOCKDOWN_CHANCE,
  KNOCKDOWN_DELAY, KNOCKDOWN_HEIGHT, KNOCK_STUN, LATE_STEP, MAX_HIT, MELEE_SEQ_DELAY, PLAYER_SEQ, PLAYER_START, RANGED_CHANCE,
  RANGED_PRAYED_MAX, ROCKFALL_HEIGHT, ROCKFALL_STEP, SEQ, SOUND, SPOT, STAMP_IMPACT_DELAY, oborSpawn, stampFoot,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

export const KNOCKBACK_OPTION = 'knockback';
export const LABEL = { melee: 'Obor melee', ranged: 'Obor ranged' } as const;

export interface OborOptions { readonly knockback: boolean }
export function readOptions(o: EncounterOptions): OborOptions {
  return { knockback: o[KNOCKBACK_OPTION] !== false };
}

export type Knock = 'knockdown' | 'flyback';
export interface AttackLog { readonly tick: number; readonly kind: 'melee' | 'ranged'; readonly knock: Knock | null }

export interface OborState {
  boss: NpcState | null;
  attacks: AttackLog[];
  /** Tiles of each rockfall line, keyed by its stamp tick (helpers draw them). */
  rockfall: Map<number, Tile[]>;
  nextAttack: number;
  /** Walking in on the player after a ranged attack from afar. */
  approaching: boolean;
  /** Tick of a lone step toward the player while not approaching, -1 = none. */
  lateStep: number;
  deathTick: number;
  /** Practice: the next melee attack knocks back. */
  forceFlyback: boolean;
}

export interface OborInstance extends EncounterInstance { readonly state: OborState }

const footprint = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
const playerArea = (w: World) => ({ ...w.player.tile, size: 1 });

/** Line from `from` to `to`, one tile per step, minor axis by truncating division; `from` left out [R 14 of 14 stamps]. */
export function lineTiles(from: Tile, to: Tile): Tile[] {
  const dx = to.x - from.x, dy = to.y - from.y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  const out: Tile[] = [];
  for (let i = 1; i <= steps; i++) out.push({ x: from.x + Math.trunc((dx * i) / steps), y: from.y + Math.trunc((dy * i) / steps), plane: from.plane });
  return out;
}

/**
 * The stamp's impact tile: the footprint tile under his leading foot (`stampFoot`) for the eighth of a turn he faces
 * the player in, from his centre. The sim's Obor never wanders, so he always faces the player; on top of him counts
 * as north.
 */
export function stampOrigin(boss: NpcState, player: Tile): Tile {
  const s = boss.spawn.size;
  // Doubled offsets from his centre keep a 2x2's half tiles whole.
  const ox = 2 * player.x + 1 - (2 * boss.tile.x + s), oy = 2 * player.y + 1 - (2 * boss.tile.y + s);
  const ax = Math.abs(ox), ay = Math.abs(oy);
  // tan(67.5 deg) = 1 + sqrt(2): a cardinal when one axis is that much longer, else a diagonal.
  const k = 1 + Math.SQRT2;
  const dx = ay > k * ax ? 0 : Math.sign(ox);
  const dy = ax > k * ay ? 0 : Math.sign(oy);
  const f = dx === 0 && dy === 0 ? stampFoot(0, 1) : stampFoot(dx, dy);
  return { x: boss.tile.x + f.x * (s - 1), y: boss.tile.y + f.y * (s - 1), plane: boss.tile.plane };
}

/** The flyback tile: up to `tiles` steps away from his footprint (diagonal first, then x, then y), stopping at a wall. */
export function flybackTile(w: World, boss: NpcState, tiles: number): Tile {
  let p = w.player.tile;
  const s = boss.spawn.size;
  const side = (v: number, lo: number) => (v < lo ? -1 : v >= lo + s ? 1 : 0);
  const dx = side(p.x, boss.tile.x);
  const dy = side(p.y, boss.tile.y);
  for (let i = 0; i < tiles; i++) {
    const tries: [number, number][] = [];
    if (dx !== 0 && dy !== 0) tries.push([dx, dy]);
    if (dx !== 0) tries.push([dx, 0]);
    if (dy !== 0) tries.push([0, dy]);
    const step = tries.find(([x, y]) => w.collision.canStep({ ...p, size: 1 }, x, y));
    if (!step) break;
    p = { x: p.x + step[0], y: p.y + step[1], plane: p.plane };
  }
  return p;
}

export function createFight(ctx: EncounterContext): OborInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(oborSpawn());
  ctx.setTarget(boss, PLAYER);
  const s: OborState = {
    boss, attacks: [], rockfall: new Map(), nextAttack: ctx.now + FIRST_ATTACK, approaching: false, lateStep: -1, deathTick: -1, forceFlyback: false,
  };
  const later: { tick: number; fn: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, fn: (c: EncounterContext) => void) => later.push({ tick, fn });

  function stamp(n: NpcState, c: EncounterContext) {
    c.playSeq(refOf(n), SEQ.stamp);
    c.faceTile(n, c.world.player.tile);
    const origin = stampOrigin(n, c.world.player.tile);
    c.mapAnim(origin, SPOT.stampImpact, 0, STAMP_IMPACT_DELAY);
    const t0 = c.now;
    at(t0 + 1, (cc) => {
      const line = lineTiles(origin, cc.world.player.tile);
      s.rockfall.set(t0, line);
      line.forEach((tile, i) => cc.mapAnim(tile, SPOT.rockfall, ROCKFALL_HEIGHT, ROCKFALL_STEP * (i + 1)));
      if (!cc.world.player.dead) cc.playSeq(PLAYER, PLAYER_SEQ.rockfall, ROCKFALL_STEP * line.length);
      cc.sound(SOUND.rockfallA);
      cc.sound(SOUND.rockfallB);
    });
    const land = c.now + HIT_DELAY.stamp;
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'ranged', maxHit: MAX_HIT.ranged, prayed: { minHit: 0, maxHit: RANGED_PRAYED_MAX },
      prayerTick: land, applyTick: land, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.ranged,
    });
    s.attacks.push({ tick: c.now, kind: 'ranged', knock: null });
  }

  function melee(n: NpcState, c: EncounterContext) {
    c.playSeq(refOf(n), SEQ.melee, MELEE_SEQ_DELAY);
    let knock: Knock | null = null;
    if (o.knockback) {
      const r = c.world.rng.next();
      if (s.forceFlyback || r < FLYBACK_CHANCE) knock = 'flyback';
      else if (r < FLYBACK_CHANCE + KNOCKDOWN_CHANCE) knock = 'knockdown';
      s.forceFlyback = false;
    }
    const land = c.now + (knock === 'flyback' ? HIT_DELAY.flyback : HIT_DELAY.melee);
    if (knock === 'flyback') {
      c.playSeq(PLAYER, PLAYER_SEQ.flyback, KNOCKDOWN_DELAY);
      const to = flybackTile(c.world, n, FLYBACK_TILES);
      if (to.x !== c.world.player.tile.x || to.y !== c.world.player.tile.y) c.placePlayer(to);
      c.holdPlayer(land + KNOCK_STUN, true);
    } else if (knock === 'knockdown') {
      at(c.now + 1, (cc) => {
        if (cc.world.player.dead) return;
        cc.playSeq(PLAYER, PLAYER_SEQ.knockdown, KNOCKDOWN_DELAY);
        cc.spotAnim(PLAYER, SPOT.knockdown, KNOCKDOWN_HEIGHT, KNOCKDOWN_DELAY);
        cc.sound(SOUND.knockdown);
        cc.holdPlayer(land + KNOCK_STUN, true);
      });
    }
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: MAX_HIT.melee,
      prayerTick: land, applyTick: land, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.melee,
    });
    s.attacks.push({ tick: c.now, kind: 'melee', knock });
  }

  const controller: NpcController = {
    tick(n, c) {
      for (let i = 0; i < later.length; ) {
        if (later[i]!.tick <= c.now) later.splice(i, 1)[0]!.fn(c);
        else i++;
      }
      if (n.dead) {
        if (c.now >= s.deathTick + DESPAWN_AFTER_DEATH) c.despawnNpc(n);
        return;
      }
      const p = c.world.player;
      if (p.dead) return;
      const beside = c.world.inMeleeRange(footprint(n), playerArea(c.world));
      if (c.now >= s.nextAttack) {
        s.nextAttack = c.now + ATTACK_SPEED;
        if (beside) {
          const ranged = c.world.rng.next() < (p.prayers.has('protect_from_melee') ? RANGED_CHANCE.protectMelee : RANGED_CHANCE.other);
          if (ranged) stamp(n, c);
          else melee(n, c);
          s.approaching = false;
          s.lateStep = -1;
        } else {
          stamp(n, c);
          s.approaching = p.prayers.has('protect_from_missiles') || c.world.rng.next() < APPROACH_CHANCE;
          s.lateStep = s.approaching ? -1 : c.now + LATE_STEP;
        }
        return;
      }
      if (beside) return;
      if (s.approaching) c.stepToward(n, p.tile);
      else if (c.now === s.lateStep) c.stepToward(n, p.tile);
    },
    onHit(_n, _damage, _hpBefore, c, source) {
      if (source.kind === 'player') c.sound(SOUND.hurt);
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      c.playSeq(refOf(n), SEQ.death);
      c.sound(SOUND.death);
    },
  };

  return {
    state: s,
    controller: (n) => (n.index === boss.index ? controller : undefined),
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now >= s.deathTick + DESPAWN_AFTER_DEATH ? 'won' : 'running'),
    onPlayerAttack(target, c) {
      // Defend seq on the player's attack tick [R t124], unless his own attack seq started this tick.
      if (target.index === boss.index && !boss.dead && s.attacks.at(-1)?.tick !== c.now) c.playSeq(refOf(boss), SEQ.defend);
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (id === 'heal' && !boss.dead) c.setNpcHp(boss, boss.maxHp);
      if (id === 'flyback') s.forceFlyback = true;
    },
  };
}
