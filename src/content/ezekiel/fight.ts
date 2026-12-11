// Ezekiel's fight (docs/bosses/ezekiel.md): two cleaves, then the Star Explosion with three or four Animated Swords
// to line up on him and dodge, and under 34% the last phase: the middle 3x3 and three bolts of lightning every 11 ticks.

import type { ActorRef, EncounterContext, EncounterInstance, InputPacket, NpcController, NpcState, Tile } from '../../shared';
import {
  AFTER_SPECIAL, AFTER_STUN, AFTER_STUN_CHARGED, ATTACK_SPEED, BASE_LEVELS, BLEED_DAMAGE, BLEED_MAYBE, BLEED_TICKS, BLOCK_AT, BOLTS, BOLT_CYCLES, BURST_EVERY,
  BURST_ORDERS, BURST_SPOT_CYCLES, CHARGED_SWORD_CAP, CLEAVES_BEFORE_SPECIAL, CLEAVE_CYCLES, CLEAVE_MAX, CLEAVE_PRAYED_MAX, DEATH_TICKS, DODGE_REACH, DODGE_SEQ,
  ENRAGE_AT, FALLEN_AT, FALLEN_SEQ, FIRST_BURST, FIRST_CLEAVE, FIXTURES_GONE, FLOOR_STRIKE_CYCLES, GREETING, HEAL_SHARE, LEVEL_CAP, LINES,
  MAGIC_HIT_CYCLES, MAGIC_IMPACT, MAGIC_MAX, MAGIC_TAKEN, MIDDLE, NPC, PLATFORM, PLAYER_START, ROOM_EDGE, ROWS_FROM_PERCENT, SEQ, SIDES, SIZE, SOUND,
  SPECIAL_TICKS, SPOT, STAR_CYCLES, STAR_DAMAGE, STAR_HITS, STAR_REACH, STRENGTHEN, STRENGTHEN_LEVELS, STRIKE_AT, STUN_TICKS, STUN_TICKS_CHARGED, SWORD_DAMAGE,
  SWORD_FLIGHT, SWORD_FOURS, SWORD_FULL, SWORD_GONE, SWORD_HP, SWORD_ROWS, SWORD_STRIKE, VEE_AT, VEE_PARTS, VEE_SEQ, WIND_ON_SWORD, WIND_SPELLS, bossSpawn,
  fixtureSpawn, lastPhaseHp, onStar, room, starRingCycles, swordSpawn, toRoom, underLastPhase,
  type Side, type VeePart,
} from './data';

/** Mechanics option: begin at his last phase (practice). */
export const LAST_PHASE_OPTION = 'startLastPhase';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
type XY = readonly [number, number];
const keyOf = (t: XY): string => `${t[0]},${t[1]}`;
const ref = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const sign = (v: number): number => (v > 0 ? 1 : v < 0 ? -1 : 0);

/** Where a sword flies: along x from the west or east edge, else along y; 3 tiles wide (F). */
export interface Lane {
  readonly axis: 0 | 1;
  readonly low: number;
  readonly high: number;
  readonly to: XY;
}
export const laneOf = ([x, y]: XY): Lane =>
  x === ROOM_EDGE.low || x === ROOM_EDGE.high
    ? { axis: 1, low: y, high: y + 2, to: [ROOM_EDGE.low + ROOM_EDGE.high - x, y] }
    : { axis: 0, low: x, high: x + 2, to: [x, ROOM_EDGE.low + ROOM_EDGE.high - y] };
const inLane = (lane: Lane, t: XY): boolean => t[lane.axis] >= lane.low && t[lane.axis] <= lane.high;
/** He is struck only with all of him in the lane: his 3x3 on its 3 (F: 41 of 41 sets). */
const footprintInLane = (lane: Lane, pos: XY): boolean => pos[lane.axis] === lane.low;
const onPlatform = ([x, y]: XY): boolean => x >= PLATFORM.low && x <= PLATFORM.high && y >= PLATFORM.low && y <= PLATFORM.high;
const inMiddle = ([x, y]: XY): boolean => x >= MIDDLE.low && x <= MIDDLE.high && y >= MIDDLE.low && y <= MIDDLE.high;
const under = (pos: XY, size: number, [x, y]: XY): boolean => x >= pos[0] && x < pos[0] + size && y >= pos[1] && y < pos[1] + size;

/** The 16 tiles round a 3x3 (its south-west tile), clockwise from the middle of the north side (F, 74 cleaves). */
const RING: readonly XY[] = [[1, 3], [2, 3], [3, 3], [3, 2], [3, 1], [3, 0], [3, -1], [2, -1], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1], [-1, 2], [-1, 3], [0, 3]];

