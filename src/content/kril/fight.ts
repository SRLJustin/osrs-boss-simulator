// K'ril Tsutsaroth and his three bodyguards in Zamorak's Fortress (docs/bosses/kril.md).

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcCombat, NpcController, NpcState, Tile, World } from '../../shared';
import {
  ATTACK_SPEED, BALFRUG_COMBAT, CAST_HEIGHT, COMBAT_TICKS, FLIGHT, GUARD_DESPAWN, GUARD_RANGE, GUARD_SEQ, HEIGHTS, IMPACT_HEIGHT, KRIL_DESPAWN,
  KRIL_SEQ, MAGIC_ONE_IN, MAX_HIT, MIN_HIT, NPC, SIZE, SMASH_DRAIN, SMASH_ONE_IN, SMASH_YELL, SPAWN, SPECTRAL, SPOT, STARTS, TSTANON_COMBAT,
  ZAKLN_COMBAT, flightEnd, flightTicks, guardSpawn, krilSpawn, retaliationDelay, type StartMode,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option ids (index.ts lists them). */
export const START_OPTION = 'start';
export const BODYGUARDS_OPTION = 'bodyguards';

export interface KrilOptions { readonly start: StartMode; readonly bodyguards: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): KrilOptions {
  return {
    start: o[START_OPTION] === 'South-east corner' ? 'South-east corner' : 'Door',
    bodyguards: o[BODYGUARDS_OPTION] !== false,
  };
}

export type Who = 'kril' | 'tstanon' | 'zakln' | 'balfrug';
/** One attack: the tick it was made and the tick it lands. */
export interface AttackLog { readonly tick: number; readonly land: number; readonly who: Who; readonly kind: 'melee' | 'magic' | 'ranged' | 'smash' }

export interface KrilState {
  boss: NpcState | null;
  minions: NpcState[];
  /** Tick each npc index died. */
  deaths: Map<number, number>;
  attacks: AttackLog[];
  /** Prayer points each smash drained. */
  drains: number[];
  /** Tick K'ril next attacks, and the end of his 8-tick combat timer. */
  nextAttack: number;
  combatUntil: number;
  /** Practice: his next attack is the prayer smash whatever the roll or the prayer. */
  forceSmash: boolean;
}

export interface KrilInstance extends EncounterInstance { readonly state: KrilState }

const footprint = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
const playerArea = (w: World) => ({ ...w.player.tile, size: 1 });

/** Player tile inside the npc's footprint: he cannot attack from under him. */
function under(n: NpcState, p: Tile): boolean {
  const s = n.spawn.size;
  return p.x >= n.tile.x && p.x < n.tile.x + s && p.y >= n.tile.y && p.y < n.tile.y + s;
}

/** Points the smash drains: half (a quarter with a Spectral spirit shield) of the current points, rounded down. */
export function smashDrain(w: World): number {
  const f = w.player.equipment.shield?.id === SPECTRAL ? SMASH_DRAIN.spectral : SMASH_DRAIN.base;
  return Math.floor(w.player.prayerPoints * f);
}

export function createFight(ctx: EncounterContext): KrilInstance {
  const o = readOptions(ctx.options);
  const startTile = STARTS[o.start];
  ctx.placePlayer(startTile);
  const s: KrilState = { boss: null, minions: [], deaths: new Map(), attacks: [], drains: [], nextAttack: ctx.now, combatUntil: -1, forceSmash: false };

  const boss = ctx.spawnNpc(krilSpawn());
  s.boss = boss;
  ctx.setTarget(boss, PLAYER);
  const guards: [number, string, number, Tile, number, NpcCombat][] = [
    [NPC.tstanon, 'Tstanon Karlak', 145, SPAWN.tstanon, SIZE.tstanon, TSTANON_COMBAT],
    [NPC.zakln, "Zakl'n Gritch", 142, SPAWN.zakln, SIZE.zakln, ZAKLN_COMBAT],
    [NPC.balfrug, 'Balfrug Kreeyath', 151, SPAWN.balfrug, SIZE.balfrug, BALFRUG_COMBAT],
  ];
  if (o.bodyguards) {
    for (const [id, name, level, tile, size, combat] of guards) {
      const m = ctx.spawnNpc(guardSpawn(id, name, level, tile, size, combat));
      ctx.setTarget(m, PLAYER);
      s.minions.push(m);
    }
  }
  const nextGuard = new Map<number, number>(s.minions.map((m) => [m.index, ctx.now]));

  function magic(n: NpcState, c: EncounterContext) {
    const d = c.world.distance(footprint(n), playerArea(c.world));
    const end = flightEnd(d);
    const at = c.now + flightTicks(d);
    c.playSeq(refOf(n), KRIL_SEQ.magic);
    c.spotAnim(refOf(n), SPOT.slam, CAST_HEIGHT);
    c.projectile({
      spotAnimId: SPOT.magicProj, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: FLIGHT.start, endCycle: end,
      startHeight: HEIGHTS.kril[0], endHeight: HEIGHTS.kril[1], slope: FLIGHT.slope, progress: FLIGHT.progress,
    });
    c.spotAnim(PLAYER, SPOT.magicImpact, IMPACT_HEIGHT, end);
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'magic', minHit: MIN_HIT.magic, maxHit: MAX_HIT.magic,
      prayerTick: at, applyTick: at, accuracy: 'roll', blockedByPrayer: true, capped: true, label: "K'ril magic",
    });
    s.attacks.push({ tick: c.now, land: at, who: 'kril', kind: 'magic' });
  }

  function smash(n: NpcState, c: EncounterContext) {
    c.playSeq(refOf(n), KRIL_SEQ.attack);
    c.say(n, SMASH_YELL);
    // Through prayer, always 35..49; the drain reads the points left after this tick's clicks.
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'slash', minHit: MIN_HIT.smash, maxHit: MAX_HIT.smash,
      prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: "K'ril prayer smash",
      onRoll: () => {
        const drain = smashDrain(c.world);
        s.drains.push(drain);
        if (drain > 0) c.drainPrayer(drain);
      },
    });
    s.attacks.push({ tick: c.now, land: c.now, who: 'kril', kind: 'smash' });
  }

  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now >= (s.deaths.get(n.index) ?? Infinity) + KRIL_DESPAWN) c.despawnNpc(n);
        return;
      }
      const p = c.world.player;
      if (p.dead || under(n, p.tile)) return;
      // Melee and magic alike only from melee range [W Strategies].
      if (!c.world.inMeleeRange(footprint(n), playerArea(c.world))) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < s.nextAttack) return;
      s.nextAttack = c.now + ATTACK_SPEED.kril;
      s.combatUntil = c.now + ATTACK_SPEED.kril + COMBAT_TICKS;
      const forced = s.forceSmash;
      s.forceSmash = false;
      const rng = c.world.rng;
      if (!forced && rng.int(MAGIC_ONE_IN - 1) === 0) {
        magic(n, c);
        return;
      }
      if (forced || (p.prayers.has('protect_from_melee') && rng.int(SMASH_ONE_IN - 1) === 0)) {
        smash(n, c);
        return;
      }
      c.playSeq(refOf(n), KRIL_SEQ.attack);
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: MAX_HIT.melee,
        prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: "K'ril melee",
      });
      s.attacks.push({ tick: c.now, land: c.now, who: 'kril', kind: 'melee' });
    },
    onHit(n, _damage, _before, c) {
      // Flinching: a hit while out of combat delays his next attack by half his speed.
      if (c.now > s.combatUntil) {
        s.nextAttack = Math.max(s.nextAttack, c.now + retaliationDelay(ATTACK_SPEED.kril));
        s.combatUntil = s.nextAttack + COMBAT_TICKS;
      }
      if (n.hp > 0 && s.attacks.at(-1)?.tick !== c.now) c.playSeq(refOf(n), KRIL_SEQ.defend);
    },
    onDeath(n, c) {
      s.deaths.set(n.index, c.now);
      c.playSeq(refOf(n), KRIL_SEQ.death);
    },
  };

  function guardController(who: 'tstanon' | 'zakln' | 'balfrug'): NpcController {
    const melee = who === 'tstanon';
    return {
      tick(n, c) {
        if (n.dead) {
          if (c.now >= (s.deaths.get(n.index) ?? Infinity) + GUARD_DESPAWN) c.despawnNpc(n);
          return;
        }
        const p = c.world.player;
        if (p.dead) return;
        const me = footprint(n);
        const d = c.world.distance(me, playerArea(c.world));
        const inRange = melee
          ? c.world.inMeleeRange(me, playerArea(c.world))
          : d <= GUARD_RANGE && c.world.collision.hasLineOfSight(me, playerArea(c.world));
        if (!inRange) {
          if (!under(n, p.tile)) c.stepToward(n, p.tile);
          return;
        }
        if (c.now < (nextGuard.get(n.index) ?? 0)) return;
        nextGuard.set(n.index, c.now + ATTACK_SPEED.guard);
        c.playSeq(refOf(n), GUARD_SEQ[who]);
        if (melee) {
          c.queueHit({
            source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: MAX_HIT.tstanon,
            prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Tstanon melee',
          });
          s.attacks.push({ tick: c.now, land: c.now, who, kind: 'melee' });
          return;
        }
        const fire = who === 'balfrug';
        c.spotAnim(refOf(n), fire ? SPOT.balfrugCast : SPOT.zaklnCast, CAST_HEIGHT);
        const h = HEIGHTS[who];
        c.projectile({
          spotAnimId: fire ? SPOT.balfrugProj : SPOT.zaklnProj, source: refOf(n), sourceTile: n.tile, target: PLAYER,
          startCycle: FLIGHT.start, endCycle: flightEnd(d), startHeight: h[0], endHeight: h[1], slope: FLIGHT.slope, progress: FLIGHT.progress,
        });
        // Balfrug's damage lands on the attack tick, before his fireball arrives [W Balfrug_Kreeyath].
        const at = fire ? c.now : c.now + flightTicks(d);
        c.queueHit({
          source: refOf(n), target: PLAYER, style: fire ? 'magic' : 'ranged', maxHit: fire ? MAX_HIT.balfrug : MAX_HIT.zakln,
          prayerTick: at, applyTick: at, accuracy: 'roll', blockedByPrayer: true, capped: true, label: fire ? 'Balfrug magic' : "Zakl'n ranged",
        });
        s.attacks.push({ tick: c.now, land: at, who, kind: fire ? 'magic' : 'ranged' });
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
    const who = m.spawn.npcId === NPC.tstanon ? 'tstanon' : m.spawn.npcId === NPC.zakln ? 'zakln' : 'balfrug';
    controllers.set(m.index, guardController(who));
  }

  return {
    state: s,
    controller: (n) => controllers.get(n.index),
    status(c) {
      if (c.world.player.dead) return 'lost';
      const d = s.deaths.get(boss.index);
      return d !== undefined && c.now >= d + KRIL_DESPAWN ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(startTile);
      if (id === 'heal' && !boss.dead) c.setNpcHp(boss, boss.maxHp);
      if (id === 'smash') s.forceSmash = true;
    },
  };
}
