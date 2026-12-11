// Scurrius (docs/bosses/scurrius.md): phase one walks in on the player and swipes or stomps; at 80% he runs to a food
// pile and eats in rounds, attacking from it; off the pile at 30% he runs to the middle and stays. Stomps bring rubble down 9 ticks
// later, he calls six giant rats, and a hit of the player's kills a rat.

import { Collision, type ActorRef, type EncounterContext, type EncounterInstance, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  ATTACK_AFTER_HEAL, ATTACK_SPEED, BACK_TO_EATING, BOLT_TICKS, CENTRE, DEATH_TICKS, ENRAGED, ENRAGE_THRESHOLD, EATING, FEED_GAPS, FEED_HEALS,
  FEED_THRESHOLD, FIRST_ATTACK, FIRST_TURN, HEAL_WEIGHTS, IMPACT_HEIGHT, NPC, PHASE_ONE, PILES, PLAYER_START, PROJECTILE,
  RAT_AREA, RAT_MAX_HIT, RAT_PRAYED, RATS, REGEN, RISE_ACTION, RISE_GAPS, RUBBLE, RUBBLE_AREA, SAME_PILE, SEQ, SIZE, SOUND, AREA_SOUND, SPOT, STATS,
  STEP_OFF, STUCK_TICKS, SWIPES_BETWEEN, WALK_STALL_LIMIT, BASE, bossSpawn, lairOf, onFloor, ratSpawn, type Lair, type Pile,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const key = (q: Tile): string => `${q.x},${q.y}`;
const CARDINALS: readonly (readonly [number, number])[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];

export type Phase = 'one' | 'toPile' | 'feeding' | 'rising' | 'stepping' | 'between' | 'toCentre' | 'enraged' | 'dead';
type Action = 'melee' | 'magic' | 'ranged' | 'stomp' | 'summon';

interface Walk {
  readonly dest: Tile;
  readonly steps: number;
  readonly onArrive: (n: NpcState, c: EncounterContext) => void;
  stalls: number;
}

export interface ScurriusState {
  readonly lair: Lair;
  boss: NpcState | null;
  phase: Phase;
  nextAt: number;
  walk: Walk | null;
  spot: Pile | null;
  /** `rise`: the next turn at the pile is getting up. */
  feeding: { heals: number; of: number; rise: boolean } | null;
  readonly spawnTick: number;
  swingsLeft: number;
  stall: { at: Tile; since: number } | null;
  ratWaves: number;
  lastCallAt: number;
  /** Facing held by a pile, the middle or a walk; free = turned to the player. */
  locked: boolean;
  rubble: { tiles: Tile[]; lands: number }[];
  tasks: { tick: number; fn: (c: EncounterContext) => void }[];
  deathTick: number;
  /** Every action in order, for tests: [tick, action]. */
  log: [number, string][];
  ratCount: number;
}

export interface ScurriusInstance extends EncounterInstance { readonly state: ScurriusState }

export function createFight(ctx: EncounterContext): ScurriusInstance {
  const lair = lairOf(ctx.options);
  const stats = STATS[lair];
  const s: ScurriusState = {
    lair, boss: null, phase: 'one', nextAt: ctx.now + FIRST_ATTACK, walk: null, spot: null, feeding: null, swingsLeft: 0, stall: null,
    ratWaves: 0, lastCallAt: -Infinity, locked: true, rubble: [], tasks: [], deathTick: -1, log: [], ratCount: 0, spawnTick: ctx.now,
  };
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bossSpawn(lair));
  s.boss = boss;
  const bossRef = refOf(boss);
  ctx.setTarget(boss, PLAYER);
  // R: he appears facing south, then turns to the player.
  ctx.faceAngle(boss, 0, true);
  ctx.playSeq(bossRef, SEQ.spawn);

  const rnd = (c: EncounterContext, lo: number, hi: number): number => lo + Math.floor(c.world.rng.next() * (hi - lo + 1));
  const chance = (c: EncounterContext, [times, outOf]: readonly [number, number]): boolean => c.world.rng.next() * outOf < times;
  function weighted<T extends string | number>(c: EncounterContext, list: readonly (readonly [T, number])[], allowed: (v: T) => boolean = () => true): T {
    const pool = list.filter(([v]) => allowed(v));
    let roll = c.world.rng.next() * pool.reduce((a, [, w]) => a + w, 0);
    for (const [v, w] of pool) {
      roll -= w;
      if (roll < 0) return v;
    }
    return pool[pool.length - 1]![0];
  }
  const later = (c: EncounterContext, ticks: number, fn: (cc: EncounterContext) => void): void => void s.tasks.push({ tick: c.now + ticks, fn });
  const alive = (): boolean => s.boss !== null && !s.boss.dead && s.phase !== 'dead';
  const lock = (c: EncounterContext, n: NpcState, tile: Tile): void => {
    c.faceTile(n, tile);
    s.locked = true;
  };
  const unlock = (c: EncounterContext, n: NpcState): void => {
    if (!s.locked) return;
    c.face(n, PLAYER);
    s.locked = false;
  };
  const free = (c: EncounterContext, q: Tile, size: number): boolean => {
    for (let dx = 0; dx < size; dx++) for (let dy = 0; dy < size; dy++) if (c.world.collision.flags(q.x + dx, q.y + dy, q.plane) & Collision.BlockMovementFull) return false;
    return true;
  };
  const roomFor = (c: EncounterContext, q: Tile): boolean => onFloor(q) && onFloor({ x: q.x + SIZE.boss - 1, y: q.y + SIZE.boss - 1 }) && free(c, q, SIZE.boss);
  const living = (c: EncounterContext): NpcState[] => c.world.npcs.filter((n) => n.spawn.npcId === NPC.rat && !n.dead);
  const canSummon = (c: EncounterContext, a: Action): boolean =>
    a !== 'summon' || (s.ratWaves < RATS.waves && c.now - s.lastCallAt >= RATS.cooldown && living(c).length === 0);
  const log = (c: EncounterContext, what: string): void => void s.log.push([c.now, what]);

  // ---- phases ----

  const walkTo = (dest: Tile, steps: number, onArrive: Walk['onArrive']): void => void (s.walk = { dest, steps, onArrive, stalls: 0 });

  function goEat(n: NpcState, c: EncounterContext): void {
    s.phase = 'toPile';
    s.feeding = null;
    unlock(c, n);
    // The same pile again (O: 1 round of 3) or one of the other two.
    const spot = s.spot && chance(c, SAME_PILE) ? s.spot : PILES.filter((p) => p !== s.spot)[rnd(c, 0, PILES.length - (s.spot ? 2 : 1))]!;
    walkTo(spot.stand, 2, (arrived, cc) => {
      if (s.phase !== 'toPile') return;
      s.phase = 'feeding';
      s.spot = spot;
      s.feeding = { heals: 0, of: weighted(cc, FEED_HEALS), rise: false };
      s.nextAt = cc.now + FIRST_TURN;
      lock(cc, arrived, spot.face);
    });
  }

  function enrage(n: NpcState, c: EncounterContext): void {
    s.phase = 'toCentre';
    s.feeding = null;
    unlock(c, n);
    walkTo(CENTRE, 2, (arrived, cc) => {
      if (s.phase !== 'toCentre') return;
      s.phase = 'enraged';
      s.nextAt = cc.now + FIRST_TURN;
      s.locked = true;
      cc.face(arrived, null);
    });
  }

  /** He gets up from the pile; a tick later (5 after a stomp or call) he walks two tiles off it, any way but towards it. */
  function finishFeeding(acted: boolean, c: EncounterContext): void {
    s.feeding = null;
    s.phase = 'rising';
    s.swingsLeft = weighted(c, SWIPES_BETWEEN);
    s.stall = null;
    later(c, acted ? STEP_OFF.afterAction : STEP_OFF.ticks, (cc) => {
      if (s.phase !== 'rising' || !alive()) return;
      const n = s.boss!;
      const pile = s.spot!.pile;
      const ways = CARDINALS.filter(([dx, dy]) => dx !== pile[0] || dy !== pile[1])
        .map(([dx, dy]): Tile => ({ x: n.tile.x + dx * STEP_OFF.tiles, y: n.tile.y + dy * STEP_OFF.tiles, plane: n.tile.plane }))
        .filter((q) => roomFor(cc, q));
      unlock(cc, n);
      if (ways.length === 0) {
        s.phase = 'between';
        return;
      }
      s.phase = 'stepping';
      walkTo(ways[rnd(cc, 0, ways.length - 1)]!, 1, (arrived, c3) => {
        if (s.phase !== 'stepping') return;
        unlock(c3, arrived);
        s.phase = 'between';
        s.nextAt = Math.max(s.nextAt, c3.now + 1);
      });
    });
  }

  /**
   * Called every tick before the npcs: the phase his hitpoints call for. 30% is read off the pile only: on his way to a
   * pile or at it he eats on, and a heal that leaves him at 30% or less ends the visit (R t468-483, t1117-1131).
   */
  function advancePhase(c: EncounterContext): void {
    if (!alive()) return;
    const n = s.boss!;
    const ratio = n.hp / n.maxHp;
    if (ratio <= ENRAGE_THRESHOLD) {
      if (s.phase === 'one' || s.phase === 'between') enrage(n, c);
    } else if (s.phase === 'enraged') goEat(n, c); // W: healed above 30%, he goes back to eating
    else if (s.phase === 'one' && ratio <= FEED_THRESHOLD) goEat(n, c);
  }

  // ---- movement ----

  /** A scripted walk or run (two tiles a tick to a pile or the middle), through the player and his rats. */
  function advanceWalk(n: NpcState, c: EncounterContext): void {
    const w = s.walk!;
    const path: Tile[] = [];
    let at = n.tile;
    for (let i = 0; i < w.steps && !same(at, w.dest); i++) {
      const dx = Math.sign(w.dest.x - at.x), dy = Math.sign(w.dest.y - at.y);
      const area = { x: at.x, y: at.y, plane: at.plane, size: SIZE.boss };
      const step = [[dx, dy], [dx, 0], [0, dy]].filter(([a, b]) => a !== 0 || b !== 0).find(([a, b]) => c.world.collision.canStep(area, a!, b!));
      if (!step) break;
      at = { x: at.x + step[0]!, y: at.y + step[1]!, plane: at.plane };
      path.push(at);
    }
    if (path.length === 0) {
      w.stalls++;
    } else {
      // R: on his way he faces where he goes; held until he arrives.
      lock(c, n, { x: w.dest.x + 1, y: w.dest.y + 1, plane: w.dest.plane });
      if (path.length > 1) c.playSeq(refOf(n), SEQ.run);
      for (const q of path) c.moveNpc(n, q, path.length > 1 ? 'run' : 'walk');
    }
    if (same(at, w.dest) || w.stalls > WALK_STALL_LIMIT) {
      s.walk = null;
      w.onArrive(n, c);
    }
  }

  // ---- attacks ----

  const hit = (c: EncounterContext, spec: { style: 'melee' | 'ranged' | 'magic'; max: number; delay: number; label: string }): void => {
    c.queueHit({
      source: bossRef, target: PLAYER, style: spec.style, ...(spec.style === 'melee' ? { meleeType: 'slash' as const } : {}), maxHit: spec.max,
      prayerTick: c.now + spec.delay, applyTick: c.now + spec.delay, accuracy: 'roll', blockedByPrayer: true, capped: true, label: spec.label,
    });
  };

  function swipe(c: EncounterContext): void {
    c.playSeq(bossRef, SEQ.melee);
    hit(c, { style: 'melee', max: stats.maxHit.melee, delay: 0, label: LABEL.melee });
  }

  /** A bolt of electricity or a fur ball, judged against the prayer as it lands. */
  function cast(c: EncounterContext, n: NpcState, kind: 'magic' | 'ranged', feeding: boolean): void {
    const magic = kind === 'magic';
    c.playSeq(bossRef, magic ? (feeding ? SEQ.feedingMagic : SEQ.magic) : feeding ? SEQ.feedingRanged : SEQ.ranged);
    hit(c, { style: kind, max: stats.maxHit[kind], delay: BOLT_TICKS, label: magic ? LABEL.magic : LABEL.ranged });
    // R: the shot leaves from one tile in from his south-west corner.
    c.projectile({
      spotAnimId: magic ? SPOT.magicProjectile : SPOT.rangedProjectile, source: bossRef, sourceTile: { x: n.tile.x + 1, y: n.tile.y, plane: n.tile.plane },
      target: PLAYER, startCycle: PROJECTILE.start, endCycle: PROJECTILE.end, startHeight: PROJECTILE.startHeight, endHeight: PROJECTILE.endHeight,
      slope: PROJECTILE.slope, progress: PROJECTILE.progress,
    });
    c.sound(magic ? SOUND.magicCast : SOUND.rangedCast);
    if (magic) c.spotAnim(bossRef, feeding ? SPOT.feedingMagicCast : SPOT.magicCast, 0);
  }

  /** Rubble from twelve draws: one under the player, the rest on open floor tiles; a draw on a taken tile is lost. */
  function stomp(c: EncounterContext, n: NpcState, feeding: boolean): void {
    const p = c.world.player.tile;
    // O: in the middle a stomp turns him to the player's tile and he keeps that facing until the next.
    if (s.phase === 'enraged') lock(c, n, p);
    const tiles: Tile[] = [{ ...p }];
    const taken = new Set([key(p)]);
    for (let draw = 1; draw < RUBBLE.tiles; draw++) {
      // A blocked tile is drawn again (UNVERIFIED: inferred from the counts); a taken one is not.
      for (let attempt = 0; attempt < 20; attempt++) {
        const q: Tile = { x: BASE.x + rnd(c, RUBBLE_AREA.x0, RUBBLE_AREA.x1), y: BASE.y + rnd(c, RUBBLE_AREA.y0, RUBBLE_AREA.y1), plane: p.plane };
        if (!free(c, q, 1)) continue;
        if (!taken.has(key(q))) {
          taken.add(key(q));
          tiles.push(q);
        }
        break;
      }
    }
    c.playSeq(bossRef, feeding ? SEQ.feedingStomp : SEQ.stomp);
    for (const q of tiles) {
      c.mapAnim(q, SPOT.debris, 0, RUBBLE.delayCycles);
      c.soundAt(q, AREA_SOUND.brick[0], AREA_SOUND.brick[1], AREA_SOUND.brick[2]);
    }
    c.soundAt(CENTRE, AREA_SOUND.stomp1[0], AREA_SOUND.stomp1[1]);
    c.soundAt(CENTRE, AREA_SOUND.stomp2[0], AREA_SOUND.stomp2[1]);
    const lands = c.now + RUBBLE.lands;
    s.rubble.push({ tiles, lands });
    // R2 (t172 -> 181: 14): the landing reads where you stood at the end of the tick before.
    later(c, RUBBLE.lands, (cc) => {
      const me = cc.world.player;
      if (me.dead || !tiles.some((q) => same(q, me.tile))) return;
      cc.queueHit({
        source: bossRef, target: PLAYER, style: 'typeless', minHit: stats.rubble[0], maxHit: stats.rubble[1], prayerTick: cc.now, applyTick: cc.now,
        accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.bricks,
      });
    });
  }

  function summon(c: EncounterContext, feeding: boolean): void {
    s.ratWaves++;
    s.lastCallAt = c.now;
    c.playSeq(bossRef, feeding ? SEQ.feedingSummon : SEQ.enragedSummon);
    c.soundAt(CENTRE, AREA_SOUND.call[0], AREA_SOUND.call[1], AREA_SOUND.call[2]);
    later(c, RATS.spawnAfter, (cc) => {
      if (alive()) spawnWave(cc);
    });
  }

  /** Six rats, each on open tiles of its own with room for its 2x2 body, none round the middle. */
  function spawnWave(c: EncounterContext): void {
    const taken = new Set<string>();
    const h = RAT_AREA.hole;
    for (let r = 0; r < RATS.perWave; r++) {
      for (let attempt = 0; attempt < 40; attempt++) {
        const lx = rnd(c, RAT_AREA.x0, RAT_AREA.x1), ly = rnd(c, RAT_AREA.y0, RAT_AREA.y1);
        if (lx >= h.x0 && lx <= h.x1 && ly >= h.y0 && ly <= h.y1) continue;
        const q: Tile = { x: BASE.x + lx, y: BASE.y + ly, plane: 0 };
        const body = [0, 1, 2, 3].map((i) => `${q.x + (i % 2)},${q.y + Math.floor(i / 2)}`);
        if (body.some((k) => taken.has(k)) || !free(c, q, SIZE.rat)) continue;
        body.forEach((k) => taken.add(k));
        const rat = c.spawnNpc(ratSpawn(q));
        rat.data.next = c.now + RATS.firstBite;
        c.setTarget(rat, PLAYER);
        s.ratCount++;
        break;
      }
    }
  }

  // ---- his turn ----

  const act = (c: EncounterContext, n: NpcState, action: Action, feeding: boolean): void => {
    log(c, action);
    if (action === 'melee') swipe(c);
    else if (action === 'stomp') stomp(c, n, feeding);
    else if (action === 'summon') summon(c, feeding);
    else cast(c, n, action, feeding);
  };

  /** A turn at the pile: a heal and its attack (mostly a tick later), or getting up once the heals are done. */
  function feedingTurn(c: EncounterContext, n: NpcState): void {
    const f = s.feeding!;
    if (f.rise) {
      const a = weighted(c, RISE_ACTION, (v) => v !== 'summon' || canSummon(c, 'summon'));
      log(c, 'rise');
      finishFeeding(a !== 'none', c);
      s.nextAt = c.now + (a === 'none' ? 0 : ATTACK_SPEED);
      if (a !== 'none') act(c, n, a, true);
      return;
    }
    f.heals++;
    c.heal(n, weighted(c, HEAL_WEIGHTS), true);
    log(c, 'heal');
    const action = weighted(c, EATING, (a) => canSummon(c, a as Action)) as Action;
    const heavy = action === 'stomp' || action === 'summon';
    f.rise = f.heals >= f.of || n.hp / n.maxHp <= ENRAGE_THRESHOLD;
    s.nextAt = c.now + weighted(c, (f.rise ? RISE_GAPS : FEED_GAPS)[heavy ? 'heavy' : 'shot']);
    const delay = weighted(c, ATTACK_AFTER_HEAL);
    if (delay === 0) act(c, n, action, true);
    else later(c, delay, (cc) => {
      if (s.phase === 'feeding' && alive()) act(cc, s.boss!, action, true);
    });
  }

  function turn(n: NpcState, c: EncounterContext): void {
    const p = c.world.player;
    const me = { x: n.tile.x, y: n.tile.y, plane: n.tile.plane, size: SIZE.boss };
    const reach = !p.dead && c.world.inMeleeRange(me, { ...p.tile, size: 1 });
    if (s.phase === 'between') {
      if (reach) s.stall = null;
      else if (!s.stall || !same(s.stall.at, n.tile)) s.stall = { at: { ...n.tile }, since: c.now };
    }
    if (c.now < s.nextAt || p.dead) return;
    if (s.phase === 'feeding') {
      feedingTurn(c, n);
      return;
    }
    let action: Action | null = null;
    if (s.phase === 'one') action = reach ? (weighted(c, PHASE_ONE) as Action) : 'stomp';
    else if (s.phase === 'between') action = reach ? 'melee' : s.stall && c.now - s.stall.since >= STUCK_TICKS ? 'stomp' : null;
    else if (s.phase === 'enraged') action = weighted(c, ENRAGED, (a) => canSummon(c, a as Action)) as Action;
    if (action === null) return;
    act(c, n, action, false);
    s.nextAt = c.now + ATTACK_SPEED;
    if (s.phase === 'between' && --s.swingsLeft <= 0) {
      later(c, BACK_TO_EATING, (cc) => {
        if (s.phase === 'between' && alive()) goEat(s.boss!, cc);
      });
    }
  }

  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (s.deathTick >= 0 && c.now === s.deathTick + DEATH_TICKS) c.despawnNpc(n);
        return;
      }
      if (s.walk) {
        advanceWalk(n, c);
        return;
      }
      if (s.phase === 'one' || s.phase === 'between') {
        if (c.now > s.nextAt - FIRST_ATTACK + 1) unlock(c, n);
        const p = c.world.player;
        const me = { x: n.tile.x, y: n.tile.y, plane: n.tile.plane, size: SIZE.boss };
        if (!p.dead && !c.world.inMeleeRange(me, { ...p.tile, size: 1 })) c.stepToward(n, p.tile);
      }
      turn(n, c);
    },
    onDeath(n, c) {
      s.phase = 'dead';
      s.deathTick = c.now;
      s.tasks = [];
      s.rubble = [];
      s.walk = null;
      c.playSeq(refOf(n), SEQ.death);
    },
  };

  const ratController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        const d = n.data.deathTick as number | undefined;
        if (d !== undefined && c.now === d + RATS.deathTicks) c.despawnNpc(n);
        return;
      }
      const p = c.world.player;
      if (p.dead) return;
      const me = { x: n.tile.x, y: n.tile.y, plane: n.tile.plane, size: SIZE.rat };
      if (!c.world.inMeleeRange(me, { ...p.tile, size: 1 })) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < (n.data.next as number)) return;
      c.playSeq(refOf(n), SEQ.ratBite);
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: RAT_MAX_HIT, prayed: RAT_PRAYED, prayerTick: c.now, applyTick: c.now,
        accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.rat,
      });
      n.data.next = c.now + STATS.Solo.combat.attackSpeed;
    },
    // W: any hit of the player's kills a giant rat. A miss does not; a hit that rolls 0 reads as a miss here (UNVERIFIED).
    modifyIncoming: (n, h) => (h.source.kind === 'player' && h.damage > 0 ? n.hp : h.damage),
    onDeath(n, c) {
      n.data.deathTick = c.now;
      c.playSeq(refOf(n), SEQ.ratDeath);
    },
  };

  const practiceHp = (c: EncounterContext, ratio: number): void => {
    if (s.boss && !s.boss.dead) c.setNpcHp(s.boss, Math.floor(s.boss.maxHp * ratio));
  };

  return {
    state: s,
    onTickStart(c) {
      for (const t of s.tasks.filter((x) => x.tick <= c.now)) t.fn(c);
      s.tasks = s.tasks.filter((x) => x.tick > c.now);
      s.rubble = s.rubble.filter((r) => r.lands > c.now);
      const b = s.boss;
      if (b && alive() && c.now > s.spawnTick && (c.now - s.spawnTick) % REGEN.every === REGEN.phase && b.hp < b.maxHp) c.heal(b, 1, false);
      advancePhase(c);
    },
    controller: (n) => (n.index === boss.index ? bossController : n.spawn.npcId === NPC.rat ? ratController : undefined),
    onPlayerHit(damage, label, c) {
      // R: a hit that lands shows the impact on you; magic that does not (blocked or missed) splashes.
      if (label === LABEL.magic) {
        c.spotAnim(PLAYER, damage > 0 ? SPOT.magicImpact : SPOT.splash, IMPACT_HEIGHT);
        c.sound(damage > 0 ? SOUND.magicImpact : SOUND.splash);
      } else if (label === LABEL.ranged) {
        c.spotAnim(PLAYER, SPOT.rangedImpact, IMPACT_HEIGHT);
        c.sound(SOUND.rangedImpact);
      }
    },
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now >= s.deathTick + DEATH_TICKS ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      else if (id === 'eating') practiceHp(c, FEED_THRESHOLD - 0.01);
      else if (id === 'enraged') practiceHp(c, ENRAGE_THRESHOLD - 0.01);
      else if (id === 'rats' && alive()) summon(c, s.phase === 'feeding');
      else if (id === 'bricks' && alive()) stomp(c, s.boss!, s.phase === 'feeding');
    },
  };
}

/** Damage-taken table labels. */
export const LABEL = { melee: 'Scurrius tail swipe', magic: 'Scurrius bolt of electricity', ranged: 'Scurrius flying fur', bricks: 'Falling bricks', rat: 'Giant rat' } as const;
