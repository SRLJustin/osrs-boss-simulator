// The Mad Angel fight (docs/bosses/mad-angel.md): she wakes, walks after the player and swings every 6 ticks; after
// three swings one of three specials (blast, sweep, smite), each round of the three in an order of its own and never
// one twice in a row. At 350 hitpoints she enrages: her specials come quicker and one after another.

import { type ActorRef, type EncounterContext, type EncounterInstance, type HitSpec, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  ATTACK_SPEED, AWAKE_AFTER, BLAST, DESPAWN_AFTER_DEATH, ENRAGE_HP, ENRAGE_TO_SPECIAL, FIRST_ATTACK_AFTER_WAKE, MELEE, MELEE_REACH, NEXT_TURN_AFTER, PLAYER_START,
  RIPPLE_CYCLES, ROOM, ROOM_HOLES, SEQ, SIZE, SMITE, SOUND, SPECIALS, SPOT, STANDARDS_BETWEEN_SPECIALS, SWEEP, THROW_HOLD, WAKE_TICK, npcSpawn, type SpecialName,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
const MAGIC_PRAYER = 'protect_from_magic';

/** The setup's switch of each special (all on); one off is skipped, none on = she only swings. */
export const SPECIAL_OPTION: Readonly<Record<SpecialName, string>> = { blast: 'madAngelBlast', sweep: 'madAngelSweep', smite: 'madAngelSmite' };

type Side = 'left' | 'right';
type Facing = 'N' | 'E' | 'S' | 'W';
const DIR: Readonly<Record<Facing, readonly [number, number]>> = { N: [0, 1], E: [1, 0], S: [0, -1], W: [-1, 0] };
/** JAU11 angle of each way she faces (0 south, 512 west, 1024 north, 1536 east). */
const ANGLE: Readonly<Record<Facing, number>> = { S: 0, W: 512, N: 1024, E: 1536 };
const leftOf = ([fx, fy]: readonly [number, number]): readonly [number, number] => [-fy, fx];

export interface Special {
  readonly name: SpecialName;
  readonly startedAt: number;
  /** Tick her turn can move on; Infinity while a blast has throws left. */
  endsAt: number;
  side?: Side;
  facing?: Facing;
  throwsLeft?: number;
  ball?: { tile: Tile; landsAt: number } | null;
}

export interface MadAngelState {
  phase: 'waking' | 'fighting' | 'dead';
  enraged: boolean;
  enragePending: boolean;
  nextAt: number;
  standards: number;
  round: SpecialName[];
  lastSpecial: SpecialName | null;
  special: Special | null;
  /** A practice action's special, started at her next turn. */
  forced: SpecialName | null;
  deathTick: number;
  /** Each special started, with its tick (tests, practice). */
  log: { tick: number; what: string }[];
}

export interface MadAngelInstance extends EncounterInstance {
  readonly state: MadAngelState;
}

const centreOf = (n: NpcState): Tile => ({ x: n.tile.x + (SIZE >> 1), y: n.tile.y + (SIZE >> 1), plane: n.tile.plane });
/** The 102 floor tiles the explosion and the cleaves paint (data.ts ROOM). */
const ARENA: readonly Tile[] = (() => {
  const tiles: Tile[] = [];
  for (let x = ROOM.x0; x <= ROOM.x1; x++) {
    for (let y = ROOM.y0; y <= ROOM.y1; y++) if (!ROOM_HOLES.some(([hx, hy]) => hx === x && hy === y)) tiles.push({ x, y, plane: 0 });
  }
  return tiles;
})();
/** Tiles from her footprint (0 = under her). */
const footprintDistance = (n: NpcState, p: Tile): number =>
  Math.max(Math.max(n.tile.x - p.x, 0, p.x - (n.tile.x + SIZE - 1)), Math.max(n.tile.y - p.y, 0, p.y - (n.tile.y + SIZE - 1)));
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

export function createFight(ctx: EncounterContext): MadAngelInstance {
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(npcSpawn());
  const bossRef = refOf(boss);
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);

  const start = ctx.now;
  const s: MadAngelState = {
    phase: 'waking', enraged: false, enragePending: false, nextAt: start + WAKE_TICK + FIRST_ATTACK_AFTER_WAKE, standards: 0,
    round: [], lastSpecial: null, special: null, forced: null, deathTick: -1, log: [],
  };
  const enabled = (name: SpecialName): boolean => ctx.options[SPECIAL_OPTION[name]] !== false;
  let tasks: { at: number; run: (c: EncounterContext) => void }[] = [];
  let magicAtStart = false;
  const later = (ticks: number, run: (c: EncounterContext) => void): void => void tasks.push({ at: ctx.now + ticks, run });

  const rand = (c: EncounterContext, lo: number, hi: number): number => lo + c.world.rng.int(hi - lo);

  const hit = (c: EncounterContext, spec: Omit<HitSpec, 'source' | 'target' | 'capped' | 'accuracy' | 'blockedByPrayer'> & Partial<HitSpec>): HitSpec => {
    const h: HitSpec = { source: bossRef, target: PLAYER, accuracy: 'always', blockedByPrayer: true, capped: true, ...spec };
    c.queueHit(h);
    return h;
  };

  // --- rounds ---
  const drawRound = (c: EncounterContext): void => {
    s.round = s.round.filter(enabled);
    if (s.round.length > 0) return;
    const on = SPECIALS.filter(enabled);
    if (on.length === 0) return;
    const order = [...on];
    for (let i = order.length - 1; i > 0; i--) {
      const j = c.world.rng.int(i);
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    if (order.length > 1 && order[0] === s.lastSpecial) order.push(order.shift()!);
    s.round = order;
  };
  const nextSpecial = (): SpecialName | null => s.round.find(enabled) ?? null;

  // --- blast ---
  /** Throw the ball (her seq, or a bounce): sent this tick 30 cycles late, landing `flight` ticks on. */
  function releaseBall(c: EncounterContext): Tile | null {
    const sp = s.special;
    if (boss.dead || sp?.name !== 'blast') return null;
    const p = c.world.player.tile;
    const spots: Tile[] = [];
    for (let dx = -BLAST.reach; dx <= BLAST.reach; dx++) {
      for (let dy = -BLAST.reach; dy <= BLAST.reach; dy++) {
        const t = { x: p.x + dx, y: p.y + dy, plane: 0 };
        // Under her too (R..R5: 2 of 87 landings).
        if (ARENA.some((a) => same(a, t))) spots.push(t);
      }
    }
    const tile = spots.length ? spots[c.world.rng.int(spots.length - 1)]! : p;
    const flight = s.enraged ? BLAST.flightTicksEnraged : BLAST.flightTicks;
    sp.ball = { tile, landsAt: c.now + flight };
    c.mapAnim(tile, SPOT.shadow, 0, BLAST.releaseCycles);
    c.projectileToTile({
      spotAnimId: SPOT.ball, source: bossRef, sourceTile: centreOf(boss), targetTile: tile, startCycle: BLAST.releaseCycles, endCycle: flight * 30,
      startHeight: BLAST.flight.startHeight, endHeight: BLAST.flight.endHeight, slope: BLAST.flight.slope, progress: 0,
    });
    later(flight, landBall);
    return tile;
  }
  function landBall(c: EncounterContext): void {
    const sp = s.special;
    if (boss.dead || sp?.name !== 'blast' || !sp.ball) return;
    const tile = sp.ball.tile;
    sp.ball = null;
    // The tile the player stands on as the tick begins (the engine moves him after the npcs).
    if (!c.world.player.dead && same(c.world.player.tile, tile)) {
      c.projectile({
        spotAnimId: SPOT.ball, source: NO_ACTOR, sourceTile: tile, target: bossRef, startCycle: 0, endCycle: BLAST.back.cycles,
        startHeight: BLAST.back.startHeight, endHeight: BLAST.back.endHeight, slope: BLAST.back.slope, progress: 0,
      });
      c.spotAnim(bossRef, SPOT.bounce, 0, BLAST.back.cycles);
      c.soundAt(tile, SOUND.bounce, SOUND.range);
      later(BLAST.bounceHitTicks, (cc) => {
        if (!boss.dead) cc.damageNpc(boss, rand(cc, BLAST.bounceDamage[0], BLAST.bounceDamage[1]), bossRef);
      });
      s.log.push({ tick: c.now, what: 'bounce' });
      sp.throwsLeft = (sp.throwsLeft ?? 1) - 1;
      // Rethrown on the landing tick (R t242: the bounce and the next throw in one tick).
      if (sp.throwsLeft > 0) releaseBall(c);
      else sp.endsAt = c.now + 1;
      return;
    }
    // A ripple out from the ball's tile, 2 cycles per tile of manhattan distance (R t188).
    for (const t of ARENA) c.mapAnim(t, SPOT.explosion, 0, RIPPLE_CYCLES * (Math.abs(t.x - tile.x) + Math.abs(t.y - tile.y)));
    c.soundAt(tile, SOUND.explosion, SOUND.range);
    const e = BLAST.explosion;
    hit(c, { style: 'magic', minHit: e.min, maxHit: e.max, prayed: { minHit: e.prayedMin, maxHit: e.prayedMax }, prayerTick: c.now, applyTick: c.now, label: 'Mad Angel explosion' });
    s.log.push({ tick: c.now, what: 'explosion' });
    sp.endsAt = c.now + 1;
  }
  function startBlast(c: EncounterContext): void {
    s.special = { name: 'blast', startedAt: c.now, endsAt: Infinity, throwsLeft: BLAST.throws, ball: null };
    c.playSeq(bossRef, SEQ.blast);
    c.spotAnim(bossRef, SPOT.blastThrow, 0);
    // The throw faces the ball's tile (R t183 and every throw); her next turn faces the player again.
    const tile = releaseBall(c);
    if (tile) {
      c.faceTile(boss, tile);
      later(THROW_HOLD, (cc) => {
        if (!boss.dead) cc.face(boss, PLAYER);
      });
    }
  }

  // --- sweep ---
  /**
   * The way the player's tile lies from her centre by the larger axis; a diagonal tie goes clockwise (S, W, N, E:
   * (-1,1) N, R2 t132, R3 t1103), on her centre tile a random way (R..R5: 9 such cleaves, no rule).
   */
  const quadrant = (c: EncounterContext, p: Tile): Facing => {
    const cb = centreOf(boss);
    const u = p.x - cb.x;
    const v = p.y - cb.y;
    if (u === 0 && v === 0) return (['N', 'E', 'S', 'W'] as const)[c.world.rng.int(3)]!;
    if (Math.abs(u) > Math.abs(v)) return u > 0 ? 'E' : 'W';
    if (Math.abs(v) > Math.abs(u)) return v > 0 ? 'N' : 'S';
    if (u < 0) return v > 0 ? 'N' : 'W';
    return v > 0 ? 'E' : 'S';
  };
  /** The half a cleave sweeps: in front of her and on her sword's side, cut along a diagonal through her middle. */
  const sweptBy = (facing: Facing, side: Side): ((t: Tile) => boolean) => {
    const front = DIR[facing];
    const left = leftOf(front);
    const to = side === 'left' ? left : [-left[0], -left[1]];
    const sx = front[0] + to[0];
    const sy = front[1] + to[1];
    const cb = centreOf(boss);
    return (t) => {
      const along = (t.x - cb.x) * sx + (t.y - cb.y) * sy;
      const ccw = sx * (t.y - cb.y) - sy * (t.x - cb.x);
      return along > 0 || (along === 0 && (ccw > 0 || (t.x === cb.x && t.y === cb.y)));
    };
  };
  const sweepSeq = (side: Side, step: 'draw' | 'cleave' | 'across' | 'reset'): number => {
    if (step !== 'reset' && s.enraged) return SEQ.sweep[side === 'left' ? 'leftEnraged' : 'rightEnraged'][step];
    return SEQ.sweep[side][step];
  };
  const hold = (c: EncounterContext, facing: Facing): void => c.faceAngle(boss, ANGLE[facing], true);

  function cleave(c: EncounterContext, n: number): void {
    const sp = s.special;
    if (boss.dead || sp?.name !== 'sweep') return;
    const p = c.world.player.tile;
    const inHalf = sweptBy(sp.facing!, sp.side!);
    const cb = centreOf(boss);
    const total = s.enraged ? SWEEP.cleavesEnraged : SWEEP.cleaves;
    const across = n < total && c.world.rng.next() < SWEEP.acrossChance;
    s.log.push({ tick: c.now, what: 'cleave' });
    c.playSeq(bossRef, sweepSeq(sp.side!, n === total ? 'reset' : across ? 'across' : 'cleave'));
    // Out from her centre, 2 cycles per ring (R t149: centre delay 0, (2536,2211) delay 10).
    for (const t of ARENA) if (inHalf(t)) c.mapAnim(t, SPOT.cleave, 0, RIPPLE_CYCLES * Math.max(Math.abs(t.x - cb.x), Math.abs(t.y - cb.y)));
    // Hit on a painted tile as the tick began, under her too (R..R5 142 of 142 cleaves, 14 hits under her).
    if (!c.world.player.dead && inHalf(p)) {
      const d = SWEEP.damage;
      hit(c, { style: 'melee', meleeType: 'slash', minHit: d.min, maxHit: d.max, prayed: { minHit: d.prayedMin, maxHit: d.prayedMax }, prayerTick: c.now, applyTick: c.now, label: 'Mad Angel sweep' });
    }
    if (across) sp.side = sp.side === 'left' ? 'right' : 'left';
    // The next cleave's way is the player's tile as this tick began.
    if (n < total) {
      sp.facing = quadrant(c, p);
      hold(c, sp.facing);
    } else {
      later(SWEEP.refaceAfter, (cc) => {
        if (!boss.dead) cc.face(boss, PLAYER);
      });
    }
  }
  function startSweep(c: EncounterContext): void {
    const total = s.enraged ? SWEEP.cleavesEnraged : SWEEP.cleaves;
    const every = s.enraged ? SWEEP.everyTicksEnraged : SWEEP.everyTicks;
    // UNVERIFIED: the side she draws to first is a coin flip (the readings show left twice, right once).
    const side: Side = c.world.rng.next() < 0.5 ? 'left' : 'right';
    const facing = quadrant(c, c.world.player.tile);
    s.special = { name: 'sweep', startedAt: c.now, endsAt: c.now + total * every + 1, side, facing };
    hold(c, facing);
    c.playSeq(bossRef, sweepSeq(side, 'draw'));
    for (let n = 1; n <= total; n++) later(n * every, (cc) => cleave(cc, n));
  }

  // --- smite ---
  function strike(c: EncounterContext): void {
    if (boss.dead || s.special?.name !== 'smite') return;
    const d = SMITE.damage;
    // Run from onTickStart before magicAtStart moves on: it still holds the last tick's start.
    const early = magicAtStart && c.world.player.prayers.has(MAGIC_PRAYER);
    const pr = early ? SMITE.prayedEarly : SMITE.prayedLate;
    const spec: HitSpec = {
      source: bossRef, target: PLAYER, style: 'magic', minHit: d.min, maxHit: d.max, prayed: { minHit: pr.min, maxHit: pr.max },
      prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: true, capped: true, label: 'Mad Angel smite',
    };
    // Protect from Magic switched on this very tick negates it and arms a max hit (W; R..R5 57 of 57 such strikes 0);
    // read after the tick's clicks, when magicAtStart is this tick's start.
    c.queueHitIf(spec, () => {
      const perfect = c.world.player.prayers.has(MAGIC_PRAYER) && !magicAtStart;
      if (perfect) {
        c.boostNextPlayerHit(c.now + SMITE.maxHitWindow);
        s.log.push({ tick: c.now, what: 'perfect' });
      }
      return perfect;
    });
  }
  function startSmite(c: EncounterContext): void {
    const strikes = s.enraged ? SMITE.strikesEnraged : [SMITE.strikeTicks];
    s.special = { name: 'smite', startedAt: c.now, endsAt: c.now + strikes[strikes.length - 1]! + 1 };
    c.playSeq(bossRef, s.enraged ? SEQ.smiteEnraged : SEQ.smite);
    c.spotAnim(bossRef, s.enraged ? SPOT.smiteEnraged : SPOT.smite, 0);
    for (const at of strikes) {
      later(at - SMITE.impactLead, (cc) => {
        if (!boss.dead) cc.spotAnim(PLAYER, SPOT.smiteImpact, 0);
      });
      later(at, strike);
    }
  }

  const startSpecial = (c: EncounterContext, name: SpecialName): void => {
    s.round = s.round.filter((r) => r !== name);
    s.lastSpecial = name;
    drawRound(c);
    s.standards = 0;
    s.log.push({ tick: c.now, what: name });
    if (name === 'blast') startBlast(c);
    else if (name === 'sweep') startSweep(c);
    else startSmite(c);
    s.nextAt = name === 'blast' ? c.now + ATTACK_SPEED : s.special!.endsAt;
  };
  const endSpecial = (c: EncounterContext): void => {
    const name = s.special!.name;
    s.special = null;
    // The blast keeps her 6-tick grid (R t237 throw, last bounce t252, smite t255).
    if (name !== 'blast') s.nextAt = Math.max(s.nextAt, c.now + NEXT_TURN_AFTER[name]);
  };

  const melee = (c: EncounterContext): void => {
    c.playSeq(bossRef, SEQ.melee);
    // Protect from Melee is read on the swing tick (data.ts MELEE).
    hit(c, {
      style: 'melee', meleeType: 'slash', maxHit: MELEE.max, prayed: { minHit: 0, maxHit: MELEE.prayedMax }, accuracy: 'roll',
      prayerTick: c.now, applyTick: c.now + MELEE.impact, label: 'Mad Angel melee',
    });
  };

  /** Her turn: a special, a standard swing, or the enrage's "...!". */
  const turn = (n: NpcState, c: EncounterContext): void => {
    if (s.special && c.now >= s.special.endsAt) endSpecial(c);
    if (c.now < s.nextAt || c.world.player.dead) return;
    // The blast lets her standard attacks go on; the others hold them till they end.
    if (s.special && s.special.name !== 'blast') return;
    // Read at her turn, even with a ball in play (R2 t1059); the round of specials runs on through it.
    if (!s.enraged && (s.enragePending || n.hp <= ENRAGE_HP)) {
      s.enraged = true;
      s.enragePending = false;
      c.say(n, '...!');
      s.nextAt = c.now + ENRAGE_TO_SPECIAL;
      s.log.push({ tick: c.now, what: 'enrage' });
      return;
    }
    if (!s.special) drawRound(c);
    const next = s.special ? null : s.forced ?? nextSpecial();
    if (next && (s.forced || s.enraged || s.standards >= STANDARDS_BETWEEN_SPECIALS)) {
      s.forced = null;
      startSpecial(c, next);
      return;
    }
    if (footprintDistance(n, c.world.player.tile) > MELEE_REACH) return;
    s.nextAt = c.now + ATTACK_SPEED;
    if (!s.special) s.standards++;
    melee(c);
  };

  const controller: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now === s.deathTick + DESPAWN_AFTER_DEATH) c.despawnNpc(n);
        return;
      }
      if (s.phase === 'waking') {
        if (c.now === start + WAKE_TICK) {
          c.playSeq(bossRef, SEQ.wake);
          c.spotAnim(bossRef, SPOT.wake, 0);
        }
        if (c.now >= start + WAKE_TICK + AWAKE_AFTER) s.phase = 'fighting';
        else return;
      }
      // She stands while she sweeps and smites, and for the 6 ticks after a throw.
      const sp = s.special;
      const standing = sp !== null && (sp.name !== 'blast' || c.now < sp.startedAt + THROW_HOLD);
      const p = c.world.player;
      if (!standing && !p.dead && !c.world.inMeleeRange({ ...n.tile, size: SIZE }, { ...p.tile, size: 1 })) c.stepToward(n, p.tile);
      turn(n, c);
    },
    // Untouchable till she has woken.
    modifyIncoming: (_n, h) => (s.phase === 'waking' ? 0 : h.damage),
    onDeath(_n, c) {
      s.phase = 'dead';
      s.deathTick = c.now;
      s.special = null;
      tasks = [];
      c.playSeq(bossRef, SEQ.death);
    },
  };

  return {
    state: s,
    onTickStart(c) {
      // Due tasks run in order of their tick; a task may add more.
      for (let due = tasks.findIndex((t) => t.at <= c.now); due >= 0; due = tasks.findIndex((t) => t.at <= c.now)) tasks.splice(due, 1)[0]!.run(c);
      magicAtStart = c.world.player.prayers.has(MAGIC_PRAYER);
    },
    controller: (n) => (n.index === boss.index ? controller : undefined),
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      else if (id === 'enrage') {
        c.setNpcHp(boss, ENRAGE_HP);
        if (!s.enraged) s.enragePending = true;
        s.nextAt = c.now;
      } else if (id === 'blast' || id === 'sweep' || id === 'smite') {
        if (!s.special && s.phase !== 'dead') {
          s.forced = id;
          s.nextAt = Math.min(s.nextAt, c.now);
        }
      }
    },
  };
}
