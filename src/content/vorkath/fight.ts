// The running Vorkath fight (docs/bosses/vorkath.md): she rises, attacks every 5 ticks (ranged, magic, three
// dragonfires, a bomb, melee beside her) and after six of them uses a special, the two in turn: the acid pools with
// rapid fire, or the icy breath that freezes the player and throws a zombified spawn.

import { Collision } from '../../shared';
import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitSpec, NpcController, NpcState, Tile } from '../../shared';
import {
  ACID_FIRST_SHOT, ACID_GRID, ACID_LOC, ACID_NEXT_ATTACK, ACID_POOLS_LAND, ACID_SHAPE, ACID_SHOTS, AFTER_UNFREEZE, ANTIFIRE_CHOICES, ANTIFIRE_CUT,
  ANTIFIRE_OPTION, AREA_SOUND, ATTACK_MIX, ATTACK_SPEED, BREATH_MAX, BREATH_PENALTY, DEATH_TICKS, DRAGONFIRE_SHIELDS, FIREBALL_LAND, FIREBALL_LEAVE,
  FIREBALL_MAX, FIRST_ATTACK, FREEZE_TICKS, MAX_HIT, MELEE_SHARE, MESSAGES, NPC, PHASE_RECHECK, PLAYER_START, POOL_RANGE, RAPID_RANGE, RISE_IMMUNE, SEQ, SHOT,
  SOUND, SPAWN_DISTANCE, SPAWN_EXPLOSION_MAX, SPAWN_FUSE, SPAWN_HP, SPAWN_REMOVE, SPAWN_THROW_LAND, SPAWN_UNFREEZE, SPOT, STANDARDS_BEFORE_SPECIAL,
  TILE_FLIGHT, TILE_PROGRESS, bossSpawn, centreDistance, chebyshev, edgeDistance, headTile, sameTile, shotEnd, shotTicks, spawnSpawn, underBoss,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const T = (x: number, y: number): Tile => ({ x, y, plane: PLAYER_START.plane });
/** Crumble Undead's spell obj id (shared/spells.ts). */
const CRUMBLE_UNDEAD = 3293;

export type Phase = 'rising' | 'active' | 'acid' | 'spawn' | 'dying';
export type Special = 'acid' | 'spawn';

export interface VorkathOptions {
  readonly antifire: string;
}

export function readOptions(o: EncounterOptions): VorkathOptions {
  const a = o[ANTIFIRE_OPTION];
  return { antifire: typeof a === 'string' && (ANTIFIRE_CHOICES as readonly string[]).includes(a) ? a : 'None' };
}

/** Everything the tests read. */
export interface VorkathState {
  phase: Phase;
  boss: NpcState;
  spawn: { npc: NpcState; born: number; exploding: boolean } | null;
  riseAt: number;
  nextAt: number;
  /** Standard attacks since the last special. */
  attacks: number;
  nextSpecial: Special;
  pools: Tile[];
  acid: { start: number; shots: number } | null;
  deathTick: number;
  log: { tick: number; what: string; tile?: Tile }[];
}

export type VorkathInstance = EncounterInstance & { readonly state: VorkathState; readonly opts: VorkathOptions };

export function createFight(ctx: EncounterContext): VorkathInstance {
  const opts = readOptions(ctx.options);
  const boss = ctx.spawnNpc(bossSpawn());
  const s: VorkathState = {
    // The wake seq shows on the first tick the engine runs (ctx.now is the tick before it).
    phase: 'rising', boss, spawn: null, riseAt: ctx.now + 1, nextAt: ctx.now + 1 + FIRST_ATTACK, attacks: 0,
    // W: the first special is random, then they alternate.
    nextSpecial: ctx.world.rng.int(1) === 0 ? 'acid' : 'spawn', pools: [], acid: null, deathTick: -1, log: [],
  };
  /** A Crumble Undead cast at the spawn is in flight (W: it always hits and kills). */
  let crumble = false;
  const tasks: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const later = (c: EncounterContext, ticks: number, run: (c: EncounterContext) => void): void => void tasks.push({ tick: c.now + Math.max(1, ticks), run });
  const note = (c: EncounterContext, what: string, tile?: Tile): void => void s.log.push({ tick: c.now, what, ...(tile ? { tile } : {}) });
  const alive = (): boolean => s.phase !== 'dying' && !s.boss.dead;
  const free = (c: EncounterContext, tile: Tile): boolean => (c.world.collision.flags(tile.x, tile.y, tile.plane) & Collision.BlockMovementFull) === 0;

  ctx.placePlayer(PLAYER_START);
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);
  ctx.playSeq(refOf(boss), SEQ.wake);
  for (const [id, delay] of SOUND.wake) ctx.sound(id, delay);

  // ---- helpers ----

  const typeless = (c: EncounterContext, label: string, min: number, max: number, tick = c.now): void => {
    const spec: HitSpec = {
      source: refOf(s.boss), target: PLAYER, style: 'typeless', minHit: min, maxHit: max, prayerTick: tick, applyTick: tick,
      accuracy: 'always', blockedByPrayer: false, capped: true, label,
    };
    c.queueHit(spec);
  };
  const roll = (c: EncounterContext, lo: number, hi: number): number => lo + c.world.rng.int(hi - lo);
  const pick = <V>(c: EncounterContext, list: readonly V[]): V => list[c.world.rng.int(list.length - 1)]!;

  /** A shot or breath at the player: flight, impact splash and the tick it lands. */
  const fire = (c: EncounterContext, spot: number, impact: number, launch: readonly (readonly [number, number])[], land: number, impactHeight: number = SHOT.endHeight): { ticks: number; end: number } => {
    const p = c.world.player.tile;
    const from = headTile(s.boss.tile, p);
    const end = shotEnd(centreDistance(s.boss.tile, p));
    c.playSeq(refOf(s.boss), SEQ.breath);
    c.projectile({
      spotAnimId: spot, source: refOf(s.boss), sourceTile: from, target: PLAYER, startCycle: SHOT.start, endCycle: end,
      startHeight: SHOT.startHeight, endHeight: SHOT.endHeight, slope: SHOT.slope, progress: SHOT.progress,
    });
    c.spotAnim(PLAYER, impact, impactHeight, end);
    for (const [id, delay] of launch) c.sound(id, delay);
    c.sound(land, end);
    return { ticks: shotTicks(end), end };
  };

  /**
   * Protect prayers are read on her attack tick, after that tick's clicks (R: 2 of 2 shots hit through a prayer raised
   * in flight, and 7 of 7 breaths resisted by a prayer dropped in flight, 7 of 7 not by one raised in flight).
   */
  const hitSpec = (style: 'melee' | 'ranged' | 'magic', max: number, label: string, castTick: number, applyTick: number): HitSpec => ({
    source: refOf(s.boss), target: PLAYER, style, ...(style === 'melee' ? { meleeType: 'slash' as const } : {}), maxHit: max,
    prayerTick: castTick, applyTick, accuracy: 'roll', blockedByPrayer: true, capped: true, label,
  });

  // ---- her turn ----

  const melee = (c: EncounterContext): void => {
    c.playSeq(refOf(s.boss), SEQ.melee);
    c.sound(SOUND.melee);
    c.queueHit(hitSpec('melee', MAX_HIT.melee, 'Vorkath melee', c.now, c.now));
    note(c, 'melee');
  };

  const shoot = (c: EncounterContext, kind: 'ranged' | 'magic'): void => {
    const ranged = kind === 'ranged';
    const { ticks } = fire(
      c, ranged ? SPOT.rangedShot : SPOT.magicShot, ranged ? SPOT.rangedImpact : SPOT.magicImpact,
      [SOUND.shotStart, ranged ? SOUND.rangedLaunch : SOUND.magicLaunch], ranged ? SOUND.rangedImpact : SOUND.magicImpact,
    );
    c.queueHit(hitSpec(kind, MAX_HIT[kind], `Vorkath ${kind}`, c.now, c.now + ticks));
    note(c, kind);
  };

  const BREATHS = {
    dragonfire: { spot: SPOT.dragonfire, impact: SPOT.dragonfireImpact, launch: SOUND.dragonfireLaunch, land: SOUND.dragonfireImpact, penalty: 0, label: 'Dragonfire' },
    venom: { spot: SPOT.venomBreath, impact: SPOT.venomImpact, launch: SOUND.venomLaunch, land: SOUND.venomImpact, penalty: BREATH_PENALTY, label: 'Venomous dragonfire' },
    prayer: { spot: SPOT.prayerBreath, impact: SPOT.prayerImpact, launch: SOUND.prayerLaunch, land: SOUND.prayerImpact, penalty: BREATH_PENALTY, label: 'Corrupting dragonfire' },
  } as const;

  /**
   * A breath is a magic hit: the shield, the antifire option and the penalty set its cap, Protect from Magic
   * (read on her attack tick) swaps the cap for the prayer's. The 50 cap of a resisted breath is not modelled (vorkath.md 4.3).
   */
  const breathe = (c: EncounterContext, kind: keyof typeof BREATHS): void => {
    const b = BREATHS[kind];
    const shield = DRAGONFIRE_SHIELDS.has(c.world.player.equipment.shield?.id ?? -1);
    const cut = ANTIFIRE_CUT[opts.antifire]! + b.penalty;
    const open = Math.max(0, (shield ? BREATH_MAX.shield : BREATH_MAX.open) - cut);
    const prayed = Math.max(0, (shield ? BREATH_MAX.shield : BREATH_MAX.prayer) - cut);
    const { ticks } = fire(c, b.spot, b.impact, [SOUND.breathStart, b.launch], b.land);
    c.queueHit({ ...hitSpec('magic', open, b.label, c.now, c.now + ticks), accuracy: 'always', prayed: { minHit: 0, maxHit: prayed } });
    note(c, kind);
  };

  /** The bomb: aimed at the tile the player stands on a tick after she rears up, full on it, half beside it. */
  const fireball = (c: EncounterContext): void => {
    c.playSeq(refOf(s.boss), SEQ.high);
    c.sound(...SOUND.fireball);
    note(c, 'fireball');
    later(c, FIREBALL_LEAVE, (c1) => {
      if (!alive()) return;
      const tile = c1.world.player.tile;
      const f = TILE_FLIGHT.fireball;
      c1.projectileToTile({
        spotAnimId: SPOT.fireball, source: refOf(s.boss), sourceTile: headTile(s.boss.tile, tile), targetTile: tile, startCycle: f.start, endCycle: f.end,
        startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: TILE_PROGRESS,
      });
      later(c1, FIREBALL_LAND, (c2) => {
        if (!alive()) return;
        c2.mapAnim(tile, SPOT.dragonfireImpact, f.endHeight);
        c2.soundAt(tile, AREA_SOUND.fireballImpact[0], AREA_SOUND.fireballImpact[1]);
        const d = chebyshev(c2.world.player.tile, tile);
        if (d > 1) return;
        const dmg = roll(c2, 0, FIREBALL_MAX);
        const taken = d === 0 ? dmg : Math.floor(dmg / 2);
        typeless(c2, 'Fireball', taken, taken);
        note(c2, 'fireballHit', tile);
      });
    });
  };

  const weighted = (c: EncounterContext): string => {
    let r = c.world.rng.int(ATTACK_MIX.reduce((n, [, w]) => n + w, 0) - 1);
    for (const [name, w] of ATTACK_MIX) {
      if (r < w) return name;
      r -= w;
    }
    return ATTACK_MIX[0]![0];
  };

  const standard = (c: EncounterContext): void => {
    s.attacks++;
    const beside = edgeDistance(s.boss.tile, c.world.player.tile) <= 1;
    // Melee only beside her, diagonals too (W); its share of her turns there is UNVERIFIED.
    if (beside && c.world.rng.int(99) < Math.round(MELEE_SHARE * 100)) return melee(c);
    const kind = weighted(c);
    if (kind === 'ranged' || kind === 'magic') shoot(c, kind);
    else if (kind === 'fireball') fireball(c);
    else breathe(c, kind as keyof typeof BREATHS);
  };

  // ---- acid ----

  /** One pool a cell of the 7 x 7 grid but its middle, two a side just outside it, and the player's own tile (R 56-57). */
  const poolTiles = (c: EncounterContext): Tile[] => {
    const out: Tile[] = [];
    const seen = new Set<string>();
    const open = (tile: Tile): boolean => !seen.has(`${tile.x},${tile.y}`) && !underBoss(s.boss.tile, tile) && free(c, tile);
    const take = (tile: Tile): void => {
      if (!open(tile)) return;
      seen.add(`${tile.x},${tile.y}`);
      out.push(tile);
    };
    const g = ACID_GRID;
    for (let cx = 0; cx < g.cells; cx++) {
      for (let cy = 0; cy < g.cells; cy++) {
        if (cx === g.cells >> 1 && cy === g.cells >> 1) continue;
        const cands: Tile[] = [];
        for (let dx = 0; dx < g.cellSize; dx++) for (let dy = 0; dy < g.cellSize; dy++) {
          const tile = T(g.x + cx * g.cellSize + dx, g.y + cy * g.cellSize + dy);
          if (open(tile)) cands.push(tile);
        }
        if (cands.length) take(pick(c, cands));
      }
    }
    const span = g.cells * g.cellSize;
    const along = (first: number): number => first + c.world.rng.int(g.edgeSpread - 1);
    for (const tile of [
      T(g.x + along(g.edgeNear), g.y - 1), T(g.x + along(g.edgeFar), g.y - 1), T(g.x + along(g.edgeNear), g.y + span), T(g.x + along(g.edgeFar), g.y + span),
      T(g.x - 1, g.y + along(g.edgeNear)), T(g.x - 1, g.y + along(g.edgeFar)), T(g.x + span, g.y + along(g.edgeNear)), T(g.x + span, g.y + along(g.edgeFar)),
    ]) take(tile);
    take(c.world.player.tile);
    return out;
  };

  const startAcid = (c: EncounterContext): void => {
    s.phase = 'acid';
    s.nextAt = c.now + ACID_NEXT_ATTACK;
    s.acid = { start: c.now, shots: 0 };
    note(c, 'acid');
    c.playSeq(refOf(s.boss), SEQ.acid);
    c.sound(...SOUND.acid);
    const tiles = poolTiles(c);
    const from = headTile(s.boss.tile, c.world.player.tile);
    const f = TILE_FLIGHT.acid;
    for (const tile of tiles) {
      c.projectileToTile({
        spotAnimId: SPOT.acid, source: refOf(s.boss), sourceTile: from, targetTile: tile, startCycle: f.start, endCycle: f.end,
        startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: TILE_PROGRESS,
      });
    }
    later(c, ACID_POOLS_LAND, (c1) => {
      if (s.phase !== 'acid') return;
      s.pools = tiles;
      for (const tile of tiles) c1.addLoc({ id: ACID_LOC, tile, shape: ACID_SHAPE, rotation: c1.world.rng.int(3) });
      // R: one area sound a pool on the tick the pools appear, delay 0.
      for (const tile of tiles) c1.soundAt(tile, AREA_SOUND.acid[0], AREA_SOUND.acid[1]);
    });
  };

  const endAcid = (c: EncounterContext): void => {
    for (const tile of s.pools) c.removeLoc(tile, ACID_SHAPE);
    s.pools = [];
    s.acid = null;
    if (s.phase === 'acid') s.phase = 'active';
  };

  /** Each tick of the acid: a shot of rapid fire at the player's tile (it lands next tick on whoever still stands there), and the pool underfoot. */
  const tickAcid = (c: EncounterContext): void => {
    if (s.phase !== 'acid' || !s.acid) return;
    const p = c.world.player;
    const elapsed = c.now - s.acid.start;
    if (!alive() || p.dead || elapsed >= ACID_NEXT_ATTACK) return endAcid(c);
    if (elapsed >= ACID_FIRST_SHOT && s.acid.shots < ACID_SHOTS) {
      const tile = p.tile;
      const f = TILE_FLIGHT.rapid;
      s.acid.shots++;
      c.projectileToTile({
        spotAnimId: SPOT.rapid, source: refOf(s.boss), sourceTile: headTile(s.boss.tile, tile), targetTile: tile, startCycle: f.start, endCycle: f.end,
        startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: TILE_PROGRESS,
      });
      c.sound(...SOUND.rapid);
      later(c, 1, (c1) => {
        c1.mapAnim(tile, SPOT.rapidImpact, f.endHeight);
        c1.soundAt(tile, AREA_SOUND.rapidImpact[0], AREA_SOUND.rapidImpact[1]);
        if (sameTile(c1.world.player.tile, tile)) {
          const dmg = roll(c1, RAPID_RANGE[0], RAPID_RANGE[1]);
          typeless(c1, 'Rapid fire', dmg, dmg);
          note(c1, 'rapidHit', tile);
        }
      });
      if (s.acid.shots >= ACID_SHOTS) return endAcid(c);
    }
    if (s.pools.some((pool) => sameTile(pool, p.tile))) {
      const dmg = roll(c, POOL_RANGE[0], POOL_RANGE[1]);
      typeless(c, 'Acid', dmg, dmg);
      c.heal(s.boss, dmg, true);
      note(c, 'poolHit', p.tile);
    }
  };

  // ---- the zombified spawn ----

  const releasePlayer = (c: EncounterContext): void => c.holdPlayer(c.now - 1, false);

  /** She attacks again a tick after the unfreeze and is hurtable again. */
  const endSpawn = (c: EncounterContext): void => {
    releasePlayer(c);
    if (s.phase === 'spawn') {
      s.phase = 'active';
      s.nextAt = c.now + AFTER_UNFREEZE;
    }
  };

  /** Tiles SPAWN_DISTANCE away (then 7, 9, 6, 10) with a straight walk to the player that stays out from under her. */
  const spawnTile = (c: EncounterContext): Tile | null => {
    const p = c.world.player.tile;
    const clear = (from: Tile): boolean => {
      let x = from.x;
      let y = from.y;
      for (let guard = 0; guard < 64; guard++) {
        if (x === p.x && y === p.y) return true;
        x += Math.sign(p.x - x);
        y += Math.sign(p.y - y);
        if (underBoss(s.boss.tile, T(x, y)) || !free(c, T(x, y))) return false;
      }
      return false;
    };
    for (const d of [SPAWN_DISTANCE, 7, 9, 6, 10]) {
      const ring: Tile[] = [];
      for (let dx = -d; dx <= d; dx++) for (let dy = -d; dy <= d; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
        const tile = T(p.x + dx, p.y + dy);
        if (!underBoss(s.boss.tile, tile) && free(c, tile) && clear(tile)) ring.push(tile);
      }
      if (ring.length) return pick(c, ring);
    }
    return null;
  };

  const startSpawn = (c: EncounterContext): void => {
    s.phase = 'spawn';
    s.spawn = null;
    s.nextAt = c.now + ATTACK_SPEED;
    note(c, 'ice');
    // R: the freeze spot is sent with the cast at height 0.
    const { ticks } = fire(c, SPOT.ice, SPOT.frozen, [SOUND.breathStart, SOUND.iceLaunch], SOUND.iceImpact, 0);
    later(c, ticks, (c1) => {
      const p = c1.world.player;
      if (s.phase !== 'spawn' || !alive() || p.dead) return endSpawn(c1);
      c1.holdPlayer(c1.now + FREEZE_TICKS - 1, false);
      c1.message(MESSAGES.frozen);
      c1.playSeq(refOf(s.boss), SEQ.high);
      c1.sound(...SOUND.spawnThrow);
      const tile = spawnTile(c1);
      if (!tile) return endSpawn(c1);
      const f = TILE_FLIGHT.spawn;
      c1.projectileToTile({
        spotAnimId: SPOT.spawnThrown, source: refOf(s.boss), sourceTile: headTile(s.boss.tile, p.tile), targetTile: tile, startCycle: f.start, endCycle: f.end,
        startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: TILE_PROGRESS,
      });
      later(c1, SPAWN_THROW_LAND, (c2) => {
        if (s.phase !== 'spawn' || !alive() || c2.world.player.dead) return endSpawn(c2);
        // R 196 of 196: the landing sound on the spawn's tile as it appears, delay 0.
        c2.soundAt(tile, AREA_SOUND.spawnLand[0], AREA_SOUND.spawnLand[1]);
        const npc = c2.spawnNpc(spawnSpawn(tile));
        c2.setTarget(npc, PLAYER);
        c2.face(npc, PLAYER);
        s.spawn = { npc, born: c2.now, exploding: false };
        note(c2, 'spawn', tile);
      });
    });
  };

  const special = (c: EncounterContext): void => {
    s.attacks = 0;
    const which = s.nextSpecial;
    s.nextSpecial = which === 'acid' ? 'spawn' : 'acid';
    if (which === 'acid') startAcid(c);
    else startSpawn(c);
  };

  const spawnController: NpcController = {
    tick(n, c) {
      const sp = s.spawn;
      // R: added at t5129, first step t5130.
      if (n.dead || !sp || sp.npc.index !== n.index || sp.exploding || c.now === sp.born) return;
      const p = c.world.player;
      if (chebyshev(n.tile, p.tile) > 1 && c.now - sp.born <= SPAWN_FUSE) {
        c.face(n, PLAYER);
        c.stepToward(n, p.tile);
        if (chebyshev(n.tile, p.tile) > 1) return;
      }
      // It explodes on the tick it steps beside the player (R): the player is free and she attacks next tick, when
      // its hit lands by the hitpoints it has left (W) and it is removed.
      sp.exploding = true;
      const hp = n.hp;
      c.playSeq(refOf(n), SEQ.spawnExplode);
      c.mapAnim(n.tile, SPOT.spawnExplosion, 30, 22);
      for (const [id, delay] of SOUND.explode) c.sound(id, delay);
      c.message(MESSAGES.exploded);
      note(c, 'explode');
      endSpawn(c);
      later(c, 1, (c1) => {
        const dmg = Math.floor((Math.max(0, Math.min(SPAWN_HP, hp)) * SPAWN_EXPLOSION_MAX) / SPAWN_HP);
        if (alive()) typeless(c1, 'Zombified spawn', dmg, dmg);
        c1.despawnNpc(n);
        if (s.spawn === sp) s.spawn = null;
      });
    },
    // W: Crumble Undead always hits the spawn and kills it; the cast is seen in onPlayerAttack below.
    modifyIncoming(n, hit) {
      if (crumble && hit.style === 'magic') {
        crumble = false;
        return n.hp;
      }
      return hit.damage;
    },
    onHit(n, damage, _before, c) {
      if (n.hp > 0) c.playSeq(refOf(n), SEQ.spawnDefend);
      if (damage > 0) c.sound(SOUND.spawnHit);
    },
    onDeath(n, c) {
      const sp = s.spawn;
      if (!sp || sp.exploding) return;
      s.spawn = null;
      crumble = false;
      note(c, 'spawnKilled');
      // R: the death seq and the unfreeze 3 ticks after the killing hit, the npc gone 5 ticks after it.
      later(c, SPAWN_UNFREEZE, (c1) => {
        c1.playSeq(refOf(n), SEQ.spawnDeath);
        c1.soundAt(n.tile, AREA_SOUND.spawnDeath[0], AREA_SOUND.spawnDeath[1]);
        c1.message(MESSAGES.unfrozen);
        endSpawn(c1);
      });
      later(c, SPAWN_REMOVE, (c1) => c1.despawnNpc(n));
    },
  };

  // ---- Vorkath ----

  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead) return;
      c.face(n, PLAYER);
      if (s.phase === 'rising') {
        if (c.now >= s.riseAt + RISE_IMMUNE) s.phase = 'active';
        return;
      }
      const p = c.world.player;
      if (c.now < s.nextAt || p.dead) return;
      if (s.phase !== 'active') {
        s.nextAt = c.now + PHASE_RECHECK;
        return;
      }
      s.nextAt = c.now + ATTACK_SPEED;
      if (s.attacks >= STANDARDS_BEFORE_SPECIAL) special(c);
      else standard(c);
    },
    // W: untouchable while she rises and while the spawn is up, half damage during the acid.
    modifyIncoming(_n, hit) {
      if (s.phase === 'rising' || s.phase === 'spawn') return 0;
      return s.phase === 'acid' ? Math.floor(hit.damage / 2) : hit.damage;
    },
    onDeath(n, c) {
      s.phase = 'dying';
      s.deathTick = c.now;
      tasks.length = 0;
      for (const tile of s.pools) c.removeLoc(tile, ACID_SHAPE);
      s.pools = [];
      s.acid = null;
      if (s.spawn) c.despawnNpc(s.spawn.npc);
      s.spawn = null;
      releasePlayer(c);
      c.playSeq(refOf(n), SEQ.death);
      c.sound(SOUND.death);
      note(c, 'death');
      later(c, DEATH_TICKS, (c1) => c1.despawnNpc(n));
    },
  };

  return {
    state: s,
    opts,
    onTickStart(c) {
      for (const due of tasks.filter((t) => t.tick <= c.now)) {
        tasks.splice(tasks.indexOf(due), 1);
        due.run(c);
      }
      tickAcid(c);
    },
    controller: (n) => (n.index === boss.index ? bossController : n.spawn.npcId === NPC.spawn ? spawnController : undefined),
    onPlayerAttack(target, _c, spell) {
      if (spell === CRUMBLE_UNDEAD && target.spawn.npcId === NPC.spawn) crumble = true;
    },
    onPlayerHit(_damage, label, c) {
      // W: the corrupting breath switches every prayer off, protected or not.
      if (label !== BREATHS.prayer.label) return;
      if (c.world.player.prayers.size) c.message(MESSAGES.disabled);
      for (const prayer of [...c.world.player.prayers]) c.disablePrayer(prayer, c.now - 1, '');
    },
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now >= s.deathTick + DEATH_TICKS ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      if ((id === 'acid' || id === 'spawn') && s.phase === 'active') {
        s.attacks = STANDARDS_BEFORE_SPECIAL;
        s.nextSpecial = id;
        s.nextAt = c.now + 1;
      }
    },
  };
}
