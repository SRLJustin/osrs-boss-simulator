// Cerberus in the north room of her lair (docs/bosses/cerberus.md): she rises, opens with the triple attack, then
// counts her turns for the triple, the summoned souls and the lava pools.

import { protectionFor, type ActorRef, type EncounterContext, type EncounterInstance, type EncounterOptions, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  AREA_SOUND, BOSS_SIZE, BOSS_TILE, DEATH_SEQ_DELAY, DESPAWN_AFTER_DEATH, ELYSIAN, FIREWALL_LOC, FIREWALL_ROTATION, FIREWALL_SHAPE,
  FIREWALL_TILES, FLAME, HIT_HEIGHT, LAVA_BELOW, LAVA_EVERY, MAX_HIT, PLAYER_START, POOL_LAND_DAMAGE, POOL_LIFE, POOL_MAX, POOL_MIN,
  POOL_OUT, POOL_REPLAYS, POOL_SPREAD, POOL_TICK, RISE_TO_FIRST_TURN, RISE_TO_STAND, SAY, SEQ, SHOT, SOUL_DAMAGE, SOUL_DAMAGE_ELYSIAN, SOUL_DRAIN,
  SOUL_DX, SOUL_FIRST, SOUL_FLIGHT, SOUL_GAP, SOUL_HIT_HEIGHT, SOUL_LEAVE, SOUL_RISE_DY, SOUL_SEQ, SOUL_SOUND_DELAY, SOUL_STOP_DY,
  SOULS_BELOW, SOULS_EVERY, SOUND, SPECIAL_NEXT, SPECIAL_SKIP, SPECTRAL, SPOT, STANDING_FORM, TRIPLE, TRIPLE_EVERY, UNDER_STEPS,
  WAKE_DELAY, chebyshev, flameEnd, flightTicks, fromFootprint, heads, inRoom, magicEnd, rangedEnd, shotSource, sittingSpawn, soulSpawn,
  type SoulStyle,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Option ids (index.ts lists them). */
export const WARD_OPTION = 'ward';

/** What she does on a turn. */
export type Turn = 'magic' | 'ranged' | 'melee' | 'triple' | 'souls' | 'lava';

export interface LogEntry { readonly tick: number; readonly what: string }

export interface Soul {
  readonly npc: NpcState;
  readonly style: SoulStyle;
  readonly attackTick: number;
  attacked: boolean;
  gone: boolean;
}

export interface Pool { readonly tile: Tile; readonly land: number }

export interface CerberusState {
  phase: 'sitting' | 'rising' | 'fighting' | 'dead';
  /** The live form: sitting until she stands, then the attackable one. */
  boss: NpcState;
  /** Turns taken (the triple counts as one); her next turn's tick. */
  turn: number;
  nextTurn: number;
  /** A turn forced by the practice menu, taken on her next turn. */
  forced: Turn | null;
  souls: Soul[];
  pools: Pool[];
  deathTick: number;
  log: LogEntry[];
}

export interface CerberusInstance extends EncounterInstance { readonly state: CerberusState }

export function readOptions(o: EncounterOptions): { readonly ward: boolean } {
  return { ward: o[WARD_OPTION] === true };
}

const underBoss = (boss: Tile, p: Tile): boolean => p.x >= boss.x && p.x < boss.x + BOSS_SIZE && p.y >= boss.y && p.y < boss.y + BOSS_SIZE;
const centre = (boss: Tile): Tile => T(boss.x + (BOSS_SIZE >> 1), boss.y + (BOSS_SIZE >> 1));

export function createFight(ctx: EncounterContext): CerberusInstance {
  const opts = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const s: CerberusState = {
    phase: 'sitting', boss: ctx.spawnNpc(sittingSpawn()), turn: 0, nextTurn: Infinity, forced: null, souls: [], pools: [], deathTick: -1, log: [],
  };
  const wakeTick = ctx.now + WAKE_DELAY;
  /** Tick of her last attack seq, so a block seq does not cut it. */
  let attackSeqTick = -1;
  /** The player's tile as seen at the start of this tick and of the last one: her heads face the older (data.ts heads). */
  let seen = ctx.world.player.tile;
  let faced = seen;

  // ---- per-tick jobs (run at the start of their tick) ----
  const jobs: { at: number; fn: (c: EncounterContext) => void }[] = [];
  const at = (c: EncounterContext, tick: number, fn: (c: EncounterContext) => void): void => {
    if (tick <= c.now) fn(c);
    else jobs.push({ at: tick, fn });
  };
  const alive = (): boolean => s.phase === 'fighting';
  const log = (c: EncounterContext, what: string): void => void s.log.push({ tick: c.now, what });

  // ---- her attacks ----

  function shot(c: EncounterContext, n: NpcState, magic: boolean): void {
    const p = c.world.player.tile;
    const src = shotSource(n.tile, faced, magic);
    const end = magic ? magicEnd(chebyshev(src, p)) : rangedEnd(chebyshev(src, p));
    if (!magic) {
      c.playSeq(refOf(n), SEQ.ranged);
      attackSeqTick = c.now;
    }
    c.projectile({
      spotAnimId: magic ? SPOT.magicShot : SPOT.rangedShot, source: refOf(n), sourceTile: src, target: PLAYER,
      startCycle: magic ? 60 : 30, endCycle: end, ...SHOT,
    });
    // One spotanim slot on the player: a magic soul's impact sent the same tick replaces hers (R 6 of 6).
    const soulImpact = s.souls.some((x) => x.style === 'magic' && x.attackTick === c.now);
    if (!soulImpact) c.spotAnim(PLAYER, magic ? SPOT.magicHit : SPOT.rangedHit, magic ? HIT_HEIGHT.magic : HIT_HEIGHT.ranged, end);
    if (magic) {
      c.sound(SOUND.magicLaunch);
      c.sound(SOUND.magicImpact, end);
    }
    // The prayer counts as the shot leaves (R), the splat lands with it.
    c.queueHit({
      source: refOf(n), target: PLAYER, style: magic ? 'magic' : 'ranged', maxHit: MAX_HIT, prayerTick: c.now, applyTick: c.now + flightTicks(end),
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: magic ? 'Cerberus magic' : 'Cerberus ranged',
    });
    log(c, magic ? 'magic' : 'ranged');
  }

  function bite(c: EncounterContext, n: NpcState): void {
    c.playSeq(refOf(n), SEQ.bite);
    attackSeqTick = c.now;
    c.queueHit({
      source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'stab', maxHit: MAX_HIT, prayerTick: c.now, applyTick: c.now,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Cerberus melee',
    });
    log(c, 'melee');
  }

  function triple(c: EncounterContext): void {
    log(c, 'triple');
    const t0 = c.now;
    // The bite of the triple reaches the player at any distance (W).
    at(c, t0 + TRIPLE.magic, (cc) => alive() && shot(cc, s.boss, true));
    at(c, t0 + TRIPLE.ranged, (cc) => alive() && shot(cc, s.boss, false));
    at(c, t0 + TRIPLE.melee, (cc) => alive() && bite(cc, s.boss));
  }

  function howl(c: EncounterContext, n: NpcState): void {
    c.playSeq(refOf(n), SEQ.howl);
    attackSeqTick = c.now;
    c.say(n, SAY.howl);
    c.soundAt(centre(n.tile), AREA_SOUND.howl[0], AREA_SOUND.howl[1]);
    const order: SoulStyle[] = ['melee', 'magic', 'ranged'];
    for (let i = order.length - 1; i > 0; i--) {
      const j = c.world.rng.int(i);
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    order.forEach((style, i) => {
      const npc = c.spawnNpc(soulSpawn(style, T(BOSS_TILE.x + SOUL_DX[i]!, BOSS_TILE.y + SOUL_RISE_DY)));
      c.faceAngle(npc, 0, true);
      s.souls.push({ npc, style, attackTick: c.now + SOUL_FIRST + SOUL_GAP * i, attacked: false, gone: false });
    });
    log(c, 'souls');
  }

  function spray(c: EncounterContext, n: NpcState): void {
    c.playSeq(refOf(n), SEQ.lava);
    attackSeqTick = c.now;
    c.say(n, SAY.lava);
    c.soundAt(centre(n.tile), AREA_SOUND.lava[0], AREA_SOUND.lava[1]);
    const p = c.world.player.tile;
    const targets: Tile[] = [p];
    for (let tries = 0; targets.length < 3 && tries < 200; tries++) {
      const tile = T(p.x - POOL_SPREAD + c.world.rng.int(2 * POOL_SPREAD), p.y - POOL_SPREAD + c.world.rng.int(2 * POOL_SPREAD));
      if (chebyshev(tile, p) >= POOL_MIN && inRoom(tile) && !targets.some((o) => o.x === tile.x && o.y === tile.y)) targets.push(tile);
    }
    // The player's flame from the ranged head, the random ones from the middle and magic heads.
    const from = heads(n.tile, faced);
    targets.forEach((tile, i) => {
      const src = from[i]!;
      const end = flameEnd(fromFootprint(n.tile, tile));
      c.projectileToTile({
        spotAnimId: SPOT.flame, source: refOf(n), sourceTile: src, targetTile: tile, startCycle: FLAME.start, endCycle: end,
        startHeight: FLAME.startHeight, endHeight: FLAME.endHeight, slope: FLAME.slope, progress: FLAME.progress,
      });
      c.mapAnim(tile, SPOT.pool, 0, end);
      const land = c.now + flightTicks(end);
      s.pools.push({ tile, land });
      const on = (cc: EncounterContext) => {
        const q = cc.world.player.tile;
        return q.x === tile.x && q.y === tile.y;
      };
      // Landing on the player's tile hits 10; standing in it after that 15 every 2 ticks (W).
      at(c, land, (cc) => cc.queueHitIf({
        source: refOf(n), target: PLAYER, style: 'typeless', minHit: POOL_LAND_DAMAGE, maxHit: POOL_LAND_DAMAGE, prayerTick: cc.now, applyTick: cc.now,
        accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Lava pool',
      }, () => !alive() || !on(cc)));
      for (let k = land + POOL_TICK; k <= land + POOL_LIFE; k += POOL_TICK) {
        at(c, k, (cc) => cc.queueHitIf({
          source: refOf(n), target: PLAYER, style: 'typeless', minHit: POOL_MAX, maxHit: POOL_MAX, prayerTick: cc.now, applyTick: cc.now,
          accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Lava pool',
        }, () => !alive() || !on(cc)));
      }
      for (const k of POOL_REPLAYS) at(c, land + k, (cc) => alive() && cc.mapAnim(tile, SPOT.pool, 0));
      at(c, land + POOL_OUT, (cc) => alive() && cc.mapAnim(tile, SPOT.flame, 0));
    });
    log(c, 'lava');
  }

  /** Her turn: the triple every 10th from the first, souls every 7th under 400, lava every 5th under 200, else a plain attack. */
  function pickTurn(c: EncounterContext, n: NpcState): Turn {
    s.turn++;
    const forced = s.forced;
    s.forced = null;
    if (forced) return forced;
    if (s.turn % TRIPLE_EVERY === 1) return 'triple';
    if (s.turn % SOULS_EVERY === 0 && n.hp < SOULS_BELOW && c.world.rng.next() >= SPECIAL_SKIP) return 'souls';
    if (s.turn % LAVA_EVERY === 0 && n.hp < LAVA_BELOW && c.world.rng.next() >= SPECIAL_SKIP) return 'lava';
    const melee = c.world.inMeleeRange({ ...n.tile, size: BOSS_SIZE }, { ...c.world.player.tile, size: 1 });
    // Even odds between the styles she can use (R at range 42 magic / 34 ranged; beside her 4 / 2 / 6 bites).
    const r = c.world.rng.int(melee ? 2 : 1);
    return r === 0 ? 'magic' : r === 1 ? 'ranged' : 'melee';
  }

  const bossController: NpcController = {
    tick(n, c) {
      if (s.phase !== 'fighting' || n.dead) return;
      const p = c.world.player;
      if (p.dead) return;
      // A player under her: she steps aside and the turn waits (R; the side is UNVERIFIED, data.ts UNDER_STEPS).
      if (underBoss(n.tile, p.tile)) {
        const [dx, dy] = UNDER_STEPS[c.world.rng.int(UNDER_STEPS.length - 1)]!;
        c.stepToward(n, T(n.tile.x + dx * BOSS_SIZE, n.tile.y + dy * BOSS_SIZE));
        return;
      }
      if (c.now < s.nextTurn) return;
      const turn = pickTurn(c, n);
      if (turn === 'triple') {
        triple(c);
        s.nextTurn = c.now + TRIPLE.next;
        return;
      }
      if (turn === 'souls' || turn === 'lava') {
        if (turn === 'souls') howl(c, n);
        else spray(c, n);
        s.nextTurn = c.now + SPECIAL_NEXT;
        return;
      }
      if (turn === 'melee') bite(c, n);
      else shot(c, n, turn === 'magic');
      s.nextTurn = c.now + n.spawn.combat.attackSpeed;
    },
    onHit(n, _damage, _before, c) {
      if (n.hp > 0 && attackSeqTick !== c.now) c.playSeq(refOf(n), SEQ.defend);
    },
    onDeath(n, c) {
      s.phase = 'dead';
      s.deathTick = c.now;
      log(c, 'death');
      at(c, c.now + DEATH_SEQ_DELAY, (cc) => cc.playSeq(refOf(n), SEQ.death));
      at(c, c.now + DESPAWN_AFTER_DEATH, (cc) => {
        cc.despawnNpc(n);
        for (const tile of FIREWALL_TILES) cc.removeLoc(tile, FIREWALL_SHAPE);
      });
    },
  };

  function soulController(soul: Soul): NpcController {
    const rise = BOSS_TILE.y + SOUL_RISE_DY;
    const stop = BOSS_TILE.y + SOUL_STOP_DY;
    const gone = (n: NpcState, c: EncounterContext): void => {
      soul.gone = true;
      controllers.delete(n.index);
      c.despawnNpc(n);
    };
    return {
      tick(n, c) {
        if (!soul.attacked && n.tile.y > stop && c.now > n.spawnTick) c.moveNpc(n, T(n.tile.x, n.tile.y - 1), 'walk');
        if (!soul.attacked && c.now === soul.attackTick) {
          soul.attacked = true;
          // Killed while they are out: they go as they would attack (W).
          if (!alive()) return gone(n, c);
          soulAttack(c, n, soul.style);
          return;
        }
        if (soul.attacked && c.now >= soul.attackTick + SOUL_LEAVE) {
          if (n.tile.y >= rise) gone(n, c);
          else c.moveNpc(n, T(n.tile.x, n.tile.y + 1), 'walk');
        }
      },
    };
  }

  function soulAttack(c: EncounterContext, n: NpcState, style: SoulStyle): void {
    const p = c.world.player.tile;
    const d = chebyshev(n.tile, p);
    const f = style === 'melee' ? SOUL_FLIGHT.melee : SOUL_FLIGHT.missile;
    const end = f.base + f.perTile * d;
    c.face(n, PLAYER);
    if (style === 'magic') c.playSeq(refOf(n), SOUL_SEQ.magic);
    if (style === 'ranged') c.playSeq(refOf(n), SOUL_SEQ.ranged);
    c.projectile({
      spotAnimId: style === 'melee' ? SPOT.soulMelee : style === 'magic' ? SPOT.soulMagic : SPOT.soulRanged, source: refOf(n), sourceTile: n.tile,
      target: PLAYER, startCycle: f.start, endCycle: end, startHeight: f.startHeight, endHeight: f.endHeight, slope: f.slope, progress: f.progress,
    });
    if (style === 'magic') c.spotAnim(PLAYER, SPOT.soulMagicHit, SOUL_HIT_HEIGHT, end);
    if (style === 'melee') c.sound(SOUND.soulMelee);
    else c.sound(style === 'magic' ? SOUND.soulMagic : SOUND.soulRanged, SOUL_SOUND_DELAY);
    const w = c.world;
    const spectral = w.player.equipment.shield?.id === SPECTRAL;
    const drain = spectral && opts.ward ? SOUL_DRAIN.both : spectral ? SOUL_DRAIN.spectral : opts.ward ? SOUL_DRAIN.ward : SOUL_DRAIN.base;
    const damage = w.player.equipment.shield?.id === ELYSIAN ? SOUL_DAMAGE_ELYSIAN : SOUL_DAMAGE;
    const prayer = protectionFor(style)!;
    // Prayed as it attacks: the prayer drain instead of the hit, even down to 0 points (W; R drain on the attack tick).
    c.queueHitIf({
      source: refOf(n), target: PLAYER, style, minHit: damage, maxHit: damage, prayerTick: c.now, applyTick: c.now + Math.max(1, flightTicks(end)),
      accuracy: 'always', blockedByPrayer: false, capped: false, label: `Summoned soul ${style}`,
    }, () => {
      if (!w.player.prayers.has(prayer)) return false;
      c.drainPrayer(drain);
      s.log.push({ tick: w.tick, what: `drain ${style}` });
      return true;
    });
    log(c, `soul ${style}`);
  }

  const controllers = new Map<number, NpcController>();

  return {
    state: s,
    onTickStart(c) {
      faced = seen;
      seen = c.world.player.tile;
      if (s.phase === 'sitting' && c.now === wakeTick) {
        s.phase = 'rising';
        c.playSeq(refOf(s.boss), SEQ.rise);
        log(c, 'rise');
        at(c, wakeTick + RISE_TO_STAND, (cc) => {
          // R: the sitting npc transforms (5863 -> 5862, same index), its rise seq cleared.
          const boss = s.boss;
          cc.transformNpc(boss, STANDING_FORM);
          controllers.set(boss.index, bossController);
          cc.setTarget(boss, PLAYER);
          cc.face(boss, PLAYER);
          for (const tile of FIREWALL_TILES) cc.addLoc({ id: FIREWALL_LOC, tile, shape: FIREWALL_SHAPE, rotation: FIREWALL_ROTATION });
          s.phase = 'fighting';
          s.nextTurn = wakeTick + RISE_TO_FIRST_TURN;
          log(cc, 'stand');
        });
      }
      const due = jobs.filter((j) => j.at <= c.now);
      if (due.length === 0) return;
      for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i]!.at <= c.now) jobs.splice(i, 1);
      for (const j of due) j.fn(c);
    },
    controller(n) {
      const known = controllers.get(n.index);
      if (known) return known;
      const soul = s.souls.find((x) => !x.gone && x.npc.index === n.index);
      if (!soul) return undefined;
      const sc = soulController(soul);
      controllers.set(n.index, sc);
      return sc;
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + DESPAWN_AFTER_DEATH ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      if (id === 'souls' || id === 'lava' || id === 'triple') s.forced = id;
      if (id === 'low' && s.phase === 'fighting') c.setNpcHp(s.boss, LAVA_BELOW - 1);
    },
  };
}
