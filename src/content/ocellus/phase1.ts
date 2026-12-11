// Ocellus Phase 1 (ocellus.md 3, 11): volleys while he walks his corner tour, corner charge sets and their
// explosion, the middle sets at 2/3 and 1/4 hp, the expend, and the transform into P2.

import type { ActorRef, EncounterContext, NpcController, NpcState, Tile } from '../../shared';
import {
  CORNER, CORNER_LINE_COUNT, CORNER_LINE_KEEP, CORNER_LINE_MEMORY, CORNER_LINE_WEIGHTS, CRACK_END_RANGE, CROSS_CENTRE, DAMAGE, EXPEND_GFX, EXPEND_PROJ, FIRST_CORNER_WEIGHTS,
  METER, MIDDLE, MIDDLE_FIRST_R, MIDDLE_TOWARD_PLAYER, P1, P1_PLAYER_START, P1_SPAWN, QUADRANTS, SEQ, SHOUT, SOUND, SPOT, START_MESSAGE,
  TELEPORT_FADE, TOUR_SECOND, TOUR_THIRD, VOLLEY_FIRST_MAGIC, VOLLEY_KEEP, VOLLEY_MAX, VOLLEY_PROJ, chebyshev, cornerLine, crackIds, emptyVolleyAfter,
  expendDelays, expendHits, expendShout, fromFootprint, meterAfterExpend, middleFaceTile, middleLines, p1Spawn, p2Spawn, ringTiles, sameTile, t, volleyHitDelay,
  withTeamDrain, type CrackLine, type Quadrant,
} from './data';
import { PLAYER, prayable, typeless } from './hits';
import type { OcellusOptions } from './options';
import { Schedule } from './schedule';
import { walkable } from './room';

export type Style = 'magic' | 'ranged';

/** The phase's state as tests and add-ons read it. */
export interface P1View {
  readonly boss: NpcState;
  /** Crack lines of the current set, kept to their hit tick (decide + 1): the player's tile at the end of `decide` blocks the line. */
  readonly cracks: readonly { readonly decide: number; readonly tiles: readonly Tile[] }[];
  /** Every crack tile of the current set. */
  readonly crackFloor: readonly Tile[];
  /** Tick of the current or last explosion (his tile reach on its tick decides), -1 = none yet. */
  readonly explosionAt: number;
  /** Corner he is walking to, null = none. */
  readonly walkTarget: Tile | null;
  /** Next 5-tick slot (a volley, or the empty slot before a charge), -1 = none due. */
  readonly nextVolley: number;
  /** Next corner charge set (Infinity = off); expend tick while in the middle, -1 = not in it. */
  readonly nextCharge: number;
  readonly expendAt: number;
  /** His last volley's style; magic before the first (the P1 default). */
  readonly style: Style;
  /** P1 is over: his hp reached 0 and he is turning into P2. */
  readonly ending: boolean;
}

export interface Phase1 {
  readonly boss: NpcState;
  readonly view: () => P1View;
  readonly controller: NpcController;
  onTickStart(c: EncounterContext): void;
  onPlayerHit(damage: number, label: string): void;
  onPlayerAttack(c: EncounterContext): void;
  practice(id: string, c: EncounterContext): void;
  readonly over: () => boolean;
  /** Test hooks. */
  readonly state: () => {
    readonly meter: number; readonly nextVolley: number; readonly nextCharge: number; readonly corner: Quadrant | null; readonly busy: boolean;
    readonly tour: readonly Quadrant[]; readonly healCharges: number; readonly p2: NpcState | null;
  };
}

const weightedPick = <T>(items: readonly (readonly [T, number])[], r: number): T => {
  let x = r * items.reduce((s, [, w]) => s + w, 0);
  for (const [v, w] of items) if ((x -= w) < 0) return v;
  return items[items.length - 1]![0];
};

