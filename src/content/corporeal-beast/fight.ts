// The Corporeal Beast and its dark energy core, solo (docs/bosses/corporeal-beast.md).

import {
  Collision, type ActorRef, type EncounterContext, type EncounterInstance, type EncounterOptions, type HitSpec,
  type NpcController, type NpcState, type Tile,
} from '../../shared';
import {
  AOE, AOE_HIT_AFTER_LAND, ATTACK_SPEED, CORE_BEAT, CORE_DESPAWN, CORE_JUMP_SOUND_RANGE, CORE_SPAWN, CORPBANE, CORP_DESPAWN,
  CORE_COMBAT, DRAIN, DRAIN_MESSAGE, FIRST_ATTACK, JUMP, MAGIC_FLIGHT, MAX_HIT, NPC, QUICK_ATTACK_ONE_IN, SEQ, SIPHON,
  SIPHON_MESSAGE, SOUND, SPLIT_FLIGHT, SPOT, STARTS, STOMP, STOMP_MESSAGE, THROW, THROW_BOX, coreSpawn, corpSpawn, inRoom,
  jumpEnd, jumpTicks, landTicks, magicEnd, pickAttack, prayedMax, sourceTile, splitEnd, splitHitAfterLand, throwTicks,
  type Attack, type StartMode,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
/** A projectile from a tile, no actor (the beast's spells leave from a tile of its 5x5). */
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export const START_OPTION = 'start';
export const CORE_OPTION = 'darkCore';

export interface CorpOptions { readonly start: StartMode; readonly core: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): CorpOptions {
  return { start: o[START_OPTION] === 'Beside him' ? 'Beside him' : 'Entrance', core: o[CORE_OPTION] !== false };
}

export const LABEL = {
  melee: 'Corporeal Beast melee', high: 'Corporeal Beast magic', drain: 'Corporeal Beast drain', aoe: 'Corporeal Beast AoE',
  split: 'Corporeal Beast split', stomp: 'Corporeal Beast stomp', siphon: 'Dark energy core',
} as const;

export interface AttackLog { readonly tick: number; readonly kind: Attack | 'throw' | 'stomp' }
/** An AoE in flight or landed, for the tests and an add-on. */
export interface AoeLog { readonly cast: number; readonly land: number; readonly tile: Tile; splits: Tile[] }

export interface CorpState {
  boss: NpcState;
  /** The live core npc; null while it is thrown, jumping or gone. */
  core: NpcState | null;
  /** A throw or jump in the air: where and when the core appears, with the hp it keeps. */
  coreFlight: { readonly tile: Tile; readonly at: number; readonly hp: number; readonly removeAt: number } | null;
  /** A large hit's 1 in 8 rolled: the core comes out on the next attack. */
  coreDue: boolean;
  /** Killed in the air: no more cores this fight. */
  coreBanned: boolean;
  /** First tick of the core's 2-tick clock (set on its first landing). */
  coreClock: number;
  nextAttack: number;
  nextStomp: number;
  lastStomp: number;
  /** Practice: the next attack's kind. */
  forced: Attack | null;
  attacks: AttackLog[];
  aoes: AoeLog[];
  deaths: Map<number, number>;
}

export interface CorpInstance extends EncounterInstance { readonly state: CorpState }

export function createFight(ctx: EncounterContext): CorpInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(STARTS[o.start]);
  const boss = ctx.spawnNpc(corpSpawn());
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);
  const s: CorpState = {
    boss, core: null, coreFlight: null, coreDue: false, coreBanned: false, coreClock: -1,
    nextAttack: ctx.now + FIRST_ATTACK, nextStomp: ctx.now + STOMP.first, lastStomp: -1, forced: null,
    attacks: [], aoes: [], deaths: new Map(),
  };
  /** Scheduled work by tick, run in onTickStart. */
  const jobs: { at: number; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void) => jobs.push({ at: tick, run });

  const footprint = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
  const under = (p: Tile) => p.x >= boss.tile.x && p.x < boss.tile.x + 5 && p.y >= boss.tile.y && p.y < boss.tile.y + 5;
  const open = (c: EncounterContext, t: Tile) => inRoom(t) && (c.world.collision.flags(t.x, t.y, t.plane) & Collision.BlockMovementFull) === 0;
  const coreOut = () => s.core !== null || s.coreFlight !== null;

  /** Two hits on a tile's 3x3 at `tick`: `on` on the tile, `adjacent` beside it; the player's tile then decides. */
  function tileHits(c: EncounterContext, tile: Tile, tick: number, on: number, adjacent: number, label: string): void {
    for (const [max, d] of [[on, 0], [adjacent, 1]] as const) {
      const hit: HitSpec = {
        source: refOf(boss), target: PLAYER, style: 'magic', maxHit: max, prayed: { minHit: 0, maxHit: prayedMax(max) },
        prayerTick: tick, applyTick: tick, accuracy: 'roll', blockedByPrayer: true, capped: true, label,
      };
      c.queueHitIf(hit, () => cheb(c.world.player.tile, tile) !== d);
    }
  }

  function magic(c: EncounterContext, kind: 'high' | 'drain' | 'aoe'): void {
    const p = c.world.player.tile;
    const src = sourceTile(boss.tile, p);
    const end = magicEnd(cheb(src, p));
    const k = landTicks(end);
    c.playSeq(refOf(boss), SEQ[kind]);
    const flight = {
      source: NO_ACTOR, sourceTile: src, startCycle: MAGIC_FLIGHT.start, endCycle: end, startHeight: MAGIC_FLIGHT.startHeight,
      slope: MAGIC_FLIGHT.slope, progress: MAGIC_FLIGHT.progress,
    };
    if (kind === 'aoe') {
      const tile = { ...p };
      c.projectileToTile({ ...flight, spotAnimId: SPOT.aoe, targetTile: tile, endHeight: MAGIC_FLIGHT.aoeEndHeight });
      const log: AoeLog = { cast: c.now, land: c.now + k, tile, splits: [] };
      s.aoes.push(log);
      tileHits(c, tile, log.land + AOE_HIT_AFTER_LAND, MAX_HIT.aoe, MAX_HIT.aoeAdjacent, LABEL.aoe);
      at(log.land, (cc) => land(cc, log));
      return;
    }
    c.projectile({ ...flight, spotAnimId: SPOT[kind], target: PLAYER, endHeight: MAGIC_FLIGHT.endHeight });
    const max = MAX_HIT[kind];
    c.queueHit({
      source: refOf(boss), target: PLAYER, style: 'magic', maxHit: max, prayed: { minHit: 0, maxHit: prayedMax(max) },
      prayerTick: c.now + k, applyTick: c.now + k, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL[kind],
    });
  }

  /** The AoE lands: a splash, six splits to distinct tiles of the 7x7, each splashing on its end cycle. */
  function land(c: EncounterContext, a: AoeLog): void {
    if (boss.dead) return;
    c.mapAnim(a.tile, SPOT.splash, 0);
    const ring: Tile[] = [];
    for (let dy = -AOE.radius; dy <= AOE.radius; dy++) {
      for (let dx = -AOE.radius; dx <= AOE.radius; dx++) if (dx || dy) ring.push({ x: a.tile.x + dx, y: a.tile.y + dy, plane: a.tile.plane });
    }
    for (let i = 0; i < AOE.splits; i++) {
      const t = ring.splice(c.world.rng.int(ring.length - 1), 1)[0]!;
      a.splits.push(t);
      const end = splitEnd(cheb(a.tile, t));
      c.projectileToTile({
        spotAnimId: SPOT.aoe, source: NO_ACTOR, sourceTile: a.tile, targetTile: t, startCycle: SPLIT_FLIGHT.start, endCycle: end,
        startHeight: SPLIT_FLIGHT.height, endHeight: SPLIT_FLIGHT.height, slope: SPLIT_FLIGHT.slope, progress: SPLIT_FLIGHT.progress,
      });
      c.mapAnim(t, SPOT.splash, 0, end);
      tileHits(c, t, c.now + splitHitAfterLand(end), MAX_HIT.split, MAX_HIT.splitAdjacent, LABEL.split);
    }
  }

  function melee(c: EncounterContext): void {
    c.playSeq(refOf(boss), c.world.rng.int(1) === 0 ? SEQ.claw1 : SEQ.claw2);
    c.queueHit({
      source: refOf(boss), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: MAX_HIT.melee,
      prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.melee,
    });
  }

  /** The beast throws the core onto an open tile of the box round its SW tile. */
  function throwCore(c: EncounterContext): boolean {
    const cand: Tile[] = [];
    for (let dy = THROW_BOX.dy0; dy <= THROW_BOX.dy1; dy++) {
      for (let dx = THROW_BOX.dx0; dx <= THROW_BOX.dx1; dx++) {
        const t = { x: boss.tile.x + dx, y: boss.tile.y + dy, plane: boss.tile.plane };
        if (open(c, t)) cand.push(t);
      }
    }
    if (!cand.length) return false;
    const tile = cand[c.world.rng.int(cand.length - 1)]!;
    const end = c.world.rng.int(THROW.shortOneIn - 1) === 0 ? THROW.ends[1] : THROW.ends[0];
    c.projectileToTile({
      spotAnimId: SPOT.core, source: NO_ACTOR, sourceTile: boss.tile, targetTile: tile, startCycle: THROW.start, endCycle: end,
      startHeight: THROW.startHeight, endHeight: THROW.endHeight, slope: THROW.slope, progress: THROW.progress,
    });
    s.coreFlight = { tile, at: c.now + throwTicks(end), hp: CORE_COMBAT.hitpoints, removeAt: -1 };
    s.coreDue = false;
    s.attacks.push({ tick: c.now, kind: 'throw' });
    return true;
  }

  const coreController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now >= (s.deaths.get(n.index) ?? Infinity) + CORE_DESPAWN) {
          c.despawnNpc(n);
          if (s.core === n) s.core = null;
        }
        return;
      }
      if (boss.dead) { c.despawnNpc(n); s.core = null; return; }
      if (s.coreFlight || (c.now - s.coreClock) % CORE_BEAT !== 0) return;
      const p = c.world.player;
      if (p.dead) return;
      if (cheb(p.tile, n.tile) <= 1) {
        const dmg = Math.min(SIPHON.min + c.world.rng.int(SIPHON.max - SIPHON.min), p.skills.hitpoints.current);
        c.queueHit({
          source: refOf(n), target: PLAYER, style: 'typeless', minHit: dmg, maxHit: dmg, prayerTick: c.now, applyTick: c.now,
          accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.siphon,
        });
        if (Math.floor(dmg / 2) > 0) c.heal(boss, Math.floor(dmg / 2), true);
        c.message(SIPHON_MESSAGE);
        return;
      }
      // Nobody in its 3x3: it jumps to the player.
      const to = { ...p.tile };
      const end = jumpEnd(cheb(n.tile, to));
      c.playSeq(refOf(n), SEQ.coreJump);
      c.soundAt(n.tile, SOUND.coreJump, CORE_JUMP_SOUND_RANGE);
      c.projectileToTile({
        spotAnimId: SPOT.core, source: NO_ACTOR, sourceTile: n.tile, targetTile: to, startCycle: JUMP.start, endCycle: end,
        startHeight: JUMP.startHeight, endHeight: JUMP.endHeight, slope: JUMP.slope, progress: JUMP.progress,
      });
      s.coreFlight = { tile: to, at: c.now + jumpTicks(end), hp: n.hp, removeAt: c.now + 1 };
    },
    onDeath(n, c) {
      s.deaths.set(n.index, c.now);
      if (s.coreFlight) { s.coreFlight = null; s.coreBanned = true; }
    },
  };

  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (c.now >= (s.deaths.get(n.index) ?? Infinity) + CORP_DESPAWN) c.despawnNpc(n);
        return;
      }
      const p = c.world.player;
      if (p.dead) return;
      // The stomp timer, its own clock: the player's tile at the tick start.
      if (c.now >= s.nextStomp) {
        s.nextStomp += STOMP.every;
        if (under(p.tile)) {
          s.lastStomp = c.now;
          c.playSeq(refOf(n), SEQ.stomp);
          c.spotAnim(refOf(n), SPOT.stomp, 0);
          c.queueHit({
            source: refOf(n), target: PLAYER, style: 'typeless', minHit: STOMP.min, maxHit: STOMP.max, prayerTick: c.now, applyTick: c.now,
            accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.stomp,
          });
          c.message(STOMP_MESSAGE);
          s.attacks.push({ tick: c.now, kind: 'stomp' });
        }
      }
      if (c.now < s.nextAttack || c.now === s.lastStomp || under(p.tile)) return;
      s.nextAttack = c.now + (c.world.rng.int(QUICK_ATTACK_ONE_IN - 1) === 0 ? ATTACK_SPEED - 1 : ATTACK_SPEED);
      if (o.core && !s.coreBanned && !coreOut()) {
        const due = s.coreDue || (n.hp < CORE_SPAWN.hpBelow && c.world.rng.int(CORE_SPAWN.oneIn - 1) === 0);
        // The throw takes the attack's place and the timer restarts at 4.
        if (due && throwCore(c)) { s.nextAttack = c.now + ATTACK_SPEED; return; }
      }
      const reach = c.world.inMeleeRange(footprint(n), { ...p.tile, size: 1 });
      const kind = s.forced ?? pickAttack(reach, c.world.rng.int(reach ? 4 : 2));
      s.forced = null;
      s.attacks.push({ tick: c.now, kind });
      if (kind === 'melee') melee(c);
      else magic(c, kind);
    },
    modifyIncoming(_n, hit, c) {
      if (hit.style === 'magic' || hit.style === 'typeless') return hit.damage;
      const weapon = c.world.player.equipment.weapon?.id;
      if (hit.style === 'melee' && hit.meleeType === 'stab' && weapon !== undefined && CORPBANE.has(weapon)) return hit.damage;
      return Math.floor(hit.damage / 2);
    },
    onHit(n, damage, _before, c) {
      if (n.hp > 0 && s.attacks.at(-1)?.tick !== c.now) c.playSeq(refOf(n), SEQ.defend);
      if (o.core && damage >= CORE_SPAWN.minHit && !coreOut() && c.world.rng.int(CORE_SPAWN.oneIn - 1) === 0) s.coreDue = true;
    },
    onDeath(n, c) {
      s.deaths.set(n.index, c.now);
      c.playSeq(refOf(n), SEQ.death);
      s.coreFlight = null;
      if (s.core && !s.core.dead) { c.despawnNpc(s.core); s.core = null; }
    },
  };

  return {
    state: s,
    onTickStart(c) {
      for (const j of jobs.filter((x) => x.at <= c.now)) j.run(c);
      for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i]!.at <= c.now) jobs.splice(i, 1);
      const f = s.coreFlight;
      if (!f) return;
      if (f.removeAt === c.now && s.core) { c.despawnNpc(s.core); s.core = null; }
      if (c.now >= f.at && !boss.dead) {
        s.coreFlight = null;
        s.core = c.spawnNpc(coreSpawn(f.tile, f.hp));
        if (s.coreClock < 0) s.coreClock = c.now + 1;
      }
    },
    controller: (n) => (n.index === boss.index ? bossController : n.spawn.npcId === NPC.core ? coreController : undefined),
    status(c) {
      if (c.world.player.dead) return 'lost';
      const d = s.deaths.get(boss.index);
      return d !== undefined && c.now >= d + CORP_DESPAWN ? 'won' : 'running';
    },
    onPlayerHit(damage, label, c, hit) {
      if (label !== LABEL.drain || hit?.accuracy !== 'hit' || boss.dead) return;
      if (Math.floor(damage / 2) > 0) c.heal(boss, Math.floor(damage / 2), true);
      const amount = DRAIN.min + c.world.rng.int(DRAIN.max - DRAIN.min);
      if (c.world.rng.int(1) === 0) {
        c.drainPrayer(amount);
        c.message(DRAIN_MESSAGE.prayer);
      } else {
        // Magic is drained in the game; the encounter API has no skill drain (docs/bosses/corporeal-beast.md).
        c.message(DRAIN_MESSAGE.magic);
      }
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(STARTS[o.start]);
      if (id === 'heal' && !boss.dead) c.setNpcHp(boss, boss.maxHp);
      if (id === 'lowHp' && !boss.dead) c.setNpcHp(boss, CORE_SPAWN.hpBelow - 1);
      if (id === 'aoe' || id === 'drain') s.forced = id;
      if (id === 'core' && !boss.dead && !coreOut()) { s.coreBanned = false; throwCore(c); }
    },
  };
}
