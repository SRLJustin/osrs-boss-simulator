// The running Xarpus fight (docs/bosses/xarpus.md): exhumes and heal orbs (P1), poison spits, splatters and pools
// (P2), the screech and stare (P3), death. Teammates are virtual: tiles the spits and splatters aim at, and
// (option) players on their own exhumes; they deal no damage (UNVERIFIED behaviour, xarpus.md 9).

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitSpec, InputPacket, NpcController, NpcState, OverlayItem, Tile, World } from '../../shared';
import {
  BOUNCE, CENTRE, DAMAGE, DEATH_FORM_DELAY, DESPAWN_AFTER_DEATH, ENTRANCE_ROW, EXHUME, EXHUME_INTERVAL, EXHUMES, FIRST_SPIT,
  HEAL, LOC, LOC_ANIM_DELAY, LOC_SHAPE, MESSAGES, MODES, ORB, P3_SHARE, PARTY_LABELS, PLAYER_START, POISON_INTERVAL, POOL_HIT_DELAY,
  PRE_POOL_TICKS, QUADRANTS, TEAM_HIT, SEQ, SOUND, SOUND_RANGE, SPIT, SPIT_EVERY, SPOT, STARE_EVERY, STARE_FACE, STARE_FIRST, START_HP,
  TWO_BOUNCE_CHANCE, VARBIT, BARRIER_TILE, P2_MELEE_TILE, P2_START_ORBS, arenaTiles, bounceTicks, cheb, hardPrePools, inArena, inQuadrant,
  maxFires, offBoss, orbHealDelay, p2StartHp, poolRotation, quadrantOf, retaliateEnd, retaliateHitDelay, spitTicks, underBoss, xarpusSpawn, type Mode, type Quadrant,
} from './data';
import { xarpusOverlay } from './overlay';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
/** Source of a projectile that starts on a tile (exhume orb, bounce): no actor. */
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
/** Source of a virtual teammate's hit. */
const TEAMMATE: ActorRef = { kind: 'npc', index: -2 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (p: Tile): string => `${p.x},${p.y}`;
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;

/** Assist option ids (Xarpus helper options); absent = off so tests start plain. */
export const OV = {
  ticks: 'ovXarpusTicks',
  marker: 'ovXarpusMarker',
  heal: 'ovXarpusHeal',
  exhumes: 'ovXarpusExhumes',
  exhumeTiles: 'ovXarpusExhumeTiles',
  stare: 'ovXarpusStare',
  consume: 'ovXarpusConsume',
} as const;

export interface XarpusOptions {
  readonly mode: Mode;
  /** Players 1..5. */
  readonly party: number;
  /** Teammates stand on their own exhumes (no heals from them). */
  readonly teammates: boolean;
  /** Teammates hit him in P2 and P3. */
  readonly teamDamage: boolean;
  /** Skip the exhumes: he flies up at create with you beside him (absent = off, phase 1). */
  readonly startP2: boolean;
  readonly ov: { readonly [K in keyof typeof OV]: boolean };
}

export function readOptions(o: EncounterOptions): XarpusOptions {
  const mode = MODES.find((m) => m === o.mode) ?? 'Normal';
  const pi = PARTY_LABELS.findIndex((l) => l === o.party);
  return {
    mode, party: pi >= 0 ? pi + 1 : 2, teammates: o.teammates !== false, teamDamage: o.teamDamage !== false, startP2: o.startP2 === true,
    ov: Object.fromEntries(Object.entries(OV).map(([k, id]) => [k, o[id] === true])) as unknown as XarpusOptions['ov'],
  };
}

export type Phase = 'waiting' | 'p1' | 'p2' | 'p3' | 'dying' | 'gone';

export interface Exhume {
  readonly tile: Tile;
  readonly spawn: number;
  /** Tick it ends (map anim, loc gone). */
  readonly end: number;
  /** Party member it belongs to (0 = you). */
  readonly owner: number;
  fires: number;
  healsLanded: number;
}

/** Everything the tests and the overlay read. */
export interface XarpusState {
  phase: Phase;
  boss: NpcState | null;
  startTick: number;
  p2Tick: number;
  p2Hp: number;
  screechTick: number;
  deathTick: number;
  /** HUD maximum: start hp + every possible heal (xarpus.md 2.1). */
  hudMax: number;
  exhumes: Exhume[];
  /** Exhumes still to spawn. */
  exhumesLeft: number;
  healed: number;
  /** Pool tiles (key -> tile). */
  pools: Map<string, Tile>;
  /** Party order the spits cycle through (0 = you), and where each teammate stands. */
  order: number[];
  mates: Tile[];
  pick: number;
  nextPick: number;
  /** Next spit tick (P2) or stare turn (P3); -1 = none. */
  nextAttack: number;
  stare: Quadrant | null;
  nextStare: number;
  poisonedAt: number;
  log: { tick: number; what: string; tile?: Tile; target?: number }[];
}

export type XarpusInstance = EncounterInstance & { readonly state: XarpusState; readonly opts: XarpusOptions };

export function createFight(ctx: EncounterContext): XarpusInstance {
  const opts = readOptions(ctx.options);
  const mode = opts.mode;
  const n = opts.party - 1;
  const x = EXHUME[mode];
  const dmg = DAMAGE[mode];
  const startHp = START_HP[mode][n]!;
  const healPer = HEAL[mode][n]!;
  const exhumeCount = EXHUMES[mode][n]!;
  const s: XarpusState = {
    phase: 'waiting', boss: null, startTick: -1, p2Tick: -1, p2Hp: 0, screechTick: -1, deathTick: -1,
    hudMax: startHp + exhumeCount * maxFires(mode) * healPer, exhumes: [], exhumesLeft: exhumeCount, healed: 0,
    pools: new Map(), order: [], mates: [], pick: 0, nextPick: -1, nextAttack: -1, stare: null, nextStare: -1, poisonedAt: -1, log: [],
  };
  const schedule: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void): void => void schedule.push({ tick, run });
  const alive = (): boolean => (s.phase === 'p2' || s.phase === 'p3') && !!s.boss && !s.boss.dead;
  const rng = () => ctx.world.rng;
  const pick = <T,>(c: EncounterContext, xs: readonly T[]): T => xs[c.world.rng.int(xs.length - 1)]!;

  ctx.placePlayer(PLAYER_START);
  ctx.setBlocked(BARRIER_TILE, false);
  s.boss = ctx.spawnNpc(xarpusSpawn(mode, 'static', s.hudMax, opts.startP2 ? p2StartHp(mode, opts.party) : startHp));
  // Party order (xarpus.md 3.1): a fixed cycle; where you sit in it is random.
  const first = rng().int(n);
  s.order = Array.from({ length: opts.party }, (_, i) => (first + i) % opts.party);
  s.mates = Array.from({ length: opts.party }, () => PLAYER_START);

  const hit = (c: EncounterContext, label: string, range: readonly [number, number], applyTick: number): void => {
    const spec: HitSpec = {
      source: s.boss ? refOf(s.boss) : PLAYER, target: PLAYER, style: 'typeless', minHit: range[0], maxHit: range[1],
      prayerTick: applyTick, applyTick, accuracy: 'always', blockedByPrayer: false, capped: false, label,
    };
    c.queueHit(spec);
  };
  const poison = (c: EncounterContext): void => {
    if (s.poisonedAt >= 0) return;
    s.poisonedAt = c.now;
    c.message(MESSAGES.poisoned);
  };
  const hud = (c: EncounterContext): void => {
    if (s.boss && (s.phase === 'p1' || s.phase === 'p2' || s.phase === 'p3')) c.setVarbit(VARBIT.value, Math.floor((s.boss.hp * 1000) / s.hudMax));
  };

  /** A random arena tile off the boss, off the given tiles. */
  const freeTile = (c: EncounterContext, avoid: (p: Tile) => boolean): Tile => {
    const all = arenaTiles().filter((p) => offBoss(p) && !avoid(p));
    return all.length ? pick(c, all) : CENTRE;
  };

  // ---- P1 (xarpus.md 2) ----

  const start = (c: EncounterContext): void => {
    s.phase = 'p1';
    s.startTick = c.now;
    const hp = s.boss!.hp;
    c.despawnNpc(s.boss!);
    s.boss = c.spawnNpc(xarpusSpawn(mode, 'feeding', s.hudMax, hp));
    c.setVarbit(VARBIT.type, 2);
    c.setVarbit(VARBIT.max, 1000);
    hud(c);
    s.log.push({ tick: c.now, what: 'start' });
    if (mode === 'Hard') {
      for (const p of hardPrePools()) {
        c.projectileToTile({ spotAnimId: SPOT.spit, source: refOf(s.boss), sourceTile: CENTRE, targetTile: p, startCycle: SPIT.start, endCycle: 30 * PRE_POOL_TICKS, startHeight: SPIT.startHeight, endHeight: 0, slope: SPIT.slope, progress: SPIT.progress });
      }
      at(c.now + PRE_POOL_TICKS, (cc) => hardPrePools().forEach((p) => addPool(cc, p, false)));
    }
    const firstAt = c.now + x.first0 + c.world.rng.int(x.first1 - x.first0);
    const every = EXHUME_INTERVAL[mode][n]!;
    for (let k = 0; k < exhumeCount; k++) at(firstAt + k * every, (cc) => spawnExhume(cc, k));
    at(firstAt + (exhumeCount - 1) * every + x.p2After, toP2);
  };

  const spawnExhume = (c: EncounterContext, k: number): void => {
    if (s.phase !== 'p1') return;
    const taken = (p: Tile): boolean => s.exhumes.some((e) => e.end > c.now && same(e.tile, p)) || s.pools.has(key(p));
    const tile = freeTile(c, taken);
    const e: Exhume = { tile, spawn: c.now, end: c.now + x.life, owner: s.order[k % opts.party]!, fires: 0, healsLanded: 0 };
    s.exhumes.push(e);
    s.exhumesLeft--;
    if (e.owner !== 0) s.mates[e.owner] = tile;
    c.addLoc({ id: LOC.exhume, tile, shape: LOC_SHAPE, rotation: 0 });
    c.locAnim(tile, SEQ.exhumeLoop, LOC_ANIM_DELAY);
    c.soundAt(tile, SOUND.exhume, SOUND_RANGE);
    s.log.push({ tick: c.now, what: 'exhume', tile, target: e.owner });
    at(e.end, (cc) => {
      cc.removeLoc(tile, LOC_SHAPE);
      cc.mapAnim(tile, SPOT.exhumeEnd, 0);
      cc.soundAt(tile, SOUND.exhumeEnd, SOUND_RANGE);
    });
  };

  /** Each live exhume fires an orb on +3..+10 (hard +8) unless someone ended the last tick on it (xarpus.md 2.3). */
  const exhumeTick = (c: EncounterContext): void => {
    const boss = s.boss!;
    for (const e of s.exhumes) {
      const age = c.now - e.spawn;
      if (age < x.fireFrom || age > x.fireTo) continue;
      if (same(c.world.player.tile, e.tile)) continue;
      // A teammate steps on their own exhume before its first fire (UNVERIFIED: a clean team).
      if (e.owner !== 0 && opts.teammates) continue;
      const d = cheb(e.tile, CENTRE);
      e.fires++;
      c.projectile({ spotAnimId: SPOT.orb, source: NO_ACTOR, sourceTile: e.tile, target: refOf(boss), startCycle: ORB.start, endCycle: ORB.perTile * d, startHeight: ORB.startHeight, endHeight: ORB.endHeight, slope: ORB.slope, progress: ORB.progress });
      c.soundAt(e.tile, SOUND.orb, SOUND_RANGE);
      s.log.push({ tick: c.now, what: 'orb', tile: e.tile });
      at(c.now + orbHealDelay(d), (cc) => {
        if (s.phase !== 'p1' || !s.boss) return;
        cc.heal(s.boss, healPer, true);
        s.healed += healPer;
        e.healsLanded++;
        if (e.healsLanded === 3) cc.message(MESSAGES.overheal);
        s.log.push({ tick: cc.now, what: 'heal' });
        hud(cc);
      });
    }
  };

  // ---- P2 (xarpus.md 3) ----

  const toP2 = (c: EncounterContext): void => {
    if (s.phase !== 'p1') return;
    const hp = s.boss!.hp;
    c.despawnNpc(s.boss!);
    for (const e of s.exhumes) if (e.end > c.now) c.removeLoc(e.tile, LOC_SHAPE);
    s.exhumes = s.exhumes.filter((e) => e.end <= c.now);
    s.phase = 'p2';
    s.p2Tick = c.now;
    s.p2Hp = hp;
    s.boss = c.spawnNpc(xarpusSpawn(mode, 'combat', hp, hp));
    c.playSeq(refOf(s.boss), SEQ.flyUp);
    c.setVarbit(VARBIT.type, 1);
    hud(c);
    s.nextPick = c.now + FIRST_SPIT - 1;
    s.nextAttack = c.now + FIRST_SPIT;
    for (let i = 1; i < opts.party; i++) s.mates[i] = freeTile(c, (p) => underBoss(p) || s.pools.has(key(p)));
    s.log.push({ tick: c.now, what: 'p2' });
  };

  const tileOf = (member: number, c: EncounterContext): Tile => (member === 0 ? c.world.player.tile : s.mates[member]!);

  /** A pick slot: screech at 1/3 of the P2-start hp, else face the next target's tile; the spit flies next tick. */
  const pickSlot = (c: EncounterContext): void => {
    const boss = s.boss!;
    s.nextPick += SPIT_EVERY;
    if (boss.hp <= s.p2Hp * P3_SHARE) return screech(c);
    const k = s.pick++;
    const target = s.order[k % opts.party]!;
    const tile = tileOf(target, c);
    // Splatter targets: the next players' tiles now; the spit's own target = a random tile at landing.
    const next = [1, 2].map((i) => {
      const m = s.order[(k + i) % opts.party]!;
      return m === target ? null : tileOf(m, c);
    });
    c.faceTile(boss, tile);
    s.log.push({ tick: c.now, what: 'pick', tile, target });
    at(c.now + 1, (cc) => spit(cc, tile, target, next));
  };

  const spit = (c: EncounterContext, tile: Tile, target: number, next: (Tile | null)[]): void => {
    if (!alive()) return;
    const boss = s.boss!;
    const ticks = spitTicks(cheb(CENTRE, tile));
    c.playSeq(refOf(boss), SEQ.spit);
    c.projectileToTile({ spotAnimId: SPOT.spit, source: refOf(boss), sourceTile: CENTRE, targetTile: tile, startCycle: SPIT.start, endCycle: 30 * ticks, startHeight: SPIT.startHeight, endHeight: SPIT.endHeight, slope: SPIT.slope, progress: SPIT.progress });
    s.nextAttack = c.now + SPIT_EVERY;
    s.log.push({ tick: c.now, what: 'spit', tile, target });
    at(c.now + ticks, (cc) => {
      land(cc, tile, false, next);
      // A teammate steps off the pool they were spat on (UNVERIFIED).
      if (target !== 0) s.mates[target] = freeTile(cc, (p) => underBoss(p) || s.pools.has(key(p)) || cheb(p, tile) > 3 || cheb(p, tile) < 2);
    });
  };

  const addPool = (c: EncounterContext, p: Tile, sound: boolean): void => {
    if (s.pools.has(key(p))) {
      if (sound) c.soundAt(p, SOUND.splashOnPool, SOUND_RANGE);
      return;
    }
    s.pools.set(key(p), p);
    c.addLoc({ id: LOC.pool, tile: p, shape: LOC_SHAPE, rotation: poolRotation(p) });
    c.locAnim(p, SEQ.poolLoop, LOC_ANIM_DELAY);
    if (sound) c.soundAt(p, SOUND.pool, SOUND_RANGE);
  };

  /** A spit or a splatter lands: splash 3x3 on start-of-tick tiles, a pool, and (spits only) 1-2 splatters. */
  const land = (c: EncounterContext, tile: Tile, bounce: boolean, next: (Tile | null)[]): void => {
    if (!alive()) return;
    c.mapAnim(tile, SPOT.splash, 0);
    addPool(c, tile, true);
    s.log.push({ tick: c.now, what: bounce ? 'bounceLand' : 'land', tile });
    if (!c.world.player.dead && cheb(c.world.player.tile, tile) <= 1) {
      hit(c, 'Xarpus acid splash', dmg.splash, c.now);
      poison(c);
    }
    if (bounce) return;
    const count = mode === 'Entry' ? (opts.party === 1 ? 0 : 1) : c.world.rng.next() < TWO_BOUNCE_CHANCE ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const to = next[i] ?? freeTile(c, (p) => same(p, tile));
      const ticks = bounceTicks(cheb(tile, to));
      c.projectileToTile({ spotAnimId: SPOT.spit, source: NO_ACTOR, sourceTile: tile, targetTile: to, startCycle: BOUNCE.start, endCycle: 30 * ticks, startHeight: BOUNCE.startHeight, endHeight: BOUNCE.endHeight, slope: BOUNCE.slope, progress: BOUNCE.progress });
      s.log.push({ tick: c.now, what: 'bounce', tile: to });
      at(c.now + ticks, (cc) => land(cc, to, true, []));
    }
  };

  /** Pools and the guano under him, from where you ended the last tick (xarpus.md 3.4, 3.5). */
  const floorTick = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    const prev = c.world.player.prevTile;
    const onPool = (t: Tile): boolean => s.pools.has(key(t));
    // A 2-tile run also crosses its middle tile (approximated as the first step).
    const mid = cheb(p, prev) === 2 ? { ...prev, x: prev.x + Math.sign(p.x - prev.x), y: prev.y + Math.sign(p.y - prev.y) } : null;
    if (onPool(p) || (mid && onPool(mid))) {
      hit(c, 'Xarpus acid pool', dmg.pool, c.now + POOL_HIT_DELAY - 1);
      poison(c);
    }
    if (underBoss(p) && s.boss) {
      for (const [st, end] of [[0, 20], [10, 30]] as const) {
        c.projectileToTile({ spotAnimId: SPOT.guano, source: refOf(s.boss), sourceTile: CENTRE, targetTile: p, startCycle: st, endCycle: end, startHeight: 0, endHeight: 0, slope: 0, progress: 0 });
      }
      hit(c, 'Xarpus guano', dmg.guano, c.now + 1);
    }
  };

  /** Virtual teammates' attacks: one each every TEAM_HIT.every ticks, staggered (UNVERIFIED, xarpus.md 9). */
  const teamTick = (c: EncounterContext): void => {
    if (!opts.teamDamage) return;
    for (let i = 1; i < opts.party; i++) {
      if ((c.now - s.p2Tick) % TEAM_HIT.every !== i % TEAM_HIT.every) continue;
      c.damageNpc(s.boss!, c.world.rng.int(TEAM_HIT.max), TEAMMATE);
      if (!alive()) return;
    }
  };

  // ---- P3 (xarpus.md 4) ----

  const screech = (c: EncounterContext): void => {
    const boss = s.boss!;
    s.phase = 'p3';
    s.screechTick = c.now;
    s.nextStare = c.now + STARE_FIRST;
    s.nextAttack = s.nextStare;
    c.say(boss, MESSAGES.screechSay);
    c.message(MESSAGES.screech);
    c.soundAt(CENTRE, SOUND.screech, SOUND_RANGE);
    s.log.push({ tick: c.now, what: 'screech' });
  };

  const stareAt = (c: EncounterContext, q: Quadrant): void => {
    s.stare = q;
    c.faceTile(s.boss!, STARE_FACE[q]);
    s.log.push({ tick: c.now, what: `stare ${q}` });
  };

  const retaliate = (c: EncounterContext): void => {
    const boss = s.boss!;
    const p = c.world.player.tile;
    const d = cheb(CENTRE, p);
    c.playSeq(refOf(boss), SEQ.spit);
    c.message(MESSAGES.retaliate);
    c.projectile({ spotAnimId: SPOT.spit, source: refOf(boss), sourceTile: CENTRE, target: PLAYER, startCycle: 0, endCycle: retaliateEnd(d), startHeight: SPIT.startHeight, endHeight: SPIT.endHeight, slope: SPIT.slope, progress: SPIT.progress });
    hit(c, 'Xarpus retaliation', dmg.retaliate, c.now + retaliateHitDelay(d));
    s.log.push({ tick: c.now, what: 'retaliate' });
  };

  // ---- death (xarpus.md 5) ----

  const die = (c: EncounterContext, npc: NpcState): void => {
    s.phase = 'dying';
    s.deathTick = c.now + DEATH_FORM_DELAY;
    s.nextAttack = -1;
    c.playSeq(refOf(npc), SEQ.deathA);
    c.soundAt(CENTRE, SOUND.death, SOUND_RANGE);
    at(s.deathTick, (cc) => {
      cc.despawnNpc(npc);
      const corpse = cc.spawnNpc(xarpusSpawn(mode, 'death', s.p2Hp, 1));
      s.boss = corpse;
      cc.playSeq(refOf(corpse), SEQ.deathB);
      cc.faceAngle(corpse, 0, true);
      s.log.push({ tick: cc.now, what: 'death' });
    });
    at(s.deathTick + DESPAWN_AFTER_DEATH, (cc) => {
      if (s.boss) cc.despawnNpc(s.boss);
      s.boss = null;
      s.phase = 'gone';
      cc.message(MESSAGES.complete(mode));
      cc.setVarbit(VARBIT.type, 0);
      cc.setVarbit(VARBIT.max, 0);
      // Pools end over the next ticks by rotation (UNVERIFIED spread: one tick per rotation).
      for (const p of s.pools.values()) {
        const r = poolRotation(p);
        cc.mapAnim(p, SPOT.poolEnd[r]!, 0, 30 * r);
        cc.removeLoc(p, LOC_SHAPE);
      }
      s.pools.clear();
    });
  };

  // ---- controllers ----

  const bossController: NpcController = {
    tick() {},
    onHit(npc, damage, _before, c, source) {
      hud(c);
      // Hard: he turns to the quadrant of whoever hit him (xarpus.md 4.4).
      if (mode === 'Hard' && s.phase === 'p3' && damage > 0 && source.kind === 'player' && s.stare) stareAt(c, quadrantOf(c.world.player.tile));
      void npc;
    },
    onDeath(npc, c) {
      if (s.phase === 'p2' || s.phase === 'p3') die(c, npc);
    },
  };

  const jumpToP2 = (c: EncounterContext): void => {
    if (s.phase === 'waiting') start(c);
    if (s.phase !== 'p1') return;
    for (let i = schedule.length - 1; i >= 0; i--) schedule.splice(i, 1);
    for (const e of s.exhumes) if (e.end > c.now) c.removeLoc(e.tile, LOC_SHAPE);
    s.exhumesLeft = 0;
    if (mode === 'Hard') hardPrePools().forEach((p) => addPool(c, p, false));
    toP2(c);
  };

  if (opts.startP2) {
    // As recorded when he flies up: start hp plus the median heals, you on the scythe tile (xarpus.md 3.0).
    ctx.placePlayer(P2_MELEE_TILE);
    s.phase = 'p1';
    s.startTick = ctx.now;
    s.exhumesLeft = 0;
    s.healed = P2_START_ORBS[n]! * healPer;
    ctx.setVarbit(VARBIT.max, 1000);
    if (mode === 'Hard') hardPrePools().forEach((p) => addPool(ctx, p, false));
    toP2(ctx);
  }

  return {
    state: s,
    opts,
    onTickStart(c) {
      for (const e of schedule.filter((ev) => ev.tick === c.now)) e.run(c);
      for (let i = schedule.length - 1; i >= 0; i--) if (schedule[i]!.tick <= c.now) schedule.splice(i, 1);
      const p = c.world.player.tile;
      if (s.phase === 'waiting' && inArena(p.x, p.y) && p.y >= ENTRANCE_ROW) start(c);
      if (s.phase === 'p1') exhumeTick(c);
      if (c.world.player.dead) return;
      if (s.phase === 'p2' && c.now === s.nextPick) pickSlot(c);
      if (s.phase === 'p3' && c.now === s.nextStare) {
        s.nextStare += STARE_EVERY;
        s.nextAttack = s.nextStare;
        stareAt(c, pick(c, QUADRANTS.filter((q) => q !== s.stare)));
      }
      if (alive()) {
        floorTick(c);
        teamTick(c);
      }
      if (s.poisonedAt >= 0 && c.now > s.poisonedAt && (c.now - s.poisonedAt) % POISON_INTERVAL === 0 && s.phase !== 'gone') {
        hit(c, 'Poison', [dmg.poison, dmg.poison], c.now);
      }
    },
    controller(npc) {
      return s.boss && npc.index === s.boss.index ? bossController : undefined;
    },
    status: () => (s.phase === 'gone' ? 'won' : 'running'),
    overlay: (w: World): readonly OverlayItem[] => xarpusOverlay(s, w, opts),
    practice(id, c) {
      if (id === 'p2') jumpToP2(c);
      if (id === 'p3') {
        jumpToP2(c);
        if (s.phase === 'p2' && s.boss) c.setNpcHp(s.boss, Math.floor(s.p2Hp * P3_SHARE));
      }
    },
    onPacket(packet: InputPacket, c) {
      // Consume Clicks: an Attack on him from the stared quadrant is eaten.
      if (!opts.ov.consume || packet.kind !== 'opnpc' || s.phase !== 'p3' || !s.stare || !s.boss || packet.index !== s.boss.index) return false;
      return inQuadrant(s.stare, c.world.player.tile);
    },
    onPlayerAttack(target, c) {
      if (s.phase !== 'p3' || !s.stare || !s.boss || target.index !== s.boss.index) return;
      if (inQuadrant(s.stare, c.world.player.prevTile)) retaliate(c);
    },
  };
}