export function createPhase1(ctx: EncounterContext, opts: OcellusOptions): Phase1 {
  const rng = ctx.world.rng;
  const sched = new Schedule();
  // Middle explosions still fire after his hp reaches 0 (4 fights: explosion at D+2..D+3); nothing else does.
  const keep = new Schedule();
  ctx.placePlayer(P1_PLAYER_START);
  const boss = ctx.spawnNpc(withTeamDrain(p1Spawn(P1_SPAWN), opts.teamDrain));
  const ref: ActorRef = { kind: 'npc', index: boss.index };
  // Facing (ocellus.md 3.9): spawn faces north; the player only from the expend to the next volley.
  ctx.setTarget(boss, PLAYER);
  const t0 = ctx.now;

  let c = ctx;
  // Teleport out / in with the model fade (ocellus.md 10.7).
  const teleportOut = (): void => {
    c.playSeq(ref, SEQ.teleportOut);
    c.spotAnim(ref, SPOT.teleportOut, 0);
    c.fadeNpc(boss, 0, TELEPORT_FADE.invisible, TELEPORT_FADE.outStart, TELEPORT_FADE.outCycles);
  };
  const teleportIn = (): void => {
    c.playSeq(ref, SEQ.teleportIn);
    c.spotAnim(ref, SPOT.teleportIn, 0);
    c.fadeNpc(boss, TELEPORT_FADE.invisible, 0, TELEPORT_FADE.inStart, TELEPORT_FADE.inCycles);
  };
  let style: Style | null = null;
  let meter = 0;
  let healCharges = 0;
  let busy = false;
  let forceMiddle = false;
  const thresholds = [...P1.thresholds];
  let walkTarget: Tile | null = null;
  const cracks: { decide: number; tiles: readonly Tile[] }[] = [];
  let crackFloor: Tile[] = [];
  let explosionAt = -1;
  let expendAt = -1;
  let done = false;
  let ending = false;
  let p2: NpcState | null = null;
  /** His last set angle (JAU11), for the P2 npc's spawn angle. */
  let angle = 1024;

  // ---- the corner tour (3.7) ----
  const tour: Quadrant[] = [weightedPick(FIRST_CORNER_WEIGHTS, rng.next())];
  tour.push(TOUR_SECOND[tour[0]!]);
  tour.push(weightedPick(TOUR_THIRD[`${tour[0]},${tour[1]}`]!, rng.next()));
  tour.push(QUADRANTS.find((q) => !tour.includes(q))!);
  /** Index of the corner whose charge set is next; only a corner explosion moves it on. */
  let tourAt = 0;
  const target = (): Quadrant => tour[tourAt % 4]!;

  // ---- 5-tick slots (3.2): a run of real volleys, then one empty slot before the charge ----
  let slots: number[] = [];
  let realVolleys = 0;
  let emptyAnim = false;
  let slotIndex = 0;
  let nextCharge = Number.POSITIVE_INFINITY;
  const beginRun = (first: number, real: number, empty: boolean): void => {
    slots = Array.from({ length: real + 1 }, (_, i) => first + P1.volleyGap * i);
    realVolleys = real;
    emptyAnim = empty;
    slotIndex = 0;
    nextCharge = slots[real]! + 1;
  };
  const nextSlot = (): number => (slotIndex < slots.length ? slots[slotIndex]! : -1);
  const isNorth = (q: Quadrant): boolean => q === 'NW' || q === 'NE';
  // Start: walks from the first volley; after a north corner the empty 14807 plays on +14, after a south one +9 is it.
  beginRun(t0 + P1.firstVolley, P1.startVolleys, isNorth(tour[0]!));

  const say = (text: string): void => c.say(boss, text);
  const me = (): Tile => c.world.player.tile;
  const setMeter = (m: number): void => {
    meter = m;
    c.setBossBarExtra({ value: meter, max: METER.max });
  };
  let meleeUp = true;
  const melee = (on: boolean): void => {
    meleeUp = on;
    c.setNpcOverhead(boss, on ? 'melee' : null);
  };

  // Start (3.1): the intro npc's line, the game message; Protect from Melee from the transform (30/30).
  ctx.say(boss, SHOUT.start);
  ctx.message(START_MESSAGE);
  ctx.setBossBarExtra({ value: 0, max: METER.max });
  ctx.setNpcOverhead(boss, 'melee');

  // ---- volleys (3.2) ----

  const chooseStyle = (): Style => {
    if (opts.p1Style === 'Magic') return 'magic';
    if (opts.p1Style === 'Ranged') return 'ranged';
    if (!style) return rng.next() < VOLLEY_FIRST_MAGIC ? 'magic' : 'ranged';
    if (rng.next() < VOLLEY_KEEP) return style;
    return style === 'magic' ? 'ranged' : 'magic';
  };

  const volley = (last: boolean): void => {
    if (!opts.p1Volleys || c.world.player.dead) return;
    style = chooseStyle();
    // A volley resets his facing (214 of 214 face blocks on 14806 are resets): he keeps his angle, then faces each step.
    c.face(boss, null);
    c.playSeq(ref, last ? SEQ.volleyLast : SEQ.volley);
    const from: Tile = t(boss.tile.x + 1, boss.tile.y + 1);
    const d = chebyshev(from, me());
    c.spotAnim(ref, style === 'magic' ? SPOT.magicLaunch : SPOT.rangedLaunch, 0);
    // Magic volleys send two synths (272 of 329), ranged ones none (0 of 178).
    if (style === 'magic') {
      c.sound(SOUND.magicVolley);
      c.sound(SOUND.magicVolley2, 30);
    }
    c.projectile({
      spotAnimId: style === 'magic' ? SPOT.magicProj : SPOT.rangedProj, source: ref, sourceTile: from, target: PLAYER,
      startCycle: VOLLEY_PROJ.start, endCycle: d <= VOLLEY_PROJ.nearReach ? VOLLEY_PROJ.endNear : VOLLEY_PROJ.endFar,
      startHeight: VOLLEY_PROJ.startHeight, endHeight: VOLLEY_PROJ.endHeight, slope: VOLLEY_PROJ.slope, progress: VOLLEY_PROJ.progress,
    });
    // Prayer decides on the landing tick (258 of 258 magic, 143 of 143 ranged).
    c.queueHit(prayable(ref, style, VOLLEY_MAX, c.now + volleyHitDelay(d), `Ocellus ${style}`));
  };

  /** Settled on his corner: faces the room centre and drops Protect from Melee (132 of 132). */
  const settle = (): void => {
    if (ending || busy || !sameTile(boss.tile, CORNER[target()])) return;
    c.faceTile(boss, CROSS_CENTRE);
    melee(false);
  };

  // ---- cracks (3.3, 3.5) ----

  /** Mapanims of a line: far tile first at `delay`, inward +1 each; ends at the hit tick, delays 0... */
  const drawLine = (line: CrackLine, delay: number, hitIn: number): void => {
    const ids = crackIds(line.diagonal, line.rot);
    line.tiles.forEach((tile, i) => c.mapAnim(tile, i === 0 ? ids.start : ids.plain, 0, delay + i));
    // One of two synths per line, delay 60 (1286 of 1506 charges).
    c.sound(rng.int(1) === 0 ? SOUND.crackStart : SOUND.crackStart2, 60);
    sched.at(c.now + hitIn, () => line.tiles.forEach((tile, i) => c.mapAnim(tile, ids.end, 0, i)));
  };

  /**
   * A line decided by the player's tile at the end of `decide`, resolved on decide + 1: on it, 3-5 and synth 6419
   * (1278 of 1278); else the meter rises and he heals as much (3.6). Every line end sends an area sound one tile
   * past its last tile, inside his footprint (1823 of 1823).
   */
  const crack = (line: CrackLine, decide: number): void => {
    const entry = { decide, tiles: line.tiles };
    cracks.push(entry);
    crackFloor.push(...line.tiles);
    sched.at(decide + 1, () => {
      const n = line.tiles.length;
      const [a, b] = [line.tiles[n - 2]!, line.tiles[n - 1]!];
      c.soundAt(t(2 * b.x - a.x, 2 * b.y - a.y), rng.int(1) === 0 ? SOUND.crackEnd : SOUND.crackEnd2, CRACK_END_RANGE);
      const p = c.world.player;
      if (!p.dead && line.tiles.some((tile) => sameTile(tile, p.tile))) {
        c.queueHit(typeless(ref, DAMAGE.crack, c.now, 'Ocellus crack'));
        c.sound(SOUND.crackBlocked);
      } else {
        setMeter(Math.min(METER.max, meter + METER.line));
        c.heal(boss, METER.line, true);
      }
    });
    // Kept in the view through its hit tick.
    sched.at(decide + 2, () => {
      const i = cracks.indexOf(entry);
      if (i >= 0) cracks.splice(i, 1);
    });
  };

  /** Corner lines as three tendrils in turn: keep the line 3 back about half the time, else one none of the last 5 used. */
  const lines: number[] = [];
  const nextLine = (): number => {
    const k = lines.length;
    let pick: number;
    if (k >= 3 && rng.next() < CORNER_LINE_KEEP) pick = lines[k - 3]!;
    else {
      const recent = new Set(lines.slice(-CORNER_LINE_MEMORY));
      const free = Array.from({ length: CORNER_LINE_COUNT }, (_, i) => i).filter((i) => !recent.has(i));
      pick = weightedPick(free.map((i) => [i, CORNER_LINE_WEIGHTS[i]!] as const), rng.next());
    }
    lines.push(pick);
    return pick;
  };

  /** Explosion at T: within 2 of his 3x3 at the end of T is hit at T + 1 for 25-35 (3.4). */
  const explosion = (corner: boolean): void => {
    c.playSeq(ref, SEQ.explode);
    // Corner: 4261 (83 of 101); middle: 4260 (227 of 229).
    c.spotAnim(ref, corner ? SPOT.explodeNpc : SPOT.charge, 0);
    const at = boss.tile;
    explosionAt = c.now;
    (corner ? sched : keep).at(c.now + 1, () => {
      // Floor at T + 1: ring 1 delay 0, ring 2 delay 2, a random rotation per tile, none on walls.
      for (const tile of ringTiles(at, P1.explosionReach)) {
        if (walkable(c.world, tile)) c.mapAnim(tile, SPOT.explodeFloor + rng.int(3), 0, fromFootprint(at, tile) === 1 ? 0 : 2);
      }
      const p = c.world.player;
      if (!p.dead && fromFootprint(at, p.tile) <= P1.explosionReach) c.queueHit(typeless(ref, DAMAGE.explosion, c.now, 'Ocellus explosion'));
    });
  };

  const cornerSet = (c0: number): void => {
    busy = true;
    walkTarget = null;
    slots = [];
    explosionAt = c0 + P1.cornerExplosion;
    crackFloor = [];
    lines.length = 0;
    const q = target();
    for (let k = 0; k < P1.cornerCharges; k++) {
      const fire = (): void => {
        c.playSeq(ref, SEQ.charge);
        // 4260 on him at each charge + 5 (the odd ticks through the set).
        c.spotAnim(ref, SPOT.charge, 0, P1.crackHit * 30);
        const line = cornerLine(q, nextLine());
        drawLine(line, P1.crackDelay, P1.crackHit);
        crack(line, c.now + P1.crackDecide);
      };
      if (k === 0) fire();
      else sched.at(c0 + P1.chargeGap * k, fire);
    }
    sched.at(c0 + P1.cornerShout, () => say(SHOUT.corner[rng.int(SHOUT.corner.length - 1)]!));
    sched.at(c0 + P1.cornerExplosion, () => {
      explosion(true);
      const tx = c.now;
      const from = target();
      tourAt++;
      // Volleys at T+3, +8, +13 and the walk from T+3; the empty 14807 at T+18 by the corners (44 of 44).
      beginRun(tx + P1.explosionToVolley, P1.explosionVolleys, emptyVolleyAfter(from, target()));
      sched.at(tx + 1, () => {
        busy = false;
        crackFloor = [];
      });
    });
  };

  // ---- middle sets and expend (3.5, 3.6) ----

  /** The quadrant he stands in (his centre against the room centre), an axis he straddles taken from his corner. */
  const quadrantNow = (): Quadrant => {
    const cx = boss.tile.x + 1 - CROSS_CENTRE.x;
    const cy = boss.tile.y + 1 - CROSS_CENTRE.y;
    const q = CORNER[target()];
    const east = cx !== 0 ? cx > 0 : q.x > CROSS_CENTRE.x;
    const north = cy !== 0 ? cy > 0 : q.y > CROSS_CENTRE.y;
    return north ? (east ? 'NE' : 'NW') : east ? 'SE' : 'SW';
  };

  /** First set rotation: one of the two crossing his quadrant, mostly the one facing nearer the player. */
  const firstRotation = (): number => {
    const [a, b] = MIDDLE_FIRST_R[quadrantNow()];
    const dir = [[0, -1], [-1, 0], [0, 1], [1, 0]] as const;
    const px = me().x - CROSS_CENTRE.x;
    const py = me().y - CROSS_CENTRE.y;
    const dot = (r: number): number => dir[r]![0] * px + dir[r]![1] * py;
    const near = dot(a) >= dot(b) ? a : b;
    const far = near === a ? b : a;
    return rng.next() < MIDDLE_TOWARD_PLAYER ? near : far;
  };

  const middle = (out: number): void => {
    busy = true;
    walkTarget = null;
    slots = [];
    nextCharge = Number.POSITIVE_INFINITY;
    melee(false);
    teleportOut();
    const tin = out + P1.teleportIn;
    const m0 = tin + P1.inToCharge;
    const r0 = firstRotation();
    sched.at(tin, () => {
      c.moveNpc(boss, MIDDLE, 'teleport');
      c.faceTile(boss, middleFaceTile(r0), true);
      angle = (r0 & 3) * 512;
      teleportIn();
    });
    for (let s = 0; s < P1.middleSets; s++) {
      const at = m0 + P1.middleSetGap * s;
      sched.at(at, () => {
        angle = ((r0 + s) & 3) * 512;
        c.faceAngle(boss, angle);
        c.playSeq(ref, SEQ.charge);
        // 4260 on him at charge + 4 (225 of 225).
        c.spotAnim(ref, SPOT.charge, 0, (P1.middleExplosion - 2) * 30);
        explosionAt = at + P1.middleExplosion;
        crackFloor = [];
        // Each set is the previous one turned 90 degrees clockwise (56 of 56).
        const { a, b } = middleLines(r0 + s);
        drawLine(a, 0, P1.lineADecide + 1);
        drawLine(b, P1.crackDelay, P1.lineBDecide + 1);
        crack(a, at + P1.lineADecide);
        crack(b, at + P1.lineBDecide);
      });
      keep.at(at + P1.middleExplosion, () => explosion(false));
    }
    const last = m0 + P1.middleSetGap * (P1.middleSets - 1) + P1.middleExplosion;
    expendAt = last + P1.expend;
    let value = 0;
    sched.at(last + P1.expendShout, () => {
      value = meter;
      // Each hit spends 16 of the meter; the rest stays on the bar (59 of 59 drops).
      setMeter(meterAfterExpend(value));
      say(expendShout(value));
    });
    sched.at(last + P1.expend, () => {
      const e = c.now;
      expendAt = -1;
      c.face(boss, PLAYER);
      c.playSeq(ref, SEQ.expend);
      c.sound(SOUND.expend, 2);
      // Per hit a 4235 projectile and a 4307 on the player at its landing cycle, 17-19 each, prayer irrelevant.
      const near = fromFootprint(boss.tile, me()) <= EXPEND_GFX.nearReach;
      const from = t(boss.tile.x + 1, boss.tile.y + 1);
      for (const [k, delay] of expendDelays(expendHits(value), near).entries()) {
        const start = EXPEND_PROJ.start + EXPEND_GFX.step * k;
        c.projectile({
          spotAnimId: SPOT.expendProj, source: ref, sourceTile: from, target: PLAYER, startCycle: start, endCycle: delay,
          startHeight: EXPEND_PROJ.startHeight, endHeight: EXPEND_PROJ.endHeight, slope: EXPEND_PROJ.slope, progress: 0,
        });
        c.spotAnim(PLAYER, SPOT.expendHit, 0, delay);
        c.queueHit(typeless(ref, DAMAGE.expend, e + Math.floor((delay + EXPEND_GFX.land) / 30), 'Ocellus expend'));
      }
      // Back to the corner whose set is next (a middle does not move the tour on), walking from the first volley.
      beginRun(e + P1.expendToVolley, P1.expendVolleys, false);
      sched.at(e + 1, () => {
        busy = false;
        melee(true);
      });
    });
  };

  // ---- end of P1 (3.8) ----

  /** His hp reached 0 (D): "You... will disappear...", to the middle, 14814, then the P2 transform. */
  const endP1 = (cc: EncounterContext): void => {
    if (ending) return;
    c = cc;
    ending = true;
    sched.clear();
    cracks.length = 0;
    crackFloor = [];
    walkTarget = null;
    slots = [];
    nextCharge = Number.POSITIVE_INFINITY;
    expendAt = -1;
    busy = true;
    melee(false);
    const d = cc.now;
    say(SHOUT.disappear);
    const inMiddle = sameTile(boss.tile, MIDDLE);
    const end = d + (inMiddle ? P1.endInMiddle : P1.endAfterTeleport);
    if (!inMiddle) {
      sched.at(d + P1.endTeleportOut, () => {
        teleportOut();
      });
      sched.at(d + P1.endTeleportIn, () => {
        c.moveNpc(boss, MIDDLE, 'teleport');
        // He lands facing north (4127, 5683), instant (18 of 18).
        c.faceTile(boss, middleFaceTile(2), true);
        angle = 1024;
        teleportIn();
      });
    }
    sched.at(end, () => c.playSeq(ref, SEQ.p1End));
    sched.at(end + P1.endToP2, () => {
      // The npc becomes 16675 (an xform): its own model and skeleton play 14837 + 4268; the HUD takes the P2 pool.
      keep.clear();
      c.setBossBarExtra(null);
      const tile = boss.tile;
      c.despawnNpc(boss);
      p2 = c.spawnNpc(p2Spawn(tile, angle));
      const r2: ActorRef = { kind: 'npc', index: p2.index };
      c.playSeq(r2, SEQ.p2Start);
      c.spotAnim(r2, SPOT.toP2, 0);
      done = true;
    });
  };

  // ---- the tick ----

  const below = (): boolean => thresholds.length > 0 && Math.floor((boss.hp * 100) / boss.maxHp) <= thresholds[0]!;

  const onTickStart = (cc: EncounterContext): void => {
    c = cc;
    if (done) return;
    keep.run(c.now);
    sched.run(c.now);
    if (ending || boss.dead) return;
    if (!busy && c.now === nextSlot()) {
      // Every slot checks the middle on its own tick, the empty one too; teleport out in place of it.
      if ((opts.p1Middle && below()) || forceMiddle) {
        if (below()) thresholds.shift();
        forceMiddle = false;
        middle(c.now);
        return;
      }
      const i = slotIndex++;
      if (i === 0 && !sameTile(boss.tile, CORNER[target()])) {
        walkTarget = CORNER[target()];
        melee(true);
      }
      if (i < realVolleys) volley(i === realVolleys - 1 && !emptyAnim);
      else if (emptyAnim) {
        // The empty 14807: no projectile, facing the room centre (44 of 44).
        c.playSeq(ref, SEQ.volleyLast);
        settle();
      }
    }
    if (!busy && c.now >= nextCharge) {
      if (!sameTile(boss.tile, CORNER[target()])) nextCharge = c.now + 1;
      else if (opts.p1Charges) cornerSet(c.now);
      else {
        // No charge sets: on to the next corner, keeping the 5-tick rhythm.
        const from = target();
        tourAt++;
        beginRun(c.now + P1.volleyGap - 1, P1.explosionVolleys, emptyVolleyAfter(from, target()));
      }
    }
  };

  const controller: NpcController = {
    tick(n, cc) {
      c = cc;
      if (ending || n.dead || busy || !walkTarget) return;
      const w = walkTarget;
      if (sameTile(n.tile, w)) return;
      // Straight first, then diagonal (spawn to NW: N3 NW6, 12 of 12); 1 tile a tick.
      const dx = w.x - n.tile.x;
      const dy = w.y - n.tile.y;
      const sx = Math.sign(dx);
      const sy = Math.sign(dy);
      const step = Math.abs(dx) > Math.abs(dy) ? [sx, 0] : Math.abs(dy) > Math.abs(dx) ? [0, sy] : [sx, sy];
      cc.moveNpc(n, t(n.tile.x + step[0]!, n.tile.y + step[1]!), 'walk');
      if (sameTile(cc.world.npc(n.index)?.tile ?? n.tile, w)) {
        walkTarget = null;
        // He faces the centre and drops the prayer a tick after arriving (71 of 118; the rest later or on the empty 14807).
        sched.at(cc.now + 1, settle);
      }
    },
    modifyIncoming(n, hit, cc) {
      if (ending) return 0;
      // Protect from Melee: melee does nothing while it is up (0 in 19 of 19).
      if (hit.style === 'melee' && boss.index === n.index && meleeUp) return 0;
      // P1 hp never reaches 0: the HUD shows 1 and he turns into P2.
      if (hit.damage >= n.hp) {
        endP1(cc);
        return Math.max(0, n.hp - 1);
      }
      return hit.damage;
    },
    onDeath(_n, cc) {
      endP1(cc);
    },
  };

  return {
    boss,
    view: () => ({
      boss, cracks, crackFloor, explosionAt, walkTarget: walkTarget && !sameTile(boss.tile, walkTarget) ? walkTarget : null,
      nextVolley: busy ? -1 : nextSlot(), nextCharge, expendAt, style: style ?? 'magic', ending,
    }),
    controller,
    onTickStart,
    onPlayerHit(damage, label) {
      // A blocked crack stores a healing charge worth its damage (exact 277, within 1 another 244 of 754).
      if (label === 'Ocellus crack' && damage > 0) healCharges += damage;
    },
    onPlayerAttack(cc) {
      // The player's next attack spends them all: a heal splat on the attack's tick (670 of 671).
      if (healCharges <= 0) return;
      cc.healPlayer(healCharges, true);
      healCharges = 0;
    },
    practice(id, cc) {
      c = cc;
      if (ending) return;
      if (id === 'forceMiddle') forceMiddle = true;
      else if (id === 'p1TwoThirds') cc.setNpcHp(boss, Math.floor((boss.maxHp * 2) / 3));
      else if (id === 'p1Quarter') {
        if (thresholds.length > 1) thresholds.shift();
        cc.setNpcHp(boss, Math.floor(boss.maxHp / 4));
      } else if (id === 'p1End') endP1(cc);
    },
    over: () => done,
    state: () => ({ meter, nextVolley: nextSlot(), nextCharge, corner: target(), busy, tour, healCharges, p2 }),
  };
}

