// The running Duke Sucellus fight (docs/bosses/duke.md), started awake: the poison prep is skipped. His attack cycle
// (melee / magic, gaze every fifth standard attack, gas flare volleys), the vents, and in Awakened mode the bile
// pools and the Orb of Darkness.

import type { ActorRef, EncounterContext, EncounterInstance, EncounterOptions, HitSpec, NpcController, NpcState, Tile } from '../../shared';
import {
  AFTER_GAZE, AFTER_VOLLEY, BILE, BILE_PROJ, DAMAGE, DUKE_SIZE, DUKE_TILE, ENRAGE_HP, ENRAGED_SPEED, EYES, FIRST_ATTACK, FIRST_FLARE_AFTER,
  FLARE_BAND_READ, GAZE_CHECK, GAZE_EVERY, GAZE_FREEZE, GAZE_HIT, HURT_SOUND_TILE, MAGIC, MELEE_SOUND_TILE, MESSAGES, MODES, OFF_ROW_MELEE, ORB,
  ORB_ROW, PLAYER_START, POOL_LOC, POOL_SHAPE, GAZE_SYNTH, SEQ, SLAM_DELAY, SOUND, SPEED, SPIKE_TILES, SPIT, SPIT_FROM, SPIT_GAPS, SPOT, SYNTH,
  VENT, VENT_RISE, dukeSpawn, flareEvery, gazeSafe, inIcicles, inVent, nearestVent, onFrontRow, onSpikes, orbSpawn, spikeSpot, ventCentre,
  ventPuffs, ventSpawn, volleySize, type Mode,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const keyOf = (p: Tile): string => `${p.x},${p.y}`;

/** Mode option id (the variant chooser's). */
export const MODE_OPTION = 'mode';

export interface DukeOptions {
  readonly mode: Mode;
  readonly gaze: boolean;
  readonly flares: boolean;
  readonly bile: boolean;
  readonly orb: boolean;
}

export function readOptions(o: EncounterOptions): DukeOptions {
  return {
    mode: MODES.find((m) => m === o[MODE_OPTION]) ?? 'Awakened',
    gaze: o.gaze !== false, flares: o.flares !== false, bile: o.bile !== false, orb: o.orb !== false,
  };
}

export type Attack = 'melee' | 'magic' | 'gaze' | 'spit' | 'bile';

export interface Vent {
  readonly tile: Tile;
  readonly rise: number;
  /** Gas puffs it lets out (data.ts ventPuffs). */
  readonly puffs: number;
  npc: NpcState | null;
}

/** Everything the tests read. */
export interface DukeState {
  readonly mode: Mode;
  boss: NpcState | null;
  /** Tick of his next attack (Infinity once dead). */
  nextAttack: number;
  /** Standard attacks since the last gaze / the last volley. */
  sinceGaze: number;
  sinceFlare: number;
  /** Standard attacks to the next volley, null before the first gaze. */
  flareAfter: number | null;
  lastWasGaze: boolean;
  /** Spits left in the volley running. */
  volleyLeft: number;
  volleyIndex: number;
  bilePending: boolean;
  /** Every attack he made: tick and kind. */
  readonly attacks: { tick: number; kind: Attack }[];
  /** Slams to land: tick. */
  readonly slams: number[];
  /** Magic shots in flight: landing tick. */
  readonly shots: number[];
  /** Gazes running: seq tick. */
  readonly gazes: number[];
  readonly vents: Vent[];
  /** Spits in flight: target vent, its rise tick and puffs. */
  readonly spits: { vent: Tile; rise: number; puffs: number }[];
  /** Tick the hp band for the next volley is read (-1 = none pending). */
  bandReadAt: number;
  /** Bile: its tick (-1 = none), pools by tile key -> tick added. */
  bileTick: number;
  readonly pools: Map<string, { tile: Tile; added: number }>;
  /** Orb: next warning tick (Infinity = not started), its npc, pass start, direction. */
  orbWarn: number;
  orbWarnTile: Tile | null;
  orb: NpcState | null;
  orbPass: number;
  orbWest: boolean;
  orbHit: boolean;
  deathTick: number;
}

/** The orb's x on a tick of its pass: two ticks on its start tile, then one tile a tick to the far end [REC]. */
export function orbX(s: Pick<DukeState, 'orbWest'>, age: number): number {
  const step = Math.max(0, Math.min(age, ORB.passTicks) - 1);
  return s.orbWest ? ORB_ROW.east - step : ORB_ROW.west + step;
}

export interface DukeInstance extends EncounterInstance {
  readonly state: DukeState;
}

export function createFight(ctx: EncounterContext): DukeInstance {
  const o = readOptions(ctx.options);
  const dmg = DAMAGE[o.mode];
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(dukeSpawn(o.mode));
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);
  ctx.playSeq(refOf(boss), SEQ.wake);
  ctx.message(MESSAGES.awakens);
  for (const e of EYES) {
    ctx.addLoc({ id: e.id, tile: e.tile, shape: 10, rotation: e.rotation });
    ctx.locAnim(e.tile, SEQ.eyeIdle);
  }

  const s: DukeState = {
    mode: o.mode, boss, nextAttack: ctx.now + FIRST_ATTACK, sinceGaze: 0, sinceFlare: 0, flareAfter: null, lastWasGaze: false,
    volleyLeft: 0, volleyIndex: 0, bilePending: false, attacks: [], slams: [], shots: [], gazes: [], vents: [], spits: [], bandReadAt: -1,
    bileTick: -1, pools: new Map(), orbWarn: Infinity, orbWarnTile: null, orb: null, orbPass: -1, orbWest: true, orbHit: false, deathTick: -1,
  };

  const share = (n: NpcState): number => n.hp / n.maxHp;
  const speed = (n: NpcState): number => (n.hp <= ENRAGE_HP[o.mode] ? ENRAGED_SPEED : SPEED);
  const live = (): NpcState | null => (s.boss && !s.boss.dead ? s.boss : null);

  let frozenAt = -1;
  const hit = (h: Omit<HitSpec, 'source' | 'target'>, c: EncounterContext): void => c.queueHit({ source: refOf(boss), target: PLAYER, ...h });

  // ---- attacks ----

  const melee = (n: NpcState, c: EncounterContext): void => {
    c.playSeq(refOf(n), SEQ.melee);
    c.spotAnim(refOf(n), SPOT.meleeNpc, 0);
    for (const tile of SPIKE_TILES) c.mapAnim(tile, spikeSpot(tile.x), 0);
    c.soundAt(MELEE_SOUND_TILE, SOUND.melee.id, SOUND.melee.range);
    // Icicles: a crush roll on the tick, prayer swaps the cap (duke.md 3.1). An off-row swing deals none; its slam still counts.
    if (inIcicles(c.world.player.tile)) {
      hit({ style: 'melee', meleeType: 'crush', minHit: dmg.icicle[0], maxHit: dmg.icicle[1], prayed: { minHit: 0, maxHit: dmg.iciclePrayed }, prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Duke Sucellus icicles' }, c);
    }
    s.slams.push(c.now + SLAM_DELAY);
  };

  const magic = (n: NpcState, c: EncounterContext): void => {
    c.playSeq(refOf(n), SEQ.magic);
    c.projectile({ spotAnimId: SPOT.magic, source: refOf(n), sourceTile: SPIT_FROM, target: PLAYER, startCycle: MAGIC.start, endCycle: MAGIC.end, startHeight: MAGIC.startHeight, endHeight: MAGIC.endHeight, slope: MAGIC.slope, progress: MAGIC.progress });
    c.spotAnim(PLAYER, SPOT.magicImpact, 0, MAGIC.end);
    c.sound(SYNTH.magicImpact, MAGIC.end);
    const land = c.now + MAGIC.hitDelay;
    s.shots.push(land);
    // Read on the landing tick (UNVERIFIED).
    hit({ style: 'magic', maxHit: dmg.magic, prayed: { minHit: 0, maxHit: dmg.magicPrayed }, prayerTick: land, applyTick: land, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Duke Sucellus magic' }, c);
  };

  const spit = (n: NpcState, c: EncounterContext, index: number): void => {
    c.playSeq(refOf(n), SEQ.spit);
    c.sound(SYNTH.spit);
    const erupting = s.vents.filter((v) => v.rise < c.now).map((v) => v.tile);
    const vent = nearestVent(c.world.player.tile, erupting);
    c.projectileToTile({ spotAnimId: SPOT.spit, source: refOf(n), sourceTile: SPIT_FROM, targetTile: ventCentre(vent), startCycle: SPIT.start, endCycle: SPIT.end, startHeight: SPIT.startHeight, endHeight: SPIT.endHeight, slope: SPIT.slope, progress: SPIT.progress });
    s.spits.push({ vent, rise: c.now + VENT_RISE, puffs: ventPuffs(o.mode, index, speed(n) === ENRAGED_SPEED) });
  };

  /** Tiles from his footprint to the player (Chebyshev). */
  const fromFootprint = (p: Tile): number => {
    const dx = Math.max(DUKE_TILE.x - p.x, 0, p.x - (DUKE_TILE.x + DUKE_SIZE - 1));
    const dy = Math.max(DUKE_TILE.y - p.y, 0, p.y - (DUKE_TILE.y + DUKE_SIZE - 1));
    return Math.max(dx, dy);
  };

  const bile = (n: NpcState, c: EncounterContext): void => {
    c.playSeq(refOf(n), SEQ.spit);
    const end = BILE_PROJ.endBase + BILE_PROJ.endPerTile * fromFootprint(c.world.player.tile);
    c.projectile({ spotAnimId: SPOT.bile, source: refOf(n), sourceTile: SPIT_FROM, target: PLAYER, startCycle: BILE_PROJ.start, endCycle: end, startHeight: BILE_PROJ.startHeight, endHeight: BILE_PROJ.endHeight, slope: BILE_PROJ.slope, progress: BILE_PROJ.progress });
    c.message(MESSAGES.bile);
    s.bileTick = c.now;
  };

  const gaze = (n: NpcState, c: EncounterContext): void => {
    c.playSeq(refOf(n), SEQ.gaze);
    c.message(MESSAGES.gaze);
    c.sound(GAZE_SYNTH.warn);
    s.gazes.push(c.now);
  };

  /** The attack due now and the tick of the next (duke.md 2). */
  const attack = (n: NpcState, c: EncounterContext): void => {
    const sp = speed(n);
    let kind: Attack;
    if (s.volleyLeft > 0) {
      kind = 'spit';
      s.volleyLeft--;
      const gaps = SPIT_GAPS[o.mode];
      const gap = gaps[Math.min(s.volleyIndex, gaps.length - 1)]!;
      const index = s.volleyIndex++;
      if (s.volleyLeft > 0) s.nextAttack = c.now + gap;
      else if (s.bilePending) s.nextAttack = c.now + BILE.afterSpit;
      else s.nextAttack = c.now + sp + (index > 0 ? AFTER_VOLLEY : 0);
      spit(n, c, index);
    } else if (s.bilePending) {
      kind = 'bile';
      s.bilePending = false;
      s.nextAttack = c.now + sp + AFTER_VOLLEY;
      bile(n, c);
    } else if (o.gaze && s.sinceGaze >= GAZE_EVERY) {
      kind = 'gaze';
      s.sinceGaze = 0;
      if (s.flareAfter === null) {
        s.flareAfter = FIRST_FLARE_AFTER;
        s.sinceFlare = 0;
      }
      s.nextAttack = c.now + AFTER_GAZE;
      gaze(n, c);
    } else if (o.flares && s.flareAfter !== null && s.sinceFlare >= s.flareAfter && !s.lastWasGaze) {
      // A volley: its size from his hp now, the gap to the next from his hp FLARE_BAND_READ ticks later; the first spit is this attack.
      const size = volleySize(o.mode, share(n));
      s.bandReadAt = c.now + FLARE_BAND_READ;
      s.sinceFlare = 0;
      s.volleyLeft = size;
      s.volleyIndex = 0;
      s.bilePending = o.mode === 'Awakened' && o.bile && size > 1 && share(n) <= BILE.maxShare && c.world.rng.int(99) < BILE.chance * 100;
      attack(n, c);
      return;
    } else {
      // Off the row he mostly casts, sometimes swings anyway (duke.md 3.1).
      kind = onFrontRow(c.world.player.tile) || c.world.rng.int(99) < OFF_ROW_MELEE * 100 ? 'melee' : 'magic';
      s.sinceGaze++;
      s.sinceFlare++;
      s.nextAttack = c.now + sp;
      if (kind === 'melee') melee(n, c);
      else magic(n, c);
    }
    // Without gazes the gaze count must not stall the flares: no gaze means a flare is never "right after" one.
    if (!o.gaze && s.flareAfter === null) s.flareAfter = FIRST_FLARE_AFTER + GAZE_EVERY;
    s.lastWasGaze = kind === 'gaze';
    s.attacks.push({ tick: c.now, kind });
  };

  /** Slams, gazes and vents that land this tick (npc phase: the player's tile is where they ended last tick). */
  const resolve = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    for (let i = s.shots.length - 1; i >= 0; i--) if (s.shots[i]! < c.now) s.shots.splice(i, 1);
    for (let i = s.slams.length - 1; i >= 0; i--) {
      if (s.slams[i]! !== c.now) continue;
      s.slams.splice(i, 1);
      if (onSpikes(p)) hit({ style: 'melee', meleeType: 'crush', maxHit: dmg.slam, prayed: { minHit: dmg.slamPrayed[0], maxHit: dmg.slamPrayed[1] }, prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: true, capped: true, label: 'Duke Sucellus slam' }, c);
    }
    for (let i = s.gazes.length - 1; i >= 0; i--) {
      const g = s.gazes[i]!;
      if (c.now !== g + GAZE_CHECK) continue;
      s.gazes.splice(i, 1);
      c.sound(GAZE_SYNTH.end);
      if (gazeSafe(p)) {
        c.message(MESSAGES.avoided);
      } else {
        c.message(MESSAGES.failed);
        c.spotAnim(PLAYER, SPOT.frozen, 0);
        hit({ style: 'typeless', minHit: dmg.gaze[0], maxHit: dmg.gaze[1], prayerTick: g + GAZE_HIT, applyTick: g + GAZE_HIT, accuracy: 'always', blockedByPrayer: false, capped: false, label: 'Duke Sucellus gaze' }, c);
        c.holdPlayer(g + GAZE_HIT + GAZE_FREEZE - 1, false);
        frozenAt = g + GAZE_HIT;
      }
    }
    if (frozenAt === c.now) c.message(MESSAGES.frozen);
    for (const sp of [...s.spits]) {
      if (sp.rise !== c.now) continue;
      s.spits.splice(s.spits.indexOf(sp), 1);
      const old = s.vents.findIndex((v) => same(v.tile, sp.vent));
      if (old >= 0) {
        const v = s.vents[old]!;
        if (v.npc && c.world.npc(v.npc.index)) c.despawnNpc(v.npc);
        s.vents.splice(old, 1);
      }
      const npc = c.spawnNpc(ventSpawn(sp.vent));
      c.spotAnim(refOf(npc), SPOT.ventSpawn, 0, 30);
      s.vents.push({ tile: sp.vent, rise: c.now, puffs: sp.puffs, npc });
    }
    for (const v of [...s.vents]) {
      const age = c.now - v.rise;
      const lastGas = VENT.firstGas + (v.puffs - 1) * VENT.gasEvery;
      const despawn = lastGas + VENT.despawnAfter;
      if (age >= VENT.firstGas && age <= lastGas && (age - VENT.firstGas) % VENT.gasEvery === 0) {
        if (v.npc) c.spotAnim(refOf(v.npc), SPOT.ventIdle, 0);
        c.soundAt(ventCentre(v.tile), SOUND.gas.id, SOUND.gas.range);
        if (inVent(v.tile, p)) hit({ style: 'typeless', minHit: dmg.gas[0], maxHit: dmg.gas[1], prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Duke Sucellus gas' }, c);
      }
      if (age === despawn && v.npc) c.spotAnim(refOf(v.npc), SPOT.ventDespawn, 0);
      if (age >= despawn + VENT.goneAfter) {
        if (v.npc && c.world.npc(v.npc.index)) c.despawnNpc(v.npc);
        s.vents.splice(s.vents.indexOf(v), 1);
      }
    }
  };

  // ---- bile pools (duke.md 6) ----

  const pools = (c: EncounterContext): void => {
    if (s.bileTick < 0) return;
    const age = c.now - s.bileTick;
    const pl = c.world.player;
    // A pool under the tile you ended last tick on hurts this tick.
    if (s.pools.has(keyOf(pl.tile)) && !pl.dead) {
      hit({ style: 'typeless', minHit: dmg.pool[0], maxHit: dmg.pool[1], prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Duke Sucellus bile', splat: 'poison' }, c);
    }
    if (age >= BILE.clearAt) {
      for (const pool of s.pools.values()) c.removeLoc(pool.tile, POOL_SHAPE);
      s.pools.clear();
      s.bileTick = -1;
      return;
    }
    if (age >= BILE.poolsFrom && age <= BILE.poolsUntil) {
      const tiles = [pl.tile];
      // Running drips on the tile stepped through too.
      const dx = pl.tile.x - pl.prevTile.x, dy = pl.tile.y - pl.prevTile.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) === 2) tiles.push({ ...pl.tile, x: pl.prevTile.x + Math.sign(dx), y: pl.prevTile.y + Math.sign(dy) });
      for (const tile of tiles) {
        if (s.pools.has(keyOf(tile))) continue;
        s.pools.set(keyOf(tile), { tile, added: c.now });
        c.addLoc({ id: POOL_LOC, tile, shape: POOL_SHAPE, rotation: 1 });
      }
    }
  };

  // ---- Orb of Darkness (duke.md 7) ----

  const orbTick = (n: NpcState, c: EncounterContext): void => {
    if (o.mode !== 'Awakened' || !o.orb) return;
    // First pass from the east end [REC 2/2]; each pass ends where the next starts.
    if (s.orbWarn === Infinity && s.orbPass < 0 && share(n) <= ORB.fromShare) {
      s.orbWarn = c.now;
      s.orbWest = true;
    }
    const p = c.world.player.tile;
    const touch = (x: number): void => {
      if (s.orbHit || p.y !== ORB_ROW.y || p.x !== x) return;
      s.orbHit = true;
      hit({ style: 'typeless', maxHit: dmg.orb, prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Orb of Darkness' }, c);
    };
    if (s.orb) {
      const age = c.now - s.orbPass;
      const x = orbX(s, age);
      if (age >= 2) c.moveNpc(s.orb, { ...s.orb.tile, x }, 'walk');
      touch(x);
      if (age >= ORB.passTicks) {
        c.mapAnim({ ...s.orb.tile, x }, SPOT.orbSpawn, 0);
        if (c.world.npc(s.orb.index)) c.despawnNpc(s.orb);
        s.orb = null;
      }
    }
    if (c.now === s.orbWarn) {
      // While a pass runs, the next starts where it ends.
      const west = s.orb ? !s.orbWest : s.orbWest;
      s.orbWarnTile = { ...DUKE_TILE, x: west ? ORB_ROW.east : ORB_ROW.west, y: ORB_ROW.y };
      c.mapAnim(s.orbWarnTile, SPOT.orbWarn, 0);
    }
    if (c.now === s.orbWarn + ORB.warn && s.orbWarnTile) {
      const tile = s.orbWarnTile;
      s.orb = c.spawnNpc(orbSpawn(tile));
      s.orbWest = tile.x === ORB_ROW.east;
      c.mapAnim(tile, SPOT.orbSpawn, 0);
      c.soundAt(tile, SOUND.orb.id, SOUND.orb.range);
      s.orbPass = c.now;
      s.orbHit = false;
      touch(tile.x);
      // The next pass spawns at the far end the tick after this one goes [REC].
      s.orbWarn = c.now + ORB.passTicks + 1 - ORB.warn;
    }
  };

  const dukeController: NpcController = {
    tick(n, c) {
      if (n.dead) return;
      orbTick(n, c);
      if (c.now === s.bandReadAt) s.flareAfter = flareEvery(share(n));
      if (c.world.player.dead) return;
      if (c.now >= s.nextAttack) attack(n, c);
    },
    onHit(_n, _d, _b, c, source) {
      if (source.kind === 'player') c.soundAt(HURT_SOUND_TILE, SOUND.hurt.id, SOUND.hurt.range);
    },
    onDeath(n, c) {
      s.deathTick = c.now;
      s.nextAttack = Infinity;
      s.volleyLeft = 0;
      s.bilePending = false;
      s.slams.length = 0;
      s.gazes.length = 0;
      s.spits.length = 0;
      c.playSeq(refOf(n), SEQ.death);
      for (const v of s.vents) if (v.npc && c.world.npc(v.npc.index)) c.despawnNpc(v.npc);
      s.vents.length = 0;
      if (s.orb && c.world.npc(s.orb.index)) c.despawnNpc(s.orb);
      s.orb = null;
      s.orbWarn = Infinity;
    },
  };

  return {
    state: s,
    onTickStart(c) {
      // The dead form (12192, dead stand) takes over the tick after (the game swaps on the death tick, with 10181).
      if (s.deathTick >= 0 && c.now === s.deathTick + 1 && s.boss) {
        c.despawnNpc(s.boss);
        const dead = c.spawnNpc(dukeSpawn(o.mode, true));
        c.playSeq(refOf(dead), SEQ.death);
        s.boss = null;
      }
      if (live()) resolve(c);
      pools(c);
    },
    controller: (n) => (n.index === boss.index ? dukeController : undefined),
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + 3 ? 'won' : 'running';
    },
    practice(id, c) {
      const n = live();
      if (!n) return;
      const at = id === 'enrage' ? ENRAGE_HP[o.mode] : id === 'volleys' ? Math.floor(n.maxHp * (o.mode === 'Normal' ? 0.5 : 0.75)) : id === 'orb' ? Math.floor(n.maxHp * ORB.fromShare) : -1;
      if (at > 0 && n.hp > at) c.setNpcHp(n, at);
    },
  };
}
