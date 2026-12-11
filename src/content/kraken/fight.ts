// The Kraken and its four Enormous Tentacles in the Kraken Cove boss room (docs/bosses/kraken.md).

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitRoll, NpcController, NpcState, World } from '../../shared';
import {
  ATTACK_RANGE, ATTACK_SPEED, BRIDGE_TOP, DESPAWN, EXPLOSIVE, EXPLOSIVE_RANGE, FIRST_ATTACK, FLIGHT, KRAKEN_FORM, KRAKEN_SEQ, MAX_HIT, MSG,
  PLAYER_START, RANGE, SOUND, SPLASH_HEIGHT, SPOT, SURFACE, TENTACLE_FORM, TENTACLE_SEQ, THROW_SEQ, VIAL, flightEnd, missTicks, poolSpawn,
  rangedOnKraken, tentaclePoolSpawn, type StartMode,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option id (index.ts lists it). */
export const START_OPTION = 'start';

export interface KrakenOptions { readonly start: StartMode }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): KrakenOptions {
  return { start: o[START_OPTION] === 'Whirlpools' ? 'Whirlpools' : 'Fishing explosive' };
}

export type Who = 'kraken' | 'tentacle';
/** One attack: the tick it was made (an accurate roll lands then), the tick a miss shows, who made it, its npc index, flight end. */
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
  /** A thrown fishing explosive: the ticks the tentacles and the Kraken surface. */
  blast?: { tentacles: number; kraken: number };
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
    s.next.set(n.index, c.now + (big ? FIRST_ATTACK.kraken : FIRST_ATTACK.tentacle));
    c.soundAt(n.tile, big ? SOUND.krakenRise : SOUND.tentacleRise, RANGE.rise);
  }

  /** Every tentacle and the Kraken surface at once (the practice action). */
  function explode(c: EncounterContext) {
    for (const n of tentacles) wake(n, c);
    wake(boss, c);
  }

  /** The fishing explosive thrown into the big whirlpool [R]: tentacles 16 ticks later, the Kraken 18. */
  function throwExplosive(c: EncounterContext) {
    c.playSeq(PLAYER, THROW_SEQ);
    c.spotAnim(PLAYER, SPOT.launch, 96);
    c.projectile({
      spotAnimId: SPOT.vial, source: PLAYER, sourceTile: c.world.player.tile, target: refOf(boss), startCycle: VIAL.start, endCycle: VIAL.end,
      startHeight: VIAL.startHeight, endHeight: VIAL.endHeight, slope: VIAL.slope, progress: VIAL.progress,
    });
    c.sound(SOUND.explosive, VIAL.end);
    c.message(MSG.thrown);
    s.blast = { tentacles: c.now + SURFACE.tentacles, kraken: c.now + SURFACE.kraken };
  }

  function attack(n: NpcState, c: EncounterContext) {
    const big = n === boss;
    const d = c.world.distance(footprint(n), playerArea(c.world));
    const end = flightEnd(d);
    const land = c.now + missTicks(end);
    const label = big ? 'Kraken magic' : 'Enormous Tentacle magic';
    c.playSeq(refOf(n), big ? KRAKEN_SEQ.cast : TENTACLE_SEQ.attack);
    if (big) c.soundAt(n.tile, SOUND.krakenCast, RANGE.cast);
    c.projectile({
      spotAnimId: big ? SPOT.kraken : SPOT.tentacle, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: FLIGHT.start,
      endCycle: end, startHeight: FLIGHT.startHeight, endHeight: FLIGHT.endHeight, slope: FLIGHT.slope, progress: FLIGHT.progress,
    });
    // "Magical ranged" [W Kraken/Strategies]: the npc's Ranged roll against the player's magic defence; prayers do nothing.
    // An accurate roll lands now, before the projectile arrives; a miss shows its 0 later (data.ts FLIGHT) [R].
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'ranged', defenceStyle: 'magic', maxHit: big ? MAX_HIT.kraken : MAX_HIT.tentacle,
      prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: false, capped: true, hideMiss: true, label,
      onRoll: (r: HitRoll) => {
        const tile = c.world.player.tile;
        if (r.accuracy === 'hit') return void c.soundAt(tile, SOUND.hit, RANGE.impact, end);
        c.spotAnim(PLAYER, SPOT.splash, SPLASH_HEIGHT, end);
        c.soundAt(tile, SOUND.splash, RANGE.impact, end);
        c.queueHit({
          source: refOf(n), target: PLAYER, style: 'ranged', maxHit: 0, prayerTick: land, applyTick: land, accuracy: 'always',
          blockedByPrayer: false, capped: true, label,
        });
      },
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
        if (!awake(n)) return;
        c.sound(big ? SOUND.krakenHurt : SOUND.tentacleHurt);
        // Only the Kraken plays a defend seq; tentacles show none [R].
        if (big && n.hp > 0 && s.next.get(n.index) !== c.now + ATTACK_SPEED) c.playSeq(refOf(n), KRAKEN_SEQ.defend);
      },
      onDeath(n, c) {
        s.deaths.set(n.index, c.now);
        c.playSeq(refOf(n), big ? KRAKEN_SEQ.death : TENTACLE_SEQ.death);
        c.sound(big ? SOUND.krakenDeath : SOUND.tentacleDeath);
      },
    };
  }
  const bossController = controllerFor(true);
  const tentacleController = controllerFor(false);

  // Carried as the wiki's setups do; a full inventory gets none.
  if (o.start === 'Fishing explosive') ctx.giveItem(EXPLOSIVE);

  return {
    state: s,
    controller: (n) => (n === boss ? bossController : tentacles.includes(n) ? tentacleController : undefined),
    onTickStart(c) {
      if (!s.blast) return;
      if (c.now === s.blast.tentacles) for (const n of tentacles) wake(n, c);
      if (c.now === s.blast.kraken) wake(boss, c);
    },
    onPacket(p, c) {
      // The fishing explosive is used from the walkway: the whirlpools sit in water no one can stand next to.
      if (p.kind === 'useonnpc' && p.obj === EXPLOSIVE && (p.index === boss.index || tentacles.some((n) => n.index === p.index))) {
        const from = playerArea(c.world), to = footprint(boss);
        if (p.index !== boss.index || awake(boss) || boss.dead || s.blast) c.message(MSG.nothing);
        else if (c.world.distance(from, to) > EXPLOSIVE_RANGE || !c.world.collision.hasLineOfSight(from, to)) c.message(MSG.noReach);
        else if (c.takeItem(EXPLOSIVE) === 1) throwExplosive(c);
        return true;
      }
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
