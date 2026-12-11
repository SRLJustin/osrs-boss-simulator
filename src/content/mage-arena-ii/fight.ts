// The Mage Arena II followers (docs/bosses/mage-arena-ii.md): one of Justiciar Zachariah, Derwen or Porazdir rises
// and casts its god spell every 6 ticks, melees beside you, and now and then freezes you with Ice Barrage or uses its
// own special (Porazdir's energy ball, Derwen's healing balls, Zachariah's shock wave).

import { Collision, type ActorRef, type EncounterContext, type EncounterInstance, type EncounterOptions, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  AGGRESSIVE, ATTACK_SPEED, BALL, BALL_FLIGHT, BARRAGE, BIND_TICKS, BOSS, BOUND_MELEE_SPEED, DESPAWN, DRAIN_SKILL, GOD_SPELL, IMPACT_DELAY, MAGIC_LAND,
  MAX_HIT, MELEE_CHANCE, MELEE_LAND, MESSAGE, NPC, PASSIVE_FIRST_ATTACK, RANGE, SEQ, RISE_SOUND_RANGE, RISE_TICKS, SIZE, SOUND, SPECIAL_CHANCE, SPOT,
  SPOT_HEIGHT, WAVE_FLIGHT, ballEnd, ballSpawn, drainAmount, landTicks, porazdirBallDamage, prayedMax, risingSpawn, type BossKey,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const centre = (n: NpcState): Tile => ({ x: n.tile.x + 1, y: n.tile.y + 1, plane: n.tile.plane });
const chebyshev = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y && a.plane === b.plane;
const under = (n: NpcState, q: Tile): boolean => q.x >= n.tile.x && q.x < n.tile.x + SIZE && q.y >= n.tile.y && q.y < n.tile.y + SIZE;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Option ids (index.ts lists them; BOSS_OPTION is the variant chooser's). */
export const BOSS_OPTION = 'follower';
export const GOD_SPELL_OPTION = 'godSpellOnly';
export const BARRAGE_OPTION = 'iceBarrage';
export const SPECIAL_OPTION = 'bossSpecial';

/** Chooser values -> boss. */
export const VARIANT: { readonly [K in BossKey]: string } = { justiciar: 'Justiciar Zachariah', derwen: 'Derwen', porazdir: 'Porazdir' };

export interface MageArenaOptions { readonly boss: BossKey; readonly godSpellOnly: boolean; readonly barrage: boolean; readonly special: boolean }
export function readOptions(o: EncounterOptions): MageArenaOptions {
  const v = o[BOSS_OPTION];
  const boss: BossKey = v === VARIANT.derwen ? 'derwen' : v === VARIANT.porazdir ? 'porazdir' : 'justiciar';
  return { boss, godSpellOnly: o[GOD_SPELL_OPTION] === true, barrage: o[BARRAGE_OPTION] !== false, special: o[SPECIAL_OPTION] !== false };
}

export type Attack = 'magic' | 'melee' | 'barrage' | 'special';

export const LABEL = {
  magic: (k: BossKey) => `${BOSS[k].name} magic`,
  melee: (k: BossKey) => `${BOSS[k].name} melee`,
  barrage: (k: BossKey) => `${BOSS[k].name} Ice Barrage`,
  pBall: 'Porazdir energy ball',
} as const;

/** Something in the air that acts when it lands. */
type Pending =
  | { readonly kind: 'barrage'; readonly lands: number; readonly tile: Tile }
  | { readonly kind: 'pBall'; readonly lands: number }
  | { readonly kind: 'dBall'; readonly lands: number; readonly tile: Tile }
  | { readonly kind: 'wave'; readonly lands: number; readonly tile: Tile }
  | { readonly kind: 'heal'; readonly lands: number; readonly ball: NpcState };

export interface Ball { readonly npc: NpcState; nextHeal: number; deathTick: number }

export interface MageArenaState {
  readonly key: BossKey;
  boss: NpcState | null;
  /** Tick the rising form turns into the fight form. */
  riseEnd: number;
  risen: boolean;
  nextAttack: number;
  /** Attacked by the player, or aggressive (Derwen): attacks on its clock from then on. */
  engaged: boolean;
  /** The player is bound by the shock wave through this tick. */
  boundUntil: number;
  /** Practice: the next attack. */
  force: Attack | null;
  pending: Pending[];
  balls: Ball[];
  /** The spell of the player's last attack (undefined = a weapon attack). */
  lastSpell: number | undefined;
  deathTick: number;
  /** Every attack in order, for tests: [tick, kind]. */
  log: [number, Attack][];
  /** Every heal landed on the boss: [tick, amount]. */
  heals: [number, number][];
}

export interface MageArenaInstance extends EncounterInstance {
  readonly state: MageArenaState;
  /** The boss npc (null once gone). */
  readonly boss: NpcState | null;
  /** Tick of its next attack. */
  readonly nextAttack: number;
  /** Derwen's live energy balls. */
  readonly balls: readonly NpcState[];
  /** Ice Barrage, shock wave and ball tiles in the air with their landing ticks. */
  readonly incoming: readonly { readonly kind: Pending['kind']; readonly lands: number; readonly tile?: Tile }[];
}

export function createFight(ctx: EncounterContext): MageArenaInstance {
  const o = readOptions(ctx.options);
  const k = o.boss;
  const def = BOSS[k];
  const max = MAX_HIT[k];
  ctx.placePlayer(def.playerTile);
  const boss = ctx.spawnNpc(risingSpawn(k));
  const bossRef = refOf(boss);
  ctx.setTarget(boss, PLAYER);
  ctx.playSeq(bossRef, def.rise);
  ctx.soundAt(centre(boss), SOUND.rise, RISE_SOUND_RANGE);
  const s: MageArenaState = {
    key: k, boss, riseEnd: ctx.now + RISE_TICKS[k], risen: false,
    nextAttack: ctx.now + (AGGRESSIVE[k] ? RISE_TICKS[k] : PASSIVE_FIRST_ATTACK), engaged: AGGRESSIVE[k], boundUntil: -1, force: null,
    pending: [], balls: [], lastSpell: undefined, deathTick: -1, log: [], heals: [],
  };

  function engage(c: EncounterContext): void {
    if (s.engaged) return;
    s.engaged = true;
    s.nextAttack = Math.min(s.nextAttack, Math.max(s.riseEnd, c.now + 1));
  }

  const free = (c: EncounterContext, q: Tile): boolean => (c.world.collision.flags(q.x, q.y, q.plane) & Collision.BlockMovementFull) === 0;
  const alive = (): boolean => !!s.boss && !s.boss.dead;

  /** The god spell: no projectile [R], the impact or the splash on the player with the cast, the hit a tick later. */
  function magic(c: EncounterContext, n: NpcState): void {
    c.playSeq(refOf(n), def.magic);
    c.queueHitIf({
      source: refOf(n), target: PLAYER, style: 'magic', maxHit: max.magic, prayed: { minHit: 0, maxHit: prayedMax(max.magic) },
      prayerTick: c.now, applyTick: c.now + MAGIC_LAND, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.magic(k),
      onRoll: (r) => {
        if (r.accuracy === 'hit') {
          c.spotAnim(PLAYER, def.impact.id, def.impact.height, IMPACT_DELAY);
          c.sound(def.hitSound, IMPACT_DELAY);
          if (k === 'porazdir' || k === 'derwen') {
            c.message(k === 'porazdir' ? MESSAGE.pDrain : MESSAGE.dDrain);
            const skill = DRAIN_SKILL[k];
            const cur = c.world.player.skills[skill].current;
            c.setPlayerSkill(skill, Math.max(0, cur - drainAmount(cur)));
          }
        } else {
          c.spotAnim(PLAYER, SPOT.splash, SPOT_HEIGHT.splash, IMPACT_DELAY);
          c.sound(def.splashSound, IMPACT_DELAY);
        }
      },
    }, () => !alive());
  }

  function melee(c: EncounterContext, n: NpcState): void {
    c.playSeq(refOf(n), def.melee);
    c.queueHitIf({
      source: refOf(n), target: PLAYER, style: 'melee', meleeType: def.meleeType, maxHit: max.melee, prayed: { minHit: 0, maxHit: prayedMax(max.melee) },
      prayerTick: c.now + MELEE_LAND, applyTick: c.now + MELEE_LAND, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.melee(k),
    }, () => !alive());
  }

  /** Ice Barrage: falls on the tile the player stood on at the cast (dodged by stepping off it [W]). */
  function barrage(c: EncounterContext, n: NpcState): void {
    const tile = { ...c.world.player.tile };
    c.playSeq(refOf(n), def.magic);
    c.soundAt(n.tile, SOUND.barrageCast, RISE_SOUND_RANGE);
    c.projectileToTile({
      spotAnimId: SPOT.barrage, source: { kind: 'npc', index: -1 }, sourceTile: tile, targetTile: tile, startCycle: BARRAGE.startCycle,
      endCycle: BARRAGE.endCycle, startHeight: BARRAGE.startHeight, endHeight: BARRAGE.endHeight, slope: 0, progress: 0,
    });
    s.pending.push({ kind: 'barrage', lands: c.now + BARRAGE.landTicks, tile });
  }

  /** A free tile up to BALL.radius from the player, off Derwen and the player (UNVERIFIED rule). */
  function ballTile(c: EncounterContext, n: NpcState): Tile {
    const p = c.world.player.tile;
    for (let i = 0; i < 40; i++) {
      const q = { x: p.x + c.world.rng.int(BALL.radius * 2) - BALL.radius, y: p.y + c.world.rng.int(BALL.radius * 2) - BALL.radius, plane: p.plane };
      if (same(q, p) || under(n, q) || !free(c, q) || s.balls.some((b) => same(b.npc.tile, q))) continue;
      return q;
    }
    return { x: p.x, y: p.y + 1, plane: p.plane };
  }

  function special(c: EncounterContext, n: NpcState): void {
    const p = c.world.player.tile;
    if (k === 'porazdir') {
      c.playSeq(refOf(n), def.magic);
      c.message(MESSAGE.pBall);
      const end = ballEnd(chebyshev(centre(n), p));
      c.projectile({
        spotAnimId: SPOT.pBall, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: BALL_FLIGHT.start, endCycle: end,
        startHeight: BALL_FLIGHT.startHeight, endHeight: BALL_FLIGHT.endHeight, slope: BALL_FLIGHT.slope, progress: BALL_FLIGHT.progress,
      });
      s.pending.push({ kind: 'pBall', lands: c.now + landTicks(end) });
    } else if (k === 'derwen') {
      c.playSeq(refOf(n), def.magic);
      const tile = ballTile(c, n);
      const end = ballEnd(chebyshev(centre(n), tile));
      c.projectileToTile({
        spotAnimId: SPOT.dBall, source: refOf(n), sourceTile: n.tile, targetTile: tile, startCycle: BALL_FLIGHT.start, endCycle: end,
        startHeight: BALL_FLIGHT.startHeight, endHeight: BALL_FLIGHT.endHeight, slope: BALL_FLIGHT.slope, progress: BALL_FLIGHT.progress,
      });
      s.pending.push({ kind: 'dBall', lands: c.now + landTicks(end), tile });
    } else {
      const tile = { ...p };
      c.playSeq(refOf(n), SEQ.zWave);
      const end = WAVE_FLIGHT.base + WAVE_FLIGHT.perTile * chebyshev(centre(n), tile);
      c.projectileToTile({
        spotAnimId: SPOT.zWave, source: refOf(n), sourceTile: n.tile, targetTile: tile, startCycle: WAVE_FLIGHT.start, endCycle: end,
        startHeight: WAVE_FLIGHT.startHeight, endHeight: WAVE_FLIGHT.endHeight, slope: WAVE_FLIGHT.slope, progress: WAVE_FLIGHT.progress,
      });
      s.pending.push({ kind: 'wave', lands: c.now + landTicks(end), tile });
    }
  }

  /** The side tile beside his footprint nearest the player (the shock wave's drag). */
  function sideTile(n: NpcState, p: Tile): Tile {
    const cx = clamp(p.x, n.tile.x, n.tile.x + SIZE - 1), cy = clamp(p.y, n.tile.y, n.tile.y + SIZE - 1);
    if (p.y < n.tile.y) return { x: cx, y: n.tile.y - 1, plane: p.plane };
    if (p.y >= n.tile.y + SIZE) return { x: cx, y: n.tile.y + SIZE, plane: p.plane };
    return { x: p.x < n.tile.x ? n.tile.x - 1 : n.tile.x + SIZE, y: cy, plane: p.plane };
  }

  function land(c: EncounterContext, q: Pending): void {
    const n = s.boss;
    const p = c.world.player;
    if (q.kind === 'heal') {
      if (alive() && !q.ball.dead) {
        const before = n!.hp;
        c.heal(n!, BALL.heal, true);
        s.heals.push([c.now, n!.hp - before]);
      }
      return;
    }
    if (q.kind === 'dBall') {
      if (!alive()) return;
      const ball = c.spawnNpc(ballSpawn(q.tile));
      s.balls.push({ npc: ball, nextHeal: c.now + BALL.every, deathTick: -1 });
      return;
    }
    if (!alive() || p.dead) return;
    if (q.kind === 'pBall') {
      const d = c.world.distance({ ...n!.tile, size: SIZE }, { ...p.tile, size: 1 });
      const dmg = porazdirBallDamage(d, c.world.rng.int(5));
      c.queueHit({
        source: bossRef, target: PLAYER, style: 'magic', minHit: dmg, maxHit: dmg, prayerTick: c.now, applyTick: c.now, accuracy: 'always',
        blockedByPrayer: false, capped: true, label: LABEL.pBall,
      });
      return;
    }
    if (!same(p.tile, q.tile)) return;
    if (q.kind === 'barrage') {
      c.soundAt(q.tile, SOUND.barrageHit, RISE_SOUND_RANGE);
      c.queueHitIf({
        source: bossRef, target: PLAYER, style: 'magic', maxHit: BARRAGE.maxHit, prayed: { minHit: 0, maxHit: prayedMax(BARRAGE.maxHit) },
        prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: LABEL.barrage(k),
        onRoll: (r) => {
          if (r.accuracy === 'hit') {
            c.spotAnim(PLAYER, SPOT.barrageHit, 0);
            c.holdPlayer(c.now + BARRAGE.freeze - 1, false);
          } else c.spotAnim(PLAYER, SPOT.splash, SPOT_HEIGHT.splash);
        },
      }, () => !alive());
      return;
    }
    // The shock wave: dragged beside him and bound; his sword then swings every 3 ticks [W].
    c.placePlayer(sideTile(n!, p.tile));
    s.boundUntil = c.now + BIND_TICKS - 1;
    c.holdPlayer(s.boundUntil, false);
  }

  function pickAttack(c: EncounterContext, inMelee: boolean): Attack {
    if (s.force) {
      const f = s.force;
      s.force = null;
      return f;
    }
    if (k === 'justiciar' && inMelee) return 'melee';
    if (c.world.rng.int(SPECIAL_CHANCE.of - 1) === 0 && (o.barrage || o.special)) {
      const b = !o.special || (o.barrage && c.world.rng.int(1) === 0);
      return b ? 'barrage' : 'special';
    }
    if (inMelee && c.world.rng.int(MELEE_CHANCE - 1) === 0) return 'melee';
    return 'magic';
  }

  const controller: NpcController = {
    tick(n, c) {
      if (n.dead) {
        if (s.boss && c.now >= s.deathTick + DESPAWN[k]) {
          c.mapAnim(centre(n), SPOT.smoke, SPOT_HEIGHT.smoke);
          c.soundAt(centre(n), SOUND.rise, RISE_SOUND_RANGE);
          c.despawnNpc(n);
          s.boss = null;
        }
        return;
      }
      if (!s.risen) {
        if (c.now < s.riseEnd) return;
        s.risen = true;
        c.transformNpc(n, { npcId: def.npc });
      }
      const p = c.world.player;
      if (p.dead) return;
      const me = { ...p.tile, size: 1 };
      const area = { ...n.tile, size: SIZE };
      const inMelee = c.world.inMeleeRange(area, me);
      if (!inMelee && (c.world.distance(area, me) > RANGE || !c.world.collision.hasLineOfSight(area, me))) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < s.nextAttack) return;
      let a = pickAttack(c, inMelee);
      // Zachariah's shock wave only out of melee [W]; melee needs the player beside him.
      if (a === 'special' && k === 'justiciar' && inMelee) a = 'melee';
      if (a === 'melee' && !inMelee) a = 'magic';
      if (a === 'magic') magic(c, n);
      else if (a === 'melee') melee(c, n);
      else if (a === 'barrage') barrage(c, n);
      else special(c, n);
      const bound = k === 'justiciar' && a === 'melee' && c.now <= s.boundUntil;
      s.nextAttack = c.now + (bound ? BOUND_MELEE_SPEED : ATTACK_SPEED);
      s.log.push([c.now, a]);
      s.engaged = true;
    },
    onHit(_n, damage, _before, c) {
      if (damage > 0) c.sound(def.hurt);
    },
    modifyIncoming(_n, hit) {
      if (!o.godSpellOnly) return hit.damage;
      return hit.style === 'magic' && s.lastSpell === GOD_SPELL[k] ? hit.damage : 0;
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      c.playSeq(refOf(n), def.death);
      c.sound(def.deathSound);
      for (const b of s.balls) if (!b.npc.dead) c.despawnNpc(b.npc);
      s.balls = [];
    },
  };

  const ballController: NpcController = {
    tick(n, c) {
      const b = s.balls.find((x) => x.npc.index === n.index);
      if (!b) return;
      if (n.dead) {
        if (c.now >= b.deathTick + BALL.despawn) {
          c.despawnNpc(n);
          s.balls = s.balls.filter((x) => x !== b);
        }
        return;
      }
      if (!alive() || c.now < b.nextHeal) return;
      b.nextHeal = c.now + BALL.every;
      const end = ballEnd(chebyshev(n.tile, centre(s.boss!)));
      c.projectile({
        spotAnimId: SPOT.dHeal, source: refOf(n), sourceTile: n.tile, target: bossRef, startCycle: BALL.healStart, endCycle: end,
        startHeight: BALL.healStartHeight, endHeight: BALL.healEndHeight, slope: BALL.healSlope, progress: 0,
      });
      s.pending.push({ kind: 'heal', lands: c.now + landTicks(end), ball: n });
    },
    onHit(_n, damage, _before, c) {
      if (damage > 0) c.sound(SOUND.ballHurt);
    },
    onDeath(n, c) {
      const b = s.balls.find((x) => x.npc.index === n.index);
      if (b) b.deathTick = c.now;
    },
  };

  return {
    state: s,
    get boss() { return s.boss; },
    get nextAttack() { return s.nextAttack; },
    get balls() { return s.balls.filter((b) => !b.npc.dead).map((b) => b.npc); },
    get incoming() {
      return s.pending.filter((q) => q.kind !== 'heal').map((q) => ({ kind: q.kind, lands: q.lands, ...('tile' in q ? { tile: q.tile } : {}) }));
    },
    onTickStart(c) {
      const due = s.pending.filter((q) => q.lands <= c.now);
      s.pending = s.pending.filter((q) => q.lands > c.now);
      for (const q of due) land(c, q);
    },
    onPacket(p, c) {
      // [R] the passive ones answer the tick after the attack click (Porazdir opnpc t6008, cast t6009).
      if ((p.kind === 'opnpc' || p.kind === 'cast') && p.index === boss.index) engage(c);
      return false;
    },
    onPlayerAttack(target, c, spell) {
      if (target.index !== boss.index) return;
      engage(c);
      s.lastSpell = spell;
      // [R] the defend seq comes with the player's cast, unless he attacks that tick.
      if (s.risen && !target.dead && s.log.at(-1)?.[0] !== c.now) c.playSeq(bossRef, def.defend);
    },
    controller: (n) => (n.index === boss.index ? controller : n.spawn.npcId === NPC.ball ? ballController : undefined),
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + DESPAWN[k] ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(def.playerTile);
      if (id === 'barrage') s.force = 'barrage';
      if (id === 'special') s.force = 'special';
      if (id === 'heal' && !boss.dead) c.setNpcHp(boss, boss.maxHp);
    },
  };
}
