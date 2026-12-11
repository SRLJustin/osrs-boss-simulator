// Skotizo in his lair: melee and magic, four awakened altars that cut the player's damage, reanimated demon spawns
// below half hp and the dark ankou (docs/bosses/skotizo.md).

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile, World } from '../../shared';
import { Collision } from '../../shared';
import {
  ALTAR_AT, ALTAR_COOLDOWN, ALTAR_CUT, ALTAR_LOC, ALTAR_PERIOD, ALTAR_SEQ, ANKOU_SEQ, ANKOU_TIMER, ARCLIGHTS, ATTACK_SPEED,
  AWAKEN_DELAY, CHANT, CHANT_GAP, DESPAWN, FIRST_ATTACK, FLIGHT, FLOOR, MAGIC_RANGE, MAX_HIT, MAX_SPAWNS, PUT_OUT_ANIM_DELAY,
  PUT_OUT_FORM_DELAY, SEQ, SIDES, SOUND, SPAWN_BOX, SPAWN_SEQ, SPOT, STARTS, SUMMON_BELOW, altarSpawn, ankouSpawn, demonSpawn,
  flightEnd, landTicks, skotizoSpawn, type Side,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Option ids (index.ts lists them). */
export const ALTARS_OPTION = 'altars';
export const SPAWNS_OPTION = 'spawns';
export const ANKOU_OPTION = 'ankou';

export interface SkotizoOptions { readonly altars: boolean; readonly spawns: boolean; readonly ankou: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): SkotizoOptions {
  return { altars: o[ALTARS_OPTION] !== false, spawns: o[SPAWNS_OPTION] !== false, ankou: o[ANKOU_OPTION] !== false };
}

export interface AltarState {
  readonly side: Side;
  npc: NpcState;
  awake: boolean;
  /** Ticks between this altar's wake checks (50..129). */
  readonly period: number;
  /** Tick the awakening seq played and the altar turns awake, -1 = none pending. */
  wakeAt: number;
  /** Tick the put-out altar takes its dormant form, -1 = none pending. */
  outAt: number;
  /** Tick it was last put out (the one-minute cooldown). */
  putOutAt: number;
}

export type Who = 'skotizo' | 'spawn' | 'ankou';
export interface AttackLog { readonly tick: number; readonly land: number; readonly who: Who; readonly kind: 'melee' | 'magic' }

export interface SkotizoState {
  boss: NpcState | null;
  readonly altars: Record<Side, AltarState>;
  spawns: NpcState[];
  ankou: NpcState | null;
  /** Tick each npc index died. */
  readonly deaths: Map<number, number>;
  readonly attacks: AttackLog[];
  /** Chant ticks. */
  readonly chants: number[];
  nextAttack: number;
  nextChant: number;
  /** Tick the next dark ankou appears while an altar is awake, -1 = no timer. */
  ankouAt: number;
  /** Tick the fight started (altar periods count from it). */
  readonly start: number;
}

export interface SkotizoInstance extends EncounterInstance { readonly state: SkotizoState }

const footprint = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
const playerArea = (w: World) => ({ ...w.player.tile, size: 1 });

function under(n: NpcState, p: Tile): boolean {
  const s = n.spawn.size;
  return p.x >= n.tile.x && p.x < n.tile.x + s && p.y >= n.tile.y && p.y < n.tile.y + s;
}

const onFloor = (x: number, y: number) => x >= FLOOR.x0 && x <= FLOOR.x1 && y >= FLOOR.y0 && y <= FLOOR.y1;
const walkable = (w: World, x: number, y: number) => onFloor(x, y) && (w.collision.flags(x, y, 0) & Collision.BlockMovementFull) === 0;

/** Awake altars count toward the cut until their killing hit. */
export function awakeAltars(s: SkotizoState): number {
  return SIDES.filter((k) => s.altars[k].awake && !s.altars[k].npc.dead).length;
}

/** The share of a hit on Skotizo the awake altars take away (0..1). */
export function altarCut(awake: number, weaponId: number | undefined): number {
  const per = weaponId !== undefined && ARCLIGHTS.includes(weaponId) ? ALTAR_CUT.arclight : ALTAR_CUT.other;
  return Math.min(1, awake * per);
}

const chantGap = (c: EncounterContext) => CHANT_GAP.min + c.world.rng.int(CHANT_GAP.max - CHANT_GAP.min);

export function createFight(ctx: EncounterContext): SkotizoInstance {
  const o = readOptions(ctx.options);
  const entry = STARTS[ctx.world.rng.int(STARTS.length - 1)]!;
  ctx.placePlayer(entry.player);

  const boss = ctx.spawnNpc(skotizoSpawn(entry.boss));
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);

  const altars = {} as Record<Side, AltarState>;
  for (const side of SIDES) {
    const at = ALTAR_AT[side];
    ctx.addLoc({ id: ALTAR_LOC.closed, tile: at.tile, shape: 10, rotation: at.rotation });
    const period = ALTAR_PERIOD.min + ctx.world.rng.int(ALTAR_PERIOD.max - ALTAR_PERIOD.min);
    altars[side] = { side, npc: ctx.spawnNpc(altarSpawn(side, false)), awake: false, period, wakeAt: -1, outAt: -1, putOutAt: -Infinity };
  }

  const s: SkotizoState = {
    boss, altars, spawns: [], ankou: null, deaths: new Map(), attacks: [], chants: [],
    nextAttack: ctx.now + FIRST_ATTACK, nextChant: ctx.now + chantGap(ctx), ankouAt: -1, start: ctx.now,
  };
  const controllers = new Map<number, NpcController>([[boss.index, bossController()]]);
  /** Spawns and the ankou on their way out after Skotizo's death (no attacks, no hits). */
  const dying = new Set<number>();

  function setAltar(a: AltarState, awake: boolean, c: EncounterContext) {
    controllers.delete(a.npc.index);
    c.despawnNpc(a.npc);
    a.npc = c.spawnNpc(altarSpawn(a.side, awake));
    a.awake = awake;
    if (awake) controllers.set(a.npc.index, altarController(a));
    const at = ALTAR_AT[a.side];
    c.addLoc({ id: awake ? ALTAR_LOC.open : ALTAR_LOC.closed, tile: at.tile, shape: 10, rotation: at.rotation });
  }

  /** The awakening seq now, the awake form AWAKEN_DELAY ticks later. */
  function beginWake(a: AltarState, c: EncounterContext) {
    if (a.awake || a.wakeAt >= 0) return;
    c.locAnim(ALTAR_AT[a.side].tile, ALTAR_SEQ.awaken);
    a.wakeAt = c.now + AWAKEN_DELAY;
  }

  function altarTick(c: EncounterContext) {
    const rel = c.now - s.start;
    for (const side of SIDES) {
      const a = s.altars[side];
      if (a.wakeAt === c.now) {
        a.wakeAt = -1;
        if (s.boss && !s.boss.dead) setAltar(a, true, c);
      }
      if (a.outAt === c.now) {
        a.outAt = -1;
        setAltar(a, false, c);
      }
      if (!o.altars || !s.boss || s.boss.dead) continue;
      const due = rel > 0 && rel % a.period === 0;
      if (due && !a.awake && a.outAt < 0 && c.now >= a.putOutAt + ALTAR_COOLDOWN) beginWake(a, c);
    }
  }

  function altarController(a: AltarState): NpcController {
    return {
      tick() {},
      // Arclight and Emberlight put an altar out with any hit that lands [W Strategies].
      modifyIncoming(n, hit, c) {
        const w = c.world.player.equipment.weapon?.id;
        return hit.damage > 0 && w !== undefined && ARCLIGHTS.includes(w) ? n.hp : hit.damage;
      },
      onDeath(_n, c) {
        a.putOutAt = c.now;
        const tile = ALTAR_AT[a.side].tile;
        c.locAnim(tile, ALTAR_SEQ.putOut, PUT_OUT_ANIM_DELAY * 30);
        c.soundAt(tile, SOUND.altarOut, 5, 10 + PUT_OUT_ANIM_DELAY * 30);
        a.outAt = c.now + PUT_OUT_FORM_DELAY;
      },
    };
  }

  function pickTile(c: EncounterContext, near: Tile | null, taken: readonly Tile[]): Tile | null {
    const free = (x: number, y: number) => walkable(c.world, x, y) && !taken.some((t) => t.x === x && t.y === y)
      && !(x === c.world.player.tile.x && y === c.world.player.tile.y);
    for (let i = 0; i < 40; i++) {
      const x = near
        ? near.x + SPAWN_BOX.dxMin + c.world.rng.int(SPAWN_BOX.dxMax - SPAWN_BOX.dxMin)
        : FLOOR.x0 + c.world.rng.int(FLOOR.x1 - FLOOR.x0);
      const y = near
        ? near.y + SPAWN_BOX.dyMin + c.world.rng.int(SPAWN_BOX.dyMax - SPAWN_BOX.dyMin)
        : FLOOR.y0 + c.world.rng.int(FLOOR.y1 - FLOOR.y0);
      const cx = Math.max(FLOOR.x0, Math.min(FLOOR.x1, x)), cy = Math.max(FLOOR.y0, Math.min(FLOOR.y1, y));
      if (free(cx, cy)) return { x: cx, y: cy, plane: 0 };
    }
    return null;
  }

  function chant(n: NpcState, c: EncounterContext) {
    s.chants.push(c.now);
    c.say(n, CHANT);
    const alive = s.spawns.filter((m) => !m.dead);
    const taken: Tile[] = alive.map((m) => m.tile);
    for (let i = alive.length; i < MAX_SPAWNS; i++) {
      const tile = pickTile(c, n.tile, taken);
      if (!tile) break;
      taken.push(tile);
      c.mapAnim(tile, SPOT.puff, 0);
      c.soundAt(n.tile, SOUND.summon, 5);
      const m = c.spawnNpc(demonSpawn(tile));
      c.setTarget(m, PLAYER);
      s.spawns.push(m);
      controllers.set(m.index, meleeController('spawn', c.now + 1));
    }
  }

  function summonAnkou(c: EncounterContext) {
    if (s.ankou && !s.ankou.dead) return;
    const tile = pickTile(c, null, s.spawns.filter((m) => !m.dead).map((m) => m.tile));
    if (!tile) return;
    const a = c.spawnNpc(ankouSpawn(tile));
    c.setTarget(a, PLAYER);
    s.ankou = a;
    controllers.set(a.index, meleeController('ankou', c.now + 1));
  }

  function ankouTick(c: EncounterContext) {
    if (!o.ankou || !s.boss || s.boss.dead) return;
    if (awakeAltars(s) === 0) {
      s.ankouAt = -1;
      return;
    }
    if (s.ankouAt < 0) s.ankouAt = c.now + ANKOU_TIMER.min + c.world.rng.int(ANKOU_TIMER.max - ANKOU_TIMER.min);
    if (c.now >= s.ankouAt) {
      s.ankouAt = -1;
      summonAnkou(c);
    }
  }

  function magic(n: NpcState, c: EncounterContext) {
    const p = c.world.player.tile;
    const d = Math.max(Math.abs(p.x - n.tile.x), Math.abs(p.y - n.tile.y));
    const end = flightEnd(d);
    const at = c.now + landTicks(end);
    c.playSeq(refOf(n), SEQ.magic);
    c.soundAt(n.tile, SOUND.cast, 10);
    c.projectile({
      spotAnimId: SPOT.magic, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: FLIGHT.start, endCycle: end,
      startHeight: FLIGHT.startHeight, endHeight: FLIGHT.endHeight, slope: FLIGHT.slope, progress: FLIGHT.progress,
    });
    c.spotAnim(PLAYER, SPOT.impact, 0, end);
    c.soundAt(p, SOUND.impact, 10, end);
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'magic', maxHit: MAX_HIT.skotizo,
      prayerTick: at, applyTick: at, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Skotizo magic',
    });
    s.attacks.push({ tick: c.now, land: at, who: 'skotizo', kind: 'magic' });
  }

  function melee(n: NpcState, c: EncounterContext) {
    c.playSeq(refOf(n), SEQ.melee);
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'stab', maxHit: MAX_HIT.skotizo,
      prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Skotizo melee',
    });
    s.attacks.push({ tick: c.now, land: c.now, who: 'skotizo', kind: 'melee' });
  }

  /** On his despawn: the spawns and the ankou die with him, the awake altars go dormant. */
  function endFight(c: EncounterContext) {
    for (const m of [...s.spawns, ...(s.ankou ? [s.ankou] : [])]) {
      if (m.dead || dying.has(m.index)) continue;
      dying.add(m.index);
      s.deaths.set(m.index, c.now);
      c.playSeq(refOf(m), m === s.ankou ? ANKOU_SEQ.death : SPAWN_SEQ.death);
      if (m !== s.ankou) c.soundAt(m.tile, SOUND.spawnDeath, 10);
    }
    for (const side of SIDES) {
      const a = s.altars[side];
      a.wakeAt = -1;
      if (a.awake && a.outAt < 0) setAltar(a, false, c);
    }
  }

  function bossController(): NpcController {
    return {
      tick(n, c) {
        if (n.dead) {
          if (c.now === (s.deaths.get(n.index) ?? -1) + DESPAWN.skotizo) {
            endFight(c);
            c.despawnNpc(n);
          }
          return;
        }
        const p = c.world.player;
        // The timer runs from the start; a roll that comes due above half hp passes silently.
        if (c.now >= s.nextChant) {
          s.nextChant = c.now + chantGap(c);
          if (o.spawns && n.hp < n.maxHp * SUMMON_BELOW) chant(n, c);
        }
        if (p.dead || under(n, p.tile)) return;
        const me = footprint(n);
        const reach = () => c.world.inMeleeRange(footprint(n), playerArea(c.world));
        const inRange = () => c.world.distance(footprint(n), playerArea(c.world)) <= MAGIC_RANGE
          && c.world.collision.hasLineOfSight(footprint(n), playerArea(c.world));
        if (!c.world.inMeleeRange(me, playerArea(c.world)) && !inRange()) c.stepToward(n, p.tile);
        if (c.now < s.nextAttack) return;
        if (reach()) melee(n, c);
        else if (inRange()) magic(n, c);
        else return;
        s.nextAttack = c.now + ATTACK_SPEED.skotizo;
      },
      modifyIncoming(_n, hit, c) {
        const cut = altarCut(awakeAltars(s), c.world.player.equipment.weapon?.id);
        return Math.floor(hit.damage * (1 - cut));
      },
      onHit(n, _damage, _before, c) {
        if (n.hp > 0 && s.attacks.at(-1)?.tick !== c.now) c.playSeq(refOf(n), SEQ.defend);
      },
      onDeath(n, c) {
        s.deaths.set(n.index, c.now);
        c.playSeq(refOf(n), SEQ.death);
        c.sound(SOUND.death);
      },
    };
  }

  /** A spawn or the ankou: walk to the player and hit on a 4-tick clock, first swing the tick after it appears. */
  function meleeController(who: 'spawn' | 'ankou', first: number): NpcController {
    const seqs = who === 'spawn' ? SPAWN_SEQ : ANKOU_SEQ;
    let next = first;
    return {
      tick(n, c) {
        const died = s.deaths.get(n.index);
        if (n.dead || dying.has(n.index)) {
          if (died !== undefined && c.now === died + (who === 'spawn' ? DESPAWN.spawn : DESPAWN.ankou)) {
            controllers.delete(n.index);
            c.despawnNpc(n);
          }
          return;
        }
        const p = c.world.player;
        if (p.dead) return;
        if (!c.world.inMeleeRange(footprint(n), playerArea(c.world))) {
          c.stepToward(n, p.tile);
          return;
        }
        if (c.now < next) return;
        next = c.now + (who === 'spawn' ? ATTACK_SPEED.spawn : ATTACK_SPEED.ankou);
        c.playSeq(refOf(n), seqs.attack);
        c.queueHit({
          source: refOf(n), target: PLAYER, style: 'melee', meleeType: who === 'spawn' ? 'slash' : 'crush',
          maxHit: who === 'spawn' ? MAX_HIT.spawn : MAX_HIT.ankou, prayerTick: c.now, applyTick: c.now, accuracy: 'roll',
          blockedByPrayer: true, capped: true, label: who === 'spawn' ? 'Demon spawn melee' : 'Dark ankou melee',
        });
        s.attacks.push({ tick: c.now, land: c.now, who, kind: 'melee' });
      },
      onHit(n, _damage, _before, c) {
        if (n.hp > 0 && s.attacks.at(-1)?.tick !== c.now) c.playSeq(refOf(n), seqs.block);
      },
      onDeath(n, c) {
        s.deaths.set(n.index, c.now);
        c.playSeq(refOf(n), seqs.death);
        if (who === 'spawn') c.soundAt(n.tile, SOUND.spawnDeath, 10);
      },
    };
  }

  return {
    state: s,
    onTickStart(c) {
      altarTick(c);
      ankouTick(c);
    },
    controller: (n) => controllers.get(n.index),
    status(c) {
      if (c.world.player.dead) return 'lost';
      const d = s.deaths.get(boss.index);
      return d !== undefined && c.now >= d + DESPAWN.skotizo ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(entry.player);
      if (id === 'half' && !boss.dead) {
        c.setNpcHp(boss, Math.floor(boss.maxHp * SUMMON_BELOW) - 1);
        s.nextChant = c.now;
      }
      if (id === 'altars' && !boss.dead) for (const side of SIDES) beginWake(s.altars[side], c);
      if (id === 'ankou' && !boss.dead) summonAnkou(c);
    },
  };
}
