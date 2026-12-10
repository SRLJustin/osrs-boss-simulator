// Kree'arra and her three bodyguards in the Armadyl general's chamber (docs/bosses/kree-arra.md).

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile, World } from '../../shared';
import {
  ATTACK_SOUND_DELAY, ATTACK_SPEED, FIRST_ATTACK, GEERIN_COMBAT, GEERIN_FLIGHT, GUARD_DESPAWN, GUARD_RANGE, GUARD_SEQ, KILISA_COMBAT,
  KNOCKBACK_CHANCE, KREE_DESPAWN, KREE_FLIGHT, KREE_SEQ, MAGIC_CHANCE, MAX_HIT, NPC, SKREE_COMBAT, SKREE_FLIGHT, SOUND, SOUND_RANGE,
  SPAWN, SPOT, STARTS, flightEnd, guardSpawn, kreeFlightEnd, kreeSpawn, landTicks, type StartMode,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option ids (index.ts lists them). */
export const START_OPTION = 'start';
export const BODYGUARDS_OPTION = 'bodyguards';
export const KNOCKBACK_OPTION = 'knockback';

export interface KreeOptions { readonly start: StartMode; readonly bodyguards: boolean; readonly knockback: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): KreeOptions {
  return {
    start: o[START_OPTION] === 'South-west corner' ? 'South-west corner' : 'Door',
    bodyguards: o[BODYGUARDS_OPTION] !== false,
    knockback: o[KNOCKBACK_OPTION] !== false,
  };
}

export type Who = 'kree' | 'kilisa' | 'skree' | 'geerin';
/** One attack: the tick it was made, and the tick it lands. */
export interface AttackLog { readonly tick: number; readonly land: number; readonly who: Who; readonly kind: 'melee' | 'ranged' | 'magic' }
export interface KnockLog { readonly tick: number; readonly from: Tile; readonly to: Tile }

export interface KreeState {
  boss: NpcState | null;
  minions: NpcState[];
  /** Tick each npc index died. */
  deaths: Map<number, number>;
  attacks: AttackLog[];
  knockbacks: KnockLog[];
  /** Tick Kree'arra next attacks. */
  nextAttack: number;
  /** Practice: the next tornado to land knocks the player back whatever the roll. */
  forceKnock: boolean;
}

export interface KreeInstance extends EncounterInstance { readonly state: KreeState }

const footprint = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
const playerArea = (w: World) => ({ ...w.player.tile, size: 1 });

/** Player tile inside the npc's footprint. */
function under(n: NpcState, p: Tile): boolean {
  const s = n.spawn.size;
  return p.x >= n.tile.x && p.x < n.tile.x + s && p.y >= n.tile.y && p.y < n.tile.y + s;
}

/** The knockback tile: one step away from her centre, diagonal first, then x, then y; null when walled in (a corner). */
export function knockTile(w: World, kree: NpcState): Tile | null {
  const p = w.player.tile;
  const half = (kree.spawn.size - 1) / 2;
  const dx = Math.sign(p.x - (kree.tile.x + half));
  const dy = Math.sign(p.y - (kree.tile.y + half));
  const area = { ...p, size: 1 };
  const tries: [number, number][] = [];
  if (dx !== 0 && dy !== 0) tries.push([dx, dy]);
  if (dx !== 0) tries.push([dx, 0]);
  if (dy !== 0) tries.push([0, dy]);
  for (const [x, y] of tries) if (w.collision.canStep(area, x, y)) return { x: p.x + x, y: p.y + y, plane: p.plane };
  return null;
}

export function createFight(ctx: EncounterContext): KreeInstance {
  const o = readOptions(ctx.options);
  const startTile = STARTS[o.start];
  ctx.placePlayer(startTile);
  const s: KreeState = {
    boss: null, minions: [], deaths: new Map(), attacks: [], knockbacks: [], nextAttack: ctx.now + FIRST_ATTACK.kree, forceKnock: false,
  };

  const boss = ctx.spawnNpc(kreeSpawn());
  s.boss = boss;
  ctx.setTarget(boss, PLAYER);
  const guards: [number, string, number, Tile, number, typeof KILISA_COMBAT][] = [
    [NPC.kilisa, 'Flight Kilisa', 159, SPAWN.kilisa.tile, SPAWN.kilisa.facing, KILISA_COMBAT],
    [NPC.skree, 'Wingman Skree', 143, SPAWN.skree.tile, SPAWN.skree.facing, SKREE_COMBAT],
    [NPC.geerin, 'Flockleader Geerin', 149, SPAWN.geerin.tile, SPAWN.geerin.facing, GEERIN_COMBAT],
  ];
  if (o.bodyguards) {
    for (const [id, name, level, tile, facing, combat] of guards) {
      const m = ctx.spawnNpc(guardSpawn(id, name, level, tile, facing, combat));
      ctx.setTarget(m, PLAYER);
      s.minions.push(m);
    }
  }
  const nextGuard = new Map<number, number>(s.minions.map((m) => [m.index, ctx.now + FIRST_ATTACK.guard]));
  /** Ticks a tornado lands (knockback rolls). */
  const landings: number[] = [];

  function knockback(c: EncounterContext) {
    const forced = s.forceKnock;
    s.forceKnock = false;
    if (!o.knockback && !forced) return;
    const roll = c.world.rng.next();
    if (!forced && roll >= KNOCKBACK_CHANCE) return;
    if (c.world.player.dead || under(boss, c.world.player.tile)) return;
    const to = knockTile(c.world, boss);
    if (!to) return;
    s.knockbacks.push({ tick: c.now, from: c.world.player.tile, to });
    c.placePlayer(to);
  }

  function tornado(n: NpcState, c: EncounterContext) {
    const magic = c.world.rng.next() < MAGIC_CHANCE;
    const end = kreeFlightEnd(c.world.distance(footprint(n), playerArea(c.world)));
    const at = c.now + landTicks(end);
    c.playSeq(refOf(n), KREE_SEQ.attack);
    c.soundAt(n.tile, SOUND.attack, SOUND_RANGE, ATTACK_SOUND_DELAY);
    c.projectile({
      spotAnimId: magic ? SPOT.magic : SPOT.ranged, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: KREE_FLIGHT.start,
      endCycle: end, startHeight: KREE_FLIGHT.startHeight, endHeight: KREE_FLIGHT.endHeight, slope: KREE_FLIGHT.slope, progress: KREE_FLIGHT.progress,
    });
    c.soundAt(n.tile, SOUND.land, SOUND_RANGE, end);
    // Magic is "ranged magic" [W Strategies]: Protect from Magic blocks it, its accuracy rolls on ranged.
    c.queueHit({
      source: refOf(n), target: PLAYER, style: magic ? 'magic' : 'ranged', maxHit: magic ? MAX_HIT.magic : MAX_HIT.ranged,
      ...(magic ? { accuracyStyles: ['ranged'] as const } : {}),
      prayerTick: at, applyTick: at, accuracy: 'roll', blockedByPrayer: true, capped: true, label: magic ? "Kree'arra magic" : "Kree'arra ranged",
    });
    landings.push(at);
    s.attacks.push({ tick: c.now, land: at, who: 'kree', kind: magic ? 'magic' : 'ranged' });
  }

  const bossController: NpcController = {
    tick(n, c) {
      while (landings.length > 0 && landings[0]! <= c.now) if (landings.shift() === c.now) knockback(c);
      if (n.dead) {
        if (c.now >= (s.deaths.get(n.index) ?? Infinity) + KREE_DESPAWN) c.despawnNpc(n);
        return;
      }
      const p = c.world.player;
      if (p.dead || under(n, p.tile)) return;
      // Not her target: she flies up and claws [W Kree'arra, Strategies]; targeted, she stays and throws tornadoes.
      const targeted = p.interaction?.npcIndex === n.index;
      const melee = c.world.inMeleeRange(footprint(n), playerArea(c.world));
      if (!targeted && !melee) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < s.nextAttack) return;
      s.nextAttack = c.now + ATTACK_SPEED.kree;
      if (targeted) {
        tornado(n, c);
        return;
      }
      c.playSeq(refOf(n), KREE_SEQ.claw);
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: MAX_HIT.melee,
        prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: "Kree'arra melee",
      });
      s.attacks.push({ tick: c.now, land: c.now, who: 'kree', kind: 'melee' });
    },
    onHit(n, _damage, _before, c) {
      if (n.hp > 0 && s.attacks.at(-1)?.tick !== c.now) c.playSeq(refOf(n), KREE_SEQ.defend);
    },
    onDeath(n, c) {
      s.deaths.set(n.index, c.now);
      c.playSeq(refOf(n), KREE_SEQ.death);
    },
  };

  function guardController(who: 'kilisa' | 'skree' | 'geerin'): NpcController {
    const melee = who === 'kilisa';
    return {
      tick(n, c) {
        if (n.dead) {
          if (c.now >= (s.deaths.get(n.index) ?? Infinity) + GUARD_DESPAWN) c.despawnNpc(n);
          return;
        }
        const p = c.world.player;
        if (p.dead) return;
        const me = footprint(n);
        const inRange = melee
          ? c.world.inMeleeRange(me, playerArea(c.world))
          : c.world.distance(me, playerArea(c.world)) <= GUARD_RANGE && c.world.collision.hasLineOfSight(me, playerArea(c.world));
        if (!inRange) {
          if (!under(n, p.tile)) c.stepToward(n, p.tile);
          return;
        }
        if (c.now < (nextGuard.get(n.index) ?? 0)) return;
        nextGuard.set(n.index, c.now + ATTACK_SPEED.guard);
        c.playSeq(refOf(n), GUARD_SEQ[who]);
        if (melee) {
          c.queueHit({
            source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: MAX_HIT.kilisa,
            prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Kilisa melee',
          });
          s.attacks.push({ tick: c.now, land: c.now, who, kind: 'melee' });
          return;
        }
        const magic = who === 'skree';
        const f = magic ? SKREE_FLIGHT : GEERIN_FLIGHT;
        // Their flight counts from the SW tile to the player's tile [OFF, GM].
        const d = Math.max(Math.abs(p.tile.x - n.tile.x), Math.abs(p.tile.y - n.tile.y));
        const end = flightEnd(f, d);
        if (magic) c.spotAnim(refOf(n), SPOT.skreeCast, 0);
        c.soundAt(n.tile, magic ? SOUND.skree : SOUND.geerin, SOUND_RANGE);
        c.projectile({
          spotAnimId: magic ? SPOT.skreeBolt : SPOT.geerinSpear, source: refOf(n), sourceTile: n.tile, target: PLAYER,
          startCycle: f.start, endCycle: end, startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: f.progress,
        });
        const at = c.now + landTicks(end);
        c.queueHit({
          source: refOf(n), target: PLAYER, style: magic ? 'magic' : 'ranged', maxHit: magic ? MAX_HIT.skree : MAX_HIT.geerin,
          prayerTick: at, applyTick: at, accuracy: 'roll', blockedByPrayer: true, capped: true, label: magic ? 'Skree magic' : 'Geerin ranged',
        });
        s.attacks.push({ tick: c.now, land: at, who, kind: magic ? 'magic' : 'ranged' });
      },
      onHit(n, _damage, _before, c) {
        if (n.hp > 0) c.playSeq(refOf(n), GUARD_SEQ.defend);
      },
      onDeath(n, c) {
        s.deaths.set(n.index, c.now);
        c.playSeq(refOf(n), GUARD_SEQ.death);
      },
    };
  }
  const controllers = new Map<number, NpcController>([[boss.index, bossController]]);
  for (const m of s.minions) {
    const who = m.spawn.npcId === NPC.kilisa ? 'kilisa' : m.spawn.npcId === NPC.skree ? 'skree' : 'geerin';
    controllers.set(m.index, guardController(who));
  }

  return {
    state: s,
    controller: (n) => controllers.get(n.index),
    status(c) {
      if (c.world.player.dead) return 'lost';
      const d = s.deaths.get(boss.index);
      return d !== undefined && c.now >= d + KREE_DESPAWN ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(startTile);
      if (id === 'heal' && !boss.dead) c.setNpcHp(boss, boss.maxHp);
      if (id === 'knock') s.forceKnock = true;
    },
  };
}
