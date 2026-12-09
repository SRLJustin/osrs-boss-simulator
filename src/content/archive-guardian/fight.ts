// The running Archive Guardian fight (docs/bosses/archive-guardian.md): it wakes and flies, throws rocks / slams /
// sows mushrooms every 5 ticks while its shield (550) takes the damage, falls when the shield breaks, grows vines
// while grounded (1,100 hitpoints), flies again with its Defence lowered, and below a third of its hitpoints fires
// the Hyper Beam. Four Inert Guardians blast it when destroyed.
// The two forms are two npcs (a form change is a despawn and a spawn), the shield is the flying npc's hitpoints.

import { COMBAT_SPELLS, Collision, type ActorRef, type EncounterContext, type EncounterInstance, type HitSpec, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  AFTER_RISE, ATTACK_SPEED, BATTERIES, BATTERY_FLAT_ARMOUR, BATTERY_SIZE, BASE_DEFENCE, BASE_MAGIC, BEAM_DAMAGE, BEAM_IMPACT, BEAM_THIRD,
  BEAM_WALLS, BLAST_HEALTH, BLAST_SHIELD, BLAST_TICKS, BOSS_SIZE, CHASE_ATTACK_DELAY, CHASE_DISTANCE, DEATH_TICKS, DEFENCE_FLOOR, DEFENCE_LOST,
  ENRAGED_TO_BEAM, ENRAGED_TO_MUSHROOMS, ENRAGE_BELOW, FALL_TICKS, FIRST_ATTACK, GROUNDED_TICKS, HALBERDS, HEALTH, LAND_MAX, MAGIC_GAINED,
  MESSAGES, MUSHROOMS_AFTER, MUSHROOMS_AFTER_FIRST, MUSHROOM_DAMAGE, MUSHROOM_GONE, MUSHROOM_HIT, MUSHROOM_LOC, MUSHROOM_RIPE, MUSHROOM_SEQ,
  MUSHROOM_SHAPE, PLAYER_START, ROCK_FLIGHT, ROCK_IMPACT, ROCK_MAX, ROCK_PRAYED_MAX, SEQ, SHIELD, SLAM_CHANCE, SLAM_IMPACT, SLAM_MAX,
  SLAM_PRAYED_MAX, SOUND, SPOT, VINE_DESPAWN, VINE_EVERY, VINE_FIRST, VINE_GONE, VINE_HIT, VINE_LAST_BEFORE_RISE, VINE_PRAYED_HIT, VINE_SWIPES,
  WAKE_TICK, WAKE_TICKS, WRECK_TICKS, batterySpawn, bossSpawn, dormantSpawn, localKey, vineSpawn, type BatteryId,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const tileOf = (x: number, y: number, plane: number): Tile => ({ x, y, plane });

export type Phase = 'dormant' | 'waking' | 'flying' | 'falling' | 'grounded' | 'dead';

interface Vine { readonly npc: NpcState; readonly tile: Tile; readonly born: number }
interface Mushroom { readonly tile: Tile; readonly born: number; burst: number }
interface Battery { readonly id: BatteryId; readonly tile: Tile; readonly reach: 'any' | 'distance' | 'none'; npc: NpcState; alive: boolean }

/** Everything the tests read. */
export interface ArchiveGuardianState {
  phase: Phase;
  boss: NpcState;
  enraged: boolean;
  /** Next attack tick (Infinity = none planned). */
  nextAt: number;
  /** True hitpoints while it flies (the grounded form's hp is the npc's). */
  health: number;
  riseAt: number;
  /** Next vine tick while grounded. */
  vineAt: number;
  vines: Vine[];
  mushrooms: Mushroom[];
  batteries: Battery[];
  /** Log of what it did, for the tests: tick and name. */
  log: { tick: number; what: string }[];
  deathTick: number;
}

export type ArchiveGuardianInstance = EncounterInstance & { readonly state: ArchiveGuardianState };

const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Edge to edge, Chebyshev: 0 under it, 1 beside it (diagonals too). */
const edgeDistance = (sw: Tile, size: number, p: Tile): number =>
  Math.max(Math.max(sw.x - p.x, 0, p.x - (sw.x + size - 1)), Math.max(sw.y - p.y, 0, p.y - (sw.y + size - 1)));
const within = (sw: Tile, size: number, p: Tile): boolean => edgeDistance(sw, size, p) === 0;
const centreOf = (sw: Tile, size: number): Tile => tileOf(sw.x + (size >> 1), sw.y + (size >> 1), sw.plane);
const overlap = (a: Tile, aSize: number, b: Tile, bSize: number): boolean => a.x < b.x + bSize && b.x < a.x + aSize && a.y < b.y + bSize && b.y < a.y + aSize;

export function createFight(ctx: EncounterContext): ArchiveGuardianInstance {
  const roles = new Map<number, 'boss' | 'battery' | 'vine' | 'inert'>();
  const tasks: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void): void => void tasks.push({ tick, run });
  const spawn = (c: EncounterContext, role: 'boss' | 'battery' | 'vine' | 'inert', spec: Parameters<EncounterContext['spawnNpc']>[0]): NpcState => {
    const n = c.spawnNpc(spec);
    roles.set(n.index, role);
    return n;
  };

  ctx.placePlayer(PLAYER_START);
  const s: ArchiveGuardianState = {
    phase: 'dormant', boss: spawn(ctx, 'inert', dormantSpawn()), enraged: false, nextAt: Infinity, health: HEALTH, riseAt: Infinity, vineAt: Infinity, vines: [], mushrooms: [],
    batteries: BATTERIES.map((b) => ({ ...b, npc: spawn(ctx, 'inert', batterySpawn(b.tile, 'inactive', false)), alive: true })), log: [], deathTick: -1,
  };
  let risen = false;
  let sinceMushrooms = 0;
  let mushroomsAfter: number | null = null;
  let enragedNext: 'mushrooms' | 'beam' = 'mushrooms';
  let beamFacing = false;
  /** Spells cast at it, oldest first: an Ancient Magicks cast is refused (a magic hit takes the oldest). */
  const casts: { tick: number; ancient: boolean }[] = [];

  const rng = (c: EncounterContext) => c.world.rng;
  const randomInt = (c: EncounterContext, [lo, hi]: readonly [number, number]): number => lo + rng(c).int(hi - lo);
  const pick = <T>(c: EncounterContext, list: readonly T[]): T => list[rng(c).int(list.length - 1)]!;
  const log = (c: EncounterContext, what: string): void => void s.log.push({ tick: c.now, what });
  const live = (): boolean => s.phase !== 'dead' && !s.boss.dead;
  const health = (): number => (s.phase === 'grounded' ? s.boss.hp : s.health);

  const footprintFree = (c: EncounterContext, sw: Tile, size: number): boolean => {
    for (let dx = 0; dx < size; dx++) for (let dy = 0; dy < size; dy++) if ((c.world.collision.flags(sw.x + dx, sw.y + dy, sw.plane) & Collision.BlockMovementFull) !== 0) return false;
    return true;
  };
  const sight = (c: EncounterContext, from: Tile, to: Tile): boolean =>
    c.world.collision.hasLineOfSight({ x: from.x, y: from.y, plane: from.plane, size: 1 }, { x: to.x, y: to.y, plane: to.plane, size: 1 });

  const queue = (c: EncounterContext, spec: Omit<HitSpec, 'source' | 'target'>, cancelIf?: () => boolean): void => {
    const hit: HitSpec = { source: refOf(s.boss), target: PLAYER, ...spec };
    if (cancelIf) c.queueHitIf(hit, cancelIf);
    else c.queueHit(hit);
  };

  // ---- waking ----

  const wake = (c: EncounterContext): void => {
    s.phase = 'waking';
    log(c, 'wake');
    c.playSeq(refOf(s.boss), SEQ.wake);
    c.spotAnim(refOf(s.boss), SPOT.wake, 0);
    at(c.now + WAKE_TICKS, (cc) => {
      if (s.phase !== 'waking') return;
      s.phase = 'flying';
      const old = s.boss;
      s.boss = spawn(cc, 'boss', bossSpawn(false, old.tile));
      cc.despawnNpc(old);
      cc.setTarget(s.boss, PLAYER);
      cc.face(s.boss, PLAYER);
      s.nextAt = cc.now + FIRST_ATTACK;
      for (const b of s.batteries) {
        const old = b.npc;
        b.npc = spawn(cc, 'battery', batterySpawn(b.tile, 'active', b.reach !== 'none'));
        cc.despawnNpc(old);
      }
    });
  };

  // ---- the turn ----

  const bossTurn = (c: EncounterContext): void => {
    const player = c.world.player;
    if (s.boss.dead || player.dead || c.now < s.nextAt) return;
    if (s.phase !== 'flying' && !(s.phase === 'grounded' && s.enraged)) return;
    if (s.enraged) return enragedTurn(c);
    s.nextAt = c.now + ATTACK_SPEED;
    if (mushroomsAfter === null) mushroomsAfter = randomInt(c, risen ? MUSHROOMS_AFTER : MUSHROOMS_AFTER_FIRST);
    if (sinceMushrooms >= mushroomsAfter) {
      sinceMushrooms = 0;
      mushroomsAfter = randomInt(c, MUSHROOMS_AFTER);
      sowMushrooms(c);
      return;
    }
    sinceMushrooms++;
    // Under it the tick before (NPCs act before the player moves, so the player's tile is last tick's end).
    if (within(s.boss.tile, BOSS_SIZE, player.tile) && rng(c).next() < SLAM_CHANCE) slam(c);
    else throwRocks(c);
  };

  const enragedTurn = (c: EncounterContext): void => {
    if (enragedNext === 'mushrooms') {
      sowMushrooms(c);
      enragedNext = 'beam';
      s.nextAt = c.now + ENRAGED_TO_BEAM;
    } else {
      fireBeam(c);
      enragedNext = 'mushrooms';
      s.nextAt = c.now + ENRAGED_TO_MUSHROOMS;
    }
  };

  const throwRocks = (c: EncounterContext): void => {
    const boss = s.boss;
    log(c, 'rocks');
    c.face(boss, PLAYER);
    c.playSeq(refOf(boss), SEQ.rocks);
    c.spotAnim(refOf(boss), SPOT.rocks, 0);
    c.projectile({
      spotAnimId: SPOT.rockProjectile, source: refOf(boss), sourceTile: centreOf(boss.tile, BOSS_SIZE), target: PLAYER, startCycle: ROCK_FLIGHT.start,
      endCycle: ROCK_FLIGHT.end, startHeight: ROCK_FLIGHT.startHeight, endHeight: ROCK_FLIGHT.endHeight, slope: ROCK_FLIGHT.slope, progress: ROCK_FLIGHT.progress,
    });
    queue(c, {
      style: 'ranged', maxHit: ROCK_MAX, prayed: { minHit: 0, maxHit: ROCK_PRAYED_MAX }, prayerTick: c.now + ROCK_IMPACT, applyTick: c.now + ROCK_IMPACT,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Archive Guardian rocks',
    });
  };

  const slam = (c: EncounterContext): void => {
    const boss = s.boss;
    log(c, 'slam');
    c.playSeq(refOf(boss), SEQ.slam);
    const tick = c.now + SLAM_IMPACT;
    queue(c, {
      style: 'melee', meleeType: 'crush', minHit: 0, maxHit: SLAM_MAX, prayed: { minHit: 0, maxHit: SLAM_PRAYED_MAX }, prayerTick: tick, applyTick: tick,
      accuracy: 'always', blockedByPrayer: true, capped: true, label: 'Archive Guardian slam',
    }, () => s.phase !== 'flying' || !within(boss.tile, BOSS_SIZE, c.world.player.tile));
  };

  // ---- the chase ----

  const chase = (c: EncounterContext): void => {
    if (s.phase !== 'flying') return;
    const player = c.world.player;
    const boss = s.boss;
    const far = edgeDistance(boss.tile, BOSS_SIZE, player.tile) >= CHASE_DISTANCE;
    if (!far && sight(c, centreOf(boss.tile, BOSS_SIZE), player.tile)) return;
    // The nearest place (fewest tiles to fly) with the player beside its edge, open ground, clear of the batteries and in sight; then the most nearly mid-edge.
    let best: { place: Tile; flight: number; off: number } | null = null;
    for (let x = player.tile.x - BOSS_SIZE; x <= player.tile.x + 1; x++) {
      for (let y = player.tile.y - BOSS_SIZE; y <= player.tile.y + 1; y++) {
        const place = tileOf(x, y, player.tile.plane);
        if (edgeDistance(place, BOSS_SIZE, player.tile) !== 1 || !footprintFree(c, place, BOSS_SIZE)) continue;
        if (s.batteries.some((b) => overlap(place, BOSS_SIZE, b.tile, BATTERY_SIZE))) continue;
        const mid = centreOf(place, BOSS_SIZE);
        if (!sight(c, mid, player.tile)) continue;
        const flight = cheb(boss.tile, place);
        const off = Math.min(Math.abs(mid.x - player.tile.x), Math.abs(mid.y - player.tile.y));
        if (!best || flight < best.flight || (flight === best.flight && off < best.off)) best = { place, flight, off };
      }
    }
    if (!best) return;
    log(c, 'chase');
    c.moveNpc(boss, best.place, 'run');
    c.face(boss, PLAYER);
    c.playSeq(refOf(boss), SEQ.chase);
    s.nextAt = Math.max(s.nextAt, c.now + CHASE_ATTACK_DELAY);
  };

  // ---- mushrooms ----

  const setMushroom = (c: EncounterContext, m: Mushroom, stage: 'growing' | 'ripe' | 'bursting'): void => {
    c.addLoc({ id: MUSHROOM_LOC[stage], tile: m.tile, shape: MUSHROOM_SHAPE, rotation: 0 });
    c.locAnim(m.tile, MUSHROOM_SEQ[stage]);
  };

  const sowMushrooms = (c: EncounterContext): void => {
    const boss = s.boss;
    const player = c.world.player;
    log(c, 'mushrooms');
    c.face(boss, PLAYER);
    c.playSeq(refOf(boss), SEQ.mushrooms);
    c.spotAnim(refOf(boss), SPOT.mushrooms, 0);
    const taken = new Set(s.mushrooms.map((m) => localKey(m.tile)));
    const open = (t: Tile): boolean => !taken.has(localKey(t)) && !within(boss.tile, BOSS_SIZE, t) && footprintFree(c, t, 1);
    // One beside the player, one up to 3 tiles away [W].
    for (const [from, to] of [[1, 1], [3, 3]] as const) {
      const tiles: Tile[] = [];
      for (let dx = -to; dx <= to; dx++) {
        for (let dy = -to; dy <= to; dy++) {
          const d = Math.max(Math.abs(dx), Math.abs(dy));
          const t = tileOf(player.tile.x + dx, player.tile.y + dy, player.tile.plane);
          if (d >= from && d <= to && open(t)) tiles.push(t);
        }
      }
      if (tiles.length === 0) continue;
      const tile = pick(c, tiles);
      taken.add(localKey(tile));
      const m: Mushroom = { tile, born: c.now, burst: -1 };
      s.mushrooms.push(m);
      setMushroom(c, m, 'growing');
    }
  };

  /** A ripe mushroom bursts when the player stands beside it. */
  const tickMushrooms = (c: EncounterContext): void => {
    const player = c.world.player;
    for (const m of s.mushrooms) {
      if (m.burst >= 0) continue;
      if (c.now === m.born + MUSHROOM_RIPE) setMushroom(c, m, 'ripe');
      if (c.now - m.born < MUSHROOM_RIPE || cheb(player.tile, m.tile) > 1) continue;
      m.burst = c.now;
      log(c, 'burst');
      setMushroom(c, m, 'bursting');
      c.soundAt(m.tile, SOUND.burst[0], SOUND.burst[1], SOUND.burst[2]);
      // The player who is two tiles off by then takes nothing [W].
      const tick = c.now + MUSHROOM_HIT;
      queue(c, {
        style: 'typeless', minHit: MUSHROOM_DAMAGE, maxHit: MUSHROOM_DAMAGE, prayerTick: tick, applyTick: tick, accuracy: 'always', blockedByPrayer: false, capped: true,
        label: 'Archive Guardian mushroom',
      }, () => cheb(c.world.player.tile, m.tile) > 1);
      at(c.now + MUSHROOM_GONE, (cc) => {
        cc.removeLoc(m.tile, MUSHROOM_SHAPE);
        s.mushrooms = s.mushrooms.filter((o) => o !== m);
      });
    }
  };

  // ---- the shield and the ground ----

  /** Replace the boss npc by another form on the same tiles. */
  const swapBoss = (c: EncounterContext, grounded: boolean, opts: Parameters<typeof bossSpawn>[2]): void => {
    const old = s.boss;
    s.boss = spawn(c, 'boss', bossSpawn(grounded, old.tile, opts));
    c.despawnNpc(old);
    c.setTarget(s.boss, PLAYER);
    c.face(s.boss, PLAYER);
  };

  /** Defence and Magic it flies with after a grounding: by the damage it took [W]; a special's lower Defence stays. */
  const risenStats = (): { defence: number; magic: number } => {
    const taken = HEALTH - health();
    return {
      defence: Math.max(DEFENCE_FLOOR, Math.min(s.boss.defence, Math.floor(BASE_DEFENCE - (DEFENCE_LOST * taken) / HEALTH))),
      magic: Math.floor(BASE_MAGIC + (MAGIC_GAINED * taken) / HEALTH),
    };
  };

  /** The shield's last point went: enraged it changes form at once and stays up, otherwise it falls for 3 ticks, then lands. */
  const shieldBroken = (c: EncounterContext): void => {
    log(c, 'shield');
    if (s.enraged) return land(c);
    s.phase = 'falling';
    s.nextAt = Infinity;
    at(c.now + FALL_TICKS, (cc) => {
      if (s.phase === 'falling') land(cc);
    });
  };

  const land = (c: EncounterContext): void => {
    const stay = s.enraged;
    const tile = s.boss.tile;
    // A special's lower Defence carries over to the grounded form.
    swapBoss(c, true, { hp: s.health, defence: s.boss.defence, magic: s.boss.spawn.combat.magic });
    s.phase = 'grounded';
    if (stay) return;
    log(c, 'land');
    s.riseAt = c.now + GROUNDED_TICKS;
    s.vineAt = c.now + VINE_FIRST;
    s.nextAt = Infinity;
    c.playSeq(refOf(s.boss), SEQ.land);
    c.spotAnim(refOf(s.boss), SPOT.land, 0);
    if (edgeDistance(tile, BOSS_SIZE, c.world.player.tile) <= 1) {
      queue(c, { style: 'typeless', minHit: 0, maxHit: LAND_MAX, prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Archive Guardian landing' });
    }
  };

  const rise = (c: EncounterContext): void => {
    log(c, 'rise');
    const { defence, magic } = risenStats();
    const hp = s.boss.hp;
    s.health = hp;
    swapBoss(c, false, { defence, magic });
    s.phase = 'flying';
    s.riseAt = Infinity;
    s.vineAt = Infinity;
    s.nextAt = c.now + AFTER_RISE;
    risen = true;
    sinceMushrooms = 0;
    mushroomsAfter = null;
    c.playSeq(refOf(s.boss), SEQ.rise);
    c.spotAnim(refOf(s.boss), SPOT.rise, 0);
  };

  const checkEnrage = (c: EncounterContext): void => {
    if (s.enraged || health() >= HEALTH * ENRAGE_BELOW) return;
    s.enraged = true;
    enragedNext = 'mushrooms';
    log(c, 'enrage');
    if (s.phase === 'grounded') rise(c);
  };

  // ---- vines ----

  const tickGrounded = (c: EncounterContext): void => {
    if (s.enraged) return;
    if (c.now >= s.riseAt) return rise(c);
    if (c.now >= s.vineAt && c.now <= s.riseAt - VINE_LAST_BEFORE_RISE) {
      s.vineAt = c.now + VINE_EVERY;
      growVine(c);
    }
  };

  /** On the far side of the player from the boss; any free tile beside him when that one is not [W]. */
  const growVine = (c: EncounterContext): void => {
    const player = c.world.player;
    const mid = centreOf(s.boss.tile, BOSS_SIZE);
    const free = (t: Tile): boolean => !within(s.boss.tile, BOSS_SIZE, t) && footprintFree(c, t, 1) && !s.vines.some((v) => v.tile.x === t.x && v.tile.y === t.y);
    const away = tileOf(player.tile.x + Math.sign(player.tile.x - mid.x), player.tile.y + Math.sign(player.tile.y - mid.y), player.tile.plane);
    let tile: Tile | null = free(away) && cheb(away, player.tile) > 0 ? away : null;
    if (!tile) {
      const beside: Tile[] = [];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const t = tileOf(player.tile.x + dx, player.tile.y + dy, player.tile.plane);
        if ((dx || dy) && free(t)) beside.push(t);
      }
      if (beside.length === 0) return;
      tile = pick(c, beside);
    }
    const npc = spawn(c, 'vine', vineSpawn(tile));
    c.face(npc, PLAYER);
    c.playSeq(refOf(npc), SEQ.vineSpawn);
    c.mapAnim(tile, SPOT.vine, 0);
    c.soundAt(tile, SOUND.vine[0], SOUND.vine[1], SOUND.vine[2]);
    s.vines.push({ npc, tile, born: c.now });
    log(c, 'vine');
  };

  const tickVines = (c: EncounterContext): void => {
    const player = c.world.player;
    for (const v of [...s.vines]) {
      const age = c.now - v.born;
      if (VINE_SWIPES.includes(age)) {
        c.playSeq(refOf(v.npc), SEQ.vineSwipe);
        if (cheb(player.tile, v.tile) <= 1) {
          queue(c, {
            style: 'melee', meleeType: 'crush', minHit: VINE_HIT[0], maxHit: VINE_HIT[1], prayed: { minHit: VINE_PRAYED_HIT[0], maxHit: VINE_PRAYED_HIT[1] },
            prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: true, capped: true, label: 'Archive Guardian vine',
          });
        }
      }
      if (age === VINE_DESPAWN) c.playSeq(refOf(v.npc), SEQ.vineDespawn);
      if (age >= VINE_GONE) removeVine(c, v);
    }
  };

  const removeVine = (c: EncounterContext, v: Vine): void => {
    s.vines = s.vines.filter((o) => o !== v);
    if (c.world.npc(v.npc.index)) c.despawnNpc(v.npc);
  };

  // ---- the Hyper Beam ----

  /** The first live battery on the line from the boss's centre through `target`, and whether it crossed a wall. */
  const beamLine = (c: EncounterContext, target: Tile): { battery: Battery | null; wall: boolean } => {
    const from = centreOf(s.boss.tile, BOSS_SIZE);
    const dx = target.x - from.x;
    const dy = target.y - from.y;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    if (steps === 0) return { battery: null, wall: false };
    let wall = false;
    for (let step = 1; step <= 64; step++) {
      const t = tileOf(Math.round(from.x + (dx * step) / steps), Math.round(from.y + (dy * step) / steps), from.plane);
      const battery = s.batteries.find((b) => b.alive && !b.npc.dead && within(b.tile, BATTERY_SIZE, t));
      if (battery) return { battery, wall };
      if (BEAM_WALLS.has(localKey(t))) wall = true;
    }
    return { battery: null, wall };
  };

  const fireBeam = (c: EncounterContext): void => {
    const boss = s.boss;
    log(c, 'beam');
    beamFacing = true;
    c.face(boss, PLAYER);
    c.message(MESSAGES.beam);
    c.playSeq(refOf(boss), SEQ.hyperBeam);
    c.spotAnim(refOf(boss), SPOT.hyperBeam, 0);
    at(c.now + BEAM_IMPACT, (cc) => {
      beamFacing = false;
      if (!live()) return;
      const { battery, wall } = beamLine(cc, cc.world.player.tile);
      // Protect from Magic and a wall each take a third off [W]; the damage is read at its tick.
      const full = Math.floor(BEAM_DAMAGE * (wall ? BEAM_THIRD : 1));
      const prayed = Math.floor(BEAM_DAMAGE * BEAM_THIRD * (wall ? BEAM_THIRD : 1));
      queue(cc, {
        style: 'magic', minHit: full, maxHit: full, prayed: { minHit: prayed, maxHit: prayed }, prayerTick: cc.now, applyTick: cc.now, accuracy: 'always',
        blockedByPrayer: true, capped: true, label: 'Archive Guardian hyper beam',
      });
      if (battery) cc.damageNpc(battery.npc, battery.npc.hp, refOf(boss));
    });
  };

  // ---- the batteries ----

  const batteryOf = (n: NpcState): Battery | undefined => s.batteries.find((b) => b.npc === n);

  const destroyBattery = (c: EncounterContext, b: Battery): void => {
    if (!b.alive) return;
    b.alive = false;
    log(c, `battery-${b.id}`);
    c.playSeq(refOf(b.npc), SEQ.batteryDeath);
    at(c.now + WRECK_TICKS, (cc) => {
      cc.despawnNpc(b.npc);
      b.npc = spawn(cc, 'inert', batterySpawn(b.tile, 'wreck', false));
    });
    at(c.now + BLAST_TICKS, blast);
  };

  /** What the blast takes: 40% of the maximum shield while it flies, 15% of its maximum hitpoints while grounded; enraged, what the shield cannot take spills onto its hitpoints (at most 15%) [W]. */
  const blast = (c: EncounterContext): void => {
    if (!live()) return;
    const boss = s.boss;
    if (s.phase === 'grounded') {
      const taken = Math.min(boss.hp - 1, Math.floor(HEALTH * BLAST_HEALTH));
      if (taken > 0) c.damageNpc(boss, taken, refOf(boss));
      return;
    }
    if (s.phase !== 'flying') return;
    const amount = Math.floor(SHIELD * BLAST_SHIELD);
    if (boss.hp > amount) return c.damageNpc(boss, amount, refOf(boss));
    const spill = s.enraged ? Math.min(amount - boss.hp, Math.floor(HEALTH * BLAST_HEALTH)) : 0;
    s.health = Math.max(1, s.health - spill);
    c.damageNpc(boss, boss.hp, refOf(boss));
  };

  // ---- controllers ----

  const bossController: NpcController = {
    tick(n, c) {
      if (n === s.boss) bossTurn(c);
    },
    modifyIncoming(n, hit, c) {
      if (n !== s.boss || s.phase === 'dormant' || s.phase === 'waking' || s.phase === 'falling' || s.phase === 'dead') return 0;
      if (s.phase === 'flying') {
        if (hit.style === 'melee' && !HALBERDS.has(c.world.player.equipment.weapon?.id ?? -1)) {
          c.message(MESSAGES.melee);
          return 0;
        }
        if (hit.style === 'magic') {
          while (casts.length > 0 && c.now - casts[0]!.tick > 12) casts.shift();
          if (casts.shift()?.ancient) return 0;
        }
      }
      return hit.damage;
    },
    onDeath(n, c) {
      if (n !== s.boss) return;
      if (s.phase === 'flying') return shieldBroken(c);
      if (s.phase !== 'grounded') return;
      s.phase = 'dead';
      s.deathTick = c.now;
      tasks.length = 0;
      log(c, 'death');
      for (const v of [...s.vines]) removeVine(c, v);
      for (const m of s.mushrooms) c.removeLoc(m.tile, MUSHROOM_SHAPE);
      s.mushrooms = [];
      c.playSeq(refOf(n), SEQ.death);
    },
  };

  const batteryController: NpcController = {
    tick() {},
    modifyIncoming(n, hit) {
      const b = batteryOf(n);
      if (!b || hit.damage <= 0) return hit.damage;
      // The north-west one is behind short vines: no melee [W].
      if (hit.style === 'melee') return b.reach === 'distance' ? 0 : hit.damage + BATTERY_FLAT_ARMOUR;
      return hit.style === 'ranged' ? hit.damage + BATTERY_FLAT_ARMOUR : hit.damage;
    },
    onDeath(n, c) {
      const b = batteryOf(n);
      if (b) destroyBattery(c, b);
    },
  };

  const idle: NpcController = { tick() {} };
  const controllers = { boss: bossController, battery: batteryController, vine: idle, inert: idle } as const;

  return {
    state: s,
    controller: (n) => controllers[roles.get(n.index) ?? 'inert'],
    onTickStart(c) {
      // Due tasks run in order, including ones a task schedules for this tick.
      for (;;) {
        const i = tasks.findIndex((t) => t.tick <= c.now);
        if (i < 0) break;
        tasks.splice(i, 1)[0]!.run(c);
      }
      if (s.phase === 'dead' || s.boss.dead) return;
      if (s.phase === 'dormant' && c.now >= WAKE_TICK) wake(c);
      checkEnrage(c);
      if (s.phase === 'grounded') tickGrounded(c);
      tickMushrooms(c);
      tickVines(c);
      if (beamFacing) c.face(s.boss, PLAYER);
      chase(c);
    },
    onPlayerAttack(target, c, spell) {
      if (target !== s.boss || spell === undefined) return;
      casts.push({ tick: c.now, ancient: COMBAT_SPELLS.get(spell)?.book === 'ancient' });
    },
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now >= s.deathTick + DEATH_TICKS ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      // Break the shield now; or put its true hitpoints just under the enrage line.
      if (id === 'ground' && s.phase === 'flying') c.damageNpc(s.boss, s.boss.hp, PLAYER);
      if (id === 'enrage') {
        const low = Math.floor(HEALTH * ENRAGE_BELOW) - 1;
        if (s.phase === 'grounded') c.setNpcHp(s.boss, low);
        else s.health = low;
      }
    },
  };
}
