// Vet'ion / Calvar'ion (docs/bosses/vetion.md): five lightning bolts a cast, a shield bash beside him, two hounds at
// half hp that make him immune until he shouts about their deaths, and at hp 0 the enraged form at full hp (faster,
// harder), which dies for good.

import { Collision, type ActorRef, type EncounterContext, type EncounterInstance, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  AFTER_SUMMON, AIM_SPREAD, AREA_SOUND, ATTACK_SPEED, BASH, BASH_SEQ_DELAY, BASH_SHARE, BASH_STAGGER, BOLT_AREA, BOLTS, CAST_DELAY, DEATH_TICKS,
  ENRAGE_REVERT, FIRST_ATTACK, HOUND, HOUNDS, HOUNDS_PER_CALL, LAND_DELAY, PLANE, RESIST, RING_OFFSETS, ROOMS, SEQ, SHOUTS, IMMUNE_AFTER_SHOUT,
  SIZE, SPOT, STATS, STEP_AFTER, SWORD_SHARE, TRANSITION, bossSpawn, houndSpawn, onFloorLocal, variantOf, type Variant,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const sg = (v: number): number => (v > 0 ? 1 : v < 0 ? -1 : 0);
const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Chebyshev gap from a footprint (south-west tile, size) to a tile; 0 = under it. */
export function footprintDistance(sw: Tile, size: number, p: Tile): number {
  const dx = Math.max(sw.x - p.x, 0, p.x - (sw.x + size - 1));
  const dy = Math.max(sw.y - p.y, 0, p.y - (sw.y + size - 1));
  return Math.max(dx, dy);
}
const covers = (sw: Tile, p: Tile): boolean => footprintDistance(sw, SIZE.boss, p) === 0;

/**
 * His step toward the player (R8 172 of 173 steps, R 170 of 191): standing over the player he steps so his south-west
 * tile moves onto theirs; otherwise diagonally, then along x, then along y, each only if it leaves the player
 * uncovered.
 */
export function stepToward(sw: Tile, p: Tile): readonly [number, number] {
  const dx = sg(p.x - sw.x), dy = sg(p.y - sw.y);
  if (covers(sw, p)) return [dx, dy];
  const at = (a: number, b: number): Tile => ({ x: sw.x + a, y: sw.y + b, plane: sw.plane });
  if (dx && dy && !covers(at(dx, dy), p)) return [dx, dy];
  if (dx && !covers(at(dx, 0), p)) return [dx, 0];
  if (dy && !covers(at(0, dy), p)) return [0, dy];
  return [0, 0];
}

// ---- shield bash area (R 35 of 38, R8 28 of 28, R9 5 of 5 bashes) ----

const OCTANT: readonly (readonly [number, number])[] = [[0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1]];

/** Offsets from his south-west tile of the 12 shadowed tiles toward octant o (0 south, then clockwise through west). */
export function bashOffsets(o: number): [number, number][] {
  const [dx, dy] = OCTANT[o]!;
  const out: [number, number][] = [];
  if (dx === 0 || dy === 0) {
    // A side: 5 tiles one out, 7 tiles two out.
    for (const [depth, lo, hi] of [[1, -1, 3], [2, -2, 4]] as const) {
      for (let a = lo; a <= hi; a++) {
        if (dx < 0) out.push([-depth, a]);
        else if (dx > 0) out.push([SIZE.boss - 1 + depth, a]);
        else if (dy < 0) out.push([a, -depth]);
        else out.push([a, SIZE.boss - 1 + depth]);
      }
    }
  } else {
    // A corner: the 4x4 block on it, less his own tiles.
    for (let x = dx < 0 ? -2 : 1; x <= (dx < 0 ? 1 : 4); x++) {
      for (let y = dy < 0 ? -2 : 1; y <= (dy < 0 ? 1 : 4); y++) if (!(x >= 0 && x < SIZE.boss && y >= 0 && y < SIZE.boss)) out.push([x, y]);
    }
  }
  return out;
}

/** The bash area for a player on p: the ring one tile out when they stand on his middle tile, else the octant they are in. */
export function bashArea(sw: Tile, p: Tile): [number, number][] {
  if (p.x === sw.x + 1 && p.y === sw.y + 1) {
    const ring: [number, number][] = [];
    for (let x = -1; x <= SIZE.boss; x++) for (let y = -1; y <= SIZE.boss; y++) if (!(x >= 0 && x < SIZE.boss && y >= 0 && y < SIZE.boss)) ring.push([x, y]);
    return ring;
  }
  // The game's face angle from his centre (JAU11: 0 south, 512 west, 1024 north, 1536 east), rounded to an octant.
  const angle = Math.trunc(Math.atan2(sw.x + 1 - p.x, sw.y + 1 - p.y) * 325.949) & 2047;
  return bashOffsets(Math.trunc((angle + 255) / 256) % 8);
}

type Form = 'normal' | 'trans' | 'enraged' | 'dead';

export interface PendingStrike {
  readonly tiles: readonly Tile[];
  readonly lands: number;
  readonly kind: 'lightning' | 'ring' | 'bash';
}

export interface VetionState {
  readonly variant: Variant;
  boss: NpcState;
  form: Form;
  nextAttack: number;
  lastAttack: number;
  /** Hounds called this form. */
  summoned: boolean;
  hounds: NpcState[];
  /** The hounds-dead shout is owed (every hound of the call dead). */
  shoutOwed: boolean;
  /** Hits on him land as 0 through this tick (the tick of the shout). */
  immuneThrough: number;
  transAt: number;
  enragedAt: number;
  deathTick: number;
  helper: NpcState | null;
  strikes: PendingStrike[];
  /** A bash cast this tick, its area still to aim after the player phase. */
  bashAim: { cast: number; sw: Tile; form: 0 | 1 } | null;
  tasks: { tick: number; fn: (c: EncounterContext) => void }[];
  /** [tick, action] for tests. */
  log: [number, string][];
}

export interface VetionInstance extends EncounterInstance { readonly state: VetionState }

export const LABEL = { lightning: 'Lightning', bash: 'Shield bash', hound: 'Skeleton Hellhound', greaterHound: 'Greater Skeleton Hellhound' } as const;

export function createFight(ctx: EncounterContext): VetionInstance {
  const variant = variantOf(ctx.options);
  const room = ROOMS[variant];
  const stats = STATS[variant];
  const local = (x: number, y: number): Tile => ({ x: room.base.x + x, y: room.base.y + y, plane: PLANE });
  const boltTiles: Tile[] = [];
  for (let y = BOLT_AREA.y0; y <= BOLT_AREA.y1; y++) for (let x = BOLT_AREA.x0; x <= BOLT_AREA.x1; x++) boltTiles.push(local(x, y));
  for (let y = BOLT_AREA.exit.y0; y <= BOLT_AREA.exit.y1; y++) for (let x = BOLT_AREA.exit.x0; x <= BOLT_AREA.exit.x1; x++) if (y < BOLT_AREA.y0) boltTiles.push(local(x, y));

  ctx.placePlayer(room.playerStart);
  const boss = ctx.spawnNpc(bossSpawn(variant, room.bossStart));
  const bossRef = refOf(boss);
  ctx.setTarget(boss, PLAYER);
  ctx.playSeq(bossRef, SEQ.spawn);
  const s: VetionState = {
    variant, boss, form: 'normal', nextAttack: ctx.now + FIRST_ATTACK, lastAttack: ctx.now, summoned: false, hounds: [], shoutOwed: false,
    immuneThrough: -1, transAt: -1, enragedAt: -1, deathTick: -1, helper: null, strikes: [], bashAim: null, tasks: [], log: [],
  };

  const rnd = (c: EncounterContext, lo: number, hi: number): number => lo + c.world.rng.int(hi - lo);
  const chance = (c: EncounterContext, [times, outOf]: readonly [number, number]): boolean => c.world.rng.next() * outOf < times;
  const pick = <T>(c: EncounterContext, list: readonly T[]): T => list[c.world.rng.int(list.length - 1)]!;
  const later = (c: EncounterContext, ticks: number, fn: (cc: EncounterContext) => void): void => void s.tasks.push({ tick: c.now + ticks, fn });
  const enraged = (): boolean => s.form === 'enraged';
  const formIndex = (): 0 | 1 => (enraged() ? 1 : 0);
  const centre = (n: NpcState): Tile => ({ x: n.tile.x + 1, y: n.tile.y + 1, plane: n.tile.plane });
  const log = (c: EncounterContext, what: string): void => void s.log.push([c.now, what]);
  const shout = (c: EncounterContext, pool: readonly string[]): void => {
    const line = pick(c, pool);
    c.say(boss, enraged() ? line.toUpperCase() : line);
  };
  const houndsUp = (): boolean => s.hounds.some((h) => !h.dead);
  const immune = (c: EncounterContext): boolean => houndsUp() || s.shoutOwed || c.now <= s.immuneThrough;
  const free = (c: EncounterContext, q: Tile, size: number): boolean => {
    for (let dx = 0; dx < size; dx++) {
      for (let dy = 0; dy < size; dy++) {
        const x = q.x + dx, y = q.y + dy;
        if (!onFloorLocal(x - room.base.x, y - room.base.y) || c.world.collision.flags(x, y, q.plane) & Collision.BlockMovementFull) return false;
      }
    }
    return true;
  };

  // ---- lightning ----

  /** Lightning on `tiles`: one hit per bolt whose 3x3 holds the player when it lands (R: two splats when two overlap). */
  function strike(c: EncounterContext, tiles: readonly Tile[], form: 0 | 1, kind: PendingStrike['kind']): void {
    const lands = c.now + LAND_DELAY;
    s.strikes.push({ tiles, lands, kind });
    later(c, LAND_DELAY, (cc) => {
      const me = cc.world.player;
      if (me.dead) return;
      for (const b of tiles) {
        const d = cheb(b, me.tile);
        if (d > 1) continue;
        const [lo, hi] = d === 0 ? stats.direct[form] : [0, stats.adjacent[form]];
        // W: protection prayers do nothing against the lightning.
        cc.queueHit({
          source: bossRef, target: PLAYER, style: 'typeless', minHit: lo, maxHit: hi, prayerTick: cc.now, applyTick: cc.now,
          accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.lightning,
        });
      }
    });
  }

  function lightning(c: EncounterContext): void {
    const p = c.world.player.tile;
    const d = footprintDistance(boss.tile, SIZE.boss, p);
    const sword = chance(c, SWORD_SHARE[Math.min(d, SWORD_SHARE.length - 1)]!);
    c.playSeq(bossRef, sword ? (enraged() ? SEQ.enragedMelee : SEQ.melee) : SEQ.magic, CAST_DELAY);
    c.spotAnim(bossRef, sword ? SPOT.sword : enraged() ? SPOT.enragedStaff : SPOT.staff, 0, CAST_DELAY);
    shout(c, SHOUTS.lightning);
    const tiles: Tile[] = [];
    for (let i = 0; i < BOLTS.aimed; i++) tiles.push({ x: p.x + rnd(c, -AIM_SPREAD, AIM_SPREAD), y: p.y + rnd(c, -AIM_SPREAD, AIM_SPREAD), plane: p.plane });
    for (let i = 0; i < BOLTS.free; i++) tiles.push(pick(c, boltTiles));
    const gfx = enraged() ? SPOT.enragedBolt : SPOT.bolt;
    for (const q of tiles) c.mapAnim(q, gfx, 0);
    c.soundAt(boss.tile, AREA_SOUND.lightning[0], AREA_SOUND.lightning[1], AREA_SOUND.lightning[2]);
    strike(c, tiles, formIndex(), 'lightning');
    log(c, 'lightning');
  }

  // ---- shield bash ----

  /** The seq and shout now; the area is aimed in afterPlayer, at the tile the player ends the tick on (R 31 of 35). */
  function bash(c: EncounterContext): void {
    c.playSeq(bossRef, enraged() ? SEQ.enragedBash : SEQ.bash, BASH_SEQ_DELAY);
    shout(c, SHOUTS.bash);
    s.bashAim = { cast: c.now, sw: { ...boss.tile }, form: formIndex() };
    log(c, 'bash');
  }

  function aimBash(c: EncounterContext): void {
    const aim = s.bashAim;
    if (!aim) return;
    s.bashAim = null;
    const { sw, form } = aim;
    const area = bashArea(sw, c.world.player.tile).map(([x, y]): Tile => ({ x: sw.x + x, y: sw.y + y, plane: sw.plane }));
    for (const q of area) c.mapAnim(q, SPOT.bashShadow, 0);
    const lands = aim.cast + BASH.lands;
    s.strikes.push({ tiles: area, lands, kind: 'bash' });
    s.tasks.push({ tick: lands, fn: (cc) => {
      if (s.form === 'dead') return;
      for (const q of area) cc.mapAnim(q, SPOT.bashDust, 0, footprintDistance(sw, SIZE.boss, q) <= 1 ? BASH.innerDelay : BASH.outerDelay);
      cc.soundAt({ x: sw.x + 1, y: sw.y + 1, plane: sw.plane }, AREA_SOUND.bash[0], AREA_SOUND.bash[1], AREA_SOUND.bash[2]);
      const me = cc.world.player;
      // W: the area, or standing underneath him.
      if (me.dead || !(area.some((q) => q.x === me.tile.x && q.y === me.tile.y) || covers(sw, me.tile))) return;
      const [lo, hi] = stats.bash[form];
      cc.queueHit({
        source: bossRef, target: PLAYER, style: 'typeless', minHit: lo, maxHit: hi, prayerTick: cc.now, applyTick: cc.now,
        accuracy: 'always', blockedByPrayer: false, capped: true, label: LABEL.bash,
      });
      // The stagger: the next attack at least BASH_STAGGER.ticks away (data.ts).
      const timer = me.attackTimer;
      if (timer < BASH_STAGGER.ticks) cc.delayPlayerAttack(BASH_STAGGER.ticks - timer);
      cc.message(BASH_STAGGER.message);
    } });
  }

  // ---- hounds ----

  /** A hound's south-west tile `gap` tiles (footprint to footprint) from the anchor, on the floor; a near floor tile if none. */
  function houndTile(c: EncounterContext): Tile {
    const anchorPlayer = stats.houndSpawn.anchor === 'player';
    const anchor = anchorPlayer ? c.world.player.tile : boss.tile;
    const size = anchorPlayer ? 1 : SIZE.boss;
    const [g0, g1] = stats.houndSpawn.gap;
    const options: Tile[] = [];
    for (let dx = -(g1 + SIZE.hound); dx <= size - 1 + g1; dx++) {
      for (let dy = -(g1 + SIZE.hound); dy <= size - 1 + g1; dy++) {
        const gx = Math.max(0, dx - (size - 1), -(dx + SIZE.hound - 1));
        const gy = Math.max(0, dy - (size - 1), -(dy + SIZE.hound - 1));
        const gap = Math.max(gx, gy);
        const q = { x: anchor.x + dx, y: anchor.y + dy, plane: anchor.plane };
        if (gap >= g0 && gap <= g1 && free(c, q, SIZE.hound)) options.push(q);
      }
    }
    return options.length > 0 ? pick(c, options) : { ...anchor };
  }

  function summon(c: EncounterContext): void {
    s.summoned = true;
    c.playSeq(bossRef, enraged() ? SEQ.enragedSummon : SEQ.summon);
    shout(c, SHOUTS.summon);
    c.soundAt(centre(boss), AREA_SOUND.summon[0], AREA_SOUND.summon[1], AREA_SOUND.summon[2]);
    const id = enraged() ? stats.ids.greaterHound : stats.ids.hound;
    for (let i = 0; i < HOUNDS_PER_CALL; i++) {
      const h = c.spawnNpc(houndSpawn(id, houndTile(c)));
      h.data.next = c.now + HOUND.firstAttack;
      c.setTarget(h, PLAYER);
      s.hounds.push(h);
    }
    log(c, 'summon');
  }

  function dropHounds(c: EncounterContext): void {
    for (const h of s.hounds) if (!h.dead) c.despawnNpc(h);
    s.hounds = [];
    s.shoutOwed = false;
  }

  // ---- his turn ----

  function turn(c: EncounterContext): void {
    const p = c.world.player;
    s.lastAttack = c.now;
    if (s.shoutOwed) {
      // R: the shout takes the attack tick; the hits after it count again.
      s.shoutOwed = false;
      s.immuneThrough = c.now + IMMUNE_AFTER_SHOUT;
      shout(c, SHOUTS.houndsDead);
      s.nextAttack = c.now + (enraged() ? ATTACK_SPEED.enraged : ATTACK_SPEED.normal);
      log(c, 'shout');
      return;
    }
    if (!s.summoned && boss.hp <= Math.floor(boss.maxHp / 2)) {
      summon(c);
      s.nextAttack = c.now + AFTER_SUMMON;
      return;
    }
    const d = footprintDistance(boss.tile, SIZE.boss, p.tile);
    if (d <= 1 && chance(c, BASH_SHARE)) bash(c);
    else lightning(c);
    s.nextAttack = c.now + (enraged() ? ATTACK_SPEED.enraged : ATTACK_SPEED.normal);
  }

  function step(c: EncounterContext): void {
    const [dx, dy] = stepToward(boss.tile, c.world.player.tile);
    if (dx === 0 && dy === 0) return;
    const area = { x: boss.tile.x, y: boss.tile.y, plane: boss.tile.plane, size: SIZE.boss };
    const tries: (readonly [number, number])[] = [[dx, dy], [dx, 0], [0, dy]];
    const ok = tries.find(([a, b]) => (a !== 0 || b !== 0) && c.world.collision.canStep(area, a, b));
    if (ok) c.moveNpc(boss, { x: boss.tile.x + ok[0], y: boss.tile.y + ok[1], plane: boss.tile.plane }, 'walk');
  }

  // ---- forms ----

  function startTransition(c: EncounterContext): void {
    s.form = 'trans';
    s.transAt = c.now;
    dropHounds(c);
    c.transformNpc(boss, { npcId: stats.ids.trans, attackable: false });
    log(c, 'transition');
    const sw = { ...boss.tile };
    later(c, TRANSITION.say, (cc) => {
      cc.say(boss, SHOUTS.transform);
      const ring = RING_OFFSETS.map(([x, y]): Tile => ({ x: sw.x + x, y: sw.y + y, plane: sw.plane }));
      for (const q of ring) cc.mapAnim(q, SPOT.enragedBolt, 0);
      cc.soundAt(sw, AREA_SOUND.lightning[0], AREA_SOUND.lightning[1], AREA_SOUND.lightning[2]);
      // UNVERIFIED: the ring rolls the enraged form's lightning (R: 33, 21 and 22 on the struck tile).
      strike(cc, ring, 1, 'ring');
    });
    later(c, TRANSITION.enrage, (cc) => {
      cc.playSeq(bossRef, SEQ.enrage);
      cc.spotAnim(bossRef, SPOT.enragedStaff, 0);
      const h = cc.spawnNpc({
        npcId: stats.ids.helper, name: stats.name, combatLevel: stats.combatLevel, tile: { ...boss.tile }, size: SIZE.boss,
        standSeq: SEQ.enragedStand, walkSeq: SEQ.enragedWalk, orientation: 0, combat: stats.combat, attackable: false, blocksNpcs: false,
      });
      cc.playSeq(refOf(h), SEQ.enrageHelper);
      s.helper = h;
    });
    later(c, TRANSITION.transform, (cc) => {
      if (s.helper) cc.despawnNpc(s.helper);
      s.helper = null;
      // The normal form died (no kill); the game turns the same npc into the enraged form at full hp.
      Object.assign(boss as { dead: boolean }, { dead: false });
      cc.transformNpc(boss, { npcId: stats.ids.enraged, standSeq: SEQ.enragedStand, walkSeq: SEQ.enragedWalk, attackable: true });
      cc.setNpcHp(boss, boss.maxHp);
      // W: changing forms restores drained stats.
      Object.assign(boss as { defence: number }, { defence: boss.spawn.combat.defence });
      s.form = 'enraged';
      s.enragedAt = cc.now;
      s.summoned = false;
      s.nextAttack = cc.now + TRANSITION.firstAttack;
      s.lastAttack = cc.now - STEP_AFTER + 1;
      cc.setTarget(boss, PLAYER);
      log(cc, 'enraged');
    });
  }

  /** W: five minutes enraged without the kill, he turns back at the same hp; hounds already called stay called. */
  function revert(c: EncounterContext): void {
    c.transformNpc(boss, { npcId: stats.ids.normal, standSeq: SEQ.stand, walkSeq: SEQ.walk });
    s.form = 'normal';
    log(c, 'revert');
  }

  function finalDeath(c: EncounterContext): void {
    s.form = 'dead';
    s.deathTick = c.now;
    s.tasks = [];
    s.strikes = [];
    s.bashAim = null;
    dropHounds(c);
    c.playSeq(bossRef, SEQ.death);
    c.say(boss, pick(c, SHOUTS.death));
    log(c, 'death');
  }

  const bossController: NpcController = {
    tick(n, c) {
      if (s.form === 'dead') {
        if (c.now === s.deathTick + DEATH_TICKS) c.despawnNpc(n);
        return;
      }
      if (s.form === 'trans' || n.dead) return;
      if (enraged() && c.now - s.enragedAt >= ENRAGE_REVERT) revert(c);
      if (c.world.player.dead) return;
      if (c.now >= s.nextAttack) turn(c);
      else if (c.now - s.lastAttack >= STEP_AFTER) step(c);
    },
    modifyIncoming(n, h, c) {
      if (s.form === 'trans' || immune(c)) return 0;
      // W: 90% resistance below half hp until the hounds are called.
      if (!s.summoned && n.hp <= Math.floor(n.maxHp / 2)) return Math.floor(h.damage * RESIST);
      return h.damage;
    },
    onDeath(_n, c) {
      if (s.form === 'normal') startTransition(c);
      else if (s.form === 'enraged') finalDeath(c);
    },
  };

  const houndController: NpcController = {
    tick(n, c) {
      if (n.dead) {
        const d = n.data.deathTick as number | undefined;
        if (d !== undefined && c.now === d + HOUND.despawn) {
          c.despawnNpc(n);
          s.hounds = s.hounds.filter((h) => h !== n);
        }
        return;
      }
      const p = c.world.player;
      if (p.dead) return;
      const me = { x: n.tile.x, y: n.tile.y, plane: n.tile.plane, size: SIZE.hound };
      if (!c.world.inMeleeRange(me, { ...p.tile, size: 1 })) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < (n.data.next as number)) return;
      const hs = HOUNDS[n.spawn.npcId]!;
      c.playSeq(refOf(n), SEQ.houndAttack);
      // W: crush; Protect from Melee is the counter (strategies).
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: hs.maxHit, prayerTick: c.now, applyTick: c.now,
        accuracy: 'roll', blockedByPrayer: true, capped: true, label: n.spawn.npcId === stats.ids.greaterHound ? LABEL.greaterHound : LABEL.hound,
      });
      n.data.next = c.now + hs.combat.attackSpeed;
    },
    onHit(n, _d, _b, c) {
      if (!n.dead) c.playSeq(refOf(n), SEQ.houndBlock);
    },
    onDeath(n, c) {
      n.data.deathTick = c.now;
      c.playSeq(refOf(n), SEQ.houndDeath);
      if (!houndsUp() && s.hounds.includes(n)) s.shoutOwed = true;
    },
  };

  return {
    state: s,
    onTickStart(c) {
      for (const t of s.tasks.filter((x) => x.tick <= c.now)) t.fn(c);
      s.tasks = s.tasks.filter((x) => x.tick > c.now);
      s.strikes = s.strikes.filter((x) => x.lands > c.now);
    },
    afterPlayer: (c) => aimBash(c),
    controller: (n) => (n.index === boss.index ? bossController : HOUNDS[n.spawn.npcId] ? houndController : undefined),
    status: (c) => (c.world.player.dead ? 'lost' : s.form === 'dead' && c.now >= s.deathTick + DEATH_TICKS ? 'won' : 'running'),
    practice(id, c) {
      if (s.form === 'dead') return;
      if (id === 'start') c.placePlayer(room.playerStart);
      else if (id === 'hounds' && (s.form === 'normal' || s.form === 'enraged') && !s.summoned) {
        c.setNpcHp(boss, Math.floor(boss.maxHp / 2));
        s.nextAttack = Math.min(s.nextAttack, c.now + 1);
      } else if (id === 'enraged' && s.form === 'normal') c.damageNpc(boss, boss.hp, PLAYER);
      else if (id === 'lightning' && s.form !== 'trans') {
        s.lastAttack = c.now;
        lightning(c);
        s.nextAttack = c.now + (enraged() ? ATTACK_SPEED.enraged : ATTACK_SPEED.normal);
      } else if (id === 'bash' && s.form !== 'trans') {
        s.lastAttack = c.now;
        bash(c);
        s.nextAttack = c.now + (enraged() ? ATTACK_SPEED.enraged : ATTACK_SPEED.normal);
      }
    },
  };
}
