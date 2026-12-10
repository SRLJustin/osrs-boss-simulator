// The running Sotetseg fight (docs/bosses/sotetseg.md): melee, orbs that split onto the party, the big ball, two
// mazes and death. Teammates are virtual: tiles his attacks aim at and bounce from, and (option) their damage on
// him; they take no damage (UNVERIFIED model, sotetseg.md 8).

import type { ActorRef, CombatStyle, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile } from '../../shared';
import {
  AFTER_BIG, AFTER_MAZE, ARENA_START, ATTACK_EVERY, BIG, BIG_MAX, BOUNCE, BOUNCE_AFTER, CENTRE, CREEPER_AFTER, CREEPER_HIT, DESPAWN_AFTER_DEATH, IMPACT_HEIGHT,
  DISABLE_TICKS, DRAIN, FIRST_ATTACK, HP, LOC, LOC_SHAPE, MATE_TILES, MATE_WALK, MAX, MAZE_ROLES, MAZE_SHARES, MAZE_TELEPORT, MELEE_CHANCE,
  MELEE_DELAY, MESSAGES, MODES, ORB, ORBS_PER_BIG, PARTY_LABELS, PLAYER_START, PORTAL, REALM_PLANE, REALM_RETURN, REALM_START, RESUME_AFTER,
  SEQ, SOUND, SPOT, bounceEnd, cheb, creeperSpawn, creeperSw, hitDelay, inMaze, inMelee, makePath, mazeTiles, offPathDamage, sotetsegSpawn, toRealm,
  type MazeRole, type Mode,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
/** Source of a projectile that starts on a tile (bounce, zap): no actor. */
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
/** Source of a virtual teammate's hit. */
const TEAMMATE: ActorRef = { kind: 'npc', index: -2 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (p: Tile): string => `${p.x},${p.y}`;
const PROTECT = ['protect_from_melee', 'protect_from_missiles', 'protect_from_magic'] as const;
/** He wakes this many ticks after the start (UNVERIFIED: the game wakes him as the party walks in). */
export const WAKE = 2;
/** A teammate's hit: 0..max every `every` ticks, about 4.2 a tick each (OSRS-TOB-1 4-man: 3500 hp in 208 combat ticks). */
export const TEAM_HIT = { every: 5, max: 42 } as const;
/** The realm teammate (arena role) walks this many rows past the maze to the portal (UNVERIFIED). */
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
  /** Arena role: the realm teammate's path index (-1 = not started), and the tick they reach the portal. */
  mateStep: number;
  mateDone: number;
  creeper: NpcState | null;
  creeperStep: number;
  creeperWait: number;
  /** Realm role: tick you stepped on the portal row. */
  exitTick: number;
  deathTick: number;
  log: { tick: number; what: string; tile?: Tile; target?: number }[];
}

export type SotetsegInstance = EncounterInstance & { readonly state: SotetsegState; readonly opts: SotetsegOptions };

export function createFight(ctx: EncounterContext): SotetsegInstance {
  const opts = readOptions(ctx.options);
  const mode = opts.mode;
  const n = opts.party - 1;
  const maxHp = HP[n]!;
  const s: SotetsegState = {
    phase: 'waiting', boss: null, maxHp, wakeTick: ctx.now + WAKE, nextAttack: -1, orbs: 0, mazes: 0, mazeTick: -1, moveTick: -1,
    path: [], mateStep: -1, mateDone: -1, creeper: null, creeperStep: -1, creeperWait: 0, exitTick: -1, deathTick: -1, log: [],
  };
  const schedule: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void): void => void schedule.push({ tick, run });
  const mates = MATE_TILES.slice(0, n);
  const tileOf = (m: number, c: EncounterContext): Tile => (m === 0 ? c.world.player.tile : mates[m - 1]!);
  const alive = (): boolean => s.phase === 'combat' && !!s.boss && !s.boss.dead;
  let pathSet = new Set<string>();
  let glow: Tile | null = null;
  let mazeDue = false;

  ctx.placePlayer(PLAYER_START);
  s.boss = ctx.spawnNpc(sotetsegSpawn(mode, 'noncombat', maxHp, maxHp));
  ctx.faceAngle(s.boss, 0, true);
  for (const p of mazeTiles()) ctx.addLoc({ id: LOC.plain, tile: p, shape: LOC_SHAPE, rotation: 0 });

  const hud = (c: EncounterContext): void => {
    if (s.boss) c.setVarbit(6448, Math.floor((s.boss.hp * 1000) / s.maxHp));
  };

  /** Swap his form (noncombat <-> combat) keeping hp; replays the seq on the new npc. */
  const form = (c: EncounterContext, f: 'noncombat' | 'combat', seq?: number): void => {
    const hp = s.boss!.hp;
    c.despawnNpc(s.boss!);
    s.boss = c.spawnNpc(sotetsegSpawn(mode, f, maxHp, hp));
    c.faceAngle(s.boss, 0, true);
    if (seq !== undefined) c.playSeq(refOf(s.boss), seq);
  };

  /** A hit on you that, unprayed, turns off and blocks your protection prayers (sotetseg.md 3.4). */
  const hitYou = (c: EncounterContext, style: CombatStyle, max: number, applyTick: number, label: string): void => {
    const pray = style === 'melee' ? 'protect_from_melee' : style === 'ranged' ? 'protect_from_missiles' : 'protect_from_magic';
    c.queueHitIf({
      source: s.boss ? refOf(s.boss) : NO_ACTOR, target: PLAYER, style, ...(style === 'melee' ? { meleeType: 'crush' as const } : {}), maxHit: max,
      prayerTick: applyTick, applyTick, accuracy: 'roll', blockedByPrayer: true, capped: false, label,
    }, () => {
      const w = c.world;
      if (!w.player.dead && !w.player.prayers.has(pray)) {
        for (const p of PROTECT) c.disablePrayer(p, applyTick + DISABLE_TICKS, MESSAGES.injured);
        c.message(MESSAGES.injured);
        s.log.push({ tick: applyTick, what: 'injured' });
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
      if (target === 0) hitYou(c, 'melee', MAX.melee, c.now + MELEE_DELAY, 'Sotetseg melee');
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
      hitYou(c, 'magic', MAX.orb, c.now + hitDelay(ORB.end), 'Sotetseg magic orb');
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
      if (to === 0) hitYou(c, kind, MAX.orb, c.now + hitDelay(end), kind === 'magic' ? 'Sotetseg magic orb' : 'Sotetseg ranged orb');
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
    const dmg = Math.floor(c.world.rng.int(BIG_MAX[n]!) / sharing);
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

  const startMaze = (c: EncounterContext): void => {
    s.phase = 'maze';
    s.mazeTick = c.now;
    s.moveTick = c.now + MAZE_TELEPORT;
    s.nextAttack = -1;
    s.path = makePath((k) => c.world.rng.int(k));
    pathSet = new Set(s.path.map(key));
    s.mateStep = -1;
    s.mateDone = -1;
    s.exitTick = -1;
    form(c, 'noncombat', SEQ.ranged);
    s.log.push({ tick: c.now, what: 'maze' });
    at(s.moveTick, move);
  };

  const move = (c: EncounterContext): void => {
    for (const p of mazeTiles()) setTile(c, p, LOC.dark);
    if (opts.mazeRole === 'Shadow Realm') {
      c.placePlayer(REALM_START);
      for (const p of mazeTiles()) setTile(c, toRealm(p), pathSet.has(key(p)) ? LOC.glow : LOC.dark);
      for (let x = PORTAL.x0; x <= PORTAL.x1; x++) c.setBlocked({ x, y: PORTAL.y, plane: REALM_PLANE }, false);
    } else {
      c.placePlayer(ARENA_START);
      s.mateDone = c.now + MATE_WALK.start + s.path.length * MATE_WALK.ticksPerTile + PORTAL_ROWS;
      at(c.now + CREEPER_AFTER, (cc) => {
        if (s.phase !== 'maze') return;
        s.creeper = cc.spawnNpc(creeperSpawn(mode, creeperSw(s.path[0]!)));
        // -1: it stands on the path start this tick and takes its first step the next.
        s.creeperStep = -1;
        s.creeperWait = 0;
      });
    }
    s.log.push({ tick: c.now, what: 'move' });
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

  /** A wrong arena tile or the vortex: the tile flares and zaps you (sotetseg.md 5.3). */
  const explode = (c: EncounterContext, at0: Tile, why: string): void => {
    setTile(c, at0, LOC.triggered);
    c.mapAnim(at0, SPOT.explosion, 10);
    c.soundAt(at0, SOUND.explosion, 8);
    c.projectile({ spotAnimId: SPOT.zap, source: NO_ACTOR, sourceTile: at0, target: PLAYER, startCycle: 0, endCycle: 15, startHeight: 0, endHeight: 64, slope: 64, progress: 64 });
    const dmg = offPathDamage(c.world.player.skills.hitpoints.current);
    c.queueHit({
      source: NO_ACTOR, target: PLAYER, style: 'typeless', minHit: dmg, maxHit: dmg, prayerTick: c.now + 1, applyTick: c.now + 1,
      accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Sotetseg maze',
    });
    at(c.now + 1, (cc) => { if (s.phase === 'maze' && inMaze(at0)) setTile(cc, at0, glow && key(glow) === key(at0) ? LOC.glow : LOC.dark); });
    s.log.push({ tick: c.now, what: why, tile: at0 });
  };

  const arenaTick = (c: EncounterContext): void => {
    if (c.now < s.moveTick) return;
    // The realm teammate's glow.
    const step = Math.floor((c.now - s.moveTick - MATE_WALK.start) / MATE_WALK.ticksPerTile);
    if (step >= 0 && step < s.path.length && step !== s.mateStep) {
      if (glow) setTile(c, glow, LOC.dark);
      glow = s.path[step]!;
      setTile(c, glow, LOC.glow);
      s.mateStep = step;
    } else if (step >= s.path.length && glow) {
      setTile(c, glow, LOC.dark);
      glow = null;
    }
    const me = c.world.player.tile;
    if (!c.world.player.dead && inMaze(me) && !pathSet.has(key(me))) explode(c, me, 'wrongTile');
    // The vortex walks the path a tile a tick; stepping onto your tile hits you that tick, then it jumps back to the
    // path start the next tick (sotetseg.md 5.3).
    const cr = s.creeper;
    if (cr && !cr.dead) {
      if (s.creeperWait > 0) {
        s.creeperWait = 0;
        s.creeperStep = 0;
        c.moveNpc(cr, creeperSw(s.path[0]!), 'teleport');
      } else if (s.creeperStep < 0) {
        s.creeperStep = 0;
      } else if (s.creeperStep < s.path.length - 1) {
        s.creeperStep++;
        const p = s.path[s.creeperStep]!;
        c.moveNpc(cr, creeperSw(p), 'teleport');
        c.soundAt(p, SOUND.creeper, 6);
        if (p.x === me.x && p.y === me.y && !c.world.player.dead) {
          c.soundAt(p, SOUND.zap, 6);
          c.queueHit({
            source: NO_ACTOR, target: PLAYER, style: 'typeless', minHit: CREEPER_HIT.min, maxHit: CREEPER_HIT.max, prayerTick: c.now, applyTick: c.now,
            accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Sotetseg vortex',
          });
          s.creeperWait = 1;
          s.log.push({ tick: c.now, what: 'vortex', tile: p });
        }
      }
    }
    if (c.now >= s.mateDone) endMaze(c);
  };

  const realmTick = (c: EncounterContext): void => {
    // The drain runs on a fixed 7-tick clock, so the first comes 0-6 ticks after you arrive (sotetseg.md 5.2).
    if (c.now >= s.moveTick && c.now % DRAIN.every === 0) drain(c);
    if (c.now <= s.moveTick) return;
    const me = c.world.player.tile;
    if (s.exitTick < 0 && me.plane === REALM_PLANE && me.y >= PORTAL.y) {
      s.exitTick = c.now;
      at(c.now + 1, (cc) => {
        cc.placePlayer(REALM_RETURN);
        s.log.push({ tick: cc.now, what: 'back' });
        at(cc.now + RESUME_AFTER, endMaze);
      });
    }
  };

  const endMaze = (c: EncounterContext): void => {
    if (s.phase !== 'maze') return;
    if (s.creeper) c.despawnNpc(s.creeper);
    s.creeper = null;
    glow = null;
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
      // The form change waits for the next tick start: never despawn him inside his own hit.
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
      if (c.world.player.dead) return;
      if (alive() && c.now === s.nextAttack) attack(c);
      if (alive()) teamTick(c);
      if (s.phase === 'maze') (opts.mazeRole === 'Shadow Realm' ? realmTick : arenaTick)(c);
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