export interface Sword {
  readonly npc: NpcState;
  readonly pos: XY;
  readonly lane: Lane;
  readonly comesAt: number;
  readonly fliesAt: number;
  flewAt: number;
}

export type Phase = 'waiting' | 'fighting' | 'last' | 'dead';
export type Next = 'cleave' | 'special' | 'swords';

export interface EzekielState {
  phase: Phase;
  next: Next;
  cleavesLeft: number;
  nextAt: number;
  lastAttackAt: number | null;
  specialUntil: number;
  stunnedUntil: number;
  strengthenUntil: number;
  /** The levels the sim tracks for his Strength / Magic max hits (W: strengthened up to 200%). */
  levels: { attack: number; strength: number; defence: number; magic: number };
  star: { tiles: XY[]; hits: number[] } | null;
  swords: Sword[];
  swordSet: { left: number; size: number; struck: boolean } | null;
  /** Rows of three are in the draw once his hp has been at or under ROWS_FROM_PERCENT; then rows and fours take turns. */
  rowsOn: boolean;
  lastWasRow: boolean;
  /** His side in the last phase. */
  side: Side | null;
  lastPhaseAt: number | null;
  /** The last burst: its tick and the swords left unstruck, one per bolt. */
  burst: { at: number; spared: VeePart[] } | null;
  middleClosed: boolean;
  /** Tick of a sword's / bolt's dodge, and where it put the player. */
  dodges: { tick: number; to: XY }[];
  startTick: number;
  deathTick: number;
  log: { tick: number; what: string }[];
}

export interface EzekielInstance extends EncounterInstance {
  readonly state: EzekielState;
  /** The middle's tiles (room coordinates) a bolt strikes, by the sword it spares, with their depth from him. */
  struckTiles(spared: VeePart): { depth: number; tile: readonly [number, number] }[];
}

interface Task {
  readonly tick: number;
  readonly run: () => void;
}

