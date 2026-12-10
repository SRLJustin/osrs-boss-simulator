// The Kraken and its four Enormous Tentacles in the Kraken Cove boss room (docs/bosses/kraken.md).

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitRoll, NpcController, NpcState, World } from '../../shared';
import {
  ATTACK_RANGE, ATTACK_SPEED, BRIDGE_TOP, DESPAWN, FIRST_ATTACK, FLIGHT, KRAKEN_FORM, KRAKEN_SEQ, MAX_HIT, MSG, PLAYER_START, PROGRESS,
  SPOT, TENTACLE_FORM, TENTACLE_SEQ, flightEnd, landTicks, poolSpawn, rangedOnKraken, tentaclePoolSpawn, type StartMode,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option id (index.ts lists it). */
export const START_OPTION = 'start';

export interface KrakenOptions { readonly start: StartMode }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): KrakenOptions {
  return { start: o[START_OPTION] === 'Fishing explosive' ? 'Fishing explosive' : 'Whirlpools' };
}

export type Who = 'kraken' | 'tentacle';
/** One attack: the tick it was made, the tick it lands, who made it and from which npc index. */
export interface AttackLog { readonly tick: number; readonly land: number; readonly who: Who; readonly index: number; readonly end: number }

export interface KrakenState {
  /** The big whirlpool, then the Kraken (one npc, transformed). */
  boss: NpcState;
  /** The four small whirlpools, then tentacles (by slot). */
  tentacles: NpcState[];
  /** Npc index -> tick it woke. */
  woke: Map<number, number>;
  /** Npc index -> next attack tick. */
  next: Map<number, number>;
  /** Npc index -> tick it died. */
  deaths: Map<number, number>;
  attacks: AttackLog[];
}

export interface KrakenInstance extends EncounterInstance { readonly state: KrakenState }

const footprint = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
const playerArea = (w: World) => ({ ...w.player.tile, size: 1 });

export function createFight(ctx: EncounterContext): KrakenInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(poolSpawn());
  const tentacles = [0, 1, 2, 3].map((i) => ctx.spawnNpc(tentaclePoolSpawn(i)));
  const s: KrakenState = { boss, tentacles, woke: new Map(), next: new Map(), deaths: new Map(), attacks: [] };

  const awake = (n: NpcState) => s.woke.has(n.index);
  /** The big whirlpool answers once no small one is still dormant; dead tentacles do not block [W Kraken, CA list]. */
  const poolAnswers = () => tentacles.every((n) => n.dead || awake(n));

  function wake(n: NpcState, c: EncounterContext) {
    if (n.dead || awake(n)) return;
    const big = n === boss;
    c.transformNpc(n, big ? KRAKEN_FORM : TENTACLE_FORM);
    c.playSeq(refOf(n), big ? KRAKEN_SEQ.arise : TENTACLE_SEQ.spawn);
    c.setTarget(n, PLAYER);
    c.face(n, PLAYER);
    s.woke.set(n.index, c.now);
    s.next.set(n.index, c.now + FIRST_ATTACK);
  }

  /** Fishing explosive on the big whirlpool: every tentacle and the Kraken surface at once [W Kraken/Strategies]. */
  function explode(c: EncounterContext) {
    for (const n of tentacles) wake(n, c);
    wake(boss, c);
  }

  function attack(n: NpcState, c: EncounterContext) {
    const big = n === boss;
    const d = c.world.distance(footprint(n), playerArea(c.world));
    const end = flightEnd(d);
    const land = c.now + landTicks(end);
    c.playSeq(refOf(n), big ? KRAKEN_SEQ.cast : TENTACLE_SEQ.attack);
    c.projectile({
      spotAnimId: big ? SPOT.kraken : SPOT.tentacle, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: FLIGHT.start,
      endCycle: end, startHeight: FLIGHT.startHeight, endHeight: FLIGHT.endHeight, slope: FLIGHT.slope,
      progress: big ? PROGRESS.kraken : PROGRESS.tentacle,
    });
    // Typeless "magical ranged" [W Kraken/Strategies]: prayers do nothing, accuracy rolls on ranged.
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'magic', accuracyStyles: ['ranged'], maxHit: big ? MAX_HIT.kraken : MAX_HIT.tentacle,
      prayerTick: c.now, applyTick: land, accuracy: 'roll', blockedByPrayer: false, capped: true,
      label: big ? 'Kraken magic' : 'Enormous Tentacle magic',
      ...(big ? { onRoll: (r: HitRoll) => { if (r.accuracy !== 'hit') c.spotAnim(PLAYER, SPOT.splash, 0, end); } } : {}),
    });
    s.attacks.push({ tick: c.now, land, who: big ? 'kraken' : 'tentacle', index: n.index, end });
  }

  function controllerFor(big: boolean): NpcController {
    return {
      tick(n, c) {
        if (n.dead) {
          if (c.now >= (s.deaths.get(n.index) ?? Infinity) + (big ? DESPAWN.kraken : DESPAWN.tentacle)) c.despawnNpc(n);
          return;
        }
        if (!awake(n) || c.world.player.dead) return;
        if (c.now < (s.next.get(n.index) ?? Infinity)) return;
        const from = footprint(n), to = playerArea(c.world);
        if (c.world.distance(from, to) > ATTACK_RANGE || !c.world.collision.hasLineOfSight(from, to)) return;
        s.next.set(n.index, c.now + ATTACK_SPEED);
        attack(n, c);
      },
      modifyIncoming(_n, hit, c) {
        if (!big) return hit.damage;
        if (hit.style === 'melee') {
          c.message(MSG.melee);
          return 0;
        }
        return hit.style === 'ranged' ? rangedOnKraken(hit.damage) : hit.damage;
      },
      onHit(n, _damage, _before, c) {
        if (n.hp > 0 && awake(n) && s.attacks.at(-1)?.tick !== c.now) c.playSeq(refOf(n), big ? KRAKEN_SEQ.defend : TENTACLE_SEQ.block);
      },
      onDeath(n, c) {
        s.deaths.set(n.index, c.now);
        c.playSeq(refOf(n), big ? KRAKEN_SEQ.death : TENTACLE_SEQ.death);
      },
    };
  }
  const bossController = controllerFor(true);
  const tentacleController = controllerFor(false);

  if (o.start === 'Fishing explosive') explode(ctx);

  return {
    state: s,
    controller: (n) => (n === boss ? bossController : tentacles.includes(n) ? tentacleController : undefined),
    onPacket(p, c) {
      // Disturbing the big whirlpool with a small one still down: no response, no attack.
      if (p.kind === 'opnpc' && p.index === boss.index && !awake(boss) && !poolAnswers()) {
        c.message(MSG.noResponse);
        return true;
      }
      return false;
    },
    onPlayerAttack(target, c) {
      // "Disturb" is the attack op: the player's attack wakes the whirlpool it was made on, and lands on what surfaced.
      if (target === boss) {
        if (poolAnswers()) wake(boss, c);
      } else if (tentacles.includes(target)) wake(target, c);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      const d = s.deaths.get(boss.index);
      return d !== undefined && c.now >= d + DESPAWN.kraken ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (id === 'bridge') c.placePlayer(BRIDGE_TOP);
      if (id === 'explosive') explode(c);
      if (id === 'heal' && !boss.dead) c.setNpcHp(boss, boss.maxHp);
      if (id === 'killTentacles') for (const n of tentacles) if (!n.dead) { wake(n, c); c.damageNpc(n, n.hp, PLAYER); }
    },
  };
}
