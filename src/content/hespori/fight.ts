// Hespori in its patch under the Farming Guild (docs/bosses/hespori.md): ranged spores, a magic wave, the entangle,
// and four flowers that keep it immune on the wake and again at 200 and 100 hp.

import type {
  ActorRef, EncounterContext, EncounterInstance, EncounterOptions, InputPacket, NpcController, NpcState,
} from '../../shared';
import {
  ATTACK_SPEED, DESPAWN_AFTER_DEATH, ENTANGLE, EXIT_TILE, FIRST_ATTACK, FLOWER_CLOSE_SEQ_AFTER, FLOWER_CLOSED_AFTER,
  FLOWER_SEQ, FLOWER_TILES, IMMUNE_MESSAGE, LOC, MAGIC_CHANCE, MAGIC_FLIGHT, MAGIC_LAND, MAGIC_SOUND_DELAY, MAX_HIT,
  PATCH_TILE, PLAYER_START, POISON, PROGRESS, RANGED_FLIGHTS, RANGED_HEIGHTS, RANGED_LAND, SEQ, SLOPE, SOUND, SPOT, THRESHOLDS,
  WAKE_MESSAGE, flowerSpawn, hesporiSpawn, poisonDamage,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option id (index.ts lists it). */
export const ENTANGLE_OPTION = 'entangle';

export interface HesporiOptions { readonly entangle: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): HesporiOptions {
  return { entangle: o[ENTANGLE_OPTION] !== false };
}

export type AttackKind = 'ranged' | 'magic' | 'entangle';
/** One attack: the tick it was made and the tick it lands. */
export interface AttackLog { readonly tick: number; readonly land: number; readonly kind: AttackKind }

/** An entangle from its landing: rooted through `until`, damage on `until` unless freed first. */
export interface Entangle { readonly land: number; readonly until: number; clicks: number; lastClick: number; freed: boolean; done: boolean }

export interface HesporiState {
  readonly boss: NpcState;
  /** The npc standing on each flower tile (open, dying or closed). */
  readonly flowers: NpcState[];
  /** Tick each npc index died. */
  readonly deaths: Map<number, number>;
  readonly attacks: AttackLog[];
  /** Ticks the flowers opened (the wake included). */
  readonly opened: number[];
  /** Thresholds passed (0..2). */
  phase: number;
  nextAttack: number;
  /** The verdict of the player's last attack on Hespori: fired while a flower was open. */
  lastAttackImmune: boolean;
  /** Vines in flight (landing tick) or on the player. */
  pendingVine: number;
  entangle: Entangle | null;
  /** Practice: the next attack is the entangle. */
  forceEntangle: boolean;
  /** The player's poison: severity and the tick it next drops (null = none). */
  poison: { severity: number; next: number } | null;
  readonly wake: number;
}

export interface HesporiInstance extends EncounterInstance { readonly state: HesporiState }

export function createFight(ctx: EncounterContext): HesporiInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  // The wake: the grown patch gives way to an invisible blocker under the npc [OFF t20].
  ctx.addLoc({ id: LOC.blocker, tile: PATCH_TILE, shape: 10, rotation: 0 });
  ctx.addLoc({ id: LOC.exit, tile: EXIT_TILE, shape: 9, rotation: 1 });
  const boss = ctx.spawnNpc(hesporiSpawn());
  ctx.playSeq(refOf(boss), SEQ.spawn);
  ctx.sound(SOUND.wake);
  ctx.message(WAKE_MESSAGE);
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);

  const s: HesporiState = {
    boss, flowers: [], deaths: new Map(), attacks: [], opened: [], phase: 0, nextAttack: ctx.now + FIRST_ATTACK,
    lastAttackImmune: true, pendingVine: -1, entangle: null, forceEntangle: false, poison: null, wake: ctx.now,
  };

  function poisonPlayer(c: EncounterContext) {
    const p = s.poison;
    if (c.world.player.dead || (p && p.severity >= POISON.severity)) return;
    if (!p) c.message(POISON.message);
    // A re-poison keeps the running timer [OFF t63].
    s.poison = { severity: POISON.severity, next: p?.next ?? c.now + POISON.interval };
  }

  function poisonTick(c: EncounterContext) {
    const p = s.poison;
    if (!p || c.now < p.next || c.world.player.dead) return;
    // The drop and the damage it rolls come on the timer tick, the splat a tick later [OFF t55 -> t56].
    const d = poisonDamage(p.severity);
    c.queueHit({
      source: refOf(boss), target: PLAYER, style: 'typeless', minHit: d, maxHit: d, prayerTick: c.now + 1, applyTick: c.now + 1,
      accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Hespori poison', splat: 'poison',
    });
    p.severity--;
    p.next = c.now + POISON.interval;
    if (p.severity <= 0) s.poison = null;
  }
  const openFlowers = new Set<number>();

  function openAll(c: EncounterContext) {
    FLOWER_TILES.forEach((tile, i) => {
      const old = s.flowers[i];
      if (old) {
        openFlowers.delete(old.index);
        c.despawnNpc(old);
      }
      const f = c.spawnNpc(flowerSpawn(tile, true));
      c.playSeq(refOf(f), FLOWER_SEQ.open);
      openFlowers.add(f.index);
      s.flowers[i] = f;
    });
    s.opened.push(c.now);
  }
  openAll(ctx);

  /** Open flowers still alive: Hespori is immune while any is. */
  const flowersUp = (): number => s.flowers.filter((f) => openFlowers.has(f.index) && !f.dead).length;

  function attack(n: NpcState, c: EncounterContext) {
    const vine = o.entangle && s.entangle === null && s.pendingVine < 0
      && (s.forceEntangle || (c.now - s.wake >= ENTANGLE.from && c.world.rng.next() < ENTANGLE.chance));
    if (vine) {
      s.forceEntangle = false;
      c.playSeq(refOf(n), SEQ.magic);
      c.sound(SOUND.vineCast);
      c.projectile({
        spotAnimId: SPOT.vine, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: MAGIC_FLIGHT.start,
        endCycle: MAGIC_FLIGHT.end, startHeight: MAGIC_FLIGHT.startHeight, endHeight: MAGIC_FLIGHT.endHeight, slope: SLOPE, progress: PROGRESS,
      });
      s.pendingVine = c.now + ENTANGLE.land;
      s.attacks.push({ tick: c.now, land: s.pendingVine, kind: 'entangle' });
      return;
    }
    if (c.world.rng.next() < MAGIC_CHANCE) {
      const at = c.now + MAGIC_LAND;
      c.playSeq(refOf(n), SEQ.magic);
      c.projectile({
        spotAnimId: SPOT.magic, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: MAGIC_FLIGHT.start,
        endCycle: MAGIC_FLIGHT.end, startHeight: MAGIC_FLIGHT.startHeight, endHeight: MAGIC_FLIGHT.endHeight, slope: SLOPE, progress: PROGRESS,
      });
      c.spotAnim(PLAYER, SPOT.magicImpact, 124, MAGIC_SOUND_DELAY);
      c.sound(SOUND.magicLand, MAGIC_SOUND_DELAY);
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'magic', maxHit: MAX_HIT.magic, prayed: { minHit: 0, maxHit: MAX_HIT.magicPrayed },
        prayerTick: at, applyTick: at, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Hespori magic',
      });
      s.attacks.push({ tick: c.now, land: at, kind: 'magic' });
      return;
    }
    const at = c.now + RANGED_LAND;
    c.playSeq(refOf(n), SEQ.ranged);
    for (const f of RANGED_FLIGHTS) {
      c.projectile({
        spotAnimId: SPOT.ranged, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: f.start, endCycle: f.end,
        startHeight: RANGED_HEIGHTS.start, endHeight: RANGED_HEIGHTS.end, slope: SLOPE, progress: PROGRESS,
      });
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'ranged', maxHit: MAX_HIT.ranged, prayed: { minHit: 0, maxHit: MAX_HIT.rangedPrayed },
        prayerTick: at, applyTick: at, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Hespori ranged',
      });
    }
    s.attacks.push({ tick: c.now, land: at, kind: 'ranged' });
  }

  function entangleTick(c: EncounterContext) {
    if (s.pendingVine === c.now) {
      s.pendingVine = -1;
      if (!c.world.player.dead) {
        c.spotAnim(PLAYER, SPOT.vineImpact, 124);
        c.sound(SOUND.vineLand);
        c.message(ENTANGLE.message);
        const until = c.now + ENTANGLE.rootTicks;
        s.entangle = { land: c.now, until, clicks: 0, lastClick: -1, freed: false, done: false };
        c.holdPlayer(until, true);
      }
    }
    const e = s.entangle;
    if (e && !e.done && !e.freed && c.now === e.until) {
      e.done = true;
      c.queueHit({
        source: refOf(boss), target: PLAYER, style: 'typeless', minHit: ENTANGLE.minHit, maxHit: ENTANGLE.maxHit,
        prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Hespori entangle',
      });
    }
    if (e && (e.done || e.freed)) s.entangle = null;
  }

  const bossController: NpcController = {
    tick(n, c) {
      entangleTick(c);
      poisonTick(c);
      if (n.dead) {
        if (c.now === (s.deaths.get(n.index) ?? Infinity) + DESPAWN_AFTER_DEATH) {
          c.despawnNpc(n);
          c.addLoc({ id: LOC.dead, tile: PATCH_TILE, shape: 10, rotation: 0 });
        }
        return;
      }
      if (c.world.player.dead || c.now < s.nextAttack) return;
      s.nextAttack = c.now + ATTACK_SPEED;
      attack(n, c);
    },
    modifyIncoming(_n, hit) {
      const immune = hit.source.kind === 'player' ? s.lastAttackImmune : flowersUp() > 0;
      return immune ? 0 : hit.damage;
    },
    onHit(n, _damage, _before, c) {
      c.sound(SOUND.hurt);
      const at = THRESHOLDS[s.phase];
      if (at !== undefined && n.hp > 0 && n.hp <= at) {
        s.phase++;
        openAll(c);
      }
    },
    onDeath(n, c) {
      s.deaths.set(n.index, c.now);
      c.playSeq(refOf(n), SEQ.death);
      c.sound(SOUND.death);
    },
  };

  const flowerController: NpcController = {
    tick(n, c) {
      const d = s.deaths.get(n.index);
      if (d === undefined) return;
      if (c.now === d + FLOWER_CLOSE_SEQ_AFTER) c.playSeq(refOf(n), FLOWER_SEQ.close);
      if (c.now === d + FLOWER_CLOSED_AFTER) {
        const i = s.flowers.indexOf(n);
        openFlowers.delete(n.index);
        c.despawnNpc(n);
        if (i >= 0) s.flowers[i] = c.spawnNpc(flowerSpawn(FLOWER_TILES[i]!, false));
      }
    },
    // One hit of anything kills it [W].
    modifyIncoming: (n) => n.hp,
    onDeath(n, c) {
      s.deaths.set(n.index, c.now);
    },
  };

  function onPacket(p: InputPacket, c: EncounterContext): boolean {
    const e = s.entangle;
    if (!e || e.freed || e.done || c.now < e.land) return false;
    const struggle = p.kind === 'walk' || (p.kind === 'opnpc' && p.index === boss.index);
    if (!struggle) return false;
    // UNVERIFIED: one click counts per tick.
    if (e.lastClick === c.now) return true;
    e.lastClick = c.now;
    e.clicks++;
    if (e.clicks < ENTANGLE.clicksToFree) {
      c.message(ENTANGLE.loosen);
      return true;
    }
    e.freed = true;
    c.holdPlayer(c.now - 1, false);
    return false;
  }

  return {
    state: s,
    controller(n) {
      if (n.index === boss.index) return bossController;
      return openFlowers.has(n.index) ? flowerController : undefined;
    },
    onPacket,
    onPlayerHit(damage, label, c) {
      if (damage > 0 && (label === 'Hespori ranged' || label === 'Hespori magic')) poisonPlayer(c);
    },
    onPlayerAttack(target, c) {
      if (target.index !== boss.index) return;
      s.lastAttackImmune = flowersUp() > 0;
      if (s.lastAttackImmune) c.message(IMMUNE_MESSAGE);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      const d = s.deaths.get(boss.index);
      return d !== undefined && c.now >= d + DESPAWN_AFTER_DEATH ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (id === 'entangle') s.forceEntangle = true;
      if ((id === 'phase2' || id === 'phase3') && !boss.dead) {
        const phase = id === 'phase2' ? 1 : 2;
        c.setNpcHp(boss, THRESHOLDS[phase - 1]!);
        s.phase = phase;
        openAll(c);
      }
    },
  };
}
