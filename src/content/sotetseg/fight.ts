// The running Sotetseg fight (docs/bosses/sotetseg.md): melee, orbs that split onto the party, the big ball, two
// mazes and death, in Entry, Normal and Hard mode. Teammates are virtual: tiles his attacks aim at and bounce from,
// the realm runners' glows and (option) their damage on him; they take no damage (UNVERIFIED model, sotetseg.md 6).

import type { ActorRef, CombatStyle, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile } from '../../shared';
import {
  AFTER_BIG, AFTER_MAZE, ARENA_START, ATTACK_EVERY, BIG, BIG_MAX, BOUNCE, BOUNCE_AFTER, CENTRE, CREEPER_HIT, DESPAWN_AFTER_DEATH, IMPACT_HEIGHT,
  DISABLE_TICKS, DRAIN, FIRST_ATTACK, HP, LOC, LOC_SHAPE, MATE_TILES, MATE_WALK, MAX, MAZE, MAZE_ROLES, MAZE_SHARES, MAZE_TELEPORT, MELEE_CHANCE,
  MELEE_DELAY, MESSAGES, MODES, ORB, ORB_DECIDE_BEFORE, ORBS_PER_BIG, PARTY_LABELS, PLAYER_START, PORTAL, REALM_PLANE, REALM_RETURN, REALM_START,
  RESUME_AFTER, SEQ, SOUND, SPOT, VORTEX_ROW, bounceEnd, cheb, creeperSpawn, creeperSw, hitDelay, inMaze, inMelee, makePath, mazeTiles, offPathDamage,
  partOfRow, rowOf, sotetsegSpawn, toArena, toRealm, type MazeRole, type Mode,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
/** Source of a projectile that starts on a tile (bounce, zap): no actor. */
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
/** Source of a virtual teammate's hit. */
const TEAMMATE: ActorRef = { kind: 'npc', index: -2 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (p: Tile): string => `${p.x},${p.y},${p.plane}`;
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y && a.plane === b.plane;
const PROTECT = ['protect_from_melee', 'protect_from_missiles', 'protect_from_magic'] as const;
/** He wakes on the first tick: you start on the walk-in tile (sotetseg.md 3.1). */
export const WAKE = 1;
/** A teammate's hit: 0..max every `every` ticks, about 4.2 a tick each (OSRS-TOB-1 4-man: 3500 hp in 208 combat ticks). */
export const TEAM_HIT = { every: 5, max: 42 } as const;
/** A realm runner walks this many rows past the maze to the portal (UNVERIFIED). */
const PORTAL_ROWS = 5;

export interface SotetsegOptions {
  readonly mode: Mode;
  /** Players 1..5. */
  readonly party: number;
  readonly mazeRole: MazeRole;
  readonly teamDamage: boolean;
}

export function readOptions(o: EncounterOptions): SotetsegOptions {
  const pi = PARTY_LABELS.findIndex((l) => l === o.party);
  return {
    mode: MODES.find((m) => m === o.mode) ?? 'Normal',
    party: pi >= 0 ? pi + 1 : 2,
    mazeRole: MAZE_ROLES.find((r) => r === o.mazeRole) ?? 'Shadow Realm',
    teamDamage: o.teamDamage !== false,
  };
}

export type Phase = 'waiting' | 'combat' | 'maze' | 'dying' | 'gone';

/** A maze vortex: walks `route` (that plane's path) a tile a tick from its start. */
export interface Vortex {
  npc: NpcState | null;
  readonly plane: number;
  route: Tile[];
  /** Path index it stands on. */
  step: number;
  /** 1 = it caught someone this tick and jumps back to the start next tick. */
  wait: number;
}

/** The fight's state (tests and add-ons read it). */
export interface SotetsegState {
  phase: Phase;
  boss: NpcState | null;
  maxHp: number;
  wakeTick: number;
  /** Next attack tick, -1 = none. */
  nextAttack: number;
  /** His own orbs since the last big ball. */
  orbs: number;
  mazes: number;
  mazeTick: number;
  /** Tick players are moved into the maze. */
  moveTick: number;
  /** Current maze path, arena coordinates, south to north. */
  path: Tile[];
  /** Realm runners the sim walks (their glows in the arena, or Hard teammates beside you in the realm). */
  walkers: number;
  /** Tick the last virtual runner reaches the portal. */
  mateDone: number;
  /** Hard realm with several runners: your part of the path (1-based) and the number of parts; 0 = the whole path. */
  part: number;
  parts: number;
  /** The arena vortex and (solo or Hard) the realm one. */
  creeper: NpcState | null;
  realmCreeper: NpcState | null;
  /** Realm role: tick you stepped on the portal row, and the tick you were put back. */
  exitTick: number;
  backTick: number;
  deathTick: number;
  log: { tick: number; what: string; tile?: Tile; target?: number }[];
}

export type SotetsegInstance = EncounterInstance & { readonly state: SotetsegState; readonly opts: SotetsegOptions };

export function createFight(ctx: EncounterContext): SotetsegInstance {
  const opts = readOptions(ctx.options);
  const mode = opts.mode;
  const n = opts.party - 1;
  const maxHp = HP[mode][n]!;
  const max = MAX[mode];
  const s: SotetsegState = {
    phase: 'waiting', boss: null, maxHp, wakeTick: ctx.now + WAKE, nextAttack: -1, orbs: 0, mazes: 0, mazeTick: -1, moveTick: -1,
    path: [], walkers: 0, mateDone: -1, part: 0, parts: 0, creeper: null, realmCreeper: null, exitTick: -1, backTick: -1, deathTick: -1, log: [],
  };
  const schedule: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void): void => void schedule.push({ tick, run });
  const mates = MATE_TILES.slice(0, n);
  const tileOf = (m: number, c: EncounterContext): Tile => (m === 0 ? c.world.player.tile : mates[m - 1]!);
  const alive = (): boolean => s.phase === 'combat' && !!s.boss && !s.boss.dead;
  /** Realm runners: Hard sends all but one player [W, REC], the other modes one. */
  const runners = mode === 'Hard' ? Math.max(1, opts.party - 1) : 1;
  /** The realm vortex chases the runner only when solo [W Strategies; REC solo entry] or in Hard [REC]. */
  const realmVortex = opts.party === 1 || mode === 'Hard';
  let pathSet = new Set<string>();
  const arena: Vortex = { npc: null, plane: 0, route: [], step: -1, wait: 0 };
  const realm: Vortex = { npc: null, plane: REALM_PLANE, route: [], step: -1, wait: 0 };
  /** Glowing walker tiles drawn last tick (arena or realm). */
  let glows = new Set<string>();
  let mazeDue = false;
  /** Tiles you stepped onto last tick, in order (a run's middle tile counts, sotetseg.md 5.3). */
  let lastSteps: readonly Tile[] = [];

  ctx.placePlayer(PLAYER_START);
  s.boss = ctx.spawnNpc(sotetsegSpawn(mode, 'noncombat', maxHp, maxHp));
  ctx.faceAngle(s.boss, 0, true);
  for (const p of mazeTiles()) ctx.addLoc({ id: LOC.plain, tile: p, shape: LOC_SHAPE, rotation: 0 });

  const hud = (c: EncounterContext): void => {
    if (s.boss) c.setVarbit(6448, Math.floor((s.boss.hp * 1000) / s.maxHp));
  };

  /** His form (noncombat <-> combat) on the same npc; hp, drains and hits in flight stay. */
  const form = (c: EncounterContext, f: 'noncombat' | 'combat', seq?: number): void => {
    const b = s.boss!;
    c.transformNpc(b, { npcId: sotetsegSpawn(mode, f, maxHp, b.hp).npcId, attackable: f === 'combat' });
    if (seq !== undefined) c.playSeq(refOf(b), seq);
  };

  /**
   * An orb at you: the prayer is read and the damage rolled one tick before the splat; unprayed, it turns off your
   * protection prayers there with the message (sotetseg.md 3.4).
   */
  const orbAtYou = (c: EncounterContext, style: CombatStyle, applyTick: number, label: string): void => {
    const pray = style === 'ranged' ? 'protect_from_missiles' : 'protect_from_magic';
    const decide = applyTick - ORB_DECIDE_BEFORE;
    c.queueHitIf({
      source: s.boss ? refOf(s.boss) : NO_ACTOR, target: PLAYER, style, maxHit: max.orb,
      prayerTick: decide, applyTick, accuracy: 'roll', blockedByPrayer: true, capped: false, label,
    }, () => {
      const w = c.world;
      if (!w.player.dead && !w.player.prayers.has(pray)) {
        for (const p of PROTECT) c.disablePrayer(p, decide + DISABLE_TICKS, MESSAGES.injured);
        c.message(MESSAGES.injured);
        s.log.push({ tick: decide, what: 'injured' });
      }
      return false;
    });
  };

  // ---- attacks (sotetseg.md 3) ----

  const attack = (c: EncounterContext): void => {
    const boss = s.boss!;
    const target = c.world.rng.int(n);
    const tile = tileOf(target, c);
    s.nextAttack = c.now + ATTACK_EVERY;
    if (inMelee(tile) && c.world.rng.next() < MELEE_CHANCE) {
      c.playSeq(refOf(boss), SEQ.melee);
      if (target === 0) {
        // Protect from Melee lowers it to 22, and it never turns prayers off (sotetseg.md 3.2, 3.4).
        c.queueHit({
          source: refOf(boss), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: max.melee, prayed: { minHit: 0, maxHit: max.meleePrayed },
          prayerTick: c.now + MELEE_DELAY, applyTick: c.now + MELEE_DELAY, accuracy: 'roll', blockedByPrayer: true, capped: false, label: 'Sotetseg melee',
        });
      }
      s.log.push({ tick: c.now, what: 'melee', tile, target });
      return;
    }
    c.playSeq(refOf(boss), SEQ.ranged);
    if (s.orbs >= ORBS_PER_BIG) return big(c, target);
    s.orbs++;
    c.soundAt(CENTRE, SOUND.orb, 10, 10);
    shoot(c, SPOT.magic, refOf(boss), CENTRE, target, ORB);
    if (target === 0) {
      c.spotAnim(PLAYER, SPOT.impact, IMPACT_HEIGHT.orb, ORB.end);
      orbAtYou(c, 'magic', c.now + hitDelay(ORB.end), 'Sotetseg magic orb');
    }
    s.log.push({ tick: c.now, what: 'orb', tile, target });
    at(c.now + BOUNCE_AFTER, (cc) => bounce(cc, target));
  };

  type Flight = { readonly start: number; readonly end: number; readonly slope: number; readonly progress: number; readonly startHeight: number; readonly endHeight: number };
  const shoot = (c: EncounterContext, spot: number, source: ActorRef, from: Tile, target: number, f: Flight): void => {
    const p = { spotAnimId: spot, source, sourceTile: from, startCycle: f.start, endCycle: f.end, startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: f.progress };
    if (target === 0) c.projectile({ ...p, target: PLAYER });
    else c.projectileToTile({ ...p, targetTile: mates[target - 1]! });
  };

  /** The orb splits on the hit player's tile into a magic and a ranged orb at two other players [W, REC]. */
  const bounce = (c: EncounterContext, from: number): void => {
    if (!alive()) return;
    const src = tileOf(from, c);
    const others = Array.from({ length: opts.party }, (_, i) => i).filter((i) => i !== from);
    const picks: number[] = [];
    while (others.length && picks.length < 2) picks.push(others.splice(c.world.rng.int(others.length - 1), 1)[0]!);
    const kinds: ('magic' | 'ranged')[] = c.world.rng.next() < 0.5 ? ['magic', 'ranged'] : ['ranged', 'magic'];
    if (picks.length) c.soundAt(src, SOUND.bounce, 6);
    picks.forEach((to, i) => {
      const kind = kinds[i]!;
      const end = bounceEnd(kind, cheb(src, tileOf(to, c)));
      shoot(c, kind === 'magic' ? SPOT.magic : SPOT.ranged, NO_ACTOR, src, to, { ...BOUNCE, end });
      c.soundAt(tileOf(to, c), kind === 'magic' ? SOUND.bounce : SOUND.rangedImpact, 4, end);
      if (to === 0 && kind === 'magic') c.spotAnim(PLAYER, SPOT.impact, IMPACT_HEIGHT.bounce, end);
      if (to === 0) orbAtYou(c, kind, c.now + hitDelay(end), kind === 'magic' ? 'Sotetseg magic orb' : 'Sotetseg ranged orb');
      s.log.push({ tick: c.now, what: `bounce ${kind}`, tile: src, target: to });
    });
  };

  /** The big ball: one (hard: two) at players; damage split among the players in its 3x3 [W]; tick-eatable. */
  const big = (c: EncounterContext, target: number): void => {
    s.orbs = 0;
    s.nextAttack = c.now + AFTER_BIG;
    const targets = [target];
    if (mode === 'Hard' && opts.party > 1) {
      const rest = Array.from({ length: opts.party }, (_, i) => i).filter((i) => i !== target);
      targets.push(rest[c.world.rng.int(rest.length - 1)]!);
    }
    c.soundAt(CENTRE, SOUND.big, 10, 10);
    for (const tg of targets) {
      shoot(c, SPOT.big, refOf(s.boss!), CENTRE, tg, BIG);
      if (tg === 0) c.message(MESSAGES.big);
      s.log.push({ tick: c.now, what: 'big', tile: tileOf(tg, c), target: tg });
      at(c.now + hitDelay(BIG.end), (cc) => bigLands(cc, tg));
    }
  };

  const bigLands = (c: EncounterContext, tg: number): void => {
    if (s.phase !== 'combat' && s.phase !== 'maze') return;
    const at0 = tileOf(tg, c);
    const me = c.world.player.tile;
    if (c.world.player.dead || me.plane !== at0.plane || cheb(me, at0) > 1) return;
    const sharing = 1 + mates.filter((m) => cheb(m, at0) <= 1).length;
    const dmg = Math.floor(c.world.rng.int(BIG_MAX[mode][n]!) / sharing);
    c.spotAnim(PLAYER, SPOT.bigImpact, 0);
    c.queueHit({
      source: s.boss ? refOf(s.boss) : NO_ACTOR, target: PLAYER, style: 'typeless', minHit: dmg, maxHit: dmg, prayerTick: c.now, applyTick: c.now,
      accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Sotetseg big ball',
    });
    s.log.push({ tick: c.now, what: 'bigHit', target: sharing });
  };

  /** Virtual teammates' attacks: one each every TEAM_HIT.every ticks, staggered (UNVERIFIED per player). */
  const teamTick = (c: EncounterContext): void => {
    if (!opts.teamDamage) return;
    for (let i = 1; i < opts.party; i++) {
      if ((c.now - s.wakeTick) % TEAM_HIT.every !== i % TEAM_HIT.every) continue;
      c.damageNpc(s.boss!, c.world.rng.int(TEAM_HIT.max), TEAMMATE);
      if (!alive()) return;
    }
  };

  // ---- mazes (sotetseg.md 5) ----

  const setTile = (c: EncounterContext, p: Tile, id: number): void => c.addLoc({ id, tile: p, shape: LOC_SHAPE, rotation: 0 });
  const onPath = (p: Tile): boolean => pathSet.has(key(p.plane === REALM_PLANE ? toArena(p) : p));
  /** The resting look of a maze tile: arena dark; realm glowing path (Hard with parts: only your part lit). */
  const baseLoc = (p: Tile): number => {
    if (p.plane !== REALM_PLANE) return LOC.dark;
    if (!onPath(p)) return LOC.dark;
    if (s.parts === 0) return LOC.glow;
    return partOfRow(rowOf(p), s.parts) === s.part ? LOC.hardLit : LOC.hardDark;
  };
  const inRealmMaze = (p: Tile): boolean => p.plane === REALM_PLANE && inMaze(toArena(p));

  const startMaze = (c: EncounterContext): void => {
    s.phase = 'maze';
    s.mazeTick = c.now;
    s.moveTick = c.now + MAZE_TELEPORT;
    s.nextAttack = -1;
    s.path = makePath((k) => c.world.rng.int(k));
    pathSet = new Set(s.path.map(key));
    s.exitTick = -1;
    s.backTick = -1;
    s.mateDone = -1;
    s.walkers = 0;
    s.part = 0;
    s.parts = 0;
    glows = new Set();
    // Drains are reset at each maze [W].
    c.setNpcDefence(s.boss!, s.boss!.spawn.combat.defence);
    form(c, 'noncombat', SEQ.ranged);
    s.log.push({ tick: c.now, what: 'maze' });
    at(s.moveTick, move);
  };

  const move = (c: EncounterContext): void => {
    for (const p of mazeTiles()) setTile(c, p, LOC.dark);
    arena.route = s.path;
    realm.route = s.path.map(toRealm);
    if (opts.mazeRole === 'Shadow Realm') {
      c.placePlayer(REALM_START);
      if (runners > 1) {
        s.parts = runners;
        s.part = 1 + c.world.rng.int(runners - 1);
      }
      s.walkers = runners - 1;
      for (const p of mazeTiles()) setTile(c, toRealm(p), baseLoc(toRealm(p)));
      for (let x = PORTAL.x0; x <= PORTAL.x1; x++) c.setBlocked({ x, y: PORTAL.y, plane: REALM_PLANE }, false);
    } else {
      c.placePlayer(ARENA_START);
      // Solo: nobody is taken, a glow still walks the path [REC solo entry].
      s.walkers = runners;
    }
    s.mateDone = s.walkers ? c.now + MATE_WALK.start + (s.walkers - 1) * MATE_WALK.stagger + s.path.length * MATE_WALK.ticksPerTile + PORTAL_ROWS : -1;
    s.log.push({ tick: c.now, what: 'move' });
  };

  /** Path index of virtual runner i this tick (-1 = not started, >= path.length = past the maze). */
  const walkerStep = (c: EncounterContext, i: number): number => {
    const t0 = s.moveTick + MATE_WALK.start + i * MATE_WALK.stagger;
    return c.now < t0 ? -1 : Math.floor((c.now - t0) / MATE_WALK.ticksPerTile);
  };

  /** Draw the runners' glows on `plane` (arena: their mapped tiles; Hard realm: your teammates beside you). */
  const glowTick = (c: EncounterContext, plane: number): Tile[] => {
    const now: Tile[] = [];
    for (let i = 0; i < s.walkers; i++) {
      const k = walkerStep(c, i);
      if (k >= 0 && k < s.path.length) now.push(plane === REALM_PLANE ? toRealm(s.path[k]!) : s.path[k]!);
    }
    const next = new Set(now.map(key));
    for (const g of glows) if (!next.has(g)) {
      const [x, y, pl] = g.split(',').map(Number) as [number, number, number];
      const p = { x, y, plane: pl };
      setTile(c, p, baseLoc(p));
    }
    for (const p of now) if (!glows.has(key(p))) setTile(c, p, plane === REALM_PLANE ? LOC.hardLit : LOC.glow);
    glows = next;
    return now;
  };

  /** Realm chip damage while you are in the realm (sotetseg.md 5.2). */
  const drain = (c: EncounterContext): void => {
    if (s.phase !== 'maze' || c.world.player.tile.plane !== REALM_PLANE || c.world.player.dead) return;
    c.spotAnim(PLAYER, SPOT.drain, 0);
    c.queueHit({
      source: NO_ACTOR, target: PLAYER, style: 'typeless', minHit: DRAIN.min, maxHit: DRAIN.max, prayerTick: c.now + DRAIN.hitAfter,
      applyTick: c.now + DRAIN.hitAfter, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Shadow Realm',
    });
  };

  /** A wrong tile: it flares and zaps you, a hit a tick later (sotetseg.md 5.3). */
  const explode = (c: EncounterContext, at0: Tile, why: string): void => {
    setTile(c, at0, LOC.triggered);
    c.mapAnim(at0, SPOT.explosion, 10);
    c.soundAt(at0, SOUND.explosion, 8);
    c.projectile({ spotAnimId: SPOT.zap, source: NO_ACTOR, sourceTile: at0, target: PLAYER, startCycle: 0, endCycle: 15, startHeight: 0, endHeight: 64, slope: 64, progress: 64 });
    const dmg = offPathDamage(c.world.player.skills.hitpoints.current, mode);
    c.queueHit({
      source: NO_ACTOR, target: PLAYER, style: 'typeless', minHit: dmg, maxHit: dmg, prayerTick: c.now + 1, applyTick: c.now + 1,
      accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Sotetseg maze',
    });
    at(c.now + 1, (cc) => {
      if (s.phase === 'maze') setTile(cc, at0, glows.has(key(at0)) ? (at0.plane === REALM_PLANE ? LOC.hardLit : LOC.glow) : baseLoc(at0));
    });
    s.log.push({ tick: c.now, what: why, tile: at0 });
  };

  /** The tiles you stood on last tick: a run passes the middle one (no run-skipping, [W] Strategies; REC solo realm). */
  const steppedOn = (me: Tile): readonly Tile[] => {
    const last = lastSteps[lastSteps.length - 1];
    return last && same(last, me) ? lastSteps : [me];
  };

  /**
   * A vortex: appears on the path start the tick after someone stands on the fourth row or beyond, goes when nobody
   * does, steps a path tile a tick and catches only a player on its centre tile; after a catch it jumps back to the
   * start, then steps on (sotetseg.md 5.3).
   */
  const vortexTick = (c: EncounterContext, v: Vortex, armed: boolean, me: Tile): void => {
    if (!v.npc) {
      if (!armed) return;
      // On the path start this tick, its first step the next.
      v.npc = c.spawnNpc(creeperSpawn(mode, creeperSw(v.route[0]!)));
      v.step = 0;
      v.wait = 0;
      s.log.push({ tick: c.now, what: 'vortexSpawn', tile: v.route[0] });
      return;
    }
    if (!armed) {
      c.despawnNpc(v.npc);
      v.npc = null;
      s.log.push({ tick: c.now, what: 'vortexGone' });
      return;
    }
    if (v.wait > 0) {
      v.wait = 0;
      v.step = 0;
      c.moveNpc(v.npc, creeperSw(v.route[0]!), 'teleport');
    } else if (v.step < v.route.length - 1) {
      v.step++;
      const p = v.route[v.step]!;
      c.moveNpc(v.npc, creeperSw(p), 'teleport');
      c.soundAt(p, SOUND.creeper, 6);
      if (same(p, me) && !c.world.player.dead) {
        c.soundAt(p, SOUND.zap, 6);
        c.queueHit({
          source: NO_ACTOR, target: PLAYER, style: 'typeless', minHit: CREEPER_HIT.min, maxHit: CREEPER_HIT.max, prayerTick: c.now, applyTick: c.now,
          accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Sotetseg vortex',
        });
        v.wait = 1;
        s.log.push({ tick: c.now, what: 'vortex', tile: p });
      }
    }
  };

  const arenaTick = (c: EncounterContext): void => {
    if (c.now <= s.moveTick) return;
    glowTick(c, 0);
    const me = c.world.player.tile;
    if (!c.world.player.dead) for (const p of steppedOn(me)) if (inMaze(p) && !onPath(p)) explode(c, p, 'wrongTile');
    vortexTick(c, arena, !c.world.player.dead && me.plane === 0 && rowOf(me) >= VORTEX_ROW, me);
    s.creeper = arena.npc;
    // Over when the runners are through and you have stepped out north of the maze [REC].
    if (c.now > s.mateDone && (c.world.player.dead || (me.plane === 0 && me.y > MAZE.y1))) endMaze(c);
  };

  const realmTick = (c: EncounterContext): void => {
    // The drain runs on a fixed 7-tick clock, so the first comes 0-6 ticks after you arrive (sotetseg.md 5.2).
    if (c.now >= s.moveTick && c.now % DRAIN.every === 0) drain(c);
    if (c.now <= s.moveTick) return;
    const me = c.world.player.tile;
    const mateTiles = s.walkers ? glowTick(c, REALM_PLANE) : [];
    // Solo, a wrong realm tile flares on you [REC solo entry `OSRS-Contact-101` t26702 / t26703]; in a party it hurts
    // the arena players.
    if (opts.party === 1 && !c.world.player.dead) for (const p of steppedOn(me)) if (inRealmMaze(p) && !onPath(p)) explode(c, p, 'wrongTile');
    if (realmVortex) {
      const youIn = !c.world.player.dead && me.plane === REALM_PLANE && s.exitTick < 0 && rowOf(me) >= VORTEX_ROW;
      // A teammate past the maze is still in the realm until the portal (mateDone).
      const mateIn = mateTiles.some((p) => rowOf(p) >= VORTEX_ROW)
        || (c.now <= s.mateDone && Array.from({ length: s.walkers }, (_, i) => walkerStep(c, i)).some((k) => k >= s.path.length));
      vortexTick(c, realm, youIn || mateIn, me);
      s.realmCreeper = realm.npc;
    }
    if (s.exitTick < 0 && me.plane === REALM_PLANE && me.y >= PORTAL.y) {
      s.exitTick = c.now;
      at(c.now + 1, (cc) => {
        cc.placePlayer(REALM_RETURN);
        s.backTick = cc.now;
        s.log.push({ tick: cc.now, what: 'back' });
      });
    }
    if (s.backTick >= 0 && c.now >= s.backTick + RESUME_AFTER && c.now > s.mateDone) endMaze(c);
  };

  const endMaze = (c: EncounterContext): void => {
    if (s.phase !== 'maze') return;
    for (const v of [arena, realm]) {
      if (v.npc) c.despawnNpc(v.npc);
      v.npc = null;
    }
    s.creeper = null;
    s.realmCreeper = null;
    glows = new Set();
    for (const p of mazeTiles()) setTile(c, p, LOC.plain);
    s.mazes++;
    s.phase = 'combat';
    form(c, 'combat');
    s.nextAttack = c.now + AFTER_MAZE;
    s.log.push({ tick: c.now, what: 'combat' });
  };

  // ---- death ----

  const die = (c: EncounterContext, npc: NpcState): void => {
    s.phase = 'dying';
    s.deathTick = c.now;
    s.nextAttack = -1;
    c.playSeq(refOf(npc), SEQ.death);
    s.log.push({ tick: c.now, what: 'death' });
    at(c.now + DESPAWN_AFTER_DEATH, (cc) => {
      if (s.boss) cc.despawnNpc(s.boss);
      s.boss = null;
      s.phase = 'gone';
      cc.message(MESSAGES.complete(mode));
      cc.setVarbit(6447, 0);
    });
  };

  const wake = (c: EncounterContext): void => {
    s.phase = 'combat';
    form(c, 'combat');
    s.nextAttack = c.now + FIRST_ATTACK;
    c.setVarbit(6447, 1);
    c.setVarbit(6449, 1000);
    hud(c);
    s.log.push({ tick: c.now, what: 'wake' });
  };

  const bossController: NpcController = {
    tick() {},
    onHit(npc, _damage, _before, c) {
      hud(c);
      // The maze starts on the next tick start, never inside his own hit.
      if (s.phase === 'combat' && !npc.dead && s.mazes < MAZE_SHARES.length && npc.hp <= Math.floor(s.maxHp * MAZE_SHARES[s.mazes]!)) mazeDue = true;
    },
    onDeath(npc, c) {
      if (s.phase === 'combat' || s.phase === 'maze') die(c, npc);
    },
  };

  /** Practice: drop him to a maze threshold (the maze starts on that tick). */
  const toMaze = (c: EncounterContext, k: number): void => {
    if (s.phase === 'waiting') wake(c);
    if (s.phase !== 'combat' || !s.boss) return;
    s.mazes = k;
    c.setNpcHp(s.boss, Math.floor(s.maxHp * MAZE_SHARES[k]!));
    startMaze(c);
  };

  return {
    state: s,
    opts,
    onTickStart(c) {
      for (const e of schedule.filter((ev) => ev.tick === c.now)) e.run(c);
      for (let i = schedule.length - 1; i >= 0; i--) if (schedule[i]!.tick <= c.now) schedule.splice(i, 1);
      if (s.phase === 'waiting' && c.now >= s.wakeTick) wake(c);
      if (mazeDue && alive()) startMaze(c);
      mazeDue = false;
      if (!c.world.player.dead) {
        if (alive() && c.now === s.nextAttack) attack(c);
        if (alive()) teamTick(c);
      }
      if (s.phase === 'maze') (opts.mazeRole === 'Shadow Realm' ? realmTick : arenaTick)(c);
    },
    afterPlayer(c) {
      // The engine's per-tick step list is not in the shared PlayerState type yet (sotetseg.md 8).
      const steps = (c.world.player as unknown as { readonly steps?: readonly Tile[] }).steps;
      lastSteps = steps && steps.length ? [...steps] : [c.world.player.tile];
    },
    controller(npc) {
      return s.boss && npc.index === s.boss.index ? bossController : undefined;
    },
    status: () => (s.phase === 'gone' ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'maze1') toMaze(c, 0);
      if (id === 'maze2') toMaze(c, 1);
      if (id === 'big') s.orbs = ORBS_PER_BIG;
    },
  };
}
