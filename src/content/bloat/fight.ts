// The running Pestilent Bloat fight (docs/bosses/bloat.md): his walk round the tank with its speed changes and
// turns, the flies while he walks, the shut down with its stomp, the falling flesh, death. Teammates are virtual:
// they only hit him while he is down (UNVERIFIED, bloat.md 7).

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Tile } from '../../shared';
import {
  BARRIER_TILE, DESPAWN_AFTER_DEATH, FIRST_DOWN, FLESH_COUNT, FLESH_DAMAGE, FLESH_EVERY, FLESH_EVERY_LOW, FLESH_FALL, FLESH_FROM, FLESH_LOW_BELOW, FLIES,
  FLIES_DAMAGE, FLIES_PRAYED, MESSAGES, MODES, NEXT_DOWN, PARTY_LABELS, PLAYER_START, RUN_BELOW, SEQ, SLEEP_TICKS, SOUND, SOUND_RANGE,
  SPAWN_TILE, SPOT, STOMP_AT, STOMP_DAMAGE, STOMP_HIT_DELAY, STOMP_RADIUS, STUN_TICKS, SWAP_BELOW, TEAM_HIT, TURN_CHANCE, TURN_ELIGIBLE,
  TURN_LOCK, VARBIT, WALK_AFTER_TURN, bloatSpawn, distToBloat, facingSide, hpFor, inRoom, isCorner, loopIndex, loopTile, ringTiles, type Mode,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
/** Source of a projectile that starts on a tile (the flies leave from a side tile). */
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
/** Source of a virtual teammate's hit. */
const TEAMMATE: ActorRef = { kind: 'npc', index: -2 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (p: Tile): string => `${p.x},${p.y}`;

export interface BloatOptions {
  readonly mode: Mode;
  /** Players 1..5. */
  readonly party: number;
  /** Teammates hit him while he is down. */
  readonly teamDamage: boolean;
}

export function readOptions(o: EncounterOptions): BloatOptions {
  const mode = MODES.find((m) => m === o.mode) ?? 'Normal';
  const pi = PARTY_LABELS.findIndex((l) => l === o.party);
  return { mode, party: pi >= 0 ? pi + 1 : 4, teamDamage: o.teamDamage !== false };
}

/** waiting = nobody past the barrier yet (he walks anyway); walk / down after the entry. */
export type Phase = 'waiting' | 'walk' | 'down' | 'dying' | 'gone';

/** The fight's state (tests and add-ons read it). */
export interface BloatState {
  phase: Phase;
  boss: NpcState | null;
  entryTick: number;
  /** Loop index of his SW tile and the way he goes round (+1 clockwise). */
  loop: number;
  dir: 1 | -1;
  /** Shut down due (walk), or the tick he went down (down). */
  downAt: number;
  downTick: number;
  /** Last turn, and the tick the next turn chance counts from. */
  lastTurn: number;
  turnFrom: number;
  /** Walk (no run) until this tick, after a turn. */
  walkUntil: number;
  /** Below 40%: run (true) or walk; each attack on him swaps it. */
  swapRun: boolean;
  /** Moved this tick, and how far (1 walk, 2 run). */
  moved: number;
  nextFlesh: number;
  /** Flesh in the air: the splat tick and its tiles. */
  falling: { tick: number; tiles: Tile[] }[];
  /** The last volley's tiles: the next one avoids them. */
  lastVolley: Tile[];
  stompTick: number;
  /** Tick he is removed after dying. */
  goneAt: number;
  log: { tick: number; what: string; tile?: Tile; n?: number }[];
}

export type BloatInstance = EncounterInstance & { readonly state: BloatState; readonly opts: BloatOptions };

export function createFight(ctx: EncounterContext): BloatInstance {
  const opts = readOptions(ctx.options);
  const mode = opts.mode;
  const hp = hpFor(mode, opts.party);
  const between = (c: EncounterContext, r: readonly [number, number]): number => r[0] + c.world.rng.int(r[1] - r[0]);

  ctx.placePlayer(PLAYER_START);
  ctx.setBlocked(BARRIER_TILE, false);
  const s: BloatState = {
    phase: 'waiting', boss: null, entryTick: -1, loop: loopIndex(SPAWN_TILE), dir: ctx.world.rng.int(1) === 0 ? 1 : -1,
    downAt: -1, downTick: -1, lastTurn: -99, turnFrom: -1, walkUntil: -1, swapRun: true, moved: 0, nextFlesh: -1, falling: [],
    lastVolley: [], stompTick: -1, goneAt: -1, log: [],
  };
  s.boss = ctx.spawnNpc(bloatSpawn(mode, hp, SPAWN_TILE));

  const permille = (): number => (s.boss ? Math.floor((s.boss.hp * 1000) / s.boss.maxHp) : 0);
  const hud = (c: EncounterContext): void => {
    if (s.boss && s.phase !== 'waiting' && s.phase !== 'gone') c.setVarbit(VARBIT.value, permille());
  };

  const enter = (c: EncounterContext): void => {
    s.phase = 'walk';
    s.entryTick = c.now;
    s.turnFrom = c.now;
    s.downAt = c.now + between(c, FIRST_DOWN);
    if (mode === 'Hard') s.nextFlesh = c.now;
    c.setVarbit(VARBIT.type, 1);
    c.setVarbit(VARBIT.max, 1000);
    hud(c);
    s.log.push({ tick: c.now, what: 'entry' });
  };

  // ---- shut down and stomp (bloat.md 2.3) ----

  const shutDown = (c: EncounterContext, npc: NpcState): void => {
    s.phase = 'down';
    s.downTick = c.now;
    s.stompTick = c.now + STOMP_AT;
    if (mode === 'Normal') { s.nextFlesh = -1; s.lastVolley = []; }
    c.playSeq(refOf(npc), SEQ.sleep);
    s.log.push({ tick: c.now, what: 'down', tile: npc.tile });
  };

  const stomp = (c: EncounterContext): void => {
    const b = s.boss!;
    c.soundAt({ x: b.tile.x + 2, y: b.tile.y + 2, plane: b.tile.plane }, SOUND.stomp, SOUND_RANGE.stomp);
    // A drained Defence is back to full when he stomps [W].
    Object.assign(b, { defence: b.spawn.combat.defence });
    s.log.push({ tick: c.now, what: 'stomp' });
  };

  const stompHit = (c: EncounterContext): void => {
    const b = s.boss!;
    const p = c.world.player.tile;
    if (distToBloat(b.tile, p) > STOMP_RADIUS) return;
    c.queueHit({
      source: refOf(b), target: PLAYER, style: 'typeless', minHit: STOMP_DAMAGE[0], maxHit: STOMP_DAMAGE[1], prayerTick: c.now, applyTick: c.now,
      accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Bloat stomp',
    });
    s.log.push({ tick: c.now, what: 'stomp hit' });
  };

  const wake = (c: EncounterContext): void => {
    s.phase = 'walk';
    s.downAt = c.now + between(c, NEXT_DOWN);
    s.log.push({ tick: c.now, what: 'wake' });
  };

  // ---- falling flesh (bloat.md 4) ----

  const ring = ringTiles();
  const volley = (c: EncounterContext): void => {
    // 16 different tiles, none from the previous volley (bloat.md 4.2).
    const last = new Set(s.lastVolley.map(key));
    const free = ring.filter((p) => !last.has(key(p)));
    const tiles: Tile[] = [];
    while (tiles.length < FLESH_COUNT) tiles.push(free.splice(c.world.rng.int(free.length - 1), 1)[0]!);
    s.lastVolley = tiles;
    for (const p of tiles) c.mapAnim(p, SPOT.flesh[c.world.rng.int(SPOT.flesh.length - 1)]!, 0);
    s.falling.push({ tick: c.now + FLESH_FALL, tiles });
    s.nextFlesh = c.now + (permille() < FLESH_LOW_BELOW ? FLESH_EVERY_LOW : FLESH_EVERY);
    s.log.push({ tick: c.now, what: 'flesh', n: tiles.length });
  };

  const land = (c: EncounterContext, tiles: Tile[]): void => {
    for (const p of tiles) {
      c.mapAnim(p, SPOT.splat, 0);
      c.soundAt(p, SOUND.splat, SOUND_RANGE.splat);
    }
    // The tile you stood on as the tick began (a step onto it that tick is safe [REC 4/4]).
    const me = c.world.player.tile;
    if (!tiles.some((p) => p.x === me.x && p.y === me.y) || c.world.player.dead) return;
    c.queueHit({
      source: s.boss ? refOf(s.boss) : NO_ACTOR, target: PLAYER, style: 'typeless', minHit: FLESH_DAMAGE[0], maxHit: FLESH_DAMAGE[1],
      prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Falling flesh',
    });
    c.spotAnim(PLAYER, SPOT.stunned, 0);
    c.holdPlayer(c.now + STUN_TICKS, true);
    c.message(MESSAGES.stunned);
    s.log.push({ tick: c.now, what: 'flesh hit', tile: me });
  };

  const fleshTick = (c: EncounterContext): void => {
    for (const f of s.falling.filter((x) => x.tick === c.now)) land(c, f.tiles);
    s.falling = s.falling.filter((x) => x.tick > c.now);
    if (s.phase !== 'walk' && s.phase !== 'down') return;
    // Hard: from the entry, all fight long; normal: only while he walks, once under 90% (bloat.md 4.1).
    const due = s.nextFlesh < 0 || c.now >= s.nextFlesh;
    if (mode === 'Hard' ? due : s.phase === 'walk' && permille() < FLESH_FROM && due) volley(c);
  };

  // ---- the walk (bloat.md 2) ----

  const running = (c: EncounterContext): boolean => {
    if (c.now < s.walkUntil) return false;
    const pm = permille();
    if (pm > RUN_BELOW) return false;
    return pm >= SWAP_BELOW ? true : s.swapRun;
  };

  const flies = (c: EncounterContext, npc: NpcState): void => {
    const p = c.world.player.tile;
    if (!inRoom(p) || c.world.player.dead) return;
    const pa = { ...p, size: 1 };
    const from = facingSide(npc.tile, p).find((q) => c.world.collision.hasLineOfSight({ ...q, size: 1 }, pa));
    if (!from) return;
    c.projectileToTile({
      spotAnimId: SPOT.fliesLarge, source: NO_ACTOR, sourceTile: from, targetTile: p, startCycle: FLIES.start, endCycle: FLIES.end,
      startHeight: FLIES.startHeight, endHeight: FLIES.endHeight, slope: FLIES.slope, progress: FLIES.progress,
    });
    c.soundAt(p, SOUND.flies[c.world.rng.int(SOUND.flies.length - 1)]!, SOUND_RANGE.flies);
    c.queueHit({
      source: refOf(npc), target: PLAYER, style: 'ranged', minHit: FLIES_DAMAGE[0], maxHit: FLIES_DAMAGE[1],
      prayed: { minHit: FLIES_PRAYED[0], maxHit: FLIES_PRAYED[1] }, prayerTick: c.now, applyTick: c.now,
      accuracy: 'always', blockedByPrayer: true, capped: false, label: 'Bloat flies',
    });
  };

  const walkTick = (c: EncounterContext, npc: NpcState): void => {
    s.moved = 0;
    if (s.phase === 'walk' && c.now >= s.downAt && c.now >= s.lastTurn + TURN_LOCK) {
      shutDown(c, npc);
      return;
    }
    if (s.phase === 'walk' && c.now - s.turnFrom >= TURN_ELIGIBLE[mode] && c.world.rng.next() < TURN_CHANCE[mode]) {
      s.dir = s.dir === 1 ? -1 : 1;
      s.lastTurn = c.now;
      s.turnFrom = c.now;
      s.walkUntil = c.now + WALK_AFTER_TURN;
      s.log.push({ tick: c.now, what: 'turn', tile: npc.tile });
    }
    const run = running(c);
    // A run step stops on a corner (the side is 11 tiles, so every other lap ends with a single step) [REC].
    let n = 0;
    while (n < (run ? 2 : 1)) {
      s.loop += s.dir;
      n++;
      if (isCorner(s.loop)) break;
    }
    s.moved = n;
    c.moveNpc(npc, loopTile(s.loop), n === 2 ? 'run' : 'walk');
    if (s.phase === 'walk') flies(c, npc);
  };

  // ---- teammates (bloat.md 7) ----

  const teamTick = (c: EncounterContext): void => {
    if (!opts.teamDamage || opts.party < 2 || s.phase !== 'down' || !s.boss || s.boss.dead) return;
    if ((c.now - s.downTick) % TEAM_HIT.every !== TEAM_HIT.every - 1) return;
    for (let i = 1; i < opts.party && s.boss && !s.boss.dead; i++) c.damageNpc(s.boss, c.world.rng.int(TEAM_HIT.max), TEAMMATE);
  };

  // ---- death (bloat.md 5) ----

  const die = (c: EncounterContext, npc: NpcState): void => {
    s.phase = 'dying';
    s.falling = [];
    c.playSeq(refOf(npc), SEQ.death);
    s.goneAt = c.now + DESPAWN_AFTER_DEATH;
    s.log.push({ tick: c.now, what: 'death' });
  };

  const bossController: NpcController = {
    tick(npc, c) {
      if (s.phase === 'waiting' || s.phase === 'walk') walkTick(c, npc);
    },
    onHit(_npc, _damage, _before, c) {
      hud(c);
    },
    modifyIncoming(_npc, hit) {
      // Half damage, rounded down, while he moves [W].
      return s.phase === 'down' ? hit.damage : Math.floor(hit.damage / 2);
    },
    onDeath(npc, c) {
      if (s.phase !== 'dying' && s.phase !== 'gone') die(c, npc);
    },
  };

  const forceDown = (c: EncounterContext): void => {
    if (s.phase === 'waiting') enter(c);
    if (s.phase !== 'walk') return;
    s.downAt = c.now;
    s.lastTurn = -99;
  };

  return {
    state: s,
    opts,
    onTickStart(c) {
      if (s.phase === 'dying' && c.now >= s.goneAt) {
        if (s.boss) c.despawnNpc(s.boss);
        s.boss = null;
        s.phase = 'gone';
        c.message(MESSAGES.complete(mode));
        c.setVarbit(VARBIT.type, 0);
        return;
      }
      if (s.phase === 'waiting' && inRoom(c.world.player.tile)) enter(c);
      if (s.phase === 'down' && c.now === s.stompTick) stomp(c);
      if (s.phase === 'down' && c.now === s.stompTick + STOMP_HIT_DELAY && !c.world.player.dead) stompHit(c);
      if (s.phase === 'down' && c.now >= s.downTick + SLEEP_TICKS) wake(c);
      fleshTick(c);
      teamTick(c);
    },
    controller(npc) {
      return s.boss && npc.index === s.boss.index ? bossController : undefined;
    },
    status: () => (s.phase === 'gone' ? 'won' : 'running'),
    practice(id, c) {
      if (!s.boss || s.boss.dead) return;
      if (id === 'down') forceDown(c);
      if (id === 'run') { if (s.phase === 'waiting') enter(c); c.setNpcHp(s.boss, Math.floor((s.boss.maxHp * (RUN_BELOW - 10)) / 1000)); hud(c); }
      if (id === 'low') { if (s.phase === 'waiting') enter(c); c.setNpcHp(s.boss, Math.floor((s.boss.maxHp * (SWAP_BELOW - 10)) / 1000)); hud(c); }
      if (id === 'flesh') { if (s.phase === 'waiting') enter(c); volley(c); }
    },
    onPlayerAttack(target, c) {
      if (!s.boss || target.index !== s.boss.index) return;
      if (permille() < SWAP_BELOW) s.swapRun = !s.swapRun;
      void c;
    },
  };
}
