// The running Tekton fight (docs/bosses/tekton.md): waking at the anvil, the chase, the 3-tick stance with its front
// and right-side swings, the walk back to the anvil, hammering (heals and sparks), the enraged return and the kill.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, MeleeType, NpcController, NpcState, Tile } from '../../shared';
import {
  ANVIL, ANVIL_MSG, ANVIL_TILE, ATTACK_SEQ, BOOK_OFFSET, CRYSTAL_TILE, DEATH, FIRE_TILE, HEAL_DIVISOR, HIT_DELAY, LOC, MAGIC_SHARE,
  MAX_HIT, MELEE_TYPES, MODES, NORTH, NPC, PLAYER_START, PRAYER_BLOCKS, RESTORE_TICKS, RETURN_STEP, SEQ, SIZE, SMASH, SPARK, SPARKS_PER_VOLLEY,
  SPARK_SOURCES, SPECIAL, SPOT, STANCE, STOMP, WAKE_DELAY, WAKE_DISTANCE, WALK_AFTER_WAKE, WAIT_TILE, form, tektonSpawn, type Mode,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
/** Projectile source with no actor: the renderer draws it from sourceTile. */
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

export const MODE_OPTION = 'mode';
export const SPARKS_OPTION = 'sparks';

export interface TektonOptions { readonly mode: Mode; readonly sparks: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): TektonOptions {
  const mode = MODES.find((m) => m === o[MODE_OPTION]) ?? 'Normal';
  return { mode, sparks: o[SPARKS_OPTION] !== false };
}

export type Phase = 'waiting' | 'waking' | 'chase' | 'stance' | 'return' | 'anvil' | 'rising' | 'dead';
/** The side of his footprint he swings at: the player's side, plus his right-hand side. */
export type Side = 'S' | 'W' | 'N' | 'E';
const ANGLE: { readonly [S in Side]: number } = { S: 0, W: 512, N: 1024, E: 1536 };
const RIGHT: { readonly [S in Side]: Side } = { S: 'W', N: 'E', W: 'N', E: 'S' };

export interface AttackLog { readonly tick: number; readonly type: MeleeType; readonly enraged: boolean; readonly side: Side; readonly lands: number }
export interface SparkLog { readonly tick: number; readonly source: Tile; readonly target: Tile; readonly lands: number }

/** Everything the tests (and a helper add-on) read. */
export interface TektonState {
  boss: NpcState | null;
  phase: Phase;
  enraged: boolean;
  /** Tick the wake seq played (the room's 4-tick spark clock is in phase with it). */
  wakeTick: number | null;
  stanceTick: number | null;
  nextAttack: number | null;
  attacksLeft: number;
  stances: number;
  attacks: AttackLog[];
  /** Tick he left the stance for the anvil, the tick he stood on it, the hammer tick and the rise tick. */
  leftTick: number | null;
  arrivedTick: number | null;
  hammerTick: number | null;
  riseTick: number | null;
  heals: number[];
  sparks: SparkLog[];
  /** Ticks a stomp was queued on the player. */
  stomps: number[];
  /** The first dragon warhammer / elder maul special has been forced to hit. */
  firstSpecUsed: boolean;
  deathTick: number | null;
}

/** A special's Defence rule, applied after its hit lands. */
interface PendingDrain { readonly at: number; readonly kind: 'hammer' | 'godsword'; readonly before: number; readonly hit: boolean }

export interface TektonInstance extends EncounterInstance { readonly state: TektonState }

const footprintOf = (n: NpcState) => ({ x: n.tile.x, y: n.tile.y, plane: n.tile.plane, size: SIZE });

/** The side of the footprint a player touches; null when not on a side. */
export function sideOf(n: Tile, p: Tile): Side | null {
  const inX = p.x >= n.x && p.x < n.x + SIZE, inY = p.y >= n.y && p.y < n.y + SIZE;
  if (inX && p.y === n.y - 1) return 'S';
  if (inX && p.y === n.y + SIZE) return 'N';
  if (inY && p.x === n.x - 1) return 'W';
  if (inY && p.x === n.x + SIZE) return 'E';
  return null;
}

/** The struck area: the row along the faced side and the row along his right side. */
export function inStruckArea(n: Tile, facing: Side, p: Tile): boolean {
  const s = sideOf(n, p);
  return s === facing || s === RIGHT[facing];
}

export function createFight(ctx: EncounterContext): TektonInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  ctx.addLoc({ id: LOC.crystal, tile: CRYSTAL_TILE, shape: 10, rotation: 0 });
  const boss = ctx.spawnNpc(tektonSpawn(o.mode));
  ctx.setTarget(boss, PLAYER);
  const s: TektonState = {
    boss, phase: 'waiting', enraged: false, wakeTick: null, stanceTick: null, nextAttack: null, attacksLeft: 0, stances: 0, attacks: [],
    leftTick: null, arrivedTick: null, hammerTick: null, riseTick: null, heals: [], sparks: [], stomps: [], firstSpecUsed: false, deathTick: null,
  };
  /** The special armed on the attack modifyPlayerAttack saw this tick, read by onPlayerAttack. */
  let armed: { tick: number; kind: 'hammer' | 'godsword' } | null = null;
  const drains: PendingDrain[] = [];
  /** Tick the wake seq is due once the player came in range. */
  let wakeDue: number | null = null;
  const healAmount = Math.max(1, Math.floor(boss.maxHp / HEAL_DIVISOR));
  const maxHit = MAX_HIT[o.mode];
  /** Blasts to show on their landing tick. */
  const blasts: { at: number; tile: Tile; delay: number }[] = [];
  let blocked: Tile[] = [];
  let walkFrom = 0;
  let healsDue = 0;
  /** Tick he stepped onto the anvil tile on this walk back; null while walking. */
  let arrived: number | null = null;
  const atAnvil = (n: NpcState) => n.tile.x === ANVIL_TILE.x && n.tile.y === ANVIL_TILE.y;

  const setForm = (c: EncounterContext, id: number) => c.transformNpc(boss, form(id, o.mode));
  const block = (c: EncounterContext, on: boolean) => {
    if (on) {
      blocked = [];
      for (let dx = 0; dx < SIZE; dx++) for (let dy = 0; dy < SIZE; dy++) blocked.push({ x: boss.tile.x + dx, y: boss.tile.y + dy, plane: boss.tile.plane });
    }
    for (const tile of blocked) c.setBlocked(tile, on);
    if (!on) blocked = [];
  };

  function enterStance(c: EncounterContext): void {
    s.phase = 'stance';
    s.stanceTick = c.now;
    s.stances += 1;
    setForm(c, s.enraged ? NPC.fightingEnraged : NPC.fighting);
    c.playSeq(refOf(boss), s.enraged ? SEQ.readyEnraged : SEQ.ready, SEQ.readyDelay);
    block(c, true);
    s.nextAttack = c.now + (s.enraged ? STANCE.firstAttackEnraged : STANCE.firstAttack);
    s.attacksLeft = s.enraged ? STANCE.enraged : s.stances === 1 ? STANCE.firstStance : STANCE.afterEnrage;
  }

  function leaveStance(c: EncounterContext): void {
    block(c, false);
    s.phase = 'return';
    s.enraged = false;
    s.leftTick = c.now;
    s.nextAttack = null;
    arrived = null;
    walkFrom = c.now + RETURN_STEP.min + c.world.rng.int(RETURN_STEP.max - RETURN_STEP.min);
    setForm(c, NPC.walking);
  }

  function attack(c: EncounterContext): void {
    const p = c.world.player;
    const side = sideOf(boss.tile, p.tile)!;
    const type = MELEE_TYPES[c.world.rng.int(MELEE_TYPES.length - 1)]!;
    const enraged = s.enraged;
    const lands = c.now + HIT_DELAY[type];
    const at = { ...boss.tile };
    c.faceAngle(boss, ANGLE[side]);
    c.queueHitIf({
      source: refOf(boss), target: PLAYER, style: 'melee', meleeType: type, maxHit: enraged ? maxHit.enraged : maxHit.normal,
      prayerTick: lands, applyTick: lands, accuracy: 'roll', blockedByPrayer: PRAYER_BLOCKS, capped: true, label: `Tekton ${type}`,
    }, () => !inStruckArea(at, side, c.world.player.tile));
    s.attacks.push({ tick: c.now, type, enraged, side, lands });
    s.attacksLeft -= 1;
    if (enraged && s.attacksLeft === 0) {
      // The enrage ends on its 6th swing: the normal form, then 10 more attacks.
      s.enraged = false;
      setForm(c, NPC.fighting);
      s.attacksLeft = STANCE.afterEnrage;
    } else if (s.attacksLeft === 0) {
      leaveStance(c);
    }
    // A form change drops the action seq: play the swing after it.
    c.playSeq(refOf(boss), enraged ? ATTACK_SEQ[type].enraged : ATTACK_SEQ[type].normal);
    if (s.phase === 'stance') s.nextAttack = c.now + STANCE.speed;
  }

  /** The npc naive step: his SW tile one step toward a tile, the diagonal first; null when no step is open. */
  function naiveStep(c: EncounterContext, to: Tile): [number, number] | null {
    const dx = Math.sign(to.x - boss.tile.x), dy = Math.sign(to.y - boss.tile.y);
    const area = footprintOf(boss);
    const tries: [number, number][] = dx && dy ? [[dx, dy], [dx, 0], [0, dy]] : [[dx, dy]];
    return tries.find(([x, y]) => (x || y) && c.world.collision.canStep(area, x, y)) ?? null;
  }

  function stepToAnvil(c: EncounterContext): void {
    const step = naiveStep(c, ANVIL_TILE);
    const [sx, sy] = step ?? [Math.sign(ANVIL_TILE.x - boss.tile.x), Math.sign(ANVIL_TILE.y - boss.tile.y)];
    c.moveNpc(boss, { x: boss.tile.x + sx, y: boss.tile.y + sy, plane: boss.tile.plane }, step ? 'walk' : 'teleport');
  }

  /**
   * The chase: his SW tile steps toward the player's tile ([843] t943-945 and [3285] t14915, both solo: the first
   * step diagonal). A step that would put the player under him falls back to the engine's step.
   */
  function stepToPlayer(c: EncounterContext, p: Tile): void {
    const step = naiveStep(c, p);
    if (step) {
      const nx = boss.tile.x + step[0], ny = boss.tile.y + step[1];
      if (!(p.x >= nx && p.x < nx + SIZE && p.y >= ny && p.y < ny + SIZE)) {
        c.moveNpc(boss, { x: nx, y: ny, plane: boss.tile.plane }, 'walk');
        return;
      }
    }
    c.stepToward(boss, p);
  }

  function volley(c: EncounterContext): void {
    const target = { ...c.world.player.tile };
    for (let i = 0; i < SPARKS_PER_VOLLEY; i++) {
      const source = SPARK_SOURCES[i]!;
      const rng = c.world.rng;
      const start = rng.int(SPARK.startMax);
      const end = SPARK.endMin + SPARK.endStep * rng.int((SPARK.endMax - SPARK.endMin) / SPARK.endStep);
      const lands = c.now + Math.ceil(end / 30);
      c.projectileToTile({
        spotAnimId: SPOT.spark, source: NO_ACTOR, sourceTile: source, targetTile: target, startCycle: start, endCycle: end,
        startHeight: 0, endHeight: 0, slope: SPARK.angleMin + rng.int(SPARK.angleMax - SPARK.angleMin), progress: 0,
      });
      c.soundAt(source, SPARK.launchSound, SPARK.soundRange, start);
      blasts.push({ at: lands, tile: target, delay: rng.int(SPARK.blastDelayMax) });
      c.queueHitIf({
        source: refOf(boss), target: PLAYER, style: 'typeless', minHit: SPARK.minHit, maxHit: SPARK.maxHit,
        prayerTick: lands, applyTick: lands, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Tekton spark',
      }, () => {
        const p = c.world.player.tile;
        return Math.max(Math.abs(p.x - target.x), Math.abs(p.y - target.y)) > SPARK.radius;
      });
      s.sparks.push({ tick: c.now, source, target, lands });
    }
  }

  /** A player under his footprint while he walks takes a stomp. */
  function stomp(n: NpcState, c: EncounterContext): void {
    const p = c.world.player;
    if (p.dead) return;
    const inside = p.tile.x >= n.tile.x && p.tile.x < n.tile.x + SIZE && p.tile.y >= n.tile.y && p.tile.y < n.tile.y + SIZE;
    if (!inside) return;
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'typeless', minHit: STOMP.minHit, maxHit: STOMP.maxHit,
      prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Tekton stomp',
    });
    s.stomps.push(c.now);
  }

  const controller: NpcController = {
    tick(n, c) {
      const now = c.now;
      if (s.phase === 'dead') {
        const d = s.deathTick!;
        if (now === d + DEATH.despawn) {
          c.addLoc({ id: LOC.book, tile: { x: n.tile.x + BOOK_OFFSET.dx, y: n.tile.y + BOOK_OFFSET.dy, plane: n.tile.plane }, shape: 10, rotation: BOOK_OFFSET.rotation });
          c.despawnNpc(n);
        }
        return;
      }
      // Sparks fly on the room's 4-tick clock from the hammer tick through the tick after he rises.
      if (o.sparks && s.hammerTick !== null && s.riseTick !== null && s.wakeTick !== null && now >= s.hammerTick && now <= s.riseTick + 1
        && (now - s.wakeTick) % SPARK.clock === 0) volley(c);
      const p = c.world.player;
      switch (s.phase) {
        case 'waiting':
          if (wakeDue === null && !p.dead && c.world.distance(footprintOf(n), { ...p.tile, size: 1 }) <= WAKE_DISTANCE) wakeDue = now + WAKE_DELAY;
          if (wakeDue !== null && now >= wakeDue) {
            s.phase = 'waking';
            s.wakeTick = now;
            c.playSeq(refOf(n), SEQ.wake);
          }
          return;
        case 'waking':
          if (now < s.wakeTick! + WALK_AFTER_WAKE) return;
          s.phase = 'chase';
          setForm(c, NPC.walking);
          c.addLoc({ id: LOC.fire, tile: FIRE_TILE, shape: 10, rotation: 0 });
          break;
        case 'rising':
          if (now < s.riseTick! + ANVIL.walkAfterRise) return;
          s.phase = 'chase';
          s.enraged = true;
          setForm(c, NPC.walkingEnraged);
          break;
        case 'stance':
          if (now !== s.nextAttack || p.dead) return;
          // Nobody in reach when he scans: back to the anvil.
          if (!c.world.inMeleeRange(footprintOf(n), { ...p.tile, size: 1 })) leaveStance(c);
          else attack(c);
          return;
        case 'return':
          if (now < walkFrom) return;
          if (arrived === null) {
            stomp(n, c);
            if (!atAnvil(n)) stepToAnvil(c);
            if (atAnvil(n)) arrived = s.arrivedTick = now;
            return;
          }
          if (now === arrived + ANVIL.snapAfter) c.moveNpc(n, ANVIL_TILE, 'teleport');
          if (now === arrived + ANVIL.hammerAfter) {
            s.phase = 'anvil';
            s.hammerTick = now;
            healsDue = ANVIL.minHeals + c.world.rng.int(ANVIL.maxHeals - ANVIL.minHeals);
            s.riseTick = now + ANVIL.healEvery * (healsDue + 1);
            setForm(c, NPC.hammering);
            c.faceAngle(n, NORTH);
            c.playSeq(refOf(n), SEQ.toAnvil, SEQ.toAnvilDelay);
          }
          return;
        case 'anvil': {
          const k = (now - s.hammerTick!) / ANVIL.healEvery;
          if (Number.isInteger(k) && k >= 1 && k <= healsDue) {
            if (n.hp < n.maxHp) c.heal(n, Math.min(healAmount, n.maxHp - n.hp), true);
            s.heals.push(now);
          }
          if (now === s.riseTick) {
            s.phase = 'rising';
            c.playSeq(refOf(n), SEQ.rise);
          }
          return;
        }
        default:
          break;
      }
      // Chase: a stance on contact, before or after the step.
      if (p.dead) return;
      const touching = () => c.world.inMeleeRange(footprintOf(n), { ...p.tile, size: 1 });
      if (touching()) return enterStance(c);
      stomp(n, c);
      stepToPlayer(c, p.tile);
      if (touching()) enterStance(c);
    },
    onHit(n, _damage, _before, c) {
      if (n.hp > 0 && s.phase === 'stance' && s.attacks.at(-1)?.tick !== c.now) c.playSeq(refOf(n), s.enraged ? SEQ.defendEnraged : SEQ.defend);
    },
    modifyPlayerAttack(_n, a, c) {
      armed = null;
      if (!a.special || a.weapon === undefined) return null;
      if (SPECIAL.godswords.includes(a.weapon)) armed = { tick: c.now, kind: 'godsword' };
      if (!SPECIAL.hammers.includes(a.weapon)) return null;
      armed = { tick: c.now, kind: 'hammer' };
      // Anvil hits do nothing, so the guarantee waits for a special that can land.
      if (s.firstSpecUsed || s.phase === 'anvil' || s.phase === 'rising') return null;
      s.firstSpecUsed = true;
      return { alwaysHit: true };
    },
    modifyIncoming(_n, hit, c) {
      if (hit.source.kind !== 'player') return hit.damage;
      if (s.phase === 'anvil' || s.phase === 'rising') {
        c.message(ANVIL_MSG);
        return 0;
      }
      if (hit.style === 'ranged') return 0;
      if (hit.style === 'magic') return Math.floor(hit.damage * MAGIC_SHARE);
      return hit.damage;
    },
    onDeath(n, c) {
      block(c, false);
      s.phase = 'dead';
      s.deathTick = c.now;
      c.playSeq(refOf(n), SEQ.death);
    },
  };

  return {
    state: s,
    controller: (n) => (n.index === boss.index ? controller : undefined),
    onPlayerAttack(target, _c, _spell, launch) {
      const a = armed;
      armed = null;
      if (!a || !launch || target.index !== boss.index || s.phase === 'anvil' || s.phase === 'rising') return;
      drains.push({ at: launch.applyTick, kind: a.kind, before: boss.defence, hit: launch.accuracy === 'hit' && launch.damage > 0 });
    },
    afterPlayer(c) {
      // After the special's own drain has landed: a missed hammer still takes 5%, the godsword at least 10 levels.
      for (let i = drains.length - 1; i >= 0; i--) {
        const d = drains[i]!;
        if (d.at > c.now) continue;
        drains.splice(i, 1);
        if (boss.dead) continue;
        if (d.kind === 'hammer' && !d.hit) c.setNpcDefence(boss, boss.defence - Math.floor(boss.defence * SPECIAL.missDrain));
        if (d.kind === 'godsword') c.setNpcDefence(boss, Math.min(boss.defence, Math.max(0, d.before - SPECIAL.godswordMinDrain)));
      }
    },
    onTickStart(c) {
      // Stats restore one level per 15 ticks (drained Defence climbs back).
      if (!boss.dead && c.now > 0 && c.now % RESTORE_TICKS === 0 && boss.defence < boss.spawn.combat.defence) {
        c.setNpcDefence(boss, boss.defence + 1);
      }
      for (let i = blasts.length - 1; i >= 0; i--) {
        const b = blasts[i]!;
        if (b.at !== c.now) continue;
        c.mapAnim(b.tile, SPOT.blast, 0, b.delay);
        c.soundAt(b.tile, SPARK.blastSound, SPARK.soundRange, b.delay);
        blasts.splice(i, 1);
      }
      if (s.deathTick !== null && c.now === s.deathTick + DEATH.smash) {
        c.removeLoc(FIRE_TILE, 10);
        c.locAnim(CRYSTAL_TILE, SMASH.seq);
        c.soundAt(CRYSTAL_TILE, SMASH.sound, SMASH.range);
        c.soundAt(CRYSTAL_TILE, SMASH.sound2, SMASH.range, SMASH.sound2Delay);
      }
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick !== null && c.now >= s.deathTick + DEATH.smash ? 'won' : 'running';
    },
    practice(id, c) {
      if (boss.dead) return;
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (id === 'heal') c.setNpcHp(boss, boss.maxHp);
      if (id === 'anvil' && (s.phase === 'stance' || s.phase === 'chase')) leaveStance(c);
      if (id === 'wake' && s.phase === 'waiting') {
        s.phase = 'waking';
        s.wakeTick = c.now;
        c.playSeq(refOf(boss), SEQ.wake);
      }
    },
    cameraTarget: () => ({ tile: WAIT_TILE, size: SIZE }),
  };
}
