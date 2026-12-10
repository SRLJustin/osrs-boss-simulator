// Dreadnoth the Jellied (docs/bosses/dreadnoth.md): he walks at half speed and swings melee; under 85%, 65% and 45% he
// stands and slams 1, 2, then 3 times (a room-wide melee hit, damage tiles, three ranged blobs that each leave a jelly);
// under 26% he shouts and hops onto the player every 8 ticks. Built for one player.

import type { ActorRef, EncounterContext, EncounterInstance, NpcController, NpcState, Tile } from '../../shared';
import {
  ARENA, BLOBS, BLOB_FLIGHT, BLOB_HOP, BLOB_LEAVES, BLOB_MAX, DAMAGE_TILE, DAMAGE_TILE_SHAPE, DEATH_GONE, DEATH_JELLIES, DEATH_JELLY_HP,
  DEATH_RISE, ENRAGE_BELOW, FIRST_ATTACK, FIRST_HOP, HOP_BLOB, HOP_EVERY, HOP_HIT, HOP_MOVE_CYCLES, HOP_REACH, HOP_SLAM_MAX, HOP_TILES,
  JELLIES_MAX, JELLY_DEATH_SEQ, JELLY_DRAIN, JELLY_FIRST, JELLY_GONE, JELLY_MAX, JELLY_RISE, JELLY_SEQ, LINES, MELEE_MAX, MELEE_PRAYED_MAX,
  NPC, PLAYER_START, PRACTICE_ENRAGE, SEQ, SET_BELOW, SET_DELAY, SET_NEXT_ATTACK, SET_STILL, SIZE, SLAM_GAP, SLAM_HIT, SLAM_MAX, SLAM_TILES,
  SOUND, SPOT, STEP_EVERY, THROW, THROW_DAMAGE, TILE_DAMAGE, UNDER_HOP, T, bossSpawn, hopHeal, inArena, jellySpawn,
} from './data';

/** Mechanics option: start at the enrage, as the game's practice does. */
export const ENRAGE_OPTION = 'startEnrage';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const ref = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (t: Tile): string => `${t.x},${t.y}`;
const NEIGHBOURS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const;
const LABEL = {
  melee: 'Dreadnoth melee', slam: 'Dreadnoth slam', blob: 'Dreadnoth ranged blob', jelly: 'Jelly', tile: 'Damage tile',
  under: 'Dreadnoth landing', throw: 'Dreadnoth blood throw',
} as const;

export type Phase = 'fighting' | 'slamming' | 'enraged' | 'dead';

export interface DreadnothState {
  phase: Phase;
  /** Slam sets begun (the n-th has n slams). */
  sets: number;
  slamsLeft: number;
  nextSlamAt: number;
  /** Tiles the current set's jellies rise on, and the tick they rise. */
  spawnTiles: Tile[];
  riseAt: number;
  nextAttack: number;
  stillUntil: number;
  lastStep: number;
  shoutAt: number;
  nextHopAt: number;
  damageTiles: Set<string>;
  jellies: NpcState[];
  deathTick: number;
  log: { tick: number; what: string }[];
}

export interface DreadnothInstance extends EncounterInstance {
  readonly state: DreadnothState;
  readonly boss: NpcState;
}

interface Task {
  readonly tick: number;
  readonly run: () => void;
}