export function createFight(ctx: EncounterContext): EzekielInstance {
  const startLast = ctx.options[LAST_PHASE_OPTION] === true;
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bossSpawn());
  const bossRef = ref(boss);
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);

  const s: EzekielState = {
    phase: 'waiting', next: 'cleave', cleavesLeft: CLEAVES_BEFORE_SPECIAL, nextAt: Infinity, lastAttackAt: null, specialUntil: -1, stunnedUntil: -1,
    strengthenUntil: -1, levels: { ...BASE_LEVELS }, star: null, swords: [], swordSet: null, rowsOn: false, lastWasRow: false, side: null, lastPhaseAt: null,
    burst: null, middleClosed: false,
    dodges: [], startTick: -1, deathTick: -1, log: [],
  };
  let tasks: Task[] = [];
  let facing = 0;
  let burstSerial = 0;
  let hitAt = -1;
  let struckAt = -1;
  let flySoundAt = -1;
  let fixtures: { npc: NpcState; veePart?: VeePart }[] = [];
  /** The walk click of this tick (room tile) for the dodge; null = none or an attack click. */
  let click: { tick: number; tile: XY | null } = { tick: -1, tile: null };
  const windOn = new Map<number, number>();

  const rng = (): number => ctx.world.rng.next();
  const between = (lo: number, hi: number): number => lo + ctx.world.rng.int(hi - lo);
  const pick = <T>(list: readonly T[]): T => list[ctx.world.rng.int(list.length - 1)]!;
  const later = (now: number, ticks: number, run: () => void): void => void tasks.push({ tick: now + ticks, run });
  const note = (what: string): void => void s.log.push({ tick: ctx.now, what });
  const live = (n: NpcState): NpcState | undefined => ctx.world.npc(n.index);
  const playerXY = (): XY => toRoom(ctx.world.player.tile);
  const centre = (pos: XY): XY => [pos[0] + 1, pos[1] + 1];

  // ---- what he hits for: his levels grow when no sword strikes him (W), the sim scales the max hits with them (UNVERIFIED) ----
  const cleaveMax = (): number => Math.floor((CLEAVE_MAX * s.levels.strength) / BASE_LEVELS.strength);
  const magicMax = (): number => Math.floor((MAGIC_MAX * s.levels.magic) / BASE_LEVELS.magic);

  // ---- the dodge (F, 75 dodges) ----
  /** Where a click this tick takes the player: up to 3 tiles toward it, stopping at a closed tile; null = no dodge. */
  function landing(unsafe: (t: XY) => boolean): XY | null {
    if (click.tick !== ctx.now || !click.tile) return null;
    const bossPos = toRoom(live(boss)?.tile ?? boss.tile);
    let t = playerXY();
    for (let i = 0; i < DODGE_REACH; i++) {
      const next: XY = [t[0] + sign(click.tile[0] - t[0]), t[1] + sign(click.tile[1] - t[1])];
      if (keyOf(next) === keyOf(t) || !onPlatform(next) || (s.middleClosed && !inMiddle(next)) || under(bossPos, SIZE.boss, next)) break;
      t = next;
    }
    const from = playerXY();
    if (keyOf(t) === keyOf(from) || unsafe(t)) return null;
    return t;
  }
  /** Run when a hit reads its tick: true = the player dodged it (placed on the landing tile, rolling). */
  function dodge(unsafe: (t: XY) => boolean): boolean {
    const to = landing(unsafe);
    if (!to) return false;
    const from = playerXY();
    ctx.placePlayer(room(to[0], to[1]));
    ctx.playSeq(PLAYER, Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])) > 1 ? DODGE_SEQ.leap : DODGE_SEQ.step);
    s.dodges.push({ tick: ctx.now, to });
    note('dodge');
    return true;
  }

  // ---- start ----
  function begin(now: number): void {
    s.phase = 'fighting';
    s.startTick = now;
    s.nextAt = now + FIRST_CLEAVE;
    later(now, GREETING, () => s.phase === 'fighting' && ctx.say(boss, pick(LINES.greeting)));
    // Practice: a point under 34%, the last phase follows as after any hit below it.
    if (startLast) ctx.setNpcHp(boss, lastPhaseHp(boss.maxHp));
  }

  const mayWalk = (now: number): boolean => s.phase === 'fighting' && now >= s.specialUntil && now >= s.stunnedUntil && now >= s.strengthenUntil;

  function faceTo(n: NpcState, p: Tile): void {
    ctx.face(n, PLAYER);
    const dx = p.x - (n.tile.x + 1);
    const dy = p.y - (n.tile.y + 1);
    facing = Math.round((Math.atan2(-dx, -dy) * 1024) / Math.PI) & 2047;
  }

  // ---- cleave and magic ----
  function cleaveTiles(n: NpcState): Tile[] {
    const mid = Math.round(facing / 128) % RING.length;
    const safe = new Set([-1, 0, 1].map((d) => (mid + d + RING.length) % RING.length));
    return RING.filter((_, i) => !safe.has(i)).map(([dx, dy]) => ({ x: n.tile.x + dx, y: n.tile.y + dy, plane: n.tile.plane }));
  }

  function cleave(n: NpcState, now: number): void {
    const tiles = cleaveTiles(n);
    ctx.playSeq(bossRef, SEQ.cleave);
    for (const t of tiles) ctx.mapAnim(t, SPOT.cleave, 0, between(CLEAVE_CYCLES.min, CLEAVE_CYCLES.max));
    const p = ctx.world.player.tile;
    // A player under him is hit too (A: 9 of 9, P t4545 / t4817 / t5049).
    if (!tiles.some((t) => t.x === p.x && t.y === p.y) && !under(toRoom(n.tile), SIZE.boss, toRoom(p))) return;
    ctx.queueHit({
      source: bossRef, target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: cleaveMax(), prayed: { minHit: 0, maxHit: CLEAVE_PRAYED_MAX },
      prayerTick: now, applyTick: now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Ezekiel cleave',
    });
  }

  /** W: "If he cannot cleave the tank, he uses a powerful magic attack that targets all players". */
  function magic(now: number, from: XY): void {
    const [id, range, delay] = SOUND.magic;
    ctx.soundAt(room(...centre(from)), id, range, delay);
    ctx.playSeq(bossRef, SEQ.magic);
    ctx.spotAnim(bossRef, SPOT.magic, 0);
    ctx.spotAnim(PLAYER, SPOT.magicHit, 0, MAGIC_HIT_CYCLES);
    ctx.queueHit({
      source: bossRef, target: PLAYER, style: 'magic', maxHit: magicMax(), prayerTick: now + MAGIC_IMPACT, applyTick: now + MAGIC_IMPACT,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Ezekiel magic',
    });
  }

  // ---- the special: Star Explosion and the swords ----
  function starTiles(n: NpcState): XY[] {
    const [cx, cy] = centre(toRoom(n.tile));
    const out: XY[] = [];
    for (let dx = -STAR_REACH; dx <= STAR_REACH; dx++) for (let dy = -STAR_REACH; dy <= STAR_REACH; dy++) {
      const t: XY = [cx + dx, cy + dy];
      if (onStar(dx, dy) && onPlatform(t)) out.push(t);
    }
    return out;
  }

  function special(n: NpcState, now: number): void {
    faceTo(n, ctx.world.player.tile);
    s.specialUntil = now + SPECIAL_TICKS;
    ctx.say(n, pick(LINES.special));
    ctx.playSeq(bossRef, SEQ.special);
    ctx.spotAnim(bossRef, SPOT.special, 0);
    const mid = room(...centre(toRoom(n.tile)));
    for (const [id, range, delay] of SOUND.special) ctx.soundAt(mid, id, range, delay);
    const tiles = starTiles(n);
    s.star = { tiles, hits: STAR_HITS.map((t) => now + t) };
    const [cx, cy] = centre(toRoom(n.tile));
    for (const t of tiles) {
      const ring = starRingCycles(Math.max(Math.abs(t[0] - cx), Math.abs(t[1] - cy)));
      SPOT.star.forEach((id, i) => ctx.mapAnim(room(t[0], t[1]), id, 0, STAR_CYCLES[i]! + ring));
    }
    const taken = new Set(tiles.map(keyOf));
    for (const t of STAR_HITS) {
      later(now, t, () => {
        if (s.phase !== 'fighting') return;
        if (taken.has(keyOf(playerXY()))) {
          ctx.queueHit({
            source: bossRef, target: PLAYER, style: 'typeless', minHit: STAR_DAMAGE.min, maxHit: STAR_DAMAGE.max, prayerTick: ctx.now, applyTick: ctx.now,
            accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Ezekiel star explosion',
          });
        }
        if (t === STAR_HITS[STAR_HITS.length - 1]) s.star = null;
      });
    }
    // All of a set come at once; three fly one a tick after the other, in their row's order (F, 19 rows).
    const row = s.rowsOn && !s.lastWasRow;
    s.lastWasRow = row;
    const config = row ? pick(SWORD_ROWS) : pick(SWORD_FOURS);
    s.swordSet = { left: config.length, size: config.length, struck: false };
    config.forEach((pos, i) => summonSword(pos, now, SWORD_FLIGHT + (config.length === 3 ? i : 0)));
  }

  function summonSword(pos: XY, now: number, flight: number): void {
    const npc = ctx.spawnNpc(swordSpawn(room(pos[0], pos[1])));
    const sword: Sword = { npc, pos, lane: laneOf(pos), comesAt: now, fliesAt: now + flight, flewAt: -1 };
    s.swords.push(sword);
    later(now, flight, () => flySword(sword));
  }

  function removeSword(sword: Sword): void {
    s.swords = s.swords.filter((o) => o !== sword);
    if (live(sword.npc)) ctx.despawnNpc(sword.npc);
  }

  /** It crosses the room in a tick (F: its tile changes from one edge to the other, never between). */
  function flySword(sword: Sword): void {
    const now = ctx.now;
    const actor = live(sword.npc);
    if (!actor || s.phase !== 'fighting') return;
    const charge = SWORD_HP - actor.hp;
    sword.flewAt = now;
    ctx.moveNpc(actor, room(sword.lane.to[0], sword.lane.to[1]), 'run');
    const b = live(boss);
    if (flySoundAt !== now && b) {
      flySoundAt = now;
      ctx.soundAt(room(...centre(toRoom(b.tile))), pick(SOUND.swordFly), 10);
    }
    const flying = s.swords.filter((o) => o.fliesAt === now);
    // One hit a tick, however many fly through the player (F, 5 of 5; P 22 of 22); a four's lane hits harder than a row's sword.
    const p = playerXY();
    if (hitAt !== now && inLane(sword.lane, p)) {
      hitAt = now;
      const range = s.swordSet?.size === 4 ? SWORD_DAMAGE.four : SWORD_DAMAGE.row;
      const over = flying.filter((o) => inLane(o.lane, p)).map((o) => SWORD_HP - (live(o.npc)?.hp ?? SWORD_HP));
      const extra = Math.max(charge, ...over);
      const roll = Math.min(CHARGED_SWORD_CAP, between(range.min, range.max) + extra);
      ctx.queueHitIf({
        source: ref(actor), target: PLAYER, style: 'typeless', minHit: roll, maxHit: roll, prayerTick: now, applyTick: now,
        accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Animated Sword',
      }, () => {
        if (dodge((t) => flying.some((o) => inLane(o.lane, t)))) return true;
        // W: "inflicting a bleed of 2"; F: 6, 11 and 16 ticks on, and others by chance.
        const ticks = [...BLEED_TICKS, ...BLEED_MAYBE.filter(([, chance]) => rng() < chance).map(([t]) => t)];
        for (const t of ticks) {
          later(ctx.now, t, () => {
            if (s.phase === 'dead') return;
            ctx.queueHit({
              source: bossRef, target: PLAYER, style: 'typeless', minHit: BLEED_DAMAGE, maxHit: BLEED_DAMAGE, prayerTick: ctx.now, applyTick: ctx.now,
              accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Bleed',
            });
          });
        }
        return false;
      });
    }
    if (b && !b.dead && footprintInLane(sword.lane, toRoom(b.tile))) strike(b, actor, now);
    later(now, SWORD_GONE, () => removeSword(sword));
    const set = s.swordSet;
    if (!set) return;
    set.left--;
    if (set.left > 0 || set.struck) return;
    if (set.size === 3) carryOn(now);
    else strengthen(now);
  }

  /** A row of three that flew by him: no heal, his cleaves go on on their beat (F: 1 row of 1). */
  function carryOn(now: number): void {
    s.next = 'cleave';
    s.cleavesLeft = CLEAVES_BEFORE_SPECIAL;
    s.nextAt = Math.max(now + 1, (s.lastAttackAt ?? now) + ATTACK_SPEED);
  }

  /** A sword strikes him: one splat a tick on, all that flew through him, and he is stunned (F: "Agh!" the tick it flies). */
  function strike(b: NpcState, actor: NpcState, now: number): void {
    if (struckAt !== now) {
      struckAt = now;
      const through = s.swords.filter((o) => o.fliesAt === now && footprintInLane(o.lane, toRoom(b.tile)));
      const damage = through.reduce((sum, o) => sum + between(SWORD_STRIKE.min, SWORD_STRIKE.max) + (SWORD_HP - (live(o.npc)?.hp ?? SWORD_HP)), 0);
      later(now, 1, () => {
        const target = live(boss);
        if (target && !target.dead) ctx.damageNpc(target, damage, ref(actor));
      });
    }
    const set = s.swordSet;
    if (!set || set.struck) return;
    set.struck = true;
    // A four with a fully charged sword through him stuns him longer (A: 9 of 9); its charge is read before this tick's hits.
    const full = set.size === 4 && s.swords.some((o) => o.fliesAt === now && footprintInLane(o.lane, toRoom(b.tile)) && SWORD_HP - (live(o.npc)?.hp ?? SWORD_HP) >= SWORD_FULL);
    const stun = full ? STUN_TICKS_CHARGED : STUN_TICKS;
    ctx.say(b, LINES.stunned);
    for (const [id, range, delay] of SOUND.stunned) ctx.soundAt(room(...centre(toRoom(b.tile))), id, range, delay);
    later(now, 1, () => { for (const [id, range, delay] of SOUND.struck) ctx.soundAt(room(...centre(toRoom(b.tile))), id, range, delay); });
    ctx.playSeq(bossRef, SEQ.stunned);
    s.stunnedUntil = now + stun;
    later(now, stun, () => s.phase === 'fighting' && ctx.playSeq(bossRef, SEQ.recover));
    s.next = 'cleave';
    s.cleavesLeft = CLEAVES_BEFORE_SPECIAL;
    s.nextAt = now + (full ? AFTER_STUN_CHARGED : AFTER_STUN);
    note('stunned');
  }

  /** W: no sword struck him: he heals and his levels (but Ranged) rise. */
  function strengthen(now: number): void {
    if (s.phase !== 'fighting') return;
    s.strengthenUntil = now + STRENGTHEN.say + STRENGTHEN.hold;
    later(now, STRENGTHEN.say, () => {
      if (s.phase !== 'fighting') return;
      ctx.say(boss, LINES.strengthen);
      ctx.playSeq(bossRef, SEQ.strengthen);
      for (const id of SPOT.heal) ctx.spotAnim(bossRef, id, 0);
    });
    later(now, STRENGTHEN.heal, () => {
      const b = live(boss);
      if (s.phase !== 'fighting' || !b || b.dead) return;
      ctx.heal(b, Math.floor(b.maxHp * HEAL_SHARE), true);
      for (const k of ['attack', 'strength', 'defence', 'magic'] as const) {
        s.levels[k] = Math.min(Math.floor(BASE_LEVELS[k] * LEVEL_CAP[k]), s.levels[k] + between(STRENGTHEN_LEVELS.min, STRENGTHEN_LEVELS.max));
      }
    });
    s.next = 'cleave';
    s.cleavesLeft = CLEAVES_BEFORE_SPECIAL;
    s.nextAt = now + STRENGTHEN.next;
    note('strengthen');
  }

  // ---- the last phase ----
  const forward = (facingAngle: number): XY => (facingAngle === 1536 ? [1, 0] : facingAngle === 512 ? [-1, 0] : facingAngle === 1024 ? [0, 1] : [0, -1]);
  const leftOf = (f: XY): XY => [-f[1], f[0]];

  /** The middle's tiles a bolt strikes, by the sword it spares: the tip spared = the two rows nearest him, a side spared = all but that side's two far tiles (F, 96 bolts). */
  function struckTiles(spared: VeePart): { depth: number; tile: XY }[] {
    const side = SIDES[s.side ?? 'west'];
    const f = forward(side.facing);
    const l = leftOf(f);
    const out: { depth: number; tile: XY }[] = [];
    for (let depth = 0; depth < 3; depth++) for (let k = -1; k <= 1; k++) {
      if (spared === 'tip' && depth === 2) continue;
      if (spared === 'left' && k === 1 && depth > 0) continue;
      if (spared === 'right' && k === -1 && depth > 0) continue;
      out.push({ depth, tile: [31 + f[0] * (depth - 1) + l[0] * k, 31 + f[1] * (depth - 1) + l[1] * k] });
    }
    return out;
  }

  function beginLastPhase(b: NpcState, now: number): void {
    s.phase = 'last';
    s.star = null;
    for (const sw of [...s.swords]) removeSword(sw);
    s.nextAt = Infinity;
    // The side of the middle he is nearest; of sides as near, the first (west) (F, 3 of 3).
    const from = toRoom(b.tile);
    let best: Side | null = null;
    let bestD = Infinity;
    for (const k of Object.keys(SIDES) as Side[]) {
      const d = Math.max(Math.abs(SIDES[k].pos[0] - from[0]), Math.abs(SIDES[k].pos[1] - from[1]));
      if (d < bestD) { best = k; bestD = d; }
    }
    s.side = best;
    const side = SIDES[best!];
    ctx.moveNpc(b, room(side.pos[0], side.pos[1]), 'run');
    ctx.faceAngle(b, side.facing, true);
    ctx.playSeq(bossRef, SEQ.walk);
    later(now, ENRAGE_AT, () => {
      const e = live(boss);
      if (!e || e.dead) return;
      ctx.playSeq(bossRef, SEQ.enrage);
      for (const id of SPOT.enrage) ctx.spotAnim(bossRef, id, 0);
    });
    later(now, BLOCK_AT, closeMiddle);
    later(now, FALLEN_AT, () => { bringIntoMiddle(); dropSwords(); });
    later(now, VEE_AT, raiseVee);
    later(now, FIRST_BURST, () => lightning(burstSerial));
    note('last');
  }

  /** The 9x9 but its middle 3x3 closes (F: object 26209 blockers). */
  function closeMiddle(): void {
    for (let x = PLATFORM.low; x <= PLATFORM.high; x++) for (let y = PLATFORM.low; y <= PLATFORM.high; y++) if (!inMiddle([x, y])) ctx.setBlocked(room(x, y), true);
    s.middleClosed = true;
    const b = live(boss);
    if (!b || b.dead) return;
    ctx.spotAnim(bossRef, SPOT.finaleLoop, 0);
    const [id, range, delay] = SOUND.close;
    ctx.soundAt(room(...centre(toRoom(b.tile))), id, range, delay);
  }
  function openMiddle(): void {
    if (!s.middleClosed) return;
    for (let x = PLATFORM.low; x <= PLATFORM.high; x++) for (let y = PLATFORM.low; y <= PLATFORM.high; y++) if (!inMiddle([x, y])) ctx.setBlocked(room(x, y), false);
    s.middleClosed = false;
  }
  /** W: "bringing all players into a 3x3 arena" (F: on the nearest middle tile as the swords drop). */
  function bringIntoMiddle(): void {
    const p = playerXY();
    if (inMiddle(p)) return;
    const clamp = (v: number): number => Math.min(MIDDLE.high, Math.max(MIDDLE.low, v));
    ctx.placePlayer(room(clamp(p[0]), clamp(p[1])));
  }
  function dropSwords(): void {
    const side = SIDES[s.side!];
    for (const x of [27, 30, 33]) for (const y of [27, 30, 33]) {
      if ((x === 30 && y === 30) || (x === side.pos[0] && y === side.pos[1])) continue;
      const seq = FALLEN_SEQ[keyOf([x, y])]!;
      const npc = ctx.spawnNpc(fixtureSpawn(NPC.fallen, room(x, y), SIZE.fallen, seq.hold));
      ctx.playSeq(ref(npc), seq.drop);
      fixtures.push({ npc });
    }
  }
  /** The V under him: the tip in front of his middle toward the players, the others at his sides (F). */
  function raiseVee(): void {
    const side = SIDES[s.side!];
    const [cx, cy] = centre(side.pos);
    const f = forward(side.facing);
    const l = leftOf(f);
    const tiles: Record<VeePart, XY> = { tip: [cx + f[0], cy + f[1]], left: [cx + l[0], cy + l[1]], right: [cx - l[0], cy - l[1]] };
    for (const part of VEE_PARTS) {
      const npc = ctx.spawnNpc(fixtureSpawn(NPC.lightning, room(tiles[part][0], tiles[part][1]), SIZE.lightning, VEE_SEQ[part].hold, side.facing));
      ctx.playSeq(ref(npc), VEE_SEQ[part].rise);
      fixtures.push({ npc, veePart: part });
    }
    for (const [id, range, delay] of SOUND.vee) ctx.soundAt(room(31, 31), id, range, delay);
  }

  /** W: each burst has each pattern once, the tip's never last; three bolts a tick apart, each on the tiles its unstruck sword spares. */
  function lightning(serial: number): void {
    const b = live(boss);
    const now = ctx.now;
    if (!b || b.dead || s.phase !== 'last' || serial !== burstSerial) return;
    const spared = [...pick(BURST_ORDERS)];
    s.burst = { at: now, spared };
    spared.forEach((sp, slot) => {
      for (const part of VEE_PARTS) {
        if (part === sp) continue;
        const sw = fixtures.find((f) => f.veePart === part);
        if (sw) ctx.spotAnim(ref(sw.npc), VEE_SEQ[part].struck, 0, slot * BOLT_CYCLES);
        ctx.soundAt(room(31, 31), SOUND.lit[part], 15, slot * BOLT_CYCLES);
      }
      for (const { depth, tile } of struckTiles(sp)) {
        ctx.mapAnim(room(tile[0], tile[1]), pick(SPOT.lightning), 0, FLOOR_STRIKE_CYCLES + slot * BOLT_CYCLES + depth * 2);
      }
      ctx.soundAt(room(31, 31), SOUND.bolts, 15, 120 + slot * BOLT_CYCLES);
      later(now, STRIKE_AT + slot, () => {
        if (s.phase !== 'last' || serial !== burstSerial) return;
        const struck = new Set(struckTiles(sp).map((e) => keyOf(e.tile)));
        if (!struck.has(keyOf(playerXY()))) return;
        const bolt = BOLTS[slot]!;
        ctx.queueHitIf({
          source: bossRef, target: PLAYER, style: 'magic', minHit: bolt.min, maxHit: bolt.max, prayed: bolt.prayed, prayerTick: ctx.now, applyTick: ctx.now,
          accuracy: 'always', blockedByPrayer: true, capped: true, label: 'Ezekiel lightning',
        }, () => dodge((t) => struck.has(keyOf(t))));
      });
    });
    ctx.soundAt(room(...centre(toRoom(b.tile))), SOUND.burst, 15, 225);
    ctx.spotAnim(bossRef, SPOT.burst, 0, BURST_SPOT_CYCLES);
    later(now, BURST_EVERY, () => lightning(serial));
    note('burst');
  }

  // ---- the boss's turn ----
  function bossTurn(n: NpcState, c: EncounterContext): void {
    const now = c.now;
    // Tasks first (they run on the tick they are due, in the order made), then the beat.
    for (let guard = 0; guard < 64; guard++) {
      const i = tasks.findIndex((t) => t.tick <= now);
      if (i < 0) break;
      const [due] = tasks.splice(i, 1);
      due!.run();
    }
    if (n.dead) return;
    const p = c.world.player;
    if (s.phase === 'waiting') begin(now);
    // A: rows join the draw once he has been at or under 80% (floored percent).
    if (!s.rowsOn && Math.floor((n.hp * 100) / n.maxHp) <= ROWS_FROM_PERCENT) s.rowsOn = true;
    // A: once he is under 34% (a special's still ticks first); n.hp here holds last tick's hits, so this is the tick after.
    if (s.phase === 'fighting' && underLastPhase(n.hp, n.maxHp) && now >= s.specialUntil) {
      s.lastPhaseAt = now;
      beginLastPhase(n, now);
    }
    if (s.phase !== 'fighting' || p.dead) return;
    // In reach: beside him or under him (P t4817 / t5049: a player under him is cleaved, he does not step).
    const adjacent = (): boolean => c.world.distance({ ...n.tile, size: SIZE.boss }, { ...p.tile, size: 1 }) <= 1;
    if (now < s.nextAt) {
      if (mayWalk(now) && !adjacent()) c.stepToward(n, p.tile);
      return;
    }
    // P t4538-t4539: out of reach on his beat he steps; a step into reach cleaves from the new tile that tick, else the
    // magic attack comes the tick after the beat (he steps then too).
    const from = toRoom(n.tile);
    if (s.next !== 'special' && !adjacent()) {
      if (!mayWalk(now)) return;
      c.stepToward(n, p.tile);
      if (!adjacent() && now === s.nextAt) return;
    }
    s.lastAttackAt = now;
    if (s.next === 'special') {
      special(n, now);
      s.next = 'swords';
      s.cleavesLeft = CLEAVES_BEFORE_SPECIAL;
      s.nextAt = now + AFTER_SPECIAL;
      note('special');
      return;
    }
    s.cleavesLeft--;
    if (s.next === 'cleave' && s.cleavesLeft === 0) s.next = 'special';
    s.nextAt = s.next === 'swords' && s.cleavesLeft === 0 ? Infinity : now + ATTACK_SPEED;
    faceTo(n, p.tile);
    if (adjacent()) {
      cleave(n, now);
      note('cleave');
    } else {
      magic(now, from);
      note('magic');
    }
  }

  const bossController: NpcController = {
    tick: bossTurn,
    // W: ~85% of incoming magic is resisted. His 25% earth weakness is not modelled (UNVERIFIED).
    modifyIncoming: (_n, hit) => (hit.style === 'magic' ? Math.floor(hit.damage * MAGIC_TAKEN) : hit.damage),
    onDeath(n, c) {
      s.phase = 'dead';
      s.deathTick = c.now;
      s.star = null;
      s.burst = null;
      tasks = [];
      c.playSeq(bossRef, SEQ.death);
      c.say(n, LINES.death);
      for (const sw of [...s.swords]) removeSword(sw);
      for (const f of fixtures) if (f.veePart) c.playSeq(ref(f.npc), VEE_SEQ[f.veePart].fall);
      openMiddle();
      // A sword stands where he stood; the others are gone a tick on (F, 4 of 4).
      const left = ctx.spawnNpc(fixtureSpawn(NPC.deathSword, n.tile, SIZE.deathSword, SEQ.deathSword));
      fixtures.push({ npc: left });
      later(c.now, FIXTURES_GONE, () => { for (const f of fixtures) if (f.npc !== left && live(f.npc)) ctx.despawnNpc(f.npc); });
      later(c.now, DEATH_TICKS, () => { for (const f of fixtures) if (live(f.npc)) ctx.despawnNpc(f.npc); });
      later(c.now, DEATH_TICKS, () => live(boss) && ctx.despawnNpc(boss));
    },
  };

  /** The sword: he cannot be killed, only charged by what is dealt (W); wind spells deal 125% more (W, F: and always max). */
  const swordController: NpcController = {
    tick() {},
    modifyIncoming(n, hit) {
      const windTick = windOn.get(n.index);
      const wind = hit.style === 'magic' && windTick !== undefined && ctx.now - windTick <= 6;
      return Math.max(0, Math.min(wind ? Math.floor(hit.damage * WIND_ON_SWORD) : hit.damage, n.hp - 1));
    },
  };
  const idle: NpcController = { tick() {} };

  return {
    state: s,
    struckTiles,
    controller(n) {
      if (n.index === boss.index) return bossController;
      if (n.spawn.npcId === NPC.sword) return swordController;
      return idle;
    },
    onPacket(p: InputPacket) {
      if (p.kind === 'walk') click = { tick: ctx.now, tile: toRoom({ x: p.x, y: p.y, plane: 0 }) };
      else if (p.kind === 'opnpc' || p.kind === 'cast') click = { tick: ctx.now, tile: null };
      return false;
    },
    onPlayerAttack(target, _c, spell) {
      if (target.spawn.npcId === NPC.sword && spell !== undefined && WIND_SPELLS.has(spell)) windOn.set(target.index, ctx.now);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + DEATH_TICKS ? 'won' : 'running';
    },
    practice(id, c) {
      const b = live(boss);
      if (!b || b.dead) return;
      if (id === 'start') {
        c.placePlayer(PLAYER_START);
      } else if (id === 'last') {
        if (s.phase === 'waiting') begin(c.now);
        if (s.phase === 'fighting') c.setNpcHp(b, lastPhaseHp(b.maxHp));
      } else if (id === 'special') {
        if (s.phase === 'fighting' && s.swords.length === 0 && s.next !== 'swords') {
          s.next = 'special';
          s.nextAt = c.now;
        }
      } else if (id === 'lightning') {
        if (s.phase === 'last' && fixtures.some((f) => f.veePart)) {
          burstSerial++;
          const serial = burstSerial;
          later(c.now, 0, () => lightning(serial));
        }
      }
    },
  };
}
