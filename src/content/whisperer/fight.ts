// The running Whisperer fight (docs/bosses/whisperer.md): volleys and tentacles, her melee, the three specials
// (corrupted seeds, screech, soul siphon) with the Shadow Realm, the bind and chase, sanity and the enrage.
// The Shadow Realm is the copy of the arena 256 tiles west (region 9571): the blackstone fragment moves you and
// her there and back; the specials' adds and locs exist in both copies.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitSpec, InputPacket, NpcController, NpcState, Tile } from '../../shared';
import { Collision } from '../../shared';
import {
  AFTER, AFTER_MELEE, ALL_DIRS, BIND_CANCEL_HP, BIND_FLIGHT, BIND_FLIGHT_END, BIND_LAND, BOSS_TILE, CHASE, CHASE_END, COLUMN_HIT, COLUMN_HP,
  COLUMN_MEDIUM_CHANCE, COLUMN_TILES, DEATH_DESPAWN, ENRAGE, ENRAGE_HEAL, FRAGMENT, INSANE_TICKS, LOC, LOC_SHAPE, MAX_HIT, MELEE, NPC, MESSAGES,
  MODES, MODE_OPTION, PLAYER_START, PLUS_BELOW, PLUS_DIRS, ROTATIONS, SANITY, SCREECHES, SCREECH_DAMAGE, SCREECH_FLIGHT, SCREECH_TILE,
  SEEDS_SKIP_BIND, SEED_DANGER, SEED_HATCH, SEED_LAYOUTS, SEED_PERFECT_SANITY, SEED_TIMER, SEQ, SHOTS, SHOT_FLIGHT, SHOT_LAND, SOUL_CHANT,
  SOUL_EFFECT, SOUL_FAIL, SOUL_RESULT, SOUL_SAY_EVERY, SOUL_SAY_FIRST, SOUL_SETS, SOUL_TILES, SOUL_TILES_AWAKENED, SOUND, SPEC, SPECIAL_TAKEN,
  SPOT, TENTACLE, TENTACLE_DAMAGE, THRESHOLDS, X_DIRS, awakenedXDirs, below, bossSpawn, columnShadow, columnSpawn, isShadow, seedLayout,
  soulSpawn, tentacleSpawn, toReal, toShadow, volleyGap, volleyPattern,
  type Mode, type Phrase, type Special, type Style,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (p: Tile): string => `${p.x},${p.y}`;
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const MELEE_LABEL = 'The Whisperer melee';

export interface WhispererOptions {
  readonly mode: Mode;
}

export function readOptions(o: EncounterOptions): WhispererOptions {
  return { mode: MODES.find((m) => m === o[MODE_OPTION]) ?? 'Normal' };
}

export type Phase = 'fight' | 'special' | 'bind' | 'enrage' | 'dying' | 'won';

export interface Tentacles { readonly spawn: number; readonly hit: number; readonly lines: Tile[]; readonly npcs: NpcState[] }
export interface Shot { readonly land: number; readonly style: Style }
export interface Column { readonly tile: Tile; hp: number; readonly max: number; real: NpcState | null; shadow: NpcState | null }
export interface Soul { readonly tile: Tile; readonly phrase: Phrase; real: NpcState | null; shadow: NpcState | null; killed: boolean }
export interface Seeds { readonly weak: Tile[]; readonly danger: Tile[]; readonly spawn: number; readonly end: number; readonly squashed: Set<string>; perfect: boolean; over: boolean }

/** Her state, for the tests and an add-on to read. */
export interface WhispererState {
  phase: Phase;
  boss: NpcState;
  specialsDone: number;
  rotation: readonly Special[];
  /** Special running, and the tick it started. */
  special: Special | null;
  specialStart: number;
  /** Next attack slot (volley, melee or special); -1 = none. */
  nextAttack: number;
  shots: Shot[];
  tentacles: Tentacles[];
  inShadow: boolean;
  /** Tick you last changed realm (the drain counts from it). */
  realmEntered: number;
  realmOpen: boolean;
  toggleAt: number;
  sanity: number;
  insaneAt: number;
  seeds: Seeds | null;
  columns: Column[];
  screechesDone: number;
  souls: Soul[];
  /** Bind: projectile tick, landing tick, chase window. */
  bind: { readonly cast: number; readonly land: number; readonly from: number; walk: number; last: number } | null;
  enrageStart: number;
  enrageAttacks: number;
  deathTick: number;
  force: Special | 'enrage' | null;
  log: { tick: number; what: string; tile?: Tile }[];
}

export type WhispererInstance = EncounterInstance & { readonly state: WhispererState; readonly opts: WhispererOptions };

export function createFight(ctx: EncounterContext): WhispererInstance {
  const opts = readOptions(ctx.options);
  const mode = opts.mode;
  const schedule: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void): void => void schedule.push({ tick, run });
  const rng = (c: EncounterContext) => c.world.rng;
  const roll = (c: EncounterContext, [a, b]: readonly [number, number]): number => a + rng(c).int(b - a);
  const live = (c: EncounterContext): NpcState => c.world.npc(s.boss.index) ?? s.boss;
  const centre = (n: NpcState): Tile => ({ x: n.tile.x + (n.spawn.size >> 1), y: n.tile.y + (n.spawn.size >> 1), plane: n.tile.plane });
  const here = (p: Tile): Tile => (s.inShadow ? toShadow(p) : p);

  ctx.placePlayer(PLAYER_START);
  const s: WhispererState = {
    phase: 'fight', boss: ctx.spawnNpc(bossSpawn(mode)), specialsDone: 0, rotation: ROTATIONS[ctx.world.rng.int(1)]!,
    special: null, specialStart: -1, nextAttack: ctx.now + 1, shots: [], tentacles: [], inShadow: false, realmEntered: -1, realmOpen: false,
    toggleAt: -1, sanity: 100, insaneAt: -1, seeds: null, columns: [], screechesDone: 0, souls: [], bind: null,
    enrageStart: -1, enrageAttacks: 0, deathTick: -1, force: null, log: [],
  };
  ctx.setTarget(s.boss, PLAYER);
  ctx.setBossBarExtra({ value: s.sanity, max: 100 });

  const typeless = (c: EncounterContext, label: string, min: number, max: number, tick: number): void => {
    const spec: HitSpec = {
      source: refOf(s.boss), target: PLAYER, style: 'typeless', minHit: min, maxHit: max, prayerTick: tick, applyTick: tick,
      accuracy: 'always', blockedByPrayer: false, capped: false, label,
    };
    c.queueHit(spec);
  };
  const setSanity = (c: EncounterContext, v: number): void => {
    s.sanity = Math.max(0, Math.min(100, v));
    c.setBossBarExtra({ value: s.sanity, max: 100 });
    if (s.sanity === 0 && s.insaneAt < 0) {
      s.insaneAt = c.now;
      c.message(MESSAGES.insane);
    } else if (s.sanity > 0) s.insaneAt = -1;
  };

  // ---- the realm (whisperer.md 6) ----

  /** Move you and her to the other copy of the arena. */
  const swapRealm = (c: EncounterContext, shadow: boolean): void => {
    if (s.inShadow === shadow) return;
    s.inShadow = shadow;
    const p = c.world.player.tile;
    c.placePlayer(shadow ? toShadow(p) : toReal(p));
    const b = live(c);
    c.moveNpc(b, shadow ? toShadow(b.tile) : toReal(b.tile), 'teleport');
    if (shadow) setSanity(c, s.sanity - SANITY[mode].drain);
    s.realmEntered = c.now;
    s.log.push({ tick: c.now, what: shadow ? 'shadow' : 'real' });
  };
  const openRealm = (c: EncounterContext): void => {
    s.realmOpen = true;
    c.message(MESSAGES.pulses);
  };
  const closeRealm = (c: EncounterContext): void => {
    if (!s.realmOpen) return;
    s.realmOpen = false;
    c.message(MESSAGES.fades);
  };

  // ---- volleys and tentacles (whisperer.md 2, 3) ----

  const shoot = (c: EncounterContext, style: Style, k: number): void => {
    const b = live(c);
    c.playSeq(refOf(b), (style === 'ranged' ? SEQ.ranged : SEQ.magic)[k % 2]!);
    c.projectile({
      spotAnimId: style === 'ranged' ? SPOT.ranged : SPOT.magic, source: refOf(b), sourceTile: centre(b), target: PLAYER,
      startCycle: SHOT_FLIGHT.start, endCycle: SHOT_FLIGHT.end, startHeight: SHOT_FLIGHT.startHeight, endHeight: SHOT_FLIGHT.endHeight,
      slope: SHOT_FLIGHT.slope, progress: SHOT_FLIGHT.progress,
    });
    const land = c.now + SHOT_LAND;
    c.queueHit({
      source: refOf(b), target: PLAYER, style, maxHit: MAX_HIT[mode][style], prayerTick: land, applyTick: land, accuracy: 'roll',
      blockedByPrayer: true, capped: true, label: `The Whisperer ${style}`,
    });
    if (style === 'magic') at(land, (cc) => cc.spotAnim(PLAYER, SPOT.magicImpact, 100));
    s.shots.push({ land, style });
    s.log.push({ tick: c.now, what: style });
  };

  const inMelee = (c: EncounterContext): boolean => {
    const b = live(c);
    return c.world.inMeleeRange({ ...b.tile, size: b.spawn.size }, { ...c.world.player.tile, size: 1 });
  };

  const melee = (c: EncounterContext): void => {
    const b = live(c);
    c.faceTile(b, c.world.player.tile);
    c.playSeq(refOf(b), SEQ.melee);
    const m = MELEE[mode];
    c.queueHit({
      source: refOf(b), target: PLAYER, style: 'melee', meleeType: 'crush', minHit: m.unprayed[0], maxHit: m.unprayed[1],
      prayed: { minHit: m.prayed[0], maxHit: m.prayed[1] }, prayerTick: c.now, applyTick: c.now, accuracy: 'always',
      blockedByPrayer: false, capped: false, label: MELEE_LABEL,
    });
    s.log.push({ tick: c.now, what: 'melee' });
  };

  /** Tentacles: centre 4 from your tile in each direction whose 3x3 is on the floor and off her. */
  const tentacles = (c: EncounterContext, dirs: readonly (readonly [number, number])[], lanes: readonly number[] = [0]): void => {
    const target = c.world.player.tile;
    const b = live(c);
    const free = (x: number, y: number): boolean => {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const tx = x + dx, ty = y + dy;
          if (c.world.collision.flags(tx, ty, target.plane) & Collision.BlockMovementFull) return false;
          if (tx >= b.tile.x && tx < b.tile.x + b.spawn.size && ty >= b.tile.y && ty < b.tile.y + b.spawn.size) return false;
        }
      }
      return true;
    };
    const lines: Tile[] = [];
    const npcs: NpcState[] = [];
    for (const [dx, dy] of dirs) {
      for (const lane of lanes) {
        // A lane shifts a straight tentacle sideways (awakened rows of three).
        const ox = dy !== 0 && dx === 0 ? lane : 0, oy = dx !== 0 && dy === 0 ? lane : 0;
        const cx = target.x + ox + dx * TENTACLE.reach, cy = target.y + oy + dy * TENTACLE.reach;
        if (!free(cx, cy)) continue;
        const n = c.spawnNpc(tentacleSpawn({ x: cx - 1, y: cy - 1, plane: target.plane }));
        const aim: Tile = { x: target.x + ox, y: target.y + oy, plane: target.plane };
        c.faceTile(n, aim, true);
        c.playSeq(refOf(n), SEQ.tentacleSpawn);
        c.spotAnim(refOf(n), SPOT.tentacleSpawn, 0);
        npcs.push(n);
        for (let k = 0; k < TENTACLE.reach; k++) lines.push({ x: aim.x + dx * k, y: aim.y + dy * k, plane: target.plane });
      }
    }
    if (npcs.length === 0) return;
    const t: Tentacles = { spawn: c.now, hit: c.now + TENTACLE.hit, lines, npcs };
    s.tentacles.push(t);
    s.log.push({ tick: c.now, what: `tentacles ${npcs.length}`, tile: target });
    at(c.now + TENTACLE.attack, (cc) => t.npcs.forEach((n) => (cc.playSeq(refOf(n), SEQ.tentacleAttack), cc.spotAnim(refOf(n), SPOT.tentacleAttack, 0))));
    at(c.now + TENTACLE.splash, (cc) => {
      const seen = new Set<string>();
      for (const [i, p] of t.lines.entries()) {
        const k = i % TENTACLE.reach;
        if (seen.has(`${key(p)},${k}`)) continue;
        seen.add(`${key(p)},${k}`);
        cc.mapAnim(p, SPOT.splash[TENTACLE.reach - 1 - k]!, 0, 5 * (TENTACLE.reach - k));
      }
      cc.soundAt(target, SOUND.splash, 5, 21);
    });
    at(c.now + TENTACLE.gone, (cc) => {
      t.npcs.forEach((n) => cc.despawnNpc(n));
      s.tentacles = s.tentacles.filter((x) => x !== t);
    });
  };

  const volleyTentacles = (c: EncounterContext): void => {
    const done = s.specialsDone;
    const b = live(c);
    if (mode === 'Normal') return tentacles(c, below(b.hp, b.maxHp, PLUS_BELOW) && rng(c).int(1) === 1 ? PLUS_DIRS : X_DIRS);
    // Awakened: the X of seven; after four specials sometimes rows of three either side (rsprox-3299 15959).
    if (done >= 4 && rng(c).int(1) === 1) return tentacles(c, rng(c).int(1) === 1 ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]], [-1, 0, 1]);
    tentacles(c, awakenedXDirs(rng(c).int(1) === 1));
  };

  const volley = (c: EncounterContext): void => {
    const boss = live(c);
    const pattern = volleyPattern(mode, s.specialsDone, boss.hp, boss.maxHp);
    const a: Style = rng(c).int(1) === 0 ? 'ranged' : 'magic';
    const b: Style = a === 'ranged' ? 'magic' : 'ranged';
    const start = c.now;
    const next = start + volleyGap(boss.hp, boss.maxHp);
    s.nextAttack = next;
    const fire = (k: number) => (cc: EncounterContext): void => {
      if (s.phase !== 'fight' || s.nextAttack !== next) return;
      // Stepping beside her mid-volley turns the rest into her melee (wiki).
      if (inMelee(cc)) {
        melee(cc);
        s.nextAttack = cc.now + AFTER_MELEE;
        return;
      }
      shoot(cc, pattern[k] === 'A' ? a : b, k);
      if (k === pattern.length - 1) at(cc.now + 2, (c2) => s.phase === 'fight' && volleyTentacles(c2));
      else at(cc.now + 1, fire(k + 1));
    };
    fire(0)(c);
  };

  // ---- specials (whisperer.md 4) ----

  const startSpecial = (c: EncounterContext, kind: Special): void => {
    s.phase = 'special';
    s.special = kind;
    s.specialStart = c.now;
    s.nextAttack = -1;
    s.specialsDone++;
    const b = live(c);
    c.playSeq(refOf(b), SEQ.teleportOut);
    s.log.push({ tick: c.now, what: `special ${kind}` });
    const t0 = c.now;
    at(t0 + SPEC.announce, (cc) => {
      cc.playSeq(refOf(live(cc)), SEQ.teleportIn);
      cc.message(kind === 'seeds' ? MESSAGES.seeds : kind === 'screech' ? MESSAGES.screech : MESSAGES.souls);
      if (kind === 'screech') cc.moveNpc(live(cc), here(SCREECH_TILE), 'teleport');
      if (kind === 'souls') {
        cc.moveNpc(live(cc), here(BOSS_TILE), 'teleport');
        cc.playSeq(refOf(live(cc)), SEQ.soulsStart);
      }
      cc.faceTile(live(cc), cc.world.player.tile, true);
    });
    if (kind === 'seeds') seedsSpecial(t0);
    if (kind === 'screech') screechSpecial(t0);
    if (kind === 'souls') soulsSpecial(t0);
  };

  /** Ends the special: back to the real world, then the bind (whisperer.md 5). */
  const afterSpecial = (end: number, eject: number, bindAt: number, seedsCleared = false): void => {
    at(end + eject, (cc) => swapRealm(cc, false));
    at(end + bindAt, (cc) => bind(cc, seedsCleared));
  };

  // Corrupted seeds (whisperer.md 4.1).
  const seedsSpecial = (t0: number): void => {
    at(t0 + SPEC.seeds.leeches, (c) => c.playSeq(refOf(live(c)), SEQ.leeches));
    at(t0 + SPEC.seeds.spawn, (c) => {
      const lay = seedLayout(rng(c).int(SEED_LAYOUTS.length - 1));
      s.seeds = { ...lay, spawn: c.now, end: c.now + SEED_TIMER[mode], squashed: new Set(), perfect: true, over: false };
      for (const p of [...lay.weak, ...lay.danger]) {
        c.addLoc({ id: LOC.seedReal, tile: p, shape: LOC_SHAPE, rotation: 0 });
        c.mapAnim(p, SPOT.seedSpawn, 0);
      }
      for (const p of lay.weak) c.addLoc({ id: LOC.seedWeak, tile: toShadow(p), shape: LOC_SHAPE, rotation: 0 });
      for (const p of lay.danger) c.addLoc({ id: LOC.seedDanger, tile: toShadow(p), shape: LOC_SHAPE, rotation: 0 });
      openRealm(c);
    });
    at(t0 + SPEC.seeds.screechStart, (c) => c.playSeq(refOf(live(c)), SEQ.screechStart));
    at(t0 + SPEC.seeds.screechIdle, (c) => s.special === 'seeds' && c.playSeq(refOf(live(c)), SEQ.screechIdle));
  };

  const removeSeed = (c: EncounterContext, p: Tile): void => {
    c.removeLoc(p, LOC_SHAPE);
    c.removeLoc(toShadow(p), LOC_SHAPE);
  };

  /** A seed under the tile you ended last tick on is squashed now [REC 656 -> 657]. */
  const seedsTick = (c: EncounterContext): void => {
    const sd = s.seeds;
    if (!sd || sd.over || c.now <= sd.spawn) return;
    const p = toReal(c.world.player.tile);
    const k = key(p);
    if (!sd.squashed.has(k)) {
      const weak = sd.weak.some((w) => same(w, p));
      const danger = sd.danger.some((d) => same(d, p));
      if (weak || danger) {
        sd.squashed.add(k);
        removeSeed(c, p);
        c.mapAnim(c.world.player.tile, SPOT.seedSquash, 0);
        if (danger) {
          sd.perfect = false;
          const [lo, hi] = SEED_DANGER[mode];
          typeless(c, 'Corrupted seed', lo, hi, c.now);
        }
      }
    }
    const allWeak = sd.weak.every((w) => sd.squashed.has(key(w)));
    if (allWeak || c.now >= sd.end) endSeeds(c, allWeak);
  };

  const endSeeds = (c: EncounterContext, won: boolean): void => {
    const sd = s.seeds!;
    sd.over = true;
    c.playSeq(refOf(live(c)), SEQ.screechEnd);
    closeRealm(c);
    for (const p of [...sd.weak, ...sd.danger]) {
      if (sd.squashed.has(key(p))) continue;
      removeSeed(c, p);
      c.mapAnim(p, won ? SPOT.seedVanish : SPOT.seedHatch, 0);
    }
    if (won) {
      c.message(sd.perfect ? MESSAGES.deterPerfect : MESSAGES.deter);
      if (sd.perfect) setSanity(c, s.sanity + SEED_PERFECT_SANITY);
    } else {
      c.message(MESSAGES.hatch);
      at(c.now + 1, (cc) => {
        typeless(cc, 'Leeches', SEED_HATCH[mode], SEED_HATCH[mode], cc.now);
        setSanity(cc, s.sanity - SEED_HATCH[mode]);
      });
    }
    s.log.push({ tick: c.now, what: won ? 'seeds deterred' : 'seeds hatched' });
    s.seeds = null;
    afterSpecial(c.now, AFTER.seeds.eject, AFTER.seeds.bind, won);
  };

  // Screech (whisperer.md 4.2).
  const screechSpecial = (t0: number): void => {
    const n = SCREECHES[mode];
    at(t0 + SPEC.screech.start, (c) => c.playSeq(refOf(live(c)), SEQ.screechStart));
    at(t0 + SPEC.screech.idle, (c) => {
      c.playSeq(refOf(live(c)), SEQ.screechIdle);
      let hps = [...COLUMN_HP[mode]];
      if (mode === 'Normal') {
        // One strong column, each other medium one time in three [REC 13 screeches].
        const [strong, medium, weak] = hps as [number, number, number];
        const at60 = rng(c).int(COLUMN_TILES.length - 1);
        hps = COLUMN_TILES.map((_, i) => (i === at60 ? strong : rng(c).int(COLUMN_MEDIUM_CHANCE - 1) === 0 ? medium : weak));
      } else {
        for (let i = hps.length - 1; i > 0; i--) {
          const j = rng(c).int(i);
          [hps[i], hps[j]] = [hps[j]!, hps[i]!];
        }
      }
      const max = Math.max(...hps);
      s.columns = COLUMN_TILES.map((tile, i) => {
        const hp = hps[i]!;
        const real = c.spawnNpc(columnSpawn(tile, false, hp, max));
        const shadow = c.spawnNpc(columnSpawn(toShadow(tile), true, hp, max));
        c.playSeq(refOf(real), SEQ.columnSpawn);
        for (const p of [tile, toShadow(tile)]) c.addLoc({ id: LOC.column, tile: p, shape: LOC_SHAPE, rotation: 0 });
        for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) c.mapAnim({ ...tile, x: tile.x + dx, y: tile.y + dy }, SPOT.splash[0], 0);
        return { tile, hp, max, real, shadow };
      });
      s.screechesDone = 0;
      openRealm(c);
    });
    at(t0 + SPEC.screech.windowEnd, (c) => closeRealm(c));
    for (let k = 0; k < n; k++) {
      const end = t0 + SPEC.screech.firstEnd + k * SPEC.screech.every;
      if (k > 0) at(end - 2, (c) => c.playSeq(refOf(live(c)), SEQ.screechStart));
      at(end, (c) => screech(c));
      at(end + 1, (c) => screechLands(c));
      at(end + 3, (c) => {
        for (const col of s.columns) {
          if (col.hp > 0 || !col.real) continue;
          c.despawnNpc(col.real);
          if (col.shadow) c.despawnNpc(col.shadow);
          col.real = col.shadow = null;
          c.removeLoc(col.tile, LOC_SHAPE);
          c.removeLoc(toShadow(col.tile), LOC_SHAPE);
        }
      });
    }
    const last = t0 + SPEC.screech.firstEnd + (n - 1) * SPEC.screech.every;
    at(last + AFTER.screech.leeches, (c) => c.playSeq(refOf(live(c)), SEQ.leeches));
    at(last + AFTER.screech.leeches, (c) => {
      for (const col of s.columns) {
        if (col.real) c.despawnNpc(col.real);
        if (col.shadow) c.despawnNpc(col.shadow);
        if (col.real || col.shadow) {
          c.removeLoc(col.tile, LOC_SHAPE);
          c.removeLoc(toShadow(col.tile), LOC_SHAPE);
        }
      }
      s.columns = [];
    });
    afterSpecial(last, AFTER.screech.eject, AFTER.screech.bind);
  };

  /** The column you hide behind (its 2x2 shadow), if it still stands. */
  const coverOf = (p: Tile): Column | undefined => s.columns.find((col) => col.hp > 0 && columnShadow(col.tile).some((q) => same(q, p)));

  const screech = (c: EncounterContext): void => {
    const b = live(c);
    c.playSeq(refOf(b), SEQ.screechEnd);
    c.spotAnim(refOf(b), SPOT.screechCast, 125);
    // The wave: every floor tile in reach but the columns and their shadows, outward from her [REC 214].
    const src = toReal(centre(b));
    const blocked = new Set<string>();
    for (const col of s.columns) if (col.hp > 0) for (const p of [col.tile, ...columnShadow(col.tile), { ...col.tile, x: col.tile.x + 1 }, { ...col.tile, y: col.tile.y + 1 }, { ...col.tile, x: col.tile.x + 1, y: col.tile.y + 1 }]) blocked.add(key(p));
    for (let y = src.y - 6; y <= src.y + 19; y++) {
      for (let x = src.x - 13; x <= src.x + 13; x++) {
        const m = Math.abs(x - src.x) + Math.abs(y - src.y);
        if (m > 19 || blocked.has(`${x},${y}`)) continue;
        const p = here({ x, y, plane: 0 });
        if (c.world.collision.flags(p.x, p.y, 0) & Collision.BlockMovementFull) continue;
        c.mapAnim(p, SPOT.wave, 0, 5 + 3 * Math.max(0, m - 2));
      }
    }
    s.log.push({ tick: c.now, what: 'screech' });
  };

  const screechLands = (c: EncounterContext): void => {
    const b = live(c);
    const p = toReal(c.world.player.tile);
    const cover = coverOf(p);
    c.projectileToTile({
      spotAnimId: SPOT.screech, source: refOf(b), sourceTile: centre(b), targetTile: here(cover ? cover.tile : p),
      startCycle: SCREECH_FLIGHT.start, endCycle: SCREECH_FLIGHT.end, startHeight: SCREECH_FLIGHT.startHeight,
      endHeight: SCREECH_FLIGHT.endHeight, slope: SCREECH_FLIGHT.slope, progress: SCREECH_FLIGHT.progress,
    });
    for (const col of s.columns) if (col.hp > 0) col.hp = Math.max(0, col.hp - COLUMN_HIT);
    if (cover) cover.hp = 0;
    for (const col of s.columns) {
      if (col.real) c.setNpcHp(col.real, col.hp);
      if (col.shadow) c.setNpcHp(col.shadow, col.hp);
    }
    s.screechesDone++;
    if (!cover && !c.world.player.dead) {
      setSanity(c, s.sanity - SCREECH_DAMAGE[mode]);
      typeless(c, 'Screech', SCREECH_DAMAGE[mode], SCREECH_DAMAGE[mode], c.now + 1);
    }
    s.log.push({ tick: c.now, what: cover ? 'screech blocked' : 'screech hit' });
  };

  // Soul siphon (whisperer.md 4.3).
  const soulsSpecial = (t0: number): void => {
    const tiles = mode === 'Awakened' ? SOUL_TILES_AWAKENED : SOUL_TILES;
    at(t0 + SPEC.souls.idle, (c) => {
      const b = live(c);
      c.playSeq(refOf(b), SEQ.soulsIdle);
      for (const p of tiles) {
        c.projectileToTile({ spotAnimId: SPOT.ghostIn, source: refOf(b), sourceTile: centre(b), targetTile: here(p), startCycle: 0, endCycle: 60, startHeight: 500, endHeight: 0, slope: 127, progress: 128 });
      }
      openRealm(c);
    });
    at(t0 + SPEC.souls.spawn, (c) => {
      const phrases: Phrase[] = SOUL_SETS[mode].flatMap(([p, n]) => Array<Phrase>(n).fill(p));
      for (let i = phrases.length - 1; i > 0; i--) {
        const j = rng(c).int(i);
        [phrases[i], phrases[j]] = [phrases[j]!, phrases[i]!];
      }
      s.souls = tiles.map((tile, i) => {
        const real = c.spawnNpc(soulSpawn(tile, false));
        const shadow = c.spawnNpc(soulSpawn(toShadow(tile), true));
        c.faceTile(real, centre(live(c)), true);
        c.faceTile(shadow, toShadow(toReal(centre(live(c)))), true);
        return { tile, phrase: phrases[i]!, real, shadow, killed: false };
      });
    });
    const chant = t0 + SOUL_CHANT[mode];
    for (let t = t0 + SOUL_SAY_FIRST; t < chant; t += SOUL_SAY_EVERY) {
      at(t, (c) => s.souls.forEach((so) => !so.killed && so.shadow && c.say(so.shadow, so.phrase)));
    }
    at(chant, (c) => {
      const b = live(c);
      c.playSeq(refOf(b), SEQ.soulsAttack);
      closeRealm(c);
      for (const so of s.souls) {
        if (so.killed) continue;
        c.projectileToTile({ spotAnimId: SPOT.ghostOut, source: NO_ACTOR, sourceTile: here(so.tile), targetTile: centre(b), startCycle: 0, endCycle: 60, startHeight: 0, endHeight: 400, slope: 127, progress: 128 });
      }
    });
    at(chant + SOUL_RESULT, (c) => soulsResult(c));
    afterSpecial(chant, AFTER.souls.eject, AFTER.souls.bind);
  };

  const soulsResult = (c: EncounterContext): void => {
    const sets = SOUL_SETS[mode].map(([p]) => p);
    const cleared = sets.filter((p) => s.souls.filter((so) => so.phrase === p).every((so) => so.killed));
    const all = cleared.length === sets.length;
    const left = s.souls.some((so) => !so.killed);
    const b = live(c);
    for (const p of cleared) {
      if (p === 'Vita!') c.healPlayer(Math.floor(c.world.player.skills.hitpoints.base * SOUL_EFFECT.vita), true);
      if (p === 'Sanitas!') setSanity(c, s.sanity + SOUL_EFFECT.sanitas);
      if (p === 'Mors!') c.damageNpc(b, Math.min(b.hp - 1, all ? SOUL_EFFECT.morsAll : SOUL_EFFECT.mors), refOf(b));
    }
    if (all) c.message(MESSAGES.soulsAll);
    else if (cleared.length > 0 && !(mode === 'Awakened' && left)) c.message(MESSAGES.soulsSome);
    else if (cleared.length > 0) c.message(MESSAGES.soulsLeft);
    else c.message(MESSAGES.soulsFail);
    // A normal chant fails with no set killed; awakened leftovers always do (wiki).
    if ((mode === 'Normal' && cleared.length === 0) || (mode === 'Awakened' && left)) {
      const f = SOUL_FAIL[mode];
      typeless(c, 'Soul siphon', f.damage, f.damage, c.now);
      if (f.sanity > 0) setSanity(c, s.sanity - f.sanity);
      c.heal(b, f.heal, true);
    }
    for (const so of s.souls) {
      if (so.real) c.despawnNpc(so.real);
      if (so.shadow) c.despawnNpc(so.shadow);
    }
    s.log.push({ tick: c.now, what: `souls ${cleared.join(' ') || 'none'}` });
    s.souls = [];
  };

  // ---- bind and chase (whisperer.md 5) ----

  /** The next threshold she is already below, if any (a special due). */
  const specialDue = (c: EncounterContext): boolean => {
    const th = THRESHOLDS[mode][s.specialsDone];
    return th !== undefined && live(c).hp <= th;
  };

  const bind = (c: EncounterContext, seedsCleared = false): void => {
    if (s.phase !== 'special') return;
    s.special = null;
    const b = live(c);
    // Already below the next threshold: that special starts here instead [REC Grid Master 3281, 7 of 7].
    if (specialDue(c)) {
      s.phase = 'fight';
      return attackSlot(c);
    }
    // Under 100 hitpoints, or a cleared seeds' 1 in 3 skip: no bind, she attacks the next tick.
    if (b.hp < BIND_CANCEL_HP || (seedsCleared && rng(c).int(SEEDS_SKIP_BIND - 1) === 0)) {
      s.phase = 'fight';
      s.nextAttack = c.now + 1;
      s.log.push({ tick: c.now, what: 'bind skipped' });
      return;
    }
    s.phase = 'bind';
    c.playSeq(refOf(b), SEQ.leeches);
    c.spotAnim(refOf(b), SPOT.bindCast, 120);
    c.projectile({
      spotAnimId: SPOT.bind, source: refOf(b), sourceTile: centre(b), target: PLAYER, startCycle: BIND_FLIGHT.start,
      endCycle: BIND_FLIGHT_END[mode], startHeight: BIND_FLIGHT.startHeight, endHeight: BIND_FLIGHT.endHeight, slope: BIND_FLIGHT.slope,
      progress: BIND_FLIGHT.progress,
    });
    const ch = CHASE[mode];
    const land = c.now + BIND_LAND[mode];
    s.bind = { cast: c.now, land, from: c.now + ch.start, walk: ch.walk, last: c.now + ch.start - 1 };
    at(land, (cc) => {
      if (s.phase !== 'bind') return;
      cc.message(MESSAGES.bind);
      cc.holdPlayer(cc.now + 30, false);
    });
    s.log.push({ tick: c.now, what: 'bind' });
  };

  const endBind = (c: EncounterContext, next: number): void => {
    s.bind = null;
    s.phase = 'fight';
    s.nextAttack = next;
    c.holdPlayer(c.now - 1, false);
  };

  /** She turns back 4 after her last step (at most 15 after the cast) and attacks 2 later. */
  const chaseOver = (c: EncounterContext, bd: NonNullable<WhispererState['bind']>): void =>
    endBind(c, Math.min(bd.last + CHASE_END.afterStep, bd.cast + CHASE_END.cap) + CHASE_END.attack);

  const chaseTick = (c: EncounterContext): void => {
    const bd = s.bind;
    if (!bd || c.now < bd.from) return;
    if (inMelee(c)) {
      melee(c);
      endBind(c, c.now + AFTER_MELEE);
      return;
    }
    const moved = bd.walk > 0 && c.stepToward(live(c), c.world.player.tile);
    if (moved) {
      bd.walk--;
      bd.last = c.now;
    }
    if (!moved || bd.walk === 0) chaseOver(c, bd);
  };

  // ---- enrage and death (whisperer.md 7) ----

  const startEnrage = (c: EncounterContext): void => {
    if (s.enrageStart >= 0) return;
    for (let i = schedule.length - 1; i >= 0; i--) if (schedule[i]!.tick > c.now) schedule.splice(i, 1);
    s.phase = 'enrage';
    s.enrageStart = c.now;
    s.nextAttack = -1;
    s.special = null;
    s.bind = null;
    s.seeds = null;
    s.realmOpen = false;
    c.holdPlayer(c.now - 1, false);
    for (const col of s.columns) [col.real, col.shadow].forEach((n) => n && c.despawnNpc(n));
    for (const so of s.souls) [so.real, so.shadow].forEach((n) => n && c.despawnNpc(n));
    s.columns = [];
    s.souls = [];
    const b = live(c);
    c.heal(b, ENRAGE_HEAL[mode], true);
    c.setNpcHp(b, ENRAGE_HEAL[mode]);
    s.log.push({ tick: c.now, what: 'enrage' });
    at(c.now + ENRAGE.announce, (cc) => {
      cc.message(MESSAGES.enrage);
      cc.playSeq(refOf(live(cc)), SEQ.teleportIn);
    });
    at(c.now + ENRAGE.pull, (cc) => swapRealm(cc, true));
    s.nextAttack = c.now + ENRAGE.firstAttack;
  };

  /** Enrage attacks: one shot every 2 ticks; normal RRMM.. with a tentacle each, awakened MRMR.. with two every other. */
  const enrageAttack = (c: EncounterContext): void => {
    const k = s.enrageAttacks++;
    s.nextAttack = c.now + ENRAGE.every;
    if (inMelee(c)) return melee(c);
    const style: Style = mode === 'Normal' ? (Math.floor(k / 2) % 2 === 0 ? 'ranged' : 'magic') : k % 2 === 0 ? 'magic' : 'ranged';
    shoot(c, style, k);
    const dirs = [...ALL_DIRS];
    const pick = (): readonly [number, number] => dirs.splice(rng(c).int(dirs.length - 1), 1)[0]!;
    if (mode === 'Normal') tentacles(c, [pick()]);
    else if (k % 2 === 1) tentacles(c, [pick(), pick()]);
  };

  const die = (c: EncounterContext): void => {
    s.phase = 'dying';
    s.deathTick = c.now;
    s.nextAttack = -1;
    c.playSeq(refOf(live(c)), SEQ.death);
    at(c.now + DEATH_DESPAWN, (cc) => {
      cc.despawnNpc(live(cc));
      swapRealm(cc, false);
      setSanity(cc, 100);
      s.phase = 'won';
      cc.setBossBarExtra(null);
    });
  };

  // ---- controllers ----

  let hurtTick = -1;
  const bossController: NpcController = {
    tick(_n, c) {
      if (s.phase === 'bind') chaseTick(c);
    },
    modifyIncoming(npc, hit, c) {
      let d = hit.damage;
      if (s.phase === 'special') d = Math.floor(d * (s.inShadow ? SPECIAL_TAKEN.shadow : SPECIAL_TAKEN.real));
      // She heals and enrages instead of dying the first time (wiki).
      if (s.enrageStart < 0) d = Math.min(d, npc.hp - 1);
      void c;
      return Math.max(0, d);
    },
    onHit(npc, damage, _before, c) {
      // Her hurt sound, once a tick she takes damage [REC].
      if (damage > 0 && hurtTick !== c.now) {
        hurtTick = c.now;
        c.soundAt(centre(npc), SOUND.hurt, 9);
      }
      if (s.enrageStart < 0 && npc.hp <= 1) startEnrage(c);
    },
    onDeath(_npc, c) {
      if (s.phase === 'enrage') die(c);
    },
  };

  const soulController: NpcController = {
    tick() {},
    onDeath(n, c) {
      const so = s.souls.find((x) => x.shadow?.index === n.index);
      if (!so) return;
      so.killed = true;
      at(c.now + 1, (cc) => {
        if (so.shadow) cc.despawnNpc(so.shadow);
        if (so.real) cc.despawnNpc(so.real);
        so.shadow = so.real = null;
      });
    },
  };

  const tickSanity = (c: EncounterContext): void => {
    const sn = SANITY[mode];
    if (s.inShadow) {
      if ((c.now - s.realmEntered) % sn.every === 0 && c.now !== s.realmEntered) {
        setSanity(c, s.sanity - sn.drain);
        c.drainPrayer(sn.drain);
      }
    } else if (sn.regen > 0 && c.now % sn.every === 0 && s.sanity < 100) setSanity(c, s.sanity + sn.regen);
    if (s.insaneAt >= 0 && c.now >= s.insaneAt + INSANE_TICKS) {
      s.insaneAt = -1;
      c.killPlayer('Insanity');
      setSanity(c, 100);
    }
  };

  /** A tentacle hits the tile you ended the splash tick on; one hit at most [REC 328, 23245]. */
  const tentacleTick = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    let hit = false;
    for (const t of s.tentacles) {
      if (t.hit !== c.now || hit) continue;
      if (t.lines.some((q) => same(q, p))) hit = true;
    }
    if (!hit || c.world.player.dead) return;
    typeless(c, 'Tentacle', TENTACLE_DAMAGE[mode], TENTACLE_DAMAGE[mode], c.now);
    c.sound(SOUND.tentacleHit);
    setSanity(c, s.sanity - TENTACLE_DAMAGE[mode]);
    s.log.push({ tick: c.now, what: 'tentacle hit', tile: p });
  };

  const attackSlot = (c: EncounterContext): void => {
    const b = live(c);
    if (s.force && s.force !== 'enrage') {
      const f = s.force;
      s.force = null;
      return startSpecial(c, f);
    }
    const th = THRESHOLDS[mode][s.specialsDone];
    if (th !== undefined && b.hp <= th) {
      return startSpecial(c, s.rotation[s.specialsDone % s.rotation.length]!);
    }
    if (inMelee(c)) {
      melee(c);
      s.nextAttack = c.now + AFTER_MELEE;
      return;
    }
    volley(c);
  };

  return {
    state: s,
    opts,
    onTickStart(c) {
      for (const e of schedule.filter((ev) => ev.tick === c.now)) e.run(c);
      for (let i = schedule.length - 1; i >= 0; i--) if (schedule[i]!.tick <= c.now) schedule.splice(i, 1);
      s.shots = s.shots.filter((x) => x.land > c.now - 1);
      if (s.toggleAt === c.now) {
        s.toggleAt = -1;
        if (s.realmOpen || s.inShadow) swapRealm(c, !s.inShadow);
      }
      if (s.phase === 'won' || c.world.player.dead) return;
      tickSanity(c);
      tentacleTick(c);
      seedsTick(c);
      if (s.force === 'enrage') {
        s.force = null;
        startEnrage(c);
      }
      if (c.now === s.nextAttack) {
        if (s.phase === 'fight') attackSlot(c);
        else if (s.phase === 'enrage') enrageAttack(c);
      }
    },
    controller(npc) {
      if (npc.index === s.boss.index) return bossController;
      if (npc.spawn.npcId === NPC.soulShadow) return soulController;
      return undefined;
    },
    status: (c) => (s.phase === 'won' ? 'won' : c.world.player.dead ? 'lost' : 'running'),
    practice(id, c) {
      if (id === 'enrage') s.force = 'enrage';
      else if (id === 'seeds' || id === 'screech' || id === 'souls') {
        if (s.phase !== 'fight') return;
        s.force = id;
        s.nextAttack = c.now + 1;
      }
    },
    onPacket(packet: InputPacket, c) {
      if (packet.kind !== 'inv' || !FRAGMENT.includes(packet.obj as 28357) || packet.op !== 0) return false;
      if (!s.realmOpen) {
        c.message(MESSAGES.unresponsive);
        return true;
      }
      s.toggleAt = c.now + 1;
      return true;
    },
    onPlayerHit(damage, label, c) {
      // The second melee hit mirrors the first, a tick later (wiki, REC 961/962).
      if (label !== MELEE_LABEL) return;
      typeless(c, 'The Whisperer melee (second)', damage, damage, c.now + 1);
    },
  };
}
