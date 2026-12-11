// The running Hueycoatl fight (docs/bosses/hueycoatl.md): five body segments below the summit, then the head, then
// the shielded head while the tail slams from one hole and the other, then the head again with the broken tail
// still slamming. The head rains feathers to pray against and calls glowing symbols that strike 4 ticks later
// through every phase.

import { Collision } from '../../shared';
import type { ActorRef, AttackBonuses, CombatStyle, EncounterContext, EncounterInstance, NpcController, NpcState, Tile } from '../../shared';
import {
  AREA_SOUND, BARRIER_TILE, BODIES, BROKEN_TAIL_FORM, CAVE_AFTER, FIRST_LIGHTNING, FIRST_RAIN, HEAD_CENTRE, HEAD_FORM, HURT_SOUND, IMPACT_OFFSET,
  KNOCKOUT_TICKS, LIGHTNING, LIGHTNING_EVERY, LIGHTNING_SOUND_TILE, LOC, LOC_SHAPE, MESSAGES, PATH_OPEN, PLAYER_START, RAIN, RAIN_EVERY,
  RAIN_SOUND, REGION, RUBBLE_FORM, RUMBLE_TILE, SEQ, SHIELD_AT, SHIELD_UP, SLAM, SLAM_ORIGIN, SOUND, SOUND_RANGE, SPOT, SYMBOLS_EXTRA,
  SYMBOLS_FIXED, TAIL_BROKEN, TAIL_CAP, TAIL_FACE, TAIL_FINAL, TAIL_SHIELDED, TAIL_TILE, bodySpawn, headSpawn, manhattan, sameTile, tailSpawn,
  waveSpot, waveTick, type BodySegment, type Side,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
/** A projectile that starts on a tile, not an actor. */
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (t: Tile): number => t.x * 4096 + t.y;
const other = (s: Side): Side => (s === 'west' ? 'east' : 'west');
const centre = (n: NpcState): Tile => {
  const h = Math.floor(n.spawn.size / 2);
  return { x: n.tile.x + h, y: n.tile.y + h, plane: n.tile.plane };
};
/** W: the tail's cap is 9 when crush is the player's highest attack bonus (ties UNVERIFIED, counted as highest). */
const crushHighest = (b: AttackBonuses): boolean => b.crush >= Math.max(b.stab, b.slash, b.magic, b.ranged);

export type Phase = 'body' | 'summit' | 'shielded' | 'final' | 'dead';
export type RainStyle = 'melee' | 'ranged' | 'magic';

/** Damage table labels (achievements read them). */
export const LABEL = {
  rain: { melee: 'Hueycoatl rain fire (melee)', ranged: 'Hueycoatl rain fire (ranged)', magic: 'Hueycoatl rain fire (magic)' },
  lightning: 'Hueycoatl lightning',
  slam: 'Hueycoatl tail shockwave',
} as const;

const RAIN_SPOTS: Record<RainStyle, { cast: number; shot: number; impact: number }> = {
  melee: { cast: SPOT.meleeCast, shot: SPOT.meleeShot, impact: SPOT.meleeImpact },
  ranged: { cast: SPOT.rangedCast, shot: SPOT.rangedShot, impact: SPOT.rangedImpact },
  magic: { cast: SPOT.magicCast, shot: SPOT.magicShot, impact: SPOT.magicImpact },
};
const RAIN_SEQ: Record<RainStyle, { open: number; shielded: number }> = {
  melee: { open: SEQ.attackMelee, shielded: SEQ.shieldMelee },
  ranged: { open: SEQ.attackRanged, shielded: SEQ.shieldRanged },
  magic: { open: SEQ.attackMagic, shielded: SEQ.shieldMagic },
};
const STYLES: readonly RainStyle[] = ['melee', 'ranged', 'magic'];

/** One tail slam: its wave tiles (key -> Manhattan distance from the origin) and whether it already hit. */
export interface Slam {
  readonly at: number;
  readonly side: Side;
  readonly tiles: ReadonlyMap<number, number>;
  hit: boolean;
}

/** Everything the tests and the add-on read. */
export interface HueycoatlState {
  phase: Phase;
  head: NpcState;
  bodies: { segment: BodySegment; npc: NpcState; alive: boolean }[];
  tail: NpcState | null;
  tailSide: Side;
  /** The tail is in its hole between its disappear seq and its next jump: no Attack op, later hits do nothing. */
  tailHidden: boolean;
  nextRain: number;
  nextLightning: number;
  /** The last symbol cast (the timer the tail's break reads). */
  lastLightning: number;
  /** Rains on the summit before the shield (their gaps run 22, then 18, 18, 24 over and over). */
  summitRains: number;
  /** Final phase: the rain has met a tail jump and fires every 12 from then on. */
  rainLocked: boolean;
  /** Final phase: the tick of the tail's next jump, -1 when none is due. */
  nextJump: number;
  /** The symbols on the floor and the tick they strike. */
  symbols: { readonly tiles: readonly Tile[]; readonly strikeAt: number } | null;
  slams: Slam[];
  /** Feathers in flight: their style and the tick they land. */
  rain: { readonly style: RainStyle; readonly land: number }[];
  deathTick: number;
  log: { tick: number; what: string }[];
}

export type HueycoatlInstance = EncounterInstance & { readonly state: HueycoatlState };

export function createFight(ctx: EncounterContext): HueycoatlInstance {
  const tasks: { tick: number; run: (c: EncounterContext) => void }[] = [];
  /** Run fn `ticks` from now; 0 runs it at once (an entry for now would never run, it is past this tick's sweep). */
  const later = (c: EncounterContext, ticks: number, run: (c: EncounterContext) => void): void => {
    if (ticks <= 0) run(c);
    else tasks.push({ tick: c.now + ticks, run });
  };
  const note = (c: EncounterContext, what: string): void => void s.log.push({ tick: c.now, what });
  const roll = (c: EncounterContext, lo: number, hi: number): number => lo + c.world.rng.int(hi - lo);
  const free = (c: EncounterContext, t: Tile): boolean => (c.world.collision.flags(t.x, t.y, t.plane) & Collision.BlockMovementFull) === 0;
  let mapLocs: Set<number> | null = null;
  /** A loc of the symbol's shape sits there (a map loc, or a coil / the barrier re-added): a symbol would replace it. */
  const mapLocAt = (c: EncounterContext, t: Tile): boolean => {
    mapLocs ??= new Set([
      ...(c.assets.mapSquare(REGION)?.locs ?? []).filter((l) => l.plane === 0 && l.shape === LOC_SHAPE).map((l) => key(l)),
      ...BODIES.map((b) => key(b.loc)), key(BARRIER_TILE),
    ]);
    return mapLocs.has(key(t));
  };
  /** One hurt sound per npc per tick, however many hits land (S). */
  const hurtAt = new Map<number, number>();
  const hurt = (c: EncounterContext, n: NpcState, head: boolean): void => {
    if (hurtAt.get(n.index) === c.now) return;
    hurtAt.set(n.index, c.now);
    if (head) c.soundAt(HEAD_CENTRE, HURT_SOUND.head, HURT_SOUND.headRange);
    else c.soundAt(centre(n), HURT_SOUND.part, HURT_SOUND.partRange);
  };

  ctx.placePlayer(PLAYER_START);
  // The coils and the barrier are map locs; re-adding them lets the fight animate them (locAnim plays on added locs).
  for (const b of BODIES) ctx.addLoc({ id: b.diagonal ? LOC.coilDiagonal : LOC.coil, tile: b.loc, shape: LOC_SHAPE, rotation: b.rotation });
  ctx.addLoc({ id: LOC.barrier, tile: BARRIER_TILE, shape: LOC_SHAPE, rotation: 0 });

  const s: HueycoatlState = {
    phase: 'body',
    head: ctx.spawnNpc(headSpawn()),
    bodies: BODIES.map((segment) => ({ segment, npc: ctx.spawnNpc(bodySpawn(segment.npc)), alive: true })),
    tail: null, tailSide: 'east', tailHidden: false,
    nextRain: ctx.now + FIRST_RAIN, nextLightning: ctx.now + FIRST_LIGHTNING, lastLightning: -1,
    summitRains: 0, rainLocked: false, nextJump: -1,
    symbols: null, slams: [], rain: [], deathTick: -1, log: [],
  };
  /** Bumped when the tail's cycle changes (it breaks, the head falls), so the old cycle's tasks drop out. */
  let tailGen = 0;
  /** The tick the tail went into its hole: hits landing that tick still count (S, G), later ones do not. */
  let hiddenAt = -1;

  const summit = (): boolean => s.phase !== 'body';

  // ---- rain fire ----

  const rain = (c: EncounterContext, forced?: RainStyle): void => {
    const style = forced ?? STYLES[c.world.rng.int(STYLES.length - 1)]!;
    const spots = RAIN_SPOTS[style];
    c.playSeq(refOf(s.head), s.phase === 'shielded' ? RAIN_SEQ[style].shielded : RAIN_SEQ[style].open);
    c.spotAnim(refOf(s.head), spots.cast, 0);
    if (s.phase === 'summit') s.summitRains++;
    note(c, `rain ${style}`);
    const flight = s.phase === 'body' ? RAIN.flight.body : RAIN.flight.summit;
    const body = s.phase === 'body';
    later(c, RAIN.launchAfter, (c2) => {
      if (s.phase === 'dead') return;
      const p = c2.world.player.tile;
      const [dx, dy] = body ? RAIN.bodyOffset : RAIN.summitOffsets[c2.world.rng.int(RAIN.summitOffsets.length - 1)]!;
      c2.projectile({
        spotAnimId: spots.shot, source: NO_ACTOR, sourceTile: { x: p.x + dx, y: p.y + dy, plane: p.plane }, target: PLAYER,
        startCycle: 0, endCycle: flight, startHeight: RAIN.startHeight, endHeight: RAIN.endHeight, slope: RAIN.slope, progress: RAIN.progress,
      });
      c2.sound(RAIN_SOUND.launch[style]);
      const land = c2.now + flight / 30;
      s.rain.push({ style, land });
      c2.queueHit({
        source: refOf(s.head), target: PLAYER, style: style as CombatStyle, maxHit: RAIN.maxHit, prayed: RAIN.prayed,
        prayerTick: land, applyTick: land, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.rain[style],
        // S: the splash goes on the player on the landing tick, prayed or not; its synth only with damage.
        onRoll: (r) => {
          c2.spotAnim(PLAYER, spots.impact, 0);
          if (r.damage > 0) c2.sound(RAIN_SOUND.land[style]);
        },
      });
      note(c2, `launch ${style}`);
    });
  };

  /** Ticks to the next rain after one fired now. */
  const rainGap = (c: EncounterContext): number => {
    switch (s.phase) {
      case 'summit':
        return s.summitRains <= 1 ? RAIN_EVERY.summitFirst : RAIN_EVERY.summitCycle[(s.summitRains - 2) % RAIN_EVERY.summitCycle.length]!;
      case 'final': {
        if (s.rainLocked) return RAIN_EVERY.finalLocked;
        // A rain due one tick before a tail jump waits for it and keeps 12 from then on.
        if (s.nextJump === c.now + RAIN_EVERY.final + 1) {
          s.rainLocked = true;
          return RAIN_EVERY.final + 1;
        }
        return RAIN_EVERY.final;
      }
      case 'shielded': return RAIN_EVERY.shielded;
      default: return RAIN_EVERY.body;
    }
  };

  // ---- glowing symbols ----

  const lightning = (c: EncounterContext): void => {
    const area = summit() ? 'summit' : 'body';
    const chosen = new Map<number, Tile>();
    const add = (t: Tile): void => {
      if (!chosen.has(key(t)) && free(c, t) && !mapLocAt(c, t)) chosen.set(key(t), t);
    };
    for (const t of SYMBOLS_FIXED[area]) add(t);
    add(c.world.player.tile);
    const extra = SYMBOLS_EXTRA[area];
    const pool: Tile[] = [];
    for (let x = extra.box.x0; x <= extra.box.x1; x++) {
      for (let y = extra.box.y0; y <= extra.box.y1; y++) {
        const t = { x, y, plane: 0 };
        if (!chosen.has(key(t)) && free(c, t) && !mapLocAt(c, t)) pool.push(t);
      }
    }
    for (let n = roll(c, extra.min, extra.max); n > 0 && pool.length > 0; n--) add(pool.splice(c.world.rng.int(pool.length - 1), 1)[0]!);
    const tiles = [...chosen.values()];
    for (const t of tiles) {
      c.addLoc({ id: LOC.symbol, tile: t, shape: LOC_SHAPE, rotation: c.world.rng.int(3) });
      c.mapAnim(t, SPOT.lightning, 0, LIGHTNING.delayCycles);
    }
    const soundTile = LIGHTNING_SOUND_TILE[area];
    for (const [id, delay] of AREA_SOUND.lightningCast) c.soundAt(soundTile, id, SOUND_RANGE, delay);
    s.symbols = { tiles, strikeAt: c.now + LIGHTNING.strikeAfter };
    s.lastLightning = c.now;
    note(c, 'lightning');
    // Final phase: the broken tail comes up 13 ticks after each cast.
    if (s.phase === 'final' && s.tail) {
      const gen = tailGen;
      s.nextJump = c.now + TAIL_FINAL.jumpAfterSymbols;
      later(c, TAIL_FINAL.jumpAfterSymbols, (c2) => gen === tailGen && finalCycle(c2, other(s.tailSide)));
    }
  };

  /** The strike reads the tile the player ended last tick on (onTickStart runs before anyone moves). */
  const strike = (c: EncounterContext): void => {
    const sym = s.symbols!;
    s.symbols = null;
    for (const t of sym.tiles) c.removeLoc(t, LOC_SHAPE);
    c.soundAt(LIGHTNING_SOUND_TILE[summit() ? 'summit' : 'body'], AREA_SOUND.lightningStrike, SOUND_RANGE);
    if (!sym.tiles.some((t) => sameTile(t, c.world.player.tile))) return;
    c.queueHit({
      source: refOf(s.head), target: PLAYER, style: 'typeless', minHit: LIGHTNING.minHit, maxHit: LIGHTNING.maxHit,
      prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.lightning,
    });
    note(c, 'struck');
  };

  // ---- the tail ----

  const slam = (c: EncounterContext, side: Side): void => {
    const origin = SLAM_ORIGIN[side];
    const tiles = new Map<number, number>();
    for (let x = SLAM.box.x0; x <= SLAM.box.x1; x++) {
      for (let y = SLAM.box.y0; y <= SLAM.box.y1; y++) {
        const t = { x, y, plane: 0 };
        const d = manhattan(origin, t);
        if (d > SLAM.reach || !free(c, t)) continue;
        tiles.set(key(t), d);
        c.mapAnim(t, waveSpot(side, t), 0, SLAM.firstCycles + SLAM.cyclesPerTile * d);
      }
    }
    c.soundAt(TAIL_TILE[side], AREA_SOUND.slam, SOUND_RANGE);
    for (let d = SLAM.rumbleFirst; d <= SLAM.rumbleLast; d += SLAM.cyclesPerTile) c.soundAt(RUMBLE_TILE, AREA_SOUND.rumble, SOUND_RANGE, d);
    s.slams.push({ at: c.now, side, tiles, hit: false });
    note(c, `slam ${side}`);
  };

  /** Each wave reaches a tile 1 + floor(d / 2) ticks on and hits a player who ended last tick there. */
  const waves = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    for (const w of s.slams) {
      const d = w.tiles.get(key(p));
      if (w.hit || d === undefined || waveTick(d) !== c.now - w.at) continue;
      w.hit = true;
      c.mapAnim(p, waveSpot(w.side, p) + IMPACT_OFFSET, 0);
      const tail = s.tail;
      c.queueHit({
        source: tail ? refOf(tail) : refOf(s.head), target: PLAYER, style: 'typeless', minHit: SLAM.minHit, maxHit: SLAM.maxHit,
        prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.slam,
      });
      note(c, 'shockwave hit');
    }
    s.slams = s.slams.filter((w) => c.now - w.at < waveTick(SLAM.reach));
  };

  /** The tail comes up in a hole: teleport, appear seq, face across the summit, Attack op on (S enabled_ops). */
  const jump = (c: EncounterContext, side: Side): void => {
    const tail = s.tail!;
    c.moveNpc(tail, TAIL_TILE[side], 'teleport');
    c.playSeq(refOf(tail), SEQ.tailAppear);
    c.faceTile(tail, TAIL_FACE[side], true);
    if (s.phase === 'shielded') c.setNpcAttackable(tail, true);
    s.tailSide = side;
    s.tailHidden = false;
    note(c, `jump ${side}`);
  };

  /** Down into its hole: the Attack op goes (S enabled_ops 0 with the seq), ending the player's attack on it. */
  const disappear = (c: EncounterContext): void => {
    if (s.tail) {
      c.playSeq(refOf(s.tail), SEQ.tailDisappear);
      c.setNpcAttackable(s.tail, false);
    }
    s.tailHidden = true;
    hiddenAt = c.now;
    note(c, 'disappear');
  };

  /** Shielded cycle: jump, slam 2 ticks on, disappear after `up`, jump to the other hole 2 ticks after that. */
  const shieldedCycle = (c: EncounterContext, side: Side, up: number): void => {
    const gen = tailGen;
    jump(c, side);
    later(c, TAIL_SHIELDED.slamAfterJump, (c2) => gen === tailGen && slam(c2, side));
    later(c, up, (c2) => {
      if (gen !== tailGen) return;
      disappear(c2);
      later(c2, TAIL_SHIELDED.hidden, (c3) => gen === tailGen && shieldedCycle(c3, other(side), TAIL_SHIELDED.up));
    });
  };

  /** Broken cycle (one per symbol cast): up for 6 ticks with one slam. */
  const finalCycle = (c: EncounterContext, side: Side): void => {
    const gen = tailGen;
    s.nextJump = -1;
    jump(c, side);
    later(c, TAIL_FINAL.slamAfterJump, (c2) => gen === tailGen && slam(c2, side));
    later(c, TAIL_FINAL.up, (c2) => gen === tailGen && disappear(c2));
  };

  // ---- phase changes ----

  const killSegment = (c: EncounterContext, b: HueycoatlState['bodies'][number]): void => {
    b.alive = false;
    c.transformNpc(b.npc, RUBBLE_FORM);
    const seg = b.segment;
    c.locAnim(seg.loc, seg.diagonal ? SEQ.bodyDeathDiagonal : SEQ.bodyDeath);
    later(c, CAVE_AFTER, (c2) => c2.addLoc({ id: seg.diagonal ? LOC.caveDiagonal : LOC.cave, tile: seg.loc, shape: LOC_SHAPE, rotation: seg.rotation }));
    note(c, 'segment');
    if (s.bodies.some((x) => x.alive)) {
      c.locAnim(BARRIER_TILE, SEQ.barrierHurt);
      c.sound(SOUND.bodyDeath);
      return;
    }
    // The last one: the barrier pulls back and the summit opens.
    s.phase = 'summit';
    c.locAnim(BARRIER_TILE, SEQ.barrierOpen);
    c.sound(SOUND.pathOpen);
    c.message(MESSAGES.pathOpen);
    later(c, PATH_OPEN.barrier, (c2) => c2.addLoc({ id: LOC.barrierOpen, tile: BARRIER_TILE, shape: LOC_SHAPE, rotation: 0 }));
    s.nextLightning = c.now + PATH_OPEN.lightning;
    s.nextRain = c.now + PATH_OPEN.rain;
    note(c, 'summit');
  };

  const shieldUp = (c: EncounterContext): void => {
    s.phase = 'shielded';
    c.transformNpc(s.head, HEAD_FORM.shielded);
    c.playSeq(refOf(s.head), SEQ.shieldUp);
    c.message(MESSAGES.shieldUp);
    c.sound(SOUND.shieldUp);
    s.tail = c.spawnNpc(tailSpawn('east'));
    s.tailSide = 'east';
    c.faceTile(s.tail, TAIL_FACE.east, true);
    tailGen++;
    const gen = tailGen;
    later(c, TAIL_SHIELDED.firstJump, (c2) => gen === tailGen && shieldedCycle(c2, 'west', TAIL_SHIELDED.firstUp));
    const due = s.nextRain - c.now;
    s.nextRain = c.now + (due > SHIELD_UP.rain && due <= SHIELD_UP.rainKeepUpTo ? due : SHIELD_UP.rain);
    s.nextLightning = c.now + SHIELD_UP.lightning;
    note(c, 'shield');
  };

  const tailBreaks = (c: EncounterContext): void => {
    s.phase = 'final';
    tailGen++;
    const gen = tailGen;
    const tail = s.tail!;
    // The same npc changes form (S t917); it keeps 1 hp so it stays a live npc that can still jump.
    c.transformNpc(tail, BROKEN_TAIL_FORM);
    c.setNpcHp(tail, 1);
    c.playSeq(refOf(tail), SEQ.tailBreak);
    s.tailHidden = false;
    c.playSeq(refOf(s.head), SEQ.screech);
    c.sound(SOUND.tailBreak);
    later(c, 1, (c2) => c2.message(MESSAGES.shieldDown));
    later(c, TAIL_FINAL.shieldDown, (c2) => {
      if (s.phase !== 'final') return;
      c2.transformNpc(s.head, HEAD_FORM.open);
      c2.playSeq(refOf(s.head), SEQ.screechReset);
      c2.sound(SOUND.shieldDown);
    });
    later(c, TAIL_FINAL.disappearAfter, (c2) => gen === tailGen && disappear(c2));
    s.nextRain = Math.max(s.nextRain, c.now + TAIL_BROKEN.atLeast);
    let beat = s.lastLightning + TAIL_BROKEN.symbolBeat;
    while (beat < c.now) beat += TAIL_BROKEN.symbolBeat;
    s.nextLightning = Math.max(beat, c.now + TAIL_BROKEN.atLeast);
    s.rainLocked = false;
    s.nextJump = -1;
    note(c, 'tail broken');
  };

  // ---- controllers ----

  const headController: NpcController = {
    tick() {},
    modifyIncoming(_n, hit) {
      // Body phase hits count too (G 3400 t54: a 2 lands on the head before the path opens).
      return s.phase === 'shielded' || s.phase === 'dead' ? 0 : hit.damage;
    },
    onHit(n, _d, _before, c) {
      hurt(c, n, true);
      if (s.phase === 'summit' && !n.dead && n.hp <= SHIELD_AT) shieldUp(c);
    },
    onDeath(_n, c) {
      if (s.phase !== 'final') return;
      s.phase = 'dead';
      s.deathTick = c.now;
      s.symbols = null;
      c.transformNpc(s.head, HEAD_FORM.defeated);
      c.playSeq(refOf(s.head), SEQ.knockout);
      // The tail goes down with her (S t1141, G 3399 t812).
      tailGen++;
      if (s.tail) disappear(c);
      note(c, 'death');
    },
  };

  const bodyController: NpcController = {
    tick() {},
    onHit(n, _d, _before, c) {
      hurt(c, n, false);
    },
    onDeath(n, c) {
      const b = s.bodies.find((x) => x.npc.index === n.index && x.alive);
      if (b) killSegment(c, b);
    },
  };

  const tailController: NpcController = {
    tick() {},
    modifyIncoming(_n, hit, c) {
      if (s.phase !== 'shielded' || (s.tailHidden && c.now > hiddenAt)) return 0;
      if (hit.attackBonuses && crushHighest(hit.attackBonuses)) return Math.max(TAIL_CAP.crushMiss, Math.min(TAIL_CAP.crush, hit.damage));
      return Math.min(TAIL_CAP.normal, hit.damage);
    },
    onHit(n, _d, _before, c) {
      hurt(c, n, false);
      if (s.phase === 'shielded' && n.hp <= 0) tailBreaks(c);
    },
  };

  return {
    state: s,
    onTickStart(c) {
      const due = tasks.filter((t) => t.tick <= c.now);
      for (let i = tasks.length - 1; i >= 0; i--) if (tasks[i]!.tick <= c.now) tasks.splice(i, 1);
      for (const t of due) t.run(c);
      s.rain = s.rain.filter((r) => r.land >= c.now);
      if (s.symbols && c.now >= s.symbols.strikeAt) strike(c);
      const phase = s.phase;
      // No wave hits on the knockout tick (G: the 3 slams of 42 that missed fell on it).
      if (phase === 'dead') return;
      waves(c);
      if (c.now >= s.nextLightning) {
        lightning(c);
        s.nextLightning = c.now + LIGHTNING_EVERY[phase];
      }
      if (c.now >= s.nextRain) {
        rain(c);
        s.nextRain = c.now + rainGap(c);
      }
    },
    controller(n) {
      if (n.index === s.head.index) return headController;
      if (s.tail && n.index === s.tail.index) return tailController;
      if (s.bodies.some((b) => b.npc.index === n.index)) return bodyController;
      return undefined;
    },
    onPlayerAttack(target, c) {
      if (target.index === s.head.index && s.phase === 'shielded') c.message(MESSAGES.immune);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + KNOCKOUT_TICKS ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'body') return c.placePlayer(PLAYER_START);
      if (id === 'lightning') return void (s.phase !== 'dead' && lightning(c));
      if (id === 'rain') return void (s.phase !== 'dead' && rain(c));
      if (id === 'slam') return void (s.phase !== 'dead' && slam(c, s.tail ? s.tailSide : 'west'));
      const order: Phase[] = ['body', 'summit', 'shielded', 'final'];
      const want = order.indexOf(id as Phase);
      if (want < 1) return;
      if (order.indexOf(s.phase) < 1 && want >= 1) {
        for (const b of s.bodies) if (b.alive) killSegment(c, b);
        c.addLoc({ id: LOC.barrierOpen, tile: BARRIER_TILE, shape: LOC_SHAPE, rotation: 0 });
        c.placePlayer(SUMMIT_TILE);
        s.nextLightning = c.now + PRACTICE_LEAD;
        s.nextRain = c.now + PRACTICE_LEAD + 1;
      }
      if (order.indexOf(s.phase) < 2 && want >= 2) {
        c.setNpcHp(s.head, SHIELD_AT);
        shieldUp(c);
      }
      if (order.indexOf(s.phase) < 3 && want >= 3) tailBreaks(c);
    },
  };
}

/** Where a practice jump to the summit puts the player: below the head (S t274). */
const SUMMIT_TILE: Tile = { x: 1512, y: 3289, plane: 0 };
/** Ticks from a practice jump to the summit to its first symbols (rain one tick later). */
const PRACTICE_LEAD = 3;
