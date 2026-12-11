// The Vanguards, Chambers of Xeric, solo (docs/bosses/vanguards.md): three vanguards on three spots that rise,
// attack together, dig and shuffle one spot round, and heal to full when their hp drifts apart.

import { Collision, type ActorRef, type EncounterContext, type EncounterInstance, type EncounterOptions, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  ATTACK_SPEED, BOOK, COMBAT, DESPAWN_AFTER_DEATH, DOWN_TICKS, EMERGE_TO_UP, FIRST_ATTACK, HEAL, HEAL_DRIFT, HEAL_LAG, MAGIC_BLAST_DELAY, MAGIC_VOLLEY,
  MAX_HIT, MELEE_HITS, MELEE_TYPE, MOVE_AFTER, MOVE_SPEED, NPC, OFF_RINGS, OFF_SOUND_DELAY, PLAYER_START, PRAYED_FRACTION, RANGED_VOLLEY, ROOM, SEQ,
  SOUND, SOUND_RANGE, SPOT, SPOTS, STYLES, SWIRL_DRIFT, SWIRL_EVERY, UP_TICKS, UP_TICKS_WAKE, WAKE_RANGE, AGGRO_RANGE, dormantSpawn, landTicks, volleyEnd,
  type Style, type Volley,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option ids (index.ts lists them). */
export const ATTACKS_OPTION = 'attacks';
export const HEAL_OPTION = 'healReset';
export const START_OPTION = 'start';

export interface VanguardOptions { readonly attacks: boolean; readonly heal: boolean; readonly awake: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): VanguardOptions {
  return { attacks: o[ATTACKS_OPTION] !== false, heal: o[HEAL_OPTION] !== false, awake: o[START_OPTION] === 'In the room' };
}

export type Phase = 'dormant' | 'emerging' | 'up' | 'down';
/** Underground state of one vanguard, from its own dig tick (heal digs stagger by a tick). */
export interface Dig { readonly at: number; readonly healAt: number; readonly upAt: number; readonly moveAt: number; readonly speed: number }
export interface Vanguard { readonly npc: NpcState; readonly style: Style; spot: number; nextAttack: number; dig: Dig | null; sunk: boolean; engaged: boolean }
export interface AttackLog { readonly tick: number; readonly land: number; readonly style: Style }
/** dir 0 = they rise on the spots they dug on. */
export interface DigLog { readonly tick: number; readonly heal: boolean; readonly dir: 1 | -1 | 0 }

export interface VanguardState {
  phase: Phase;
  readonly vanguards: Vanguard[];
  /** Tick of the rise after the wake (emerging), of the next timed dig (up). */
  upAt: number;
  downAt: number;
  wakeTick: number;
  nextSwirl: number;
  readonly attacks: AttackLog[];
  readonly digs: DigLog[];
  readonly rises: number[];
  readonly deaths: Map<number, number>;
  bookAt: number;
}

export interface VanguardInstance extends EncounterInstance { readonly state: VanguardState }

const centre = (n: NpcState): Tile => ({ x: n.tile.x + 1, y: n.tile.y + 1, plane: n.tile.plane });
const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const formId = (s: Style): number => NPC[s];

export function createFight(ctx: EncounterContext): VanguardInstance {
  const o = readOptions(ctx.options);
  // Which style starts on which spot: random (the recordings start mid-fight or once). UNVERIFIED.
  const order = [...STYLES];
  for (let i = order.length - 1; i > 0; i--) {
    const j = ctx.world.rng.int(i);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  ctx.placePlayer(o.awake ? { ...PLAYER_START, y: ROOM.minY + 1 } : PLAYER_START);
  const s: VanguardState = {
    phase: 'dormant', vanguards: [], upAt: -1, downAt: -1, wakeTick: -1, nextSwirl: 0,
    attacks: [], digs: [], rises: [], deaths: new Map(), bookAt: -1,
  };
  order.forEach((style, i) => {
    const npc = ctx.spawnNpc(dormantSpawn(style, SPOTS[i]!));
    ctx.faceTile(npc, PLAYER_START, true);
    s.vanguards.push({ npc, style, spot: i, nextAttack: Infinity, dig: null, sunk: false, engaged: false });
  });
  const live = () => s.vanguards.filter((v) => !v.npc.dead);
  const pct = (n: NpcState) => (100 * n.hp) / n.maxHp;

  function wake(c: EncounterContext) {
    s.wakeTick = c.now;
    for (const v of s.vanguards) c.playSeq(refOf(v.npc), SEQ.emerge);
    s.phase = 'emerging';
    s.upAt = c.now + EMERGE_TO_UP;
  }

  function riseOne(v: Vanguard, c: EncounterContext) {
    if (v.npc.tile.x !== SPOTS[v.spot]!.x || v.npc.tile.y !== SPOTS[v.spot]!.y) c.moveNpc(v.npc, SPOTS[v.spot]!, 'teleport');
    c.transformNpc(v.npc, { npcId: formId(v.style), standSeq: SEQ[v.style].stand, walkSeq: SEQ[v.style].stand, combat: COMBAT[v.style] });
    c.playSeq(refOf(v.npc), SEQ[v.style].up);
    c.setNpcAttackable(v.npc, true);
    v.nextAttack = c.now + FIRST_ATTACK;
    v.dig = null;
    v.sunk = false;
    if (v.engaged || inAggro(v, c)) engage(v, c);
  }

  const inAggro = (v: Vanguard, c: EncounterContext): boolean =>
    c.world.distance({ ...v.npc.tile, size: v.npc.spawn.size }, { ...c.world.player.tile, size: 1 }) <= AGGRO_RANGE;

  function engage(v: Vanguard, c: EncounterContext) {
    v.engaged = true;
    c.setTarget(v.npc, PLAYER);
    c.face(v.npc, PLAYER);
  }

  /** The set's first rise starts the timed-dig clock (843: 19 from the first of a staggered rise). */
  function risen(c: EncounterContext, afterWake: boolean) {
    s.rises.push(c.now);
    const ups = afterWake ? UP_TICKS_WAKE : UP_TICKS;
    s.downAt = c.now + ups[c.world.rng.int(ups.length - 1)]!;
  }

  function rise(c: EncounterContext) {
    for (const v of live()) riseOne(v, c);
    s.phase = 'up';
    risen(c, true);
  }

  function sink(v: Vanguard, c: EncounterContext) {
    c.transformNpc(v.npc, { npcId: NPC.moving, standSeq: SEQ.movingStand, walkSeq: SEQ.movingWalk });
    c.playSeq(refOf(v.npc), SEQ[v.style].down);
    c.setNpcAttackable(v.npc, false);
    c.setTarget(v.npc, null);
    v.nextAttack = Infinity;
    v.sunk = true;
  }

  /** A dig: `crosser` is the vanguard whose hit set off a heal dig (it and lower npc indexes go a tick late). */
  function dig(c: EncounterContext, heal: boolean, crosser?: NpcState) {
    // Both directions are recorded (CM2); the pick and the heal-dig stay odds are UNVERIFIED.
    const stay = heal && c.world.rng.int(HEAL.stayOdds - 1) === 0;
    const dir: 1 | -1 | 0 = stay ? 0 : c.world.rng.next() < 0.5 ? 1 : -1;
    for (const v of live()) {
      const at = c.now + (crosser && v.npc.index <= crosser.index ? HEAL_LAG : 0);
      v.dig = heal
        ? { at, healAt: at + HEAL.splat, upAt: at + HEAL.up, moveAt: at + HEAL.moveAfter, speed: HEAL.speed }
        : { at, healAt: -1, upAt: at + DOWN_TICKS, moveAt: at + MOVE_AFTER, speed: MOVE_SPEED };
      v.spot = (v.spot + dir + SPOTS.length) % SPOTS.length;
      v.nextAttack = Infinity;
      // A dig that moves them drops the target; one in place keeps it (official solo t329).
      if (dir !== 0) v.engaged = false;
      if (at === c.now) sink(v, c);
    }
    s.phase = 'down';
    s.digs.push({ tick: c.now, heal, dir });
  }

  /** The heal on a vanguard's own D+4: every one plays the heal seq, the damaged ones splat to full (official solo, 15 seqs / 6 splats). */
  function healOne(v: Vanguard, c: EncounterContext) {
    c.playSeq(refOf(v.npc), SEQ.heal);
    if (v.npc.hp < v.npc.maxHp) c.heal(v.npc, v.npc.maxHp - v.npc.hp, true);
  }

  /** Down phase, per vanguard: the late dig, the heal, the rise; 'up' once every living one is up. */
  function downTick(c: EncounterContext) {
    let rose = false;
    for (const v of live()) {
      const d = v.dig;
      if (!d) continue;
      if (!v.sunk && c.now >= d.at) sink(v, c);
      if (c.now === d.healAt) healOne(v, c);
      if (c.now >= d.upAt) { riseOne(v, c); rose = true; }
    }
    if (rose && s.digs.at(-1)!.tick > (s.rises.at(-1) ?? -1)) risen(c, false);
    if (live().every((v) => !v.dig)) s.phase = 'up';
  }

  function drift(): number {
    const ps = live().map((v) => pct(v.npc));
    return ps.length < 2 ? 0 : Math.max(...ps) - Math.min(...ps);
  }

  function swirl(c: EncounterContext) {
    const vs = live();
    if (vs.length < 2) return;
    const ps = vs.map((v) => pct(v.npc));
    const hi = Math.max(...ps), lo = Math.min(...ps);
    if (hi - lo < SWIRL_DRIFT) return;
    vs.forEach((v, i) => {
      if (ps[i]! - lo >= SWIRL_DRIFT) c.spotAnim(refOf(v.npc), SPOT.swirlHigh, 0);
      if (hi - ps[i]! >= SWIRL_DRIFT) c.spotAnim(refOf(v.npc), SPOT.swirlLow, 0);
    });
    s.nextSwirl = c.now + SWIRL_EVERY;
  }

  /** A random tile `ring` tiles (Chebyshev) from the target, on the floor when one is. */
  function offTile(c: EncounterContext, at: Tile, ring: number): Tile {
    const ring2: Tile[] = [];
    for (let dx = -ring; dx <= ring; dx++) {
      for (let dy = -ring; dy <= ring; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const x = at.x + dx, y = at.y + dy;
        if (x < ROOM.minX || x > ROOM.maxX || y < ROOM.minY || y > ROOM.maxY) continue;
        if (c.world.collision.flags(x, y, at.plane) & Collision.BlockMovementFull) continue;
        ring2.push({ x, y, plane: at.plane });
      }
    }
    if (ring2.length === 0) return { x: at.x + ring, y: at.y, plane: at.plane };
    return ring2[c.world.rng.int(ring2.length - 1)]!;
  }

  function volley(v: Vanguard, c: EncounterContext, f: Volley) {
    const n = v.npc;
    const ranged = v.style === 'ranged';
    const p = c.world.player.tile;
    const end = volleyEnd(f, cheb(centre(n), p));
    const land = landTicks(end);
    c.playSeq(refOf(n), SEQ[v.style].attack);
    c.soundAt(centre(n), ranged ? SOUND.ranged : SOUND.magic, SOUND_RANGE.launch);
    const flight = (i: number) => ({
      spotAnimId: f.ids[i]!, source: refOf(n), sourceTile: n.tile, startCycle: f.start[i]!, endCycle: end,
      startHeight: f.startHeight, endHeight: f.endHeight, slope: f.angle[i]!, progress: f.progress,
    });
    c.projectile({ ...flight(0), target: PLAYER });
    c.soundAt(p, ranged ? SOUND.rangedLand : SOUND.magicLand, SOUND_RANGE.land, end);
    c.spotAnim(PLAYER, ranged ? SPOT.rangedSplash : SPOT.magicBlast, 0, end);
    OFF_RINGS.forEach((ring, i) => {
      const tile = offTile(c, p, ring);
      c.projectileToTile({ ...flight(i + 1), targetTile: tile });
      c.mapAnim(tile, ranged ? SPOT.rangedSplash : SPOT.magicBlast, 0, land * 30 + (ranged ? 0 : MAGIC_BLAST_DELAY));
      c.soundAt(tile, ranged ? SOUND.rangedLand : SOUND.magicLand, SOUND_RANGE.land, land * 30 + OFF_SOUND_DELAY[i]!);
    });
    const at = c.now + land;
    const max = MAX_HIT[v.style];
    c.queueHit({
      source: refOf(n), target: PLAYER, style: v.style, maxHit: max, prayed: { minHit: 0, maxHit: Math.floor(max * PRAYED_FRACTION) },
      prayerTick: at, applyTick: at, accuracy: 'roll', blockedByPrayer: true, capped: true, label: `Vanguard ${v.style}`,
    });
    s.attacks.push({ tick: c.now, land: at, style: v.style });
  }

  function melee(v: Vanguard, c: EncounterContext) {
    const n = v.npc;
    c.playSeq(refOf(n), SEQ.melee.attack);
    c.soundAt(centre(n), SOUND.melee, SOUND_RANGE.launch);
    const max = MAX_HIT.melee;
    for (let i = 0; i < MELEE_HITS; i++) {
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'melee', meleeType: MELEE_TYPE, maxHit: max, prayed: { minHit: 0, maxHit: Math.floor(max * PRAYED_FRACTION) },
        prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Vanguard melee',
      });
    }
    s.attacks.push({ tick: c.now, land: c.now, style: 'melee' });
  }

  function controller(v: Vanguard): NpcController {
    return {
      tick(n, c) {
        if (n.dead) {
          if (c.now === (s.deaths.get(n.index) ?? -1) + DESPAWN_AFTER_DEATH) c.despawnNpc(n);
          return;
        }
        if (v.dig) {
          if (!v.sunk || c.now < v.dig.moveAt) return;
          const to = SPOTS[v.spot]!;
          const sp = v.dig.speed;
          const dx = Math.sign(to.x - n.tile.x) * Math.min(sp, Math.abs(to.x - n.tile.x));
          const dy = Math.sign(to.y - n.tile.y) * Math.min(sp, Math.abs(to.y - n.tile.y));
          if (dx === 0 && dy === 0) return;
          c.moveNpc(n, { x: n.tile.x + dx, y: n.tile.y + dy, plane: n.tile.plane }, Math.max(Math.abs(dx), Math.abs(dy)) > 1 ? 'run' : 'walk');
          return;
        }
        if (s.phase !== 'up' || !o.attacks) return;
        const p = c.world.player;
        if (p.dead) return;
        if (!v.engaged) {
          if (!inAggro(v, c)) return;
          engage(v, c);
        }
        if (v.style === 'melee') {
          const me = { ...n.tile, size: n.spawn.size };
          if (!c.world.inMeleeRange(me, { ...p.tile, size: 1 })) {
            // It first steps the tick after its rise (843: U+1, U+1).
            if (c.now > (s.rises.at(-1) ?? -1)) c.stepToward(n, p.tile);
            return;
          }
          if (c.now < v.nextAttack) return;
          v.nextAttack = c.now + ATTACK_SPEED;
          melee(v, c);
          return;
        }
        if (c.now < v.nextAttack) return;
        v.nextAttack = c.now + ATTACK_SPEED;
        volley(v, c, v.style === 'ranged' ? RANGED_VOLLEY : MAGIC_VOLLEY);
      },
      modifyIncoming(n, hit) {
        // A fatal hit landing after the dig leaves it on 1 hp (wiki; 843 t778: 100 on 74 left 1).
        if (s.phase !== 'up' && hit.damage >= n.hp) return Math.max(0, n.hp - 1);
        return hit.damage;
      },
      onHit(n, _damage, _before, c) {
        if (n.hp <= 0) return;
        if (s.phase === 'up') {
          if (s.attacks.at(-1)?.tick !== c.now) c.playSeq(refOf(n), SEQ[v.style].defend);
          if (o.heal && drift() >= HEAL_DRIFT) dig(c, true, n);
        }
      },
      onDeath(n, c) {
        s.deaths.set(n.index, c.now);
        c.playSeq(refOf(n), SEQ.death);
        if (s.deaths.size === s.vanguards.length) s.bookAt = c.now + BOOK.after;
      },
    };
  }
  const controllers = new Map<number, NpcController>(s.vanguards.map((v) => [v.npc.index, controller(v)]));

  if (o.awake) wake(ctx);

  return {
    state: s,
    controller: (n) => controllers.get(n.index),
    onTickStart(c) {
      if (s.bookAt >= 0 && c.now === s.bookAt) c.addLoc({ id: BOOK.id, tile: BOOK.tile, shape: 10, rotation: 0 });
      if (s.phase === 'dormant') {
        const p = { ...c.world.player.tile, size: 1 };
        if (s.vanguards.some((v) => c.world.distance({ ...v.npc.tile, size: 3 }, p) <= WAKE_RANGE)) wake(c);
        return;
      }
      if (live().length === 0) return;
      if (s.phase === 'emerging' && c.now >= s.upAt) rise(c);
      else if (s.phase === 'down') downTick(c);
      else if (s.phase === 'up' && c.now >= s.downAt) dig(c, false);
      if (s.phase === 'up' && c.now >= s.nextSwirl) swirl(c);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      if (s.deaths.size < s.vanguards.length) return 'running';
      return c.now >= Math.max(...s.deaths.values()) + DESPAWN_AFTER_DEATH ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') {
        c.placePlayer(PLAYER_START);
        return;
      }
      if (id === 'dig' && s.phase === 'up') dig(c, false);
      if (id === 'heal' && s.phase === 'up') dig(c, true);
      if (id === 'wake' && s.phase === 'dormant') wake(c);
    },
  };
}
