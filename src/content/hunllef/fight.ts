// The running Corrupted Hunllef fight (docs/bosses/hunllef.md): a stationary 5x5 boss attacking every 5 ticks, four
// attacks per style, a protection prayer that follows the player's sixth off-prayer hit, tornadoes, prayer disables,
// stomps and the crimson / orange floor.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, OverheadIcon, Tile } from '../../shared';
import {
  ARENA, ARENA_SIZE, ATTACKS_PER_STYLE, ATTACK_SPEED, BOSS_TILE, DEATH, DISABLE_CHANCE, DISABLE_MESSAGE, FIRST_ATTACK, FIRST_PATTERN_AFTER, FIRST_SPECIAL,
  FIRST_WARN_TICKS, FLIGHT, FLOOR_DAMAGE, FLOOR_SHAPE, FLOOR_SOUND, HIT_TICKS, LAND_SOUND, LOC, MAX_HIT, NPC, PATTERNS, PLANE, PLAYER_START,
  PRAYED_MAX_HIT, PROTECTIONS, SEQ, SIZE, SOUND, SPECIAL_GAP, SPOT, STOMP_LAND, STOMP_MAX, STOMP_MESSAGE, SWITCH_AFTER, TORNADO_CORNER, TORNADO_COUNT,
  TORNADO_DAMAGE, TORNADO_LAND, TORNADO_LIFE, TORNADO_SPAWN_DELAY, WARN_TICKS, armourTier, flightEnd, floorPhase, landTicks, npcSpawn, tornadoSpawn,
  type Protection,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
const centre = (): Tile => T(BOSS_TILE.x + (SIZE >> 1), BOSS_TILE.y + (SIZE >> 1));
const roomCentre = T(ARENA.x0 + (ARENA_SIZE >> 1), ARENA.y0 + (ARENA_SIZE >> 1));

/** Option: his protection prayer at the start ('Random' = seeded pick). */
export const PROTECTION_OPTION = 'hunProtection';
export const PROTECTION_CHOICES = ['Random', 'Melee', 'Ranged', 'Magic'] as const;

export interface HunllefOptions {
  readonly protection: Protection | null;
}

export function readOptions(o: EncounterOptions): HunllefOptions {
  const p = PROTECTIONS.find((x) => x === String(o[PROTECTION_OPTION] ?? '').toLowerCase()) ?? null;
  return { protection: p };
}

export type Phase = 'fight' | 'dying';

export interface Pattern {
  readonly tiles: readonly Tile[];
  readonly start: number;
  /** First orange tick. */
  readonly hitAt: number;
  /** First tick after the orange ones; null until the warning ends (the stage then sets the length). */
  clearAt: number | null;
}
export interface Tornado { readonly npc: NpcState; readonly spawned: number }

/** Everything the tests read. */
export interface HunllefState {
  phase: Phase;
  boss: NpcState;
  protection: Protection;
  /** Off-prayer hits of the player since the last protection change. */
  offHits: number;
  attackStyle: 'ranged' | 'magic';
  /** Counted attacks in this style run, 0..3. */
  inRun: number;
  /** Counted attacks so far. */
  attacks: number;
  nextSpecial: number;
  nextAttack: number;
  nextPattern: number;
  pattern: Pattern | null;
  /** Patterns started. */
  patterns: number;
  tornadoes: Tornado[];
  deathTick: number;
  /** Per tick what he did: for the tests. */
  log: { tick: number; what: string; n?: number }[];
}

export type HunllefInstance = EncounterInstance & { readonly state: HunllefState; readonly opts: HunllefOptions };

const ICON: { readonly [P in Protection]: OverheadIcon } = { melee: 'melee', ranged: 'ranged', magic: 'magic' };

export function createFight(ctx: EncounterContext): HunllefInstance {
  const opts = readOptions(ctx.options);
  const rng = ctx.world.rng;
  const initial: Protection = opts.protection ?? PROTECTIONS[rng.int(PROTECTIONS.length - 1)]!;
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(npcSpawn(initial));
  ctx.setNpcOverhead(boss, ICON[initial]);
  ctx.setTarget(boss, PLAYER);
  ctx.playSeq(refOf(boss), SEQ.stand);

  const s: HunllefState = {
    phase: 'fight', boss, protection: initial, offHits: 0, attackStyle: 'ranged', inRun: 0, attacks: 0,
    nextSpecial: FIRST_SPECIAL, nextAttack: ctx.now + FIRST_ATTACK,
    nextPattern: ctx.now + FIRST_ATTACK + FIRST_PATTERN_AFTER, pattern: null, patterns: 0, tornadoes: [], deathTick: -1, log: [],
  };
  const schedule: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void): void => void schedule.push({ tick, run });
  const alive = (): boolean => s.phase === 'fight' && !s.boss.dead;
  const phaseNow = (): 0 | 1 | 2 => floorPhase(s.boss.hp, s.boss.maxHp);
  const tier = (c: EncounterContext): number => armourTier(Object.fromEntries((['head', 'body', 'legs'] as const).map((k) => [k, c.world.player.equipment[k]?.id])));
  const sounds = (c: EncounterContext, list: readonly (readonly [number, number])[]): void => list.forEach(([id, delay]) => c.sound(id, delay));
  const distance = (c: EncounterContext): number => {
    const p = c.world.player.tile;
    const m = centre();
    return Math.max(Math.abs(p.x - m.x), Math.abs(p.y - m.y));
  };
  const inBoss = (p: Tile): boolean => p.x >= BOSS_TILE.x && p.x < BOSS_TILE.x + SIZE && p.y >= BOSS_TILE.y && p.y < BOSS_TILE.y + SIZE;

  // ---- attacks ----

  const setProtection = (c: EncounterContext, p: Protection): void => {
    s.protection = p;
    s.offHits = 0;
    c.setNpcOverhead(s.boss, ICON[p]);
    s.log.push({ tick: c.now, what: `protect ${p}` });
  };

  const standard = (c: EncounterContext): void => {
    const style = s.attackStyle;
    const disable = style === 'magic' && rng.next() < DISABLE_CHANCE;
    const end = flightEnd(distance(c));
    const land = c.now + landTicks(end);
    const k = tier(c);
    c.playSeq(refOf(s.boss), SEQ.attack);
    c.projectile({
      spotAnimId: disable ? SPOT.disableProj : style === 'magic' ? SPOT.magicProj : SPOT.rangedProj, source: refOf(s.boss), sourceTile: centre(), target: PLAYER,
      startCycle: FLIGHT.start, endCycle: end, startHeight: FLIGHT.startHeight, endHeight: FLIGHT.endHeight, slope: FLIGHT.slope, progress: FLIGHT.progress,
    });
    sounds(c, disable ? SOUND.disable : style === 'magic' ? SOUND.magic : SOUND.ranged);
    if (style === 'magic') c.sound(disable ? LAND_SOUND.disable : LAND_SOUND.magic, end);
    c.queueHit({
      source: refOf(s.boss), target: PLAYER, style, maxHit: MAX_HIT[k]!, prayed: { minHit: 0, maxHit: PRAYED_MAX_HIT[k]! }, prayerTick: land, applyTick: land,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: disable ? 'Corrupted Hunllef prayer disable' : `Corrupted Hunllef ${style}`,
    });
    if (style === 'magic') c.spotAnim(PLAYER, disable ? SPOT.disableImpact : SPOT.magicImpact, FLIGHT.impactHeight, end);
    if (disable) {
      // After the hit above read the prayer: every prayer goes off (a past `until` refuses nothing later).
      c.queueHitIf({
        source: refOf(s.boss), target: PLAYER, style: 'magic', maxHit: 0, prayerTick: land, applyTick: land, accuracy: 'always', blockedByPrayer: false, capped: false,
        label: 'Corrupted Hunllef prayer disable',
      }, () => {
        for (const pr of [...c.world.player.prayers]) c.disablePrayer(pr, land - 1, DISABLE_MESSAGE);
        c.message(DISABLE_MESSAGE);
        return true;
      });
    }
    s.log.push({ tick: c.now, what: disable ? 'disable' : style });
  };

  const spawnTornadoes = (c: EncounterContext): void => {
    if (!alive()) return;
    const n = TORNADO_COUNT[phaseNow()]!;
    // One per quarter of the room, near its corner (data.ts TORNADO_CORNER).
    const quarters = [0, 1, 2, 3];
    for (let i = 0; i < n; i++) {
      const q = quarters.splice(rng.int(quarters.length - 1), 1)[0]!;
      const dx = rng.int(TORNADO_CORNER);
      const dy = rng.int(TORNADO_CORNER);
      const tile = T(q & 1 ? ARENA.x1 - dx : ARENA.x0 + dx, q & 2 ? ARENA.y1 - dy : ARENA.y0 + dy);
      s.tornadoes.push({ npc: c.spawnNpc(tornadoSpawn(tile)), spawned: c.now });
    }
    s.log.push({ tick: c.now, what: 'tornadoes', n });
  };

  const special = (c: EncounterContext): void => {
    c.playSeq(refOf(s.boss), SEQ.special);
    sounds(c, SOUND.special);
    at(c.now + TORNADO_SPAWN_DELAY, spawnTornadoes);
    s.nextSpecial = s.attacks + 1 + SPECIAL_GAP.min + rng.int(SPECIAL_GAP.max - SPECIAL_GAP.min);
    s.log.push({ tick: c.now, what: 'special' });
  };

  const stomp = (c: EncounterContext): void => {
    c.playSeq(refOf(s.boss), SEQ.stomp);
    sounds(c, SOUND.stomp);
    c.message(STOMP_MESSAGE);
    const land = c.now + STOMP_LAND;
    c.queueHit({
      source: refOf(s.boss), target: PLAYER, style: 'typeless', minHit: 0, maxHit: STOMP_MAX, prayerTick: land, applyTick: land, accuracy: 'always',
      blockedByPrayer: false, capped: true, label: 'Corrupted Hunllef stomp',
    });
    s.log.push({ tick: c.now, what: 'stomp' });
  };

  const attack = (c: EncounterContext): void => {
    s.nextAttack = c.now + ATTACK_SPEED;
    c.face(s.boss, PLAYER);
    if (inBoss(c.world.player.tile)) return stomp(c);
    // A tornado is never the last attack of a style run [W].
    if (s.attacks + 1 >= s.nextSpecial && s.inRun < ATTACKS_PER_STYLE - 1) special(c);
    else standard(c);
    s.attacks++;
    s.inRun++;
    if (s.inRun === ATTACKS_PER_STYLE) {
      s.inRun = 0;
      const next = s.attackStyle === 'ranged' ? 'magic' : 'ranged';
      at(c.now + SWITCH_AFTER, (cc) => {
        if (!alive()) return;
        s.attackStyle = next;
        cc.playSeq(refOf(s.boss), next === 'magic' ? SEQ.toMagic : SEQ.toRanged);
        sounds(cc, SOUND.transition);
        s.log.push({ tick: cc.now, what: `to ${next}` });
      });
    }
  };

  // ---- tornadoes ----

  const tornadoTick = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    s.tornadoes = s.tornadoes.filter((t) => {
      const n = c.world.npc(t.npc.index);
      if (!n) return false;
      if (c.now > t.spawned + TORNADO_LIFE) {
        c.despawnNpc(n);
        return false;
      }
      if (c.now === t.spawned) return true;
      const to = T(n.tile.x + Math.sign(p.x - n.tile.x), n.tile.y + Math.sign(p.y - n.tile.y));
      if (to.x !== n.tile.x || to.y !== n.tile.y) c.moveNpc(n, to, 'walk');
      if (to.x === p.x && to.y === p.y && !c.world.player.dead) {
        const [lo, hi] = TORNADO_DAMAGE[tier(c)]!;
        const land = c.now + TORNADO_LAND;
        c.queueHit({
          source: refOf(s.boss), target: PLAYER, style: 'typeless', minHit: lo, maxHit: hi, prayerTick: land, applyTick: land, accuracy: 'always',
          blockedByPrayer: false, capped: true, label: 'Corrupted Hunllef tornado',
        });
        c.spotAnim(PLAYER, SPOT.tornadoImpact, 0);
        s.log.push({ tick: c.now, what: 'tornado hit' });
      }
      return true;
    });
  };

  // ---- floor ----

  const floorLocs = (c: EncounterContext, p: Pattern, id: number): void => p.tiles.forEach((tile) => c.addLoc({ id, tile, shape: FLOOR_SHAPE, rotation: 0 }));
  const clearFloor = (c: EncounterContext): void => {
    if (s.pattern) s.pattern.tiles.forEach((tile) => c.removeLoc(tile, FLOOR_SHAPE));
    s.pattern = null;
  };

  const floorTick = (c: EncounterContext): void => {
    let p = s.pattern;
    if (p && p.clearAt === null && c.now === p.hitAt) {
      floorLocs(c, p, LOC.hit);
      c.soundAt(roomCentre, FLOOR_SOUND.id, FLOOR_SOUND.range);
    }
    // The orange length follows the stage of every tick (data.ts HIT_TICKS).
    if (p && c.now >= p.hitAt) p.clearAt = p.hitAt + HIT_TICKS[phaseNow()]!;
    if (p && p.clearAt !== null && c.now >= p.clearAt) {
      clearFloor(c);
      p = null;
      s.nextPattern = c.now;
    }
    if (!p && c.now >= s.nextPattern) {
      const stage = phaseNow();
      const pool = PATTERNS[stage]!;
      const shape = pool[rng.int(pool.length - 1)]!;
      const warn = s.patterns > 0 ? WARN_TICKS[stage]! : FIRST_WARN_TICKS;
      s.patterns++;
      p = { tiles: shape.map(([x, y]) => T(ARENA.x0 + x, ARENA.y0 + y)), start: c.now, hitAt: c.now + warn, clearAt: null };
      s.pattern = p;
      floorLocs(c, p, LOC.warning);
      c.soundAt(roomCentre, FLOOR_SOUND.id, FLOOR_SOUND.range);
      s.log.push({ tick: c.now, what: 'pattern', n: stage });
    }
    // From the tick after it turns orange, on the tile the player starts the tick on (npcs act first).
    if (p && p.clearAt !== null && c.now > p.hitAt && !c.world.player.dead) {
      const pl = c.world.player.tile;
      if (p.tiles.some((t) => t.x === pl.x && t.y === pl.y)) {
        c.queueHit({
          source: refOf(s.boss), target: PLAYER, style: 'typeless', minHit: FLOOR_DAMAGE[0], maxHit: FLOOR_DAMAGE[1], prayerTick: c.now, applyTick: c.now, accuracy: 'always',
          blockedByPrayer: false, capped: true, label: 'Corrupted Hunllef floor',
        });
      }
    }
  };

  // ---- the controller ----

  const controller: NpcController = {
    tick(n, c) {
      if (n.index !== s.boss.index) return;
      for (const e of schedule.filter((x) => x.tick <= c.now)) {
        schedule.splice(schedule.indexOf(e), 1);
        e.run(c);
      }
      if (s.phase === 'dying') {
        if (c.now === s.deathTick + DEATH.second) {
          c.transformNpc(n, { npcId: NPC.death });
          c.playSeq(refOf(n), SEQ.death2);
        }
        return;
      }
      if (c.world.player.dead) return;
      floorTick(c);
      tornadoTick(c);
      if (c.now >= s.nextAttack) attack(c);
    },
    // Hits of a style he is praying against do nothing; every other hit counts, a zero too, and the sixth makes it his prayer [W].
    modifyIncoming(_n, hit, c) {
      if (!alive() || (hit.style !== 'melee' && hit.style !== 'ranged' && hit.style !== 'magic')) return hit.damage;
      if (hit.style === s.protection) return 0;
      if (++s.offHits === 6) setProtection(c, hit.style);
      return hit.damage;
    },
    onDeath(_n, c) {
      s.phase = 'dying';
      s.deathTick = c.now;
      clearFloor(c);
      for (const t of s.tornadoes) {
        const n = c.world.npc(t.npc.index);
        if (n) c.despawnNpc(n);
      }
      s.tornadoes = [];
      schedule.length = 0;
      c.playSeq(refOf(s.boss), SEQ.death);
      sounds(c, SOUND.death);
      s.log.push({ tick: c.now, what: 'death' });
    },
  };

  return {
    state: s,
    opts,
    controller: (n) => (n.index === boss.index ? controller : undefined),
    status: (c) => (c.world.player.dead ? 'lost' : s.deathTick >= 0 && c.now >= s.deathTick + DEATH.won ? 'won' : 'running'),
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      else if (id === 'p2' && alive()) c.setNpcHp(s.boss, Math.floor((s.boss.maxHp * 2) / 3));
      else if (id === 'p3' && alive()) c.setNpcHp(s.boss, Math.floor(s.boss.maxHp / 3));
    },
  };
}
