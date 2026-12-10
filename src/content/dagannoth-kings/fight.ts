// The Dagannoth Kings: Rex, Prime and Supreme on their island, spinolyps in the water round it
// (docs/bosses/dagannoth-kings.md).

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitRoll, NpcController, NpcState, Tile, World } from '../../shared';
import {
  AGGRO_RANGE, ATTACK_SPEED, DESPAWN_AFTER_DEATH, ENTRY, FLIGHT, KINGS, MAX_HIT, RANGED_REACH, SEQ, SOUND, SOUND_RANGE,
  SPIN_FLIGHT, SPIN_MAX_HIT, SPIN_RANGE, SPIN_RESPAWN, SPIN_SEQ, SPIN_TILES, SPOT, flightEnd, kingSpawn, landTicks, spinolypSpawn,
  type AggroMode, type King,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option ids (index.ts lists them). */
export const AGGRO_OPTION = 'aggression';
export const SPINOLYPS_OPTION = 'spinolyps';

export interface KingsOptions { readonly aggression: AggroMode; readonly spinolyps: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): KingsOptions {
  return { aggression: o[AGGRO_OPTION] === 'All three' ? 'All three' : 'Wiki ranges', spinolyps: o[SPINOLYPS_OPTION] !== false };
}

export type Who = King | 'spinolyp';
/** One attack: the tick it was made and the tick it lands. */
export interface AttackLog { readonly tick: number; readonly land: number; readonly who: Who; readonly npc: number; readonly kind: 'melee' | 'ranged' | 'magic' }

export interface KingsState {
  /** The live npc of each king (null once removed). */
  readonly kings: { [K in King]: NpcState | null };
  readonly spinolyps: NpcState[];
  /** Npc indices that are attacking the player. */
  readonly aggressive: Set<number>;
  /** Tick each npc index next attacks. */
  readonly nextAttack: Map<number, number>;
  /** Tick each npc index died. */
  readonly deaths: Map<number, number>;
  readonly attacks: AttackLog[];
  /** Kings killed this run. */
  readonly killed: Set<King>;
}

export interface KingsInstance extends EncounterInstance { readonly state: KingsState }

/** Chebyshev distance from an npc's south-west tile (the game's aggression and flight measure). */
export const fromSw = (n: NpcState, p: Tile): number => Math.max(Math.abs(p.x - n.tile.x), Math.abs(p.y - n.tile.y));

const footprint = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
const playerArea = (w: World) => ({ ...w.player.tile, size: 1 });

function under(n: NpcState, p: Tile): boolean {
  const s = n.spawn.size;
  return p.x >= n.tile.x && p.x < n.tile.x + s && p.y >= n.tile.y && p.y < n.tile.y + s;
}

/** Cycles left of a flight's end after the ticks already gone (impacts sent at the roll, which is on the landing tick). */
const restOf = (end: number): number => Math.max(0, end - 30 * landTicks(end));

export function createFight(ctx: EncounterContext): KingsInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(ENTRY);
  const s: KingsState = {
    kings: { rex: null, prime: null, supreme: null }, spinolyps: [], aggressive: new Set(), nextAttack: new Map(),
    deaths: new Map(), attacks: [], killed: new Set(),
  };
  const controllers = new Map<number, NpcController>();
  /** Spinolyp respawns: tick and tile. */
  const spinRespawns: { tick: number; tile: Tile }[] = [];

  function spawnKing(k: King, c: EncounterContext) {
    const n = c.spawnNpc(kingSpawn(k));
    c.setTarget(n, PLAYER);
    s.kings[k] = n;
    s.killed.delete(k);
    s.nextAttack.set(n.index, c.now);
    if (o.aggression === 'All three') s.aggressive.add(n.index);
    controllers.set(n.index, kingController(k));
  }

  function spawnSpinolyp(tile: Tile, c: EncounterContext, first: number) {
    const n = c.spawnNpc(spinolypSpawn(tile));
    c.setTarget(n, PLAYER);
    s.spinolyps.push(n);
    s.nextAttack.set(n.index, first);
    controllers.set(n.index, spinController);
  }

  /**
   * Prime's or Supreme's impact on the player's tile, sent with the roll at the cast with delay = flight end: Prime's
   * whirlpool or the splash, Supreme nothing or the splash, and the hit or miss sound. The roll happens under prayer too
   * [OFF: 41 whirlpools, 12 Supreme hit sounds with the matching protect prayer on].
   */
  function impact(c: EncounterContext, k: 'prime' | 'supreme', end: number, r: HitRoll) {
    const hit = r.accuracy === 'hit';
    const tile = c.world.player.tile;
    if (k === 'prime' && hit) c.spotAnim(PLAYER, SPOT.primeHit, 0, end);
    if (!hit) c.spotAnim(PLAYER, SPOT.splash, 124, end);
    c.soundAt(tile, hit ? (k === 'prime' ? SOUND.primeHit : SOUND.supremeHit) : SOUND.miss, SOUND_RANGE, end);
  }

  function attack(k: King, n: NpcState, c: EncounterContext) {
    c.playSeq(refOf(n), SEQ[k]);
    if (k === 'rex') {
      c.sound(SOUND.rexAttack);
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: MAX_HIT.rex,
        prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Dagannoth Rex melee',
      });
      s.attacks.push({ tick: c.now, land: c.now, who: k, npc: n.index, kind: 'melee' });
      return;
    }
    const f = FLIGHT[k];
    const end = flightEnd(f, fromSw(n, c.world.player.tile));
    const at = c.now + landTicks(end);
    c.soundAt(n.tile, k === 'prime' ? SOUND.primeCast : SOUND.supremeThrow, SOUND_RANGE);
    c.projectile({
      spotAnimId: k === 'prime' ? SPOT.primeShot : SPOT.supremeShot, source: refOf(n), sourceTile: n.tile, target: PLAYER,
      startCycle: f.start, endCycle: end, startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: f.progress,
    });
    const style = k === 'prime' ? 'magic' : 'ranged';
    // The prayer is read at the cast, not on the landing tick [OFF: 9 of 9 hits with the prayer on at the cast and off
    // on the landing tick splat 0]; a prayed attack still rolls (the impact above) for 0.
    c.queueHit({
      source: refOf(n), target: PLAYER, style, maxHit: MAX_HIT[k], prayerTick: c.now, applyTick: at, accuracy: 'roll',
      blockedByPrayer: true, prayed: { minHit: 0, maxHit: 0 }, capped: true,
      label: k === 'prime' ? 'Dagannoth Prime magic' : 'Dagannoth Supreme ranged',
      onRoll: (r) => impact(c, k, end, r),
    });
    s.attacks.push({ tick: c.now, land: at, who: k, npc: n.index, kind: style });
  }

  function kingController(k: King): NpcController {
    return {
      tick(n, c) {
        if (n.dead) {
          if (c.now >= (s.deaths.get(n.index) ?? Infinity) + DESPAWN_AFTER_DEATH) {
            c.despawnNpc(n);
            if (s.kings[k] === n) s.kings[k] = null;
          }
          return;
        }
        const p = c.world.player;
        if (p.dead) return;
        if (!s.aggressive.has(n.index)) {
          const attacked = p.interaction?.npcIndex === n.index;
          if (!attacked && fromSw(n, p.tile) > AGGRO_RANGE[k]) return;
          s.aggressive.add(n.index);
        }
        if (under(n, p.tile)) return;
        const inReach = k === 'rex'
          ? c.world.inMeleeRange(footprint(n), playerArea(c.world))
          : fromSw(n, p.tile) <= RANGED_REACH && c.world.collision.hasLineOfSight(footprint(n), playerArea(c.world));
        // Rex swings on the tick he steps into reach, from the new tile [OFF 6 of 6, GM 41 of 41 swings not from a side
        // tile]; Prime and Supreme stop first [OFF, GM: 0 of 449 casts on a step tick].
        if (!inReach && !(c.stepToward(n, p.tile) && k === 'rex' && c.world.inMeleeRange(footprint(n), playerArea(c.world)))) return;
        if (c.now < (s.nextAttack.get(n.index) ?? 0)) return;
        s.nextAttack.set(n.index, c.now + ATTACK_SPEED);
        attack(k, n, c);
      },
      onHit(n, _damage, _before, c, source) {
        if (source.kind === 'player') {
          s.aggressive.add(n.index);
          c.sound(SOUND.kingHurt);
        }
        // The attack seq wins on the tick it attacks.
        const attacking = s.attacks.some((a) => a.npc === n.index && a.tick === c.now);
        if (n.hp > 0 && !attacking) c.playSeq(refOf(n), SEQ.defend);
      },
      onDeath(n, c) {
        s.deaths.set(n.index, c.now);
        s.killed.add(k);
        c.playSeq(refOf(n), SEQ.death);
        c.sound(SOUND.kingDeath);
      },
    };
  }

  const spinController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        const died = s.deaths.get(n.index) ?? Infinity;
        if (c.now >= died + DESPAWN_AFTER_DEATH) {
          c.despawnNpc(n);
          const i = s.spinolyps.indexOf(n);
          if (i >= 0) s.spinolyps.splice(i, 1);
          spinRespawns.push({ tick: died + SPIN_RESPAWN, tile: n.tile });
        }
        return;
      }
      const p = c.world.player;
      if (p.dead) return;
      const me = footprint(n);
      if (c.world.distance(me, playerArea(c.world)) > SPIN_RANGE || !c.world.collision.hasLineOfSight(me, playerArea(c.world))) return;
      if (c.now < (s.nextAttack.get(n.index) ?? 0)) return;
      s.nextAttack.set(n.index, c.now + ATTACK_SPEED);
      const magic = c.world.rng.next() < 0.5;
      const f = magic ? SPIN_FLIGHT.magic : SPIN_FLIGHT.ranged;
      const end = flightEnd(f, fromSw(n, p.tile));
      const at = c.now + landTicks(end);
      c.playSeq(refOf(n), SPIN_SEQ.attack);
      if (!magic) c.soundAt(n.tile, SOUND.spinThrow, SOUND_RANGE);
      c.projectile({
        spotAnimId: magic ? SPOT.spinMagic : SPOT.spinRanged, source: refOf(n), sourceTile: n.tile, target: PLAYER,
        startCycle: f.start, endCycle: end, startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: f.progress,
      });
      c.queueHit({
        source: refOf(n), target: PLAYER, style: magic ? 'magic' : 'ranged', maxHit: SPIN_MAX_HIT,
        // Ranged-based magic [W Spinolyp]: the roll is on ranged; Protect from Magic blocks it and it still rolls (the
        // impact) [GM: 3 of 3 water strike hits under Protect from Magic splat 0].
        ...(magic ? { accuracyStyles: ['ranged'] as const, prayed: { minHit: 0, maxHit: 0 } } : {}),
        prayerTick: at, applyTick: at, accuracy: 'roll', blockedByPrayer: true, capped: true,
        label: magic ? 'Spinolyp magic' : 'Spinolyp ranged',
        onRoll: (r) => {
          if (!magic) return;
          const hit = r.accuracy === 'hit';
          const delay = restOf(end);
          c.spotAnim(PLAYER, hit ? SPOT.spinMagicHit : SPOT.splash, 124, delay);
          c.soundAt(c.world.player.tile, hit ? SOUND.spinMagicHit : SOUND.miss, SOUND_RANGE, delay);
          // UNVERIFIED: a prayed hit drains nothing.
          if (hit && !r.prayed) c.drainPrayer(1);
        },
      });
      s.attacks.push({ tick: c.now, land: at, who: 'spinolyp', npc: n.index, kind: magic ? 'magic' : 'ranged' });
    },
    onHit(n, _damage, _before, c) {
      if (n.hp > 0) c.playSeq(refOf(n), SPIN_SEQ.defend);
    },
    onDeath(n, c) {
      s.deaths.set(n.index, c.now);
      c.playSeq(refOf(n), SPIN_SEQ.death);
    },
  };

  for (const k of KINGS) spawnKing(k, ctx);
  // UNVERIFIED: the spinolyps' first attacks are staggered one tick apart.
  if (o.spinolyps) SPIN_TILES.forEach((tile, i) => spawnSpinolyp(tile, ctx, ctx.now + 1 + i));

  return {
    state: s,
    controller: (n) => controllers.get(n.index),
    onTickStart(c) {
      for (let i = spinRespawns.length - 1; i >= 0; i--) {
        const r = spinRespawns[i]!;
        if (c.now < r.tick) continue;
        spinRespawns.splice(i, 1);
        spawnSpinolyp(r.tile, c, c.now + 1);
      }
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return KINGS.every((k) => s.killed.has(k) && s.kings[k] === null) ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(ENTRY);
      if (id === 'heal') for (const k of KINGS) { const n = s.kings[k]; if (n && !n.dead) c.setNpcHp(n, n.maxHp); }
      if (id === 'respawn') for (const k of KINGS) if (s.kings[k] === null) spawnKing(k, c);
    },
  };
}