export function createFight(ctx: EncounterContext): DreadnothInstance {
  const startEnrage = ctx.options[ENRAGE_OPTION] === true;
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bossSpawn());
  const bossRef = ref(boss);
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);
  const start = ctx.now;

  const s: DreadnothState = {
    phase: 'fighting', sets: 0, slamsLeft: 0, nextSlamAt: -1, spawnTiles: [], riseAt: -1, nextAttack: start + FIRST_ATTACK, stillUntil: -1,
    // A: his first step 3 ticks after the start (38 of 38).
    lastStep: start + 1, shoutAt: -1, nextHopAt: -1, damageTiles: new Set(), jellies: [], deathTick: -1, log: [],
  };
  let tasks: Task[] = [];
  const jellyNext = new Map<number, number>();
  /** Dying jellies: the tick of their death tiles and of their death seq. */
  const jellyDied = new Map<number, { tiles: number; seq: number }>();

  const between = (c: EncounterContext, lo: number, hi: number): number => lo + c.world.rng.int(hi - lo);
  const later = (at: number, run: () => void): void => void tasks.push({ tick: at, run });
  const note = (c: EncounterContext, what: string): void => void s.log.push({ tick: c.now, what });
  const live = (): NpcState => ctx.world.npc(boss.index) ?? boss;
  const middle = (n: NpcState): Tile => T(n.tile.x + 2, n.tile.y + 2);
  const footprint = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
  const playerArea = (c: EncounterContext) => ({ ...c.world.player.tile, size: 1 });
  /** P: his swing reaches the tiles round his footprint, corners too (5 of the run's 22 swings were diagonal). */
  const reaches = (n: NpcState, p: Tile): boolean => p.x >= n.tile.x - 1 && p.x <= n.tile.x + SIZE.boss && p.y >= n.tile.y - 1 && p.y <= n.tile.y + SIZE.boss;
  const under = (n: NpcState, p: Tile): boolean => p.x >= n.tile.x && p.x < n.tile.x + SIZE.boss && p.y >= n.tile.y && p.y < n.tile.y + SIZE.boss;

  if (startEnrage) {
    ctx.setNpcHp(boss, Math.floor(boss.maxHp * PRACTICE_ENRAGE.hp));
    s.sets = SET_BELOW.length;
    s.shoutAt = start + PRACTICE_ENRAGE.shout;
  }

  // ---- damage tiles ----
  function addTile(c: EncounterContext, t: Tile): void {
    if (!inArena(t) || s.damageTiles.has(key(t))) return;
    s.damageTiles.add(key(t));
    c.addLoc({ id: DAMAGE_TILE, tile: t, shape: DAMAGE_TILE_SHAPE, rotation: c.world.rng.int(3) });
    c.soundAt(t, SOUND.tile[0], SOUND.tile[1]);
  }
  /** `count` tries at tiles on or one tile round a footprint (A: every boss tile within 1 of it). */
  function tilesRound(c: EncounterContext, sw: Tile, size: number, count: number): void {
    for (let i = 0; i < count; i++) addTile(c, T(sw.x - 1 + c.world.rng.int(size + 1), sw.y - 1 + c.world.rng.int(size + 1)));
  }

  // ---- phase 1 ----
  function melee(c: EncounterContext): void {
    c.playSeq(bossRef, SEQ.melee);
    c.queueHit({
      source: bossRef, target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: MELEE_MAX, prayed: { minHit: 0, maxHit: MELEE_PRAYED_MAX },
      prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.melee,
    });
    s.nextAttack = c.now + boss.spawn.combat.attackSpeed;
    note(c, 'melee');
  }

  function slam(c: EncounterContext): void {
    const n = live();
    c.face(n, PLAYER);
    c.playSeq(bossRef, SEQ.slam);
    note(c, 'slam');
    s.slamsLeft--;
    const last = s.slamsLeft === 0;
    s.nextSlamAt = last ? -1 : c.now + SLAM_GAP;
    const at = c.now;
    later(at + SLAM_HIT, () => {
      c.soundAt(middle(n), SOUND.slam[0], SOUND.slam[1]);
      tilesRound(c, n.tile, SIZE.boss, SLAM_TILES);
      roomSlam(c, SLAM_MAX, LABEL.slam);
    });
    later(at + BLOB_LEAVES, () => {
      for (const b of BLOBS) {
        c.projectile({
          spotAnimId: SPOT.blob, source: bossRef, sourceTile: middle(n), target: PLAYER, startCycle: b.start, endCycle: b.end,
          startHeight: BLOB_FLIGHT.startHeight, endHeight: BLOB_FLIGHT.endHeight, slope: BLOB_FLIGHT.slope, progress: BLOB_FLIGHT.progress,
        });
        later(c.now + b.end / 30, () => landBlob(c));
      }
    });
    if (last) {
      s.riseAt = at + JELLY_RISE;
      s.stillUntil = at + SET_STILL;
      s.nextAttack = Math.max(s.nextAttack, at + SET_NEXT_ATTACK);
      later(s.riseAt, () => riseJellies(c));
    }
  }

  function roomSlam(c: EncounterContext, max: number, label: string): void {
    c.queueHit({
      source: bossRef, target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: max, prayerTick: c.now, applyTick: c.now, accuracy: 'roll',
      blockedByPrayer: true, capped: true, label,
    });
  }

  /**
   * A slam blob lands on the player's tile (where they ended last tick); one already there sends it hopping to a free tile
   * within 1, else 2. With the set's tiles full, or nowhere free, it lands nowhere and hits nobody (P).
   */
  function landBlob(c: EncounterContext): void {
    const at = c.world.player.tile;
    const taken = (t: Tile): boolean => s.spawnTiles.some((x) => x.x === t.x && x.y === t.y);
    if (s.spawnTiles.length >= JELLIES_MAX) return void note(c, 'blobLost');
    let to: Tile | undefined = at;
    if (taken(at)) {
      to = undefined;
      for (let r = 1; r <= 2 && !to; r++) {
        const free: Tile[] = [];
        for (let dx = -r; dx <= r; dx++) {
          for (let dy = -r; dy <= r; dy++) {
            const t = T(at.x + dx, at.y + dy);
            if (Math.max(Math.abs(dx), Math.abs(dy)) === r && inArena(t) && !taken(t)) free.push(t);
          }
        }
        if (free.length) to = free[c.world.rng.int(free.length - 1)];
      }
      if (!to) return void note(c, 'blobLost');
      c.projectileToTile({
        spotAnimId: SPOT.jellySpawn, source: { kind: 'npc', index: -1 }, sourceTile: at, targetTile: to, startCycle: BLOB_HOP.start,
        endCycle: BLOB_HOP.end, startHeight: 0, endHeight: 0, slope: 0, progress: 0,
      });
    }
    const delay = to === at ? 0 : BLOB_HOP.delay;
    c.mapAnim(to, SPOT.jellySpawn, 0, delay);
    c.mapAnim(to, SPOT.splat, 0, delay);
    s.spawnTiles.push(to);
    blobHit(c, c.now);
  }

  function blobHit(c: EncounterContext, land: number): void {
    c.queueHit({
      source: bossRef, target: PLAYER, style: 'ranged', maxHit: BLOB_MAX, prayerTick: land, applyTick: land, accuracy: 'roll',
      blockedByPrayer: true, capped: true, label: LABEL.blob,
    });
  }

  function riseJellies(c: EncounterContext): void {
    for (const t of s.spawnTiles) spawnJelly(c, t);
    s.spawnTiles = [];
    s.riseAt = -1;
    if (s.phase === 'slamming') s.phase = 'fighting';
    note(c, 'jellies');
  }

  function spawnJelly(c: EncounterContext, t: Tile, hp?: number): void {
    const j = c.spawnNpc(jellySpawn(t, hp));
    c.playSeq(ref(j), JELLY_SEQ.rise);
    c.setTarget(j, PLAYER);
    c.face(j, PLAYER);
    s.jellies.push(j);
    jellyNext.set(j.index, c.now + JELLY_FIRST);
    controllers.set(j.index, jellyController);
  }

  // ---- enrage ----
  function hop(c: EncounterContext): void {
    const n = live();
    const p = c.world.player.tile;
    // A: he lands on the player's tile (his middle), at most HOP_REACH from where he stood, inside the arena.
    const reach = (want: number, from: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.max(from - HOP_REACH, Math.min(from + HOP_REACH, want))));
    const to = T(reach(p.x - 2, n.tile.x, ARENA.x0, ARENA.x1 - SIZE.boss + 1), reach(p.y - 2, n.tile.y, ARENA.y0, ARENA.y1 - SIZE.boss + 1));
    c.playSeq(bossRef, SEQ.hop);
    c.forceMoveNpc(n, to, 0, HOP_MOVE_CYCLES);
    c.face(n, PLAYER);
    c.mapAnim(T(to.x + 2, to.y + 2), SPOT.hopLanding, 0);
    note(c, 'hop');
    s.nextHopAt = c.now + HOP_EVERY;
    later(c.now + HOP_HIT, () => land(c));
  }

  function land(c: EncounterContext): void {
    const n = live();
    if (n.dead) return;
    c.soundAt(middle(n), SOUND.slam[0], SOUND.slam[1]);
    tilesRound(c, n.tile, SIZE.boss, HOP_TILES);
    // A: jellies under his landing go now, no death seq, and he heals what they had left as one splat.
    let absorbed = 0;
    for (const j of s.jellies) {
      const lj = c.world.npc(j.index);
      if (lj && !lj.dead && under(n, lj.tile)) {
        absorbed += lj.hp;
        c.despawnNpc(lj);
        note(c, 'absorb');
      }
    }
    if (absorbed > 0) c.heal(n, absorbed, true);
    s.jellies = s.jellies.filter((j) => { const lj = c.world.npc(j.index); return lj !== undefined && !lj.dead; });
    if (under(n, c.world.player.tile)) {
      c.queueHit({
        source: bossRef, target: PLAYER, style: 'typeless', minHit: UNDER_HOP.min, maxHit: UNDER_HOP.max, prayerTick: c.now, applyTick: c.now,
        accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.under,
      });
      note(c, 'under');
      return;
    }
    roomSlam(c, HOP_SLAM_MAX, LABEL.slam);
    c.projectile({
      spotAnimId: SPOT.blob, source: bossRef, sourceTile: middle(n), target: PLAYER, startCycle: HOP_BLOB.start, endCycle: HOP_BLOB.end,
      startHeight: BLOB_FLIGHT.startHeight, endHeight: BLOB_FLIGHT.endHeight, slope: BLOB_FLIGHT.slope, progress: BLOB_FLIGHT.progress,
    });
    blobHit(c, c.now + HOP_BLOB.end / 30);
    const target = c.world.player.tile;
    c.projectileToTile({
      spotAnimId: SPOT.bloodThrow, source: bossRef, sourceTile: middle(n), targetTile: target, startCycle: THROW.start, endCycle: THROW.end,
      startHeight: THROW.startHeight, endHeight: THROW.endHeight, slope: THROW.slope, progress: THROW.progress,
    });
    c.soundAt(target, SOUND.bloodThrow[0], SOUND.bloodThrow[1]);
    later(c.now + THROW.end / 30, () => {
      // A: whoever stood on the tile the tick before it lands (the player's tile now, before this tick's moves).
      if (key(c.world.player.tile) === key(target)) {
        c.queueHit({
          source: bossRef, target: PLAYER, style: 'typeless', minHit: THROW_DAMAGE.min, maxHit: THROW_DAMAGE.max, prayerTick: c.now,
          applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.throw,
        });
      }
      addTile(c, target);
    });
  }

  /**
   * P: each step heads from his south-west tile toward the player's tile (sign of the difference on each axis), diagonal
   * first, then the x and the y step alone, never onto the player's tile. Not the footprint-edge rule of `stepToward`, so
   * the chosen step aims `stepToward` (which keeps freezes and collision) at a tile just past his footprint.
   */
  function step(c: EncounterContext, n: NpcState, to: Tile): boolean {
    const dx = Math.sign(to.x - n.tile.x), dy = Math.sign(to.y - n.tile.y);
    const aim = (d: number, sw: number): number => (d < 0 ? sw - 1 : d > 0 ? sw + SIZE.boss : sw);
    for (const [x, y] of [[dx, dy], [dx, 0], [0, dy]] as const) {
      if (x === 0 && y === 0) continue;
      const sw = T(n.tile.x + x, n.tile.y + y);
      const onPlayer = to.x >= sw.x && to.x < sw.x + SIZE.boss && to.y >= sw.y && to.y < sw.y + SIZE.boss;
      if (onPlayer || !c.world.collision.canStep(footprint(n), x, y)) continue;
      return c.stepToward(n, T(aim(x, n.tile.x), aim(y, n.tile.y)));
    }
    return false;
  }

  // ---- controllers ----
  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead) return;
      const hpFrac = n.hp / n.maxHp;
      // A slam set: the tick after the one his health first reads under its line (hits on him land before this);
      // the next set waits for this one's jellies.
      if (s.phase === 'fighting' && s.sets < SET_BELOW.length && hpFrac < SET_BELOW[s.sets]! && s.riseAt < 0) {
        s.phase = 'slamming';
        s.sets++;
        s.slamsLeft = s.sets;
        s.nextSlamAt = c.now + SET_DELAY;
        return;
      }
      if (s.phase === 'fighting' && s.sets >= SET_BELOW.length && s.riseAt < 0 && s.shoutAt < 0 && hpFrac < ENRAGE_BELOW) s.shoutAt = c.now;
      if (s.shoutAt === c.now) {
        s.phase = 'enraged';
        c.say(n, LINES.enrage);
        s.nextHopAt = c.now + FIRST_HOP;
        note(c, 'enrage');
      }
      if (s.phase === 'enraged') {
        if (c.now === s.nextHopAt) hop(c);
        return;
      }
      if (s.phase === 'slamming') {
        if (c.now === s.nextSlamAt) slam(c);
        return;
      }
      const p = c.world.player;
      if (p.dead || c.now < s.stillUntil || s.shoutAt >= 0) return;
      if (under(n, p.tile)) return;
      // P: a ready swing takes a diagonal too; otherwise he walks on until he is beside the player on a side.
      if (c.now >= s.nextAttack && reaches(n, p.tile)) return melee(c);
      if (!c.world.inMeleeRange(footprint(n), playerArea(c)) && c.now - s.lastStep >= STEP_EVERY && step(c, n, p.tile)) s.lastStep = c.now;
    },
    onDeath(n, c) {
      s.phase = 'dead';
      s.deathTick = c.now;
      c.playSeq(bossRef, SEQ.death);
      note(c, 'death');
      tasks = tasks.filter((t) => t.tick <= c.now);
      s.spawnTiles = [];
      later(c.now + DEATH_RISE, () => {
        for (let i = 0; i < DEATH_JELLIES; i++) spawnJelly(c, T(n.tile.x + c.world.rng.int(SIZE.boss - 1), n.tile.y + c.world.rng.int(SIZE.boss - 1)), DEATH_JELLY_HP);
        note(c, 'deathJellies');
      });
      later(c.now + DEATH_GONE, () => c.despawnNpc(n));
    },
  };

  const jellyController: NpcController = {
    tick(j, c) {
      if (j.dead) {
        const d = jellyDied.get(j.index);
        if (!d) return;
        if (c.now === d.tiles) {
          // A: its own tile and one next to it.
          addTile(c, j.tile);
          const [dx, dy] = NEIGHBOURS[c.world.rng.int(NEIGHBOURS.length - 1)]!;
          addTile(c, T(j.tile.x + dx, j.tile.y + dy));
        }
        if (c.now === d.seq) c.playSeq(ref(j), JELLY_SEQ.death);
        if (c.now >= d.seq + JELLY_GONE) c.despawnNpc(j);
        return;
      }
      const p = c.world.player;
      if (p.dead) return;
      if (!c.world.inMeleeRange(footprint(j), playerArea(c))) {
        c.stepToward(j, p.tile);
        return;
      }
      if (c.now < (jellyNext.get(j.index) ?? 0)) return;
      jellyNext.set(j.index, c.now + j.spawn.combat.attackSpeed);
      c.playSeq(ref(j), JELLY_SEQ.attack);
      c.queueHit({
        source: ref(j), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: JELLY_MAX, prayerTick: c.now, applyTick: c.now,
        accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.jelly,
      });
      // W / R: through Protect from Melee a jelly drains prayer instead.
      c.queueHitIf({
        source: ref(j), target: PLAYER, style: 'melee', maxHit: 0, prayerTick: c.now, applyTick: c.now, accuracy: 'always',
        blockedByPrayer: true, capped: false, label: LABEL.jelly,
      }, () => {
        if (c.world.player.prayers.has('protect_from_melee')) c.drainPrayer(JELLY_DRAIN);
        return true;
      });
    },
    onDeath(j, c) {
      // A: the seq comes at once when it dies on a damage tile, a tick later on a bare one.
      jellyDied.set(j.index, { tiles: c.now + 1, seq: s.damageTiles.has(key(j.tile)) ? c.now : c.now + JELLY_DEATH_SEQ });
    },
  };

  const controllers = new Map<number, NpcController>([[boss.index, bossController]]);

  return {
    state: s,
    boss,
    controller: (n) => controllers.get(n.index),
    onTickStart(c) {
      // The jelly spawn graphic on every landed blob is sent again each tick until they rise (P), before this tick's landings.
      if (c.now !== s.riseAt) for (const t of s.spawnTiles) c.mapAnim(t, SPOT.jellySpawn, 0);
      const due = tasks.filter((t) => t.tick <= c.now);
      tasks = tasks.filter((t) => t.tick > c.now);
      for (const t of due) t.run();
      // A tile hurts whoever stood on it the tick before (the player's tile now, before this tick's moves).
      if (s.phase !== 'dead' || s.jellies.length > 0) {
        if (s.damageTiles.has(key(c.world.player.tile)) && !c.world.player.dead) {
          c.queueHit({
            source: bossRef, target: PLAYER, style: 'typeless', minHit: TILE_DAMAGE.min, maxHit: TILE_DAMAGE.max, prayerTick: c.now, applyTick: c.now,
            accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.tile,
          });
        }
      }
      s.jellies = s.jellies.filter((j) => c.world.npc(j.index) !== undefined);
    },
    onPlayerHit(damage, label, c) {
      if (label === LABEL.under && damage > 0) c.heal(live(), hopHeal(damage), true);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      if (s.deathTick < 0 || c.now < s.deathTick + DEATH_GONE) return 'running';
      return s.jellies.some((j) => { const lj = c.world.npc(j.index); return lj !== undefined && !lj.dead; }) ? 'running' : 'won';
    },
    practice(id, c) {
      if (s.phase === 'dead') return;
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (id === 'slam' && s.phase === 'fighting' && s.riseAt < 0 && s.sets < SET_BELOW.length) {
        c.setNpcHp(live(), Math.min(live().hp, Math.floor(boss.maxHp * SET_BELOW[s.sets]!) - 1));
      }
      if (id === 'enrage' && s.phase !== 'enraged') {
        c.setNpcHp(live(), Math.floor(boss.maxHp * PRACTICE_ENRAGE.hp));
        s.sets = SET_BELOW.length;
        s.phase = 'fighting';
        s.slamsLeft = 0;
        s.spawnTiles = [];
        s.riseAt = -1;
        s.shoutAt = c.now + 1;
      }
    },
  };
}
