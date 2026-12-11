// The Abyssal Sire in its Nexus chamber (docs/bosses/abyssal-sire.md): the throne with its four respiratory systems and
// six tentacles, the walk out to melee, the walk to the centre, the explosion and the swarm after it.

import type { ActorRef, EncounterContext, EncounterInstance, IncomingHit, NpcController, NpcState, Tile, World } from '../../shared';
import {
  CENTRE, DEMONBANE_SPELLS, DEMONBANE_WEAPONS, EXPLODE_HP, MSG_DISORIENTED, P2_POOL_SHARE, POOL_POISON, lungFloor, EXPLOSION_MINIONS, EXPLOSION_RADIUS, LUNG_CAP, LUNGS, MAX_HIT, MAX_SPAWNS, MINION_RANGE,
  MINION_SEQ, NPC, P2_FLOOR, P2_MELEE_RANGE, P2_ROLL, P2_SPOT, P3_FLOOR, P3_HP, P4_MINION_CAP, POOL_CENTRE, POOL_RING, ROCK_FLIGHT,
  ROCK_PROGRESS, SCION_COMBAT, SHADOW_STUN, SIRE_APOCALYPSE_COMBAT, SIRE_SEQ, SIRE_STAND, SIZE, SOUND, SOUND_DELAY, SOUND_RANGE,
  SPAWN_LAND_RADIUS, SPOT, START, STUN_DAMAGE, TENTACLES, TENTACLE_PRAYED_MAX, TENTACLE_SEQ, TENTACLE_STAND, THROW_FLIGHT,
  TIMING, explosionMax, lungSpawn, minionSpawn, prayedMax, pullTile, sireSpawn, tentacleSpawn, throwEnd, ventSpawn,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const area = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
const playerArea = (w: World) => ({ ...w.player.tile, size: 1 });
const cheb = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export type SirePhase = 'asleep' | 'awake' | 'stunned' | 'mobilise' | 'p2' | 'toCentre' | 'p3' | 'exploding' | 'p4' | 'dead';

/** One Sire attack (the add-on and the tests read these). */
export interface SireAttack { readonly tick: number; readonly kind: 'spawn' | 'pool' | 'jab' | 'flick' | 'doubleFlick' | 'grab' | 'explosion' }
export interface Pool { readonly tile: Tile; readonly gfxTick: number }

interface Minion { readonly npc: NpcState; nextAttack: number; scion: boolean; deathTick: number | null }

export interface SireState {
  phase: SirePhase;
  boss: NpcState;
  readonly tentacles: NpcState[];
  readonly lungs: NpcState[];
  readonly minions: Minion[];
  readonly attacks: SireAttack[];
  readonly pools: Pool[];
  /** Tentacle npc index -> its form (5909..5913). */
  readonly tentacleForm: Map<number, number>;
  lungsDead: number;
  /** Ranged / magic damage on the awake Sire since the last wake or un-stun. */
  disorient: number;
  stunUntil: number;
  nextCast: number;
  nextAttack: number;
  /** Lowest hp the Sire can be brought to while it walks (0 = none). */
  floor: number;
  /** Damage halved (the walk off the throne). */
  halve: boolean;
  /** Tick the current phase 3 / post-explosion form began (the pool and spawn clock). */
  phaseStart: number;
  postPools: number;
  deathTick: number | null;
}

export interface SireInstance extends EncounterInstance { readonly state: SireState }

export function createFight(ctx: EncounterContext): SireInstance {
  ctx.placePlayer(START);
  const boss = ctx.spawnNpc(sireSpawn());
  const s: SireState = {
    phase: 'asleep', boss, tentacles: [], lungs: [], minions: [], attacks: [], pools: [], tentacleForm: new Map(), lungsDead: 0,
    disorient: 0, stunUntil: 0, nextCast: 0, nextAttack: 0, floor: 0, halve: false, phaseStart: 0, postPools: 0, deathTick: null,
  };
  const controllers = new Map<number, NpcController>();
  const minionOf = new Map<number, Minion>();
  let tasks: { readonly tick: number; readonly fn: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, fn: (c: EncounterContext) => void) => tasks.push({ tick, fn });

  // ---- forms ----
  function sireForm(c: EncounterContext, id: number) {
    c.transformNpc(boss, { npcId: id, standSeq: SIRE_STAND[id]!, ...(id === NPC.apocalypse ? { combat: SIRE_APOCALYPSE_COMBAT } : {}) });
  }
  function tentacleForm(c: EncounterContext, n: NpcState, id: number, seq?: number) {
    s.tentacleForm.set(n.index, id);
    c.transformNpc(n, { npcId: id, standSeq: TENTACLE_STAND[id]!, walkSeq: TENTACLE_STAND[id]! });
    if (seq !== undefined) c.playSeq(refOf(n), seq);
  }
  /** Sleeping / stunned -> active with the seq of the form it wakes from [REC]. */
  function wakeTentacles(c: EncounterContext) {
    for (const n of s.tentacles) {
      const from = s.tentacleForm.get(n.index)!;
      if (from === NPC.tentacleActive) continue;
      const seq = from === NPC.tentacleNorth ? TENTACLE_SEQ.wakeNorth : from === NPC.tentacleSouth ? TENTACLE_SEQ.wakeSouth : TENTACLE_SEQ.unstun;
      tentacleForm(c, n, NPC.tentacleActive, seq);
    }
  }
  /** Active -> stunned: the north and south pairs on `tick`, the upright pair a tick later [REC 5 of 5]. */
  function stunTentacles(tick: number) {
    s.tentacles.forEach((n, i) => {
      const upright = TENTACLES[i]!.id === NPC.tentacleUpright;
      at(tick + (upright ? 1 : 0), (c) => {
        if (s.tentacleForm.get(n.index) === NPC.tentacleActive) tentacleForm(c, n, NPC.tentacleStunned, TENTACLE_SEQ.stun);
      });
    });
  }
  function sleepTentacles(c: EncounterContext) {
    s.tentacles.forEach((n, i) => tentacleForm(c, n, TENTACLES[i]!.id));
  }

  // ---- phase 1 ----
  function wake(c: EncounterContext) {
    if (s.phase !== 'asleep') return;
    sireForm(c, NPC.awake);
    c.playSeq(refOf(boss), SIRE_SEQ.waking);
    s.phase = 'awake';
    s.disorient = 0;
    s.nextCast = c.now + TIMING.throneFirst;
    at(c.now + TIMING.tentacleWake, (cc) => { if (s.phase === 'awake') wakeTentacles(cc); });
  }
  function stun(c: EncounterContext) {
    if (s.phase === 'stunned') { s.stunUntil = c.now + TIMING.stun; return; }
    if (s.phase !== 'awake' || s.lungsDead >= LUNGS.length) return;
    s.phase = 'stunned';
    s.stunUntil = c.now + TIMING.stun;
    s.disorient = 0;
    sireForm(c, NPC.stunned);
    c.message('The Sire has been disorientated temporarily.');
    stunTentacles(c.now + TIMING.tentacleStun);
  }
  function unstun(c: EncounterContext) {
    s.phase = 'awake';
    // Phase 1 damage only counts for the stun: it is restored [W Strategies].
    c.setNpcHp(boss, boss.maxHp);
    sireForm(c, NPC.awake);
    c.playSeq(refOf(boss), SIRE_SEQ.waking);
    s.disorient = 0;
    s.nextCast = c.now + TIMING.throneFirst;
    wakeTentacles(c);
  }
  function throneCast(c: EncounterContext) {
    if (alive().length < MAX_SPAWNS && c.world.rng.next() < 0.5) {
      c.playSeq(refOf(boss), SIRE_SEQ.throneSpawn);
      throwSpawn(c);
      s.attacks.push({ tick: c.now, kind: 'spawn' });
    } else {
      c.playSeq(refOf(boss), SIRE_SEQ.throneMiasma);
      pool(c);
    }
  }

  // ---- respiratory systems ----
  function lungDied(n: NpcState, c: EncounterContext) {
    s.lungsDead++;
    const gone = c.now + TIMING.lungGone;
    at(gone, (cc) => cc.despawnNpc(n));
    at(gone + TIMING.ventAfter, (cc) => {
      const v = cc.spawnNpc(ventSpawn(n.tile));
      cc.playSeq(refOf(v), MINION_SEQ.ventDeath);
      at(cc.now + TIMING.ventLife, (c3) => c3.despawnNpc(v));
    });
    if (s.lungsDead === LUNGS.length) {
      at(gone + TIMING.flip, mobilise);
      at(gone + TIMING.firstStep, (cc) => walk(cc, P2_SPOT, () => at(cc.now + TIMING.p2Form, toP2)));
    }
  }
  /** Off the throne: hp restored, damage halved and floored at 40% until it fights [W Strategies]. */
  function mobilise(c: EncounterContext) {
    if (s.phase === 'dead') return;
    s.phase = 'mobilise';
    c.setNpcHp(boss, boss.maxHp);
    s.halve = true;
    s.floor = P2_FLOOR;
    sireForm(c, NPC.puppet);
    c.playSeq(refOf(boss), SIRE_SEQ.mobilise);
    stunTentacles(c.now);
  }
  /** Two tiles a tick straight to `to` (one-tile-snaps in the recording: [teleport] lines), then `done` on the arrival tick. */
  function walk(c: EncounterContext, to: Tile, done: () => void) {
    const step = (cc: EncounterContext) => {
      if (s.phase === 'dead') return;
      const p = boss.tile;
      const dy = Math.sign(to.y - p.y) * Math.min(TIMING.stepTiles, Math.abs(to.y - p.y));
      const dx = Math.sign(to.x - p.x) * Math.min(TIMING.stepTiles, Math.abs(to.x - p.x));
      cc.moveNpc(boss, { x: p.x + dx, y: p.y + dy, plane: p.plane }, 'teleport');
      if (p.x + dx === to.x && p.y + dy === to.y) done();
      else at(cc.now + 1, step);
    };
    step(c);
  }
  function toP2(c: EncounterContext) {
    if (s.phase === 'dead') return;
    sireForm(c, NPC.wandering);
    s.phase = 'p2';
    s.halve = false;
    if (boss.hp < s.floor) c.setNpcHp(boss, s.floor);
    s.floor = 0;
    s.nextAttack = c.now;
    c.face(boss, PLAYER);
  }

  // ---- phase 2 ----
  function melee(c: EncounterContext, seq: number, max: number, type: 'crush' | 'slash', kind: SireAttack['kind'], label: string) {
    c.playSeq(refOf(boss), seq);
    const land = c.now + TIMING.meleeDelay;
    c.queueHit({
      source: refOf(boss), target: PLAYER, style: 'melee', meleeType: type, maxHit: max, prayed: { minHit: 0, maxHit: prayedMax(max) },
      prayerTick: land, applyTick: land, accuracy: 'roll', blockedByPrayer: true, capped: true, label,
    });
    s.attacks.push({ tick: c.now, kind });
  }
  function grab(c: EncounterContext) {
    sireForm(c, NPC.puppet);
    c.playSeq(refOf(boss), SIRE_SEQ.grab);
    s.attacks.push({ tick: c.now, kind: 'grab' });
    at(c.now + TIMING.grabMove, (cc) => {
      if (s.phase !== 'p2') return;
      if (!cc.world.player.dead) cc.placePlayer(pullTile(boss.tile));
      sireForm(cc, NPC.wandering);
    });
    at(c.now + TIMING.grabFollow, (cc) => {
      if (s.phase === 'p2') melee(cc, SIRE_SEQ.grabFollow, MAX_HIT.jab, 'crush', 'jab', 'Abyssal Sire grab');
    });
  }
  function p2Attack(c: EncounterContext) {
    const w = c.world;
    const d = w.distance(area(boss), playerArea(w));
    if (d > P2_MELEE_RANGE && w.player.interaction?.npcIndex === boss.index) { grab(c); return; }
    // Out of reach and not attacking it: spawn or pool [W].
    const roll = d > P2_MELEE_RANGE ? P2_ROLL.flick : w.rng.int(99);
    if (roll < P2_ROLL.doubleFlick) melee(c, SIRE_SEQ.doubleFlick, MAX_HIT.doubleFlick, 'slash', 'doubleFlick', 'Abyssal Sire double flick');
    else if (roll < P2_ROLL.flick) melee(c, SIRE_SEQ.flick, MAX_HIT.flick, 'slash', 'flick', 'Abyssal Sire flick');
    else if (roll < P2_ROLL.summon) {
      if (alive().length < MAX_SPAWNS && w.rng.next() >= P2_POOL_SHARE) {
        c.playSeq(refOf(boss), SIRE_SEQ.spawnThrow);
        throwSpawn(c);
        s.attacks.push({ tick: c.now, kind: 'spawn' });
      } else {
        c.playSeq(refOf(boss), SIRE_SEQ.miasma);
        pool(c);
      }
    } else melee(c, SIRE_SEQ.jab, MAX_HIT.jab, 'crush', 'jab', 'Abyssal Sire jab');
  }
  function toCentre(c: EncounterContext) {
    s.phase = 'toCentre';
    s.floor = P3_FLOOR;
    if (boss.hp < s.floor) c.setNpcHp(boss, s.floor);
    sireForm(c, NPC.puppet);
    c.face(boss, null);
    at(c.now + TIMING.p3FirstStep, (cc) => walk(cc, CENTRE, () => {
      const panic = cc.now + TIMING.panicAfter;
      at(panic, (c3) => { if (s.phase !== 'dead') c3.playSeq(refOf(boss), SIRE_SEQ.panic); });
      at(panic + TIMING.panicking, toP3);
    }));
  }
  function toP3(c: EncounterContext) {
    if (s.phase === 'dead') return;
    sireForm(c, NPC.panicking);
    s.phase = 'p3';
    if (boss.hp < s.floor) c.setNpcHp(boss, s.floor);
    s.floor = 0;
    s.phaseStart = c.now;
    for (let i = 0; i < 4; i++) addMinion(c, burstTile(c));
    wakeTentacles(c);
  }

  // ---- explosion ----
  function explode(c: EncounterContext) {
    s.phase = 'exploding';
    c.playSeq(refOf(boss), SIRE_SEQ.explode, 30);
    s.attacks.push({ tick: c.now, kind: 'explosion' });
    at(c.now + TIMING.pull, (cc) => { if (s.phase === 'exploding' && !cc.world.player.dead) cc.placePlayer(pullTile(boss.tile)); });
    at(c.now + TIMING.blast, (cc) => {
      if (s.phase !== 'exploding') return;
      const w = cc.world;
      const d = w.distance(area(boss), playerArea(w));
      if (d <= EXPLOSION_RADIUS) {
        const max = explosionMax(d);
        cc.queueHit({
          source: refOf(boss), target: PLAYER, style: 'typeless', minHit: Math.floor(max / 2), maxHit: max, prayerTick: cc.now, applyTick: cc.now,
          accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Abyssal Sire explosion',
        });
      }
      cc.soundAt({ x: boss.tile.x + 3, y: boss.tile.y + 3, plane: boss.tile.plane }, SOUND.explosion, SOUND_RANGE.explosion);
      sireForm(cc, NPC.apocalypse);
      s.phase = 'p4';
      s.phaseStart = cc.now;
      s.postPools = 0;
      const n = EXPLOSION_MINIONS - alive().length;
      for (let i = 0; i < n; i++) addMinion(cc, burstTile(cc));
    });
  }

  // ---- pools ----
  function pool(c: EncounterContext) {
    const tile = c.world.player.tile;
    s.attacks.push({ tick: c.now, kind: 'pool' });
    const gfx = c.now + TIMING.poolGfx;
    at(gfx, (cc) => {
      cc.mapAnim(tile, SPOT.miasma, 0);
      cc.soundAt(tile, SOUND.pool, SOUND_RANGE.pool, SOUND_DELAY.pool);
      s.pools.push({ tile, gfxTick: cc.now });
    });
    for (let k = 0; k < TIMING.poolPulses; k++) {
      at(gfx + TIMING.poolFirstHit + k, (cc) => {
        const w = cc.world;
        if (w.player.dead || s.phase === 'dead') return;
        const d = cheb(w.player.tile, tile);
        if (d > 1) return;
        const [lo, hi] = d === 0 ? POOL_CENTRE[k]! : POOL_RING;
        cc.queueHit({
          source: refOf(boss), target: PLAYER, style: 'typeless', minHit: lo, maxHit: hi, prayerTick: cc.now, applyTick: cc.now,
          accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Miasma pool', splat: 'poison',
        });
        cc.poisonPlayer(POOL_POISON);
      });
    }
  }

  // ---- minions ----
  const alive = () => s.minions.filter((m) => !m.npc.dead);
  function walkable(c: EncounterContext, x: number, y: number) {
    return c.world.collision.flags(x, y, boss.tile.plane) === 0;
  }
  /** A cast spawn: 1-3 tiles from the player, never on them (UNVERIFIED). */
  function landTile(c: EncounterContext): Tile {
    const p = c.world.player.tile;
    for (let i = 0; i < 30; i++) {
      const dx = c.world.rng.int(SPAWN_LAND_RADIUS * 2) - SPAWN_LAND_RADIUS;
      const dy = c.world.rng.int(SPAWN_LAND_RADIUS * 2) - SPAWN_LAND_RADIUS;
      if ((dx !== 0 || dy !== 0) && walkable(c, p.x + dx, p.y + dy)) return { x: p.x + dx, y: p.y + dy, plane: p.plane };
    }
    return p;
  }
  /** A burst spawn lands under or around the Sire (4 of 4 phase 3 adds inside its 6x6 [REC]). */
  function burstTile(c: EncounterContext): Tile {
    const cx = boss.tile.x + 3, cy = boss.tile.y + 3;
    for (let i = 0; i < 30; i++) {
      const x = cx + c.world.rng.int(SPAWN_LAND_RADIUS * 2) - SPAWN_LAND_RADIUS;
      const y = cy + c.world.rng.int(SPAWN_LAND_RADIUS * 2) - SPAWN_LAND_RADIUS;
      if (walkable(c, x, y)) return { x, y, plane: boss.tile.plane };
    }
    return { x: cx, y: cy, plane: boss.tile.plane };
  }
  function throwSpawn(c: EncounterContext) {
    const to = landTile(c);
    const centre = { x: boss.tile.x + 3, y: boss.tile.y + 3, plane: boss.tile.plane };
    const end = throwEnd(cheb(centre, to));
    c.projectileToTile({
      spotAnimId: SPOT.spawnThrow, source: { kind: 'npc', index: -1 }, sourceTile: centre, targetTile: to, startCycle: THROW_FLIGHT.start,
      endCycle: end, startHeight: THROW_FLIGHT.startHeight, endHeight: THROW_FLIGHT.endHeight, slope: THROW_FLIGHT.slope, progress: THROW_FLIGHT.progress,
    });
    at(c.now + Math.floor(end / 30), (cc) => { if (s.phase !== 'dead') addMinion(cc, to); });
  }
  function addMinion(c: EncounterContext, tile: Tile) {
    const n = c.spawnNpc(minionSpawn(tile));
    c.setTarget(n, PLAYER);
    c.face(n, PLAYER);
    const m: Minion = { npc: n, nextAttack: c.now, scion: false, deathTick: null };
    s.minions.push(m);
    minionOf.set(n.index, m);
    controllers.set(n.index, minionController);
    at(c.now + TIMING.mature, (cc) => {
      if (n.dead || m.scion || !minionOf.has(n.index)) return;
      m.scion = true;
      cc.transformNpc(n, {
        npcId: NPC.scion, name: 'Scion', combatLevel: 93, size: SIZE.scion, standSeq: MINION_SEQ.scionStand, walkSeq: MINION_SEQ.scionWalk, combat: SCION_COMBAT,
      });
      cc.playSeq(refOf(n), MINION_SEQ.mature);
    });
  }
  function killMinion(m: Minion, c: EncounterContext) {
    if (m.deathTick !== null) return;
    m.deathTick = c.now;
    c.playSeq(refOf(m.npc), m.scion ? MINION_SEQ.scionDeath : MINION_SEQ.spawnDeath);
  }
  const minionController: NpcController = {
    tick(n, c) {
      const m = minionOf.get(n.index)!;
      if (m.deathTick !== null) {
        if (c.now >= m.deathTick + TIMING.minionDespawn) { c.despawnNpc(n); minionOf.delete(n.index); }
        return;
      }
      const w = c.world;
      if (w.player.dead || c.now < m.nextAttack) return;
      const d = w.distance(area(n), playerArea(w));
      const touching = w.inMeleeRange(area(n), playerArea(w));
      if (touching && w.rng.next() < 0.5) {
        c.playSeq(refOf(n), m.scion ? MINION_SEQ.scionMelee : MINION_SEQ.spawnAttack);
        c.queueHit({
          source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: m.scion ? MAX_HIT.scionMelee : MAX_HIT.spawnMelee,
          prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: m.scion ? 'Scion melee' : 'Spawn melee',
        });
        m.nextAttack = c.now + TIMING.minionSpeed;
      } else if (d <= MINION_RANGE && w.collision.hasLineOfSight(area(n), playerArea(w))) {
        c.playSeq(refOf(n), m.scion ? MINION_SEQ.scionRanged : MINION_SEQ.spawnAttack);
        c.projectile({
          spotAnimId: SPOT.rock, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: ROCK_FLIGHT.start, endCycle: ROCK_FLIGHT.end,
          startHeight: ROCK_FLIGHT.startHeight, endHeight: ROCK_FLIGHT.endHeight, slope: ROCK_FLIGHT.slope, progress: m.scion ? ROCK_PROGRESS.scion : ROCK_PROGRESS.spawn,
        });
        c.soundAt(n.tile, SOUND.rock, SOUND_RANGE.rock, SOUND_DELAY.rock);
        const land = c.now + TIMING.rockDelay;
        c.queueHit({
          source: refOf(n), target: PLAYER, style: 'ranged', maxHit: m.scion ? MAX_HIT.scionRanged : MAX_HIT.spawnRanged,
          prayerTick: land, applyTick: land, accuracy: 'roll', blockedByPrayer: true, capped: true, label: m.scion ? 'Scion ranged' : 'Spawn ranged',
        });
        m.nextAttack = c.now + TIMING.minionSpeed;
      } else c.stepToward(n, w.player.tile);
    },
    onDeath(n, c) { const m = minionOf.get(n.index); if (m) killMinion(m, c); },
  };

  // ---- tentacles ----
  const tentacleNext = new Map<number, number>();
  const tentacleController: NpcController = {
    tick(n, c) {
      if (s.tentacleForm.get(n.index) !== NPC.tentacleActive || c.now < (tentacleNext.get(n.index) ?? 0)) return;
      const p = c.world.player;
      if (p.dead) return;
      // The reach is the 9x9 footprint, SW anchored (every recorded swing).
      const dx = p.tile.x - n.tile.x, dy = p.tile.y - n.tile.y;
      if (dx < 0 || dy < 0 || dx >= SIZE.tentacle || dy >= SIZE.tentacle) return;
      tentacleNext.set(n.index, c.now + TIMING.minionSpeed);
      c.playSeq(refOf(n), TENTACLE_SEQ.attack);
      c.soundAt(p.tile, SOUND.tentacle, SOUND_RANGE.tentacle, SOUND_DELAY.tentacle);
      const land = c.now + TIMING.meleeDelay;
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: MAX_HIT.tentacle, prayed: { minHit: 0, maxHit: TENTACLE_PRAYED_MAX },
        prayerTick: land, applyTick: land, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Tentacle',
      });
    },
  };

  // ---- the Sire ----
  const bossController: NpcController = {
    tick(n, c) {
      if (s.phase === 'dead') return;
      if (s.phase === 'stunned' && c.now >= s.stunUntil && s.lungsDead < LUNGS.length) unstun(c);
      if (s.phase === 'awake' && c.now >= s.nextCast) {
        s.nextCast = c.now + TIMING.throneSpeed;
        throneCast(c);
      }
      if (s.phase === 'p2') {
        if (n.hp < P3_HP) { toCentre(c); return; }
        if (c.now >= s.nextAttack && !c.world.player.dead) {
          s.nextAttack = c.now + TIMING.p2Speed;
          p2Attack(c);
        }
      }
      if (s.phase === 'p3') {
        if (n.hp < EXPLODE_HP) { explode(c); return; }
        const k = c.now - s.phaseStart;
        if (k >= 1 && (k - 1) % TIMING.poolEvery === 0) pool(c);
      }
      if (s.phase === 'p4') {
        const k = c.now - s.phaseStart;
        // Pools on +0, +6...: three at least, then none while 15 minions live [W Strategies].
        if (k % TIMING.poolEvery === 0 && (s.postPools < 3 || alive().length < P4_MINION_CAP)) { s.postPools++; pool(c); }
        // One spawn sent on +2 and +4 of each 6, landing 2 later (+4, +6, +10, +12 ... [REC 4 of 4]).
        if ((k % TIMING.poolEvery === 2 || k % TIMING.poolEvery === 4) && alive().length < P4_MINION_CAP) {
          at(c.now + 2, (cc) => { if (s.phase === 'p4') addMinion(cc, burstTile(cc)); });
        }
      }
    },
    refuseAttack(_n, a) {
      // A shadow spell still lands on the disoriented Sire and renews the stun [REC t60: a second stun line on 5888].
      return s.phase === 'stunned' && (a.spell === undefined || SHADOW_STUN[a.spell] === undefined) ? MSG_DISORIENTED : null;
    },
    modifyIncoming(n, hit: IncomingHit) {
      let d = hit.damage;
      if (s.phase === 'asleep' || s.phase === 'awake' || s.phase === 'stunned') return Math.min(d, n.hp - 1);
      if (s.halve) d = Math.floor(d / 2);
      if (s.floor > 0) d = Math.min(d, Math.max(0, n.hp - s.floor));
      // Not killed before the explosion: a hit that would is held at 1 (UNVERIFIED).
      if (s.phase === 'p2' || s.phase === 'toCentre' || s.phase === 'p3' || s.phase === 'exploding') d = Math.min(d, n.hp - 1);
      return d;
    },
    onDeath(n, c) {
      s.phase = 'dead';
      s.deathTick = c.now;
      c.playSeq(refOf(n), SIRE_SEQ.death);
      for (const m of alive()) { c.damageNpc(m.npc, m.npc.hp, refOf(n)); killMinion(m, c); }
      sleepTentacles(c);
      at(c.now + TIMING.despawn, (cc) => cc.despawnNpc(n));
    },
  };
  controllers.set(boss.index, bossController);

  TENTACLES.forEach(({ tile, id }) => {
    const n = ctx.spawnNpc(tentacleSpawn(tile, id));
    s.tentacles.push(n);
    s.tentacleForm.set(n.index, id);
    controllers.set(n.index, tentacleController);
  });
  /** System npc index -> the landing tick of a demonbane spell cast on it. */
  const lungBane = new Map<number, number>();
  const lungController: NpcController = {
    tick(n, c) {
      if (!n.dead && n.hp < n.maxHp && (c.now - n.spawnTick) % TIMING.lungRegen === 0) c.heal(n, 1, false);
    },
    refuseAttack(n, a) {
      return a.style === 'melee' && a.category === 'salamander' ? `The ${n.spawn.name} is flying too high for you to attack using melee.` : null;
    },
    modifyIncoming(n, hit, c) {
      if (s.phase === 'awake') return Math.min(hit.damage, LUNG_CAP);
      if (hit.accuracy !== 'hit') return hit.damage;
      const weapon = c.world.player.equipment.weapon?.id ?? -1;
      const bane = lungBane.get(n.index) === c.now || (hit.style !== 'magic' && DEMONBANE_WEAPONS.includes(weapon));
      return bane ? n.hp : Math.max(hit.damage, lungFloor(hit.maxHit ?? 0));
    },
    onDeath(n, c) { lungDied(n, c); },
  };
  for (const tile of LUNGS) {
    const n = ctx.spawnNpc(lungSpawn(tile));
    s.lungs.push(n);
    controllers.set(n.index, lungController);
  }

  // ---- practice ----
  function jumpP2(c: EncounterContext) {
    tasks = [];
    for (const l of s.lungs) if (!l.dead) { c.setNpcHp(l, 0); c.despawnNpc(l); }
    s.lungsDead = LUNGS.length;
    c.moveNpc(boss, P2_SPOT, 'teleport');
    c.setNpcHp(boss, boss.maxHp);
    for (const n of s.tentacles) if (s.tentacleForm.get(n.index) !== NPC.tentacleStunned) tentacleForm(c, n, NPC.tentacleStunned);
    s.floor = 0;
    toP2(c);
  }

  return {
    state: s,
    controller: (n) => controllers.get(n.index),
    onTickStart(c) {
      const due = tasks.filter((x) => x.tick <= c.now);
      tasks = tasks.filter((x) => x.tick > c.now);
      for (const x of due) x.fn(c);
    },
    onPlayerAttack(target, c, spell, launch) {
      if (spell !== undefined && DEMONBANE_SPELLS.includes(spell) && launch && s.lungs.includes(target)) lungBane.set(target.index, launch.applyTick);
      if (target.index !== boss.index) return;
      const chance = spell === undefined ? undefined : SHADOW_STUN[spell];
      if (s.phase === 'asleep') {
        at(c.now + TIMING.wake, wake);
        if (chance !== undefined) at(c.now + TIMING.stunAsleep, (cc) => { if (cc.world.rng.next() < chance) stun(cc); });
        return;
      }
      // Ranged and magic damage counts toward the stun when the attack is launched [W Strategies 75].
      if (s.phase === 'awake' && launch && launch.style !== 'melee') {
        s.disorient += launch.damage;
        if (s.disorient >= STUN_DAMAGE) { stun(c); return; }
      }
      // A shadow spell on the disoriented Sire renews the stun [REC t60: a second stun line on 5888].
      if (chance !== undefined && (s.phase === 'awake' || s.phase === 'stunned') && c.world.rng.next() < chance) stun(c);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick !== null && c.now >= s.deathTick + TIMING.despawn ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') { c.placePlayer(START); return; }
      if (id === 'stun') { if (s.phase === 'asleep') wake(c); stun(c); return; }
      if (s.phase === 'dead') return;
      if (id === 'p2' && (s.phase === 'asleep' || s.phase === 'awake' || s.phase === 'stunned' || s.phase === 'mobilise')) { jumpP2(c); return; }
      if (id === 'p3') {
        if (s.phase !== 'p2') jumpP2(c);
        c.setNpcHp(boss, P3_HP - 1);
        return;
      }
      if (id === 'explode') {
        if (s.phase === 'p3') c.setNpcHp(boss, EXPLODE_HP - 1);
        return;
      }
      if (id === 'pool') pool(c);
    },
  };
}
