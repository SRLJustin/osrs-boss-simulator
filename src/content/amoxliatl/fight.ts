// Amoxliatl (docs/bosses/amoxliatl.md): a magic attack every 8 ticks that raises ice spikes round you and leaves an
// icy pool where you stood; after 2-4 of them a special, Icicle Crash (prayers off, a shard 5 ticks later) or Unstable
// Ice (1-4 blocks that shatter into 3x3 pools and heal her unless broken with melee), alternating after a random first.

import type { ActorRef, EncounterContext, EncounterInstance, NpcController, NpcState, Prayer, Tile } from '../../shared';
import {
  AFTER_ICICLE, AFTER_SHATTER, AFTER_UNSTABLE, AREA_SOUND, ATTACK_SPEED, BOSS_START, BROKEN_BURST, BROKEN_GONE, CENTRE, DEATH_TICKS,
  EXIT_TILES, FIRST_ATTACK, ICE_BURST, ICE_COUNT, ICE_GONE, ICE_HEAL, ICE_LANDS, ICE_PROJECTILE, ICE_REACH, ICE_SHATTER_SEQ, ICE_STEP,
  ICICLE_PROJECTILE, ICICLE_TICKS, LOC, MAX_HIT, NPC, PLAYER_START, POOL_DAMAGE, POOL_SHAPE, SEQ, SIZE, SOUND, SPAWN_ANGLE, SPAWN_LINE,
  SPIKE_DAMAGE, SPIKE_DELAY, SPIKE_REACH, SPIKE_RING_CHANCE, SPOT, STANDARDS_BETWEEN, UNSTABLE_DELAY, bossSpawn, iceSpawn, onFloor,
  onPathway, onPlatform,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (q: { readonly x: number; readonly y: number }): string => `${q.x},${q.y}`;

export type Special = 'icicle' | 'unstable';
export const SPECIAL_OPTION = 'firstSpecial';
export const FIRST_SPECIALS = ['Random', 'Icicle Crash', 'Unstable Ice'] as const;

/** Damage-taken table labels. */
export const LABEL = {
  standard: 'Amoxliatl ice spikes', spikes: 'Rising ice spikes', pool: 'Icy pool', icicle: 'Amoxliatl Icicle Crash',
} as const;
export const MESSAGES = {
  icicle: 'Amoxliatl disables your prayers and launches an icicle attack!',
  unstable: 'Amoxliatl forms some unstable ice blocks around you.',
} as const;

export interface Pool { readonly tile: Tile; readonly formed: number }
export interface Block { readonly npc: NpcState; readonly landed: number; broken: boolean }

export interface AmoxliatlState {
  boss: NpcState | null;
  /** Next tick she acts (attack or special). */
  nextAt: number;
  /** Standard attacks since the last special, and how many before the next one. */
  standards: number;
  specialAfter: number;
  /** The special she uses next; null = a random pick. */
  nextSpecial: Special | null;
  /** Icy pools by tile key. */
  pools: Map<string, Pool>;
  /** Spikes rising at `at`, by attack. */
  spikes: { readonly tiles: readonly Tile[]; readonly at: number }[];
  blocks: Block[];
  /** Icicle Crash in flight: the tick it lands. */
  icicleLands: number;
  deathTick: number;
  tasks: { tick: number; fn: (c: EncounterContext) => void }[];
  /** Every action in order, for tests: [tick, action]. */
  log: [number, string][];
}

export interface AmoxliatlInstance extends EncounterInstance { readonly state: AmoxliatlState }

export function createFight(ctx: EncounterContext): AmoxliatlInstance {
  const first = ctx.options[SPECIAL_OPTION];
  const s: AmoxliatlState = {
    boss: null, nextAt: ctx.now + FIRST_ATTACK, standards: 0, specialAfter: 0,
    nextSpecial: first === 'Icicle Crash' ? 'icicle' : first === 'Unstable Ice' ? 'unstable' : null,
    pools: new Map(), spikes: [], blocks: [], icicleLands: -1, deathTick: -1, tasks: [], log: [],
  };
  const rnd = (c: EncounterContext, lo: number, hi: number): number => lo + c.world.rng.int(hi - lo);
  s.specialAfter = rnd(ctx, STANDARDS_BETWEEN[0], STANDARDS_BETWEEN[1]);

  ctx.placePlayer(PLAYER_START);
  // R t8: the ice blockage behind you is the way out; nothing walks past it.
  for (const [tile, rotation] of EXIT_TILES) {
    ctx.addLoc({ id: LOC.exit, tile, shape: 10, rotation });
    ctx.setBlocked(tile, true);
  }
  const boss = ctx.spawnNpc(bossSpawn(BOSS_START));
  s.boss = boss;
  const bossRef = refOf(boss);
  ctx.faceAngle(boss, SPAWN_ANGLE, true);
  ctx.playSeq(bossRef, SEQ.spawn);
  ctx.say(boss, SPAWN_LINE);
  ctx.setTarget(boss, PLAYER);

  const later = (c: EncounterContext, ticks: number, fn: (cc: EncounterContext) => void): void => void s.tasks.push({ tick: c.now + ticks, fn });
  const alive = (): boolean => s.boss !== null && !s.boss.dead && s.deathTick < 0;
  const log = (c: EncounterContext, what: string): void => void s.log.push([c.now, what]);
  const footprint = (q: Tile): boolean => {
    const b = s.boss!.tile;
    return q.x >= b.x && q.x < b.x + SIZE.boss && q.y >= b.y && q.y < b.y + SIZE.boss;
  };
  // R t14: a tick after she appears she turns to you.
  later(ctx, 1, (c) => {
    if (alive()) c.face(s.boss!, PLAYER);
  });

  // ---- pools ----

  function addPool(c: EncounterContext, q: Tile): void {
    if (!onFloor(q) || s.pools.has(key(q))) return;
    s.pools.set(key(q), { tile: { ...q }, formed: c.now });
    c.addLoc({ id: LOC.pool, tile: q, shape: POOL_SHAPE, rotation: c.world.rng.int(3) });
  }

  // ---- the standard attack ----

  /** Your tile, seven of the eight round it, and a random share of the floor 2-6 out; never an icy pool. */
  function spikeTiles(c: EncounterContext, p: Tile): Tile[] {
    const out: Tile[] = [];
    const free = (q: Tile): boolean => onFloor(q) && !s.pools.has(key(q));
    if (free(p)) out.push({ ...p });
    const ring: Tile[] = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const q = { x: p.x + dx, y: p.y + dy, plane: p.plane };
      if ((dx !== 0 || dy !== 0) && free(q)) ring.push(q);
    }
    if (ring.length > 0) ring.splice(c.world.rng.int(ring.length - 1), 1);
    out.push(...ring);
    for (let dx = -SPIKE_REACH; dx <= SPIKE_REACH; dx++) for (let dy = -SPIKE_REACH; dy <= SPIKE_REACH; dy++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      if (d < 2) continue;
      const q = { x: p.x + dx, y: p.y + dy, plane: p.plane };
      if (free(q) && c.world.rng.next() < SPIKE_RING_CHANCE[d]!) out.push(q);
    }
    return out;
  }

  function standard(c: EncounterContext): void {
    const p = { ...c.world.player.tile };
    const tiles = spikeTiles(c, p);
    c.playSeq(bossRef, SEQ.attack);
    // R: the magic hit lands on the attack tick (0 under Protect from Magic, every attack of R and L).
    c.queueHit({
      source: bossRef, target: PLAYER, style: 'magic', maxHit: MAX_HIT.standard, prayerTick: c.now, applyTick: c.now,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.standard,
    });
    for (const q of tiles) c.mapAnim(q, SPOT.spikes, 0);
    const wave = { tiles, at: c.now + SPIKE_DELAY };
    s.spikes.push(wave);
    later(c, SPIKE_DELAY, (cc) => {
      s.spikes = s.spikes.filter((w) => w !== wave);
      const me = cc.world.player;
      // R t77, 231, 611: the spikes hit whoever stands on one as they rise (the tile you ended the tick before on).
      if (!me.dead && tiles.some((q) => q.x === me.tile.x && q.y === me.tile.y)) {
        cc.queueHit({
          source: bossRef, target: PLAYER, style: 'typeless', minHit: SPIKE_DAMAGE[0], maxHit: SPIKE_DAMAGE[1], prayerTick: cc.now, applyTick: cc.now,
          accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.spikes,
        });
      }
      addPool(cc, p);
      cc.soundAt(CENTRE, AREA_SOUND.pools[0], AREA_SOUND.pools[1], AREA_SOUND.pools[2]);
    });
  }

  // ---- specials ----

  function icicle(c: EncounterContext, n: NpcState): void {
    c.playSeq(bossRef, SEQ.point);
    // R t41: every prayer goes off on the pointing tick; R prays again 1-4 ticks later, before the shard lands.
    for (const pr of [...c.world.player.prayers] as Prayer[]) c.disablePrayer(pr, c.now, '');
    c.message(MESSAGES.icicle);
    c.projectile({
      spotAnimId: SPOT.shard, source: bossRef, sourceTile: { x: n.tile.x + 1, y: n.tile.y + 1, plane: n.tile.plane }, target: PLAYER,
      startCycle: ICICLE_PROJECTILE.start, endCycle: ICICLE_PROJECTILE.end, startHeight: ICICLE_PROJECTILE.startHeight,
      endHeight: ICICLE_PROJECTILE.endHeight, slope: ICICLE_PROJECTILE.slope, progress: ICICLE_PROJECTILE.progress,
    });
    s.icicleLands = c.now + ICICLE_TICKS;
    c.queueHit({
      source: bossRef, target: PLAYER, style: 'magic', maxHit: MAX_HIT.icicle, prayerTick: s.icicleLands, applyTick: s.icicleLands,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.icicle,
    });
  }

  /** Block tiles: an even number of tiles from you on each axis, up to 4, on the platform, off her body. */
  function iceTiles(c: EncounterContext): Tile[] {
    const p = c.world.player.tile;
    const taken = new Set(s.blocks.filter((b) => !b.npc.dead).map((b) => key(b.npc.tile)));
    const cands: Tile[] = [];
    for (let dx = -ICE_REACH; dx <= ICE_REACH; dx += ICE_STEP) for (let dy = -ICE_REACH; dy <= ICE_REACH; dy += ICE_STEP) {
      const q = { x: p.x + dx, y: p.y + dy, plane: p.plane };
      if ((dx !== 0 || dy !== 0) && onPlatform(q) && !footprint(q) && !taken.has(key(q))) cands.push(q);
    }
    const want = Math.min(cands.length, rnd(c, ICE_COUNT[0], ICE_COUNT[1]));
    const out: Tile[] = [];
    for (let i = 0; i < want; i++) out.push(cands.splice(c.world.rng.int(cands.length - 1), 1)[0]!);
    return out;
  }

  function unstable(c: EncounterContext, n: NpcState, tiles: readonly Tile[]): void {
    c.playSeq(bossRef, SEQ.summon);
    c.message(MESSAGES.unstable);
    const from = { x: n.tile.x + 1, y: n.tile.y + 1, plane: n.tile.plane };
    for (const q of tiles) {
      c.projectileToTile({
        spotAnimId: SPOT.shard, source: bossRef, sourceTile: from, targetTile: q, startCycle: ICE_PROJECTILE.start, endCycle: ICE_PROJECTILE.end,
        startHeight: ICE_PROJECTILE.startHeight, endHeight: ICE_PROJECTILE.endHeight, slope: ICE_PROJECTILE.slope, progress: ICE_PROJECTILE.progress,
      });
      c.mapAnim(q, SPOT.shardImpact, 0, ICE_PROJECTILE.end);
    }
    later(c, ICE_LANDS, (cc) => {
      if (!alive()) return;
      const landed = cc.now;
      const wave: Block[] = [];
      for (const q of tiles) {
        const npc = cc.spawnNpc(iceSpawn(q));
        cc.playSeq(refOf(npc), SEQ.iceSpawn);
        cc.soundAt(q, AREA_SOUND.iceLands[0], AREA_SOUND.iceLands[1], AREA_SOUND.iceLands[2]);
        const b: Block = { npc, landed, broken: false };
        wave.push(b);
        s.blocks.push(b);
      }
      const standing = (): Block[] => wave.filter((b) => !b.npc.dead && !b.broken);
      later(cc, ICE_SHATTER_SEQ, (c3) => {
        if (!alive() || standing().length === 0) return;
        c3.playSeq(bossRef, SEQ.iceDestroy);
        s.nextAt = Math.max(s.nextAt, c3.now + AFTER_SHATTER);
      });
      later(cc, ICE_BURST, (c3) => {
        const left = standing();
        if (!alive() || left.length === 0) return;
        for (const b of left) {
          c3.playSeq(refOf(b.npc), SEQ.iceBurst);
          for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) addPool(c3, { x: b.npc.tile.x + dx, y: b.npc.tile.y + dy, plane: b.npc.tile.plane });
          c3.heal(s.boss!, rnd(c3, ICE_HEAL[0], ICE_HEAL[1]), true);
        }
        c3.soundAt(CENTRE, AREA_SOUND.pools[0], AREA_SOUND.pools[1], AREA_SOUND.pools[2]);
        log(c3, 'shatter');
      });
      later(cc, ICE_GONE, (c3) => {
        for (const b of wave) if (!b.broken && c3.world.npcs.includes(b.npc)) c3.despawnNpc(b.npc);
        s.blocks = s.blocks.filter((b) => !wave.includes(b) || b.broken);
      });
    });
  }

  function special(c: EncounterContext, n: NpcState, kind: Special): void {
    log(c, kind);
    if (kind === 'icicle') {
      icicle(c, n);
      s.nextAt = c.now + AFTER_ICICLE;
    } else {
      unstable(c, n, pendingTiles);
      s.nextAt = c.now + AFTER_UNSTABLE;
    }
  }
  let pendingTiles: Tile[] = [];
  let pending: Special | null = null;

  /** Her turn: a standard attack, or the special that is due (Unstable Ice one tick later than the turn). */
  function turn(c: EncounterContext, n: NpcState): void {
    if (pending === 'unstable') {
      pending = null;
      special(c, n, 'unstable');
      return;
    }
    if (s.standards < s.specialAfter) {
      log(c, 'standard');
      standard(c);
      s.standards++;
      s.nextAt = c.now + ATTACK_SPEED;
      return;
    }
    let kind: Special = s.nextSpecial ?? (c.world.rng.int(1) === 0 ? 'icicle' : 'unstable');
    s.nextSpecial = kind === 'icicle' ? 'unstable' : 'icicle';
    s.standards = 0;
    s.specialAfter = rnd(c, STANDARDS_BETWEEN[0], STANDARDS_BETWEEN[1]);
    // W: from the pathway there is no room for the blocks, so she uses Icicle Crash.
    if (kind === 'unstable') {
      pendingTiles = onPathway(c.world.player.tile) ? [] : iceTiles(c);
      if (pendingTiles.length === 0) kind = 'icicle';
    }
    if (kind === 'icicle') {
      special(c, n, 'icicle');
      return;
    }
    pending = 'unstable';
    s.nextAt = c.now + UNSTABLE_DELAY;
  }

  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (s.deathTick >= 0 && c.now === s.deathTick + DEATH_TICKS) {
          c.mapAnim({ x: n.tile.x + 1, y: n.tile.y + 1, plane: n.tile.plane }, SPOT.despawn, 0);
          c.despawnNpc(n);
        }
        return;
      }
      const p = c.world.player;
      if (p.dead) return;
      // R t16, 175, 647: out of reach she walks to you; she attacks from wherever she is.
      if (!c.world.inMeleeRange({ ...n.tile, size: SIZE.boss }, { ...p.tile, size: 1 })) c.stepToward(n, p.tile);
      if (c.now >= s.nextAt) turn(c, n);
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      s.tasks = [];
      s.spikes = [];
      pending = null;
      c.playSeq(refOf(n), SEQ.death);
      // R t81: every icy pool shatters as she dies.
      for (const pool of s.pools.values()) {
        c.removeLoc(pool.tile, POOL_SHAPE);
        c.mapAnim(pool.tile, SPOT.poolShatter, 0);
      }
      s.pools.clear();
      for (const b of s.blocks) if (!b.npc.dead && c.world.npcs.includes(b.npc)) c.despawnNpc(b.npc);
      s.blocks = [];
    },
  };

  const iceController: NpcController = {
    tick() {},
    // W: only melee breaks a block, and a melee hit always does (its 10 hp).
    modifyIncoming: (n, h) => (h.source.kind === 'player' && h.style === 'melee' ? n.hp : 0),
    onDeath(n, c) {
      const b = s.blocks.find((x) => x.npc === n);
      if (b) b.broken = true;
      later(c, BROKEN_BURST, (cc) => {
        cc.playSeq(refOf(n), SEQ.iceBurst);
        cc.soundAt(n.tile, AREA_SOUND.iceBreaks[0], AREA_SOUND.iceBreaks[1], AREA_SOUND.iceBreaks[2]);
      });
      later(c, BROKEN_GONE, (cc) => {
        if (cc.world.npcs.includes(n)) cc.despawnNpc(n);
        s.blocks = s.blocks.filter((x) => x.npc !== n);
        if (alive()) addPool(cc, n.tile);
      });
    },
  };

  return {
    state: s,
    onTickStart(c) {
      const due = s.tasks.filter((x) => x.tick <= c.now);
      s.tasks = s.tasks.filter((x) => x.tick > c.now);
      for (const task of due) task.fn(c);
      // W: a pool hurts every tick you stand on it (R t225-229); not on the tick it forms (R t77, 611).
      const me = c.world.player;
      const pool = s.pools.get(key(me.tile));
      if (!me.dead && pool && pool.formed < c.now && alive()) {
        c.queueHit({
          source: bossRef, target: PLAYER, style: 'typeless', minHit: POOL_DAMAGE[0], maxHit: POOL_DAMAGE[1], prayerTick: c.now, applyTick: c.now,
          accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.pool,
        });
        c.sound(SOUND.poolHurt);
      }
    },
    controller: (n) => (n.index === boss.index ? bossController : n.spawn.npcId === NPC.ice ? iceController : undefined),
    onPlayerAttack(target, c) {
      // W: melee against a block has an attack speed of 1.
      if (target.spawn.npcId === NPC.ice) c.readyPlayerAttack();
    },
    onPlayerHit(_damage, label, c) {
      if (label === LABEL.icicle) {
        c.spotAnim(PLAYER, SPOT.shardImpact, 0);
        c.sound(SOUND.icicleImpact);
      }
    },
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now >= s.deathTick + DEATH_TICKS ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      else if (!alive()) return;
      else if (id === 'icicle') {
        s.nextSpecial = 'icicle';
        s.standards = s.specialAfter;
        s.nextAt = c.now;
      } else if (id === 'unstable') {
        s.nextSpecial = 'unstable';
        s.standards = s.specialAfter;
        s.nextAt = c.now;
      }
    },
  };
}
