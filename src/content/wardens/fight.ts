// The running Wardens P3 / P4 fight (docs/bosses/wardens.md 10), solo: the slams with their safe column, the energy
// siphons at 80/60/40/20%, the phantoms joining on waves 2 and 3, the enrage under 5% (heal, red lightning, floor
// collapse, faster phantoms) and the death. Stage 'Phase 3' ends at the enrage; 'Phase 4' starts at it.

import type { ActorRef, CombatStyle, EncounterContext, EncounterInstance, EncounterOptions, NpcController, NpcState, Prayer, Tile } from '../../shared';
import {
  AKKHA, AMASCUT_SIZE, AMASCUT_TILE, AMASCUT_XFORM_AT, BABA, BEAM, BEAM_SOURCE, BOLTS_EARLY, BOLTS_LATE, BOLTS_MIN, BOLT_ON_PLAYER, BOMB_AT,
  CENTRE, COLLAPSE, COLLAPSE_SOUNDS, COLLAPSE_SOUND_RANGE, COLLAPSE_TARGET, DEATH_TILES, DEFENCE, EARLY_BURSTS, EAST_TILE, EAST_WAVE, ENRAGED_IDLE_FROM,
  ENRAGE_HEAL_SHARE, ENRAGE_SHARE, ENTRY, FLOOR_Y1, KEPHRI, LIGHTNING, LOC, LOC_SHAPE, MESSAGES, MIN_SHARE, NPC, PHANTOM_NAME, PHANTOM_SIZE,
  RAID_LEVELS, RELEASE_N, REVERSE_HIT_SHARE, ROTATION, SEQ, SHOCKWAVE, SIDES, SIPHONS_AT, SIPHON_BOMB, SIPHON_COMBAT, SIPHON_LOOP_EVERY,
  SIPHON_SOURCE, SLAM_AFTER_WAVE, SLAM_CADENCE, SLAM_MAX, INVOCATIONS, SOUND, SPOT, STAGES, STAND, THRESHOLDS, TILE_FLIGHT, WEST_TILE, WEST_WAVE, ZEBAK,
  DEADLY_PRAYERS_SHARE, QUIET_PRAYERS_SHARE, AMASCUT_PULSE, RELEASE_XFORM_AT, WARDEN_IDLE_EVERY,
  akkhaFlight, akkhaSplat, shockwaveDelay, baseHp, cheb, damageScale, fastSet, firstSlam, floorTiles, halfWidth, idleSpawn, key, phantomCycle, phantomFirst, rowTiles,
  same, siphonTiles, slamCadence, slamDelay, slamHitOffset, slamSeq, slamTiles, t, wardenSpawn, type Invocation, type Safe, type Side, type Stage,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
/** Source of a projectile that starts on a tile. */
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });

/** Invocation toggle ids (wardens.md 14). */
export const INVOCATION_OPTION = { aerialAssault: 'aerialAssault', quietPrayers: 'quietPrayers', deadlyPrayers: 'deadlyPrayers' } as const;

export interface WardensOptions {
  readonly stage: Stage;
  readonly side: Side;
  readonly raidLevel: number;
  readonly invocation: Invocation;
  /** Slam cadence of the speed invocation (7 = none; slamCadence drops it to 6 below 50%). */
  readonly cadence: number;
  /** Aerial Assault: Kephri's bombs are 3x3 (off: 1x1). */
  readonly aerialAssault: boolean;
  /** Quiet Prayers: protected phantom hits roll up to 10% of their max. */
  readonly quietPrayers: boolean;
  /** Deadly Prayers: hits drain 20% of their damage from prayer. */
  readonly deadlyPrayers: boolean;
}

export function readOptions(o: EncounterOptions): WardensOptions {
  const pick = <T extends string>(xs: readonly T[], v: unknown, d: T): T => xs.find((x) => x === v) ?? d;
  const invocation = pick(INVOCATIONS, o.invocation, 'None');
  return {
    stage: pick(STAGES, o.stage, 'Whole fight'),
    side: pick(SIDES, o.warden, 'Tumeken'),
    raidLevel: Number(pick(RAID_LEVELS, o.raidLevel, '300')),
    invocation,
    cadence: SLAM_CADENCE[invocation],
    // Absent = on: every recorded Elidinis fight had it.
    aerialAssault: o[INVOCATION_OPTION.aerialAssault] !== false,
    quietPrayers: o[INVOCATION_OPTION.quietPrayers] === true,
    deadlyPrayers: o[INVOCATION_OPTION.deadlyPrayers] === true,
  };
}

export type Phase = 'p3' | 'wave' | 'p4' | 'dead' | 'done';

export interface Slam { readonly at: number; readonly safe: Safe; readonly fast: boolean; readonly frontDecide: number; readonly backDecide: number }
export interface Siphon { npc: NpcState; readonly tile: Tile; reversed: boolean }
export interface Wave {
  readonly index: number;
  readonly charge: number;
  readonly spawnAt: number;
  readonly releaseAt: number;
  siphons: Siphon[];
  reversedAt: number;
}
/** `run` = attacks fired in the current style (Akkha switches after at most 3). */
export interface Phantom { npc: NpcState; next: number; style: 'magic' | 'ranged'; run: number }
/** A ground attack from `from`: the tile at the end of `decide` is hit. */
export interface Ground { readonly kind: 'boulder' | 'bomb' | 'lightning' | 'landing'; readonly tile: Tile; readonly size: number; readonly from: number; readonly decide: number; readonly burstTick?: number }
export interface QueuedPrayer { readonly prayer: Prayer; readonly style: CombatStyle; readonly tick: number }

/** Everything the tests read. */
export interface WardensState {
  phase: Phase;
  warden: NpcState | null;
  amascut: NpcState | null;
  base: number;
  scale: number;
  startTick: number;
  rot: number;
  nextSlot: number;
  slams: Slam[];
  waves: number;
  wave: Wave | null;
  phantoms: Phantom[];
  ground: Ground[];
  prayers: QueuedPrayer[];
  enrageTick: number;
  /** Rows gone (0 = none; row r is y 5165 - r). */
  collapseRows: number;
  collapsed: Set<string>;
  deathTick: number;
  log: { tick: number; what: string; tile?: Tile }[];
}

export type WardensInstance = EncounterInstance & { readonly state: WardensState; readonly opts: WardensOptions };

export function createFight(ctx: EncounterContext): WardensInstance {
  const opts = readOptions(ctx.options);
  const side = opts.side;
  const cadence = opts.cadence;
  const insanity = cadence === 3;
  const fast = fastSet(cadence);
  const base = baseHp(opts.raidLevel);
  const scale = damageScale(opts.raidLevel);
  const s: WardensState = {
    phase: 'p3', warden: null, amascut: null, base, scale, startTick: ctx.now, rot: 0, nextSlot: ctx.now + firstSlam(cadence), slams: [], waves: 0,
    wave: null, phantoms: [], ground: [], prayers: [], enrageTick: -1, collapseRows: 0, collapsed: new Set(), deathTick: -1, log: [],
  };
  const schedule: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void): void => void schedule.push({ tick, run });
  const pick = <T,>(c: EncounterContext, xs: readonly T[]): T => xs[c.world.rng.int(xs.length - 1)]!;
  const fighting = (): boolean => s.phase === 'p3' || s.phase === 'wave' || s.phase === 'p4';
  const scaled = (max: number): number => Math.round(max * scale);
  /** Quiet Prayers: the protected roll of a phantom hit (absent = fully blocked). */
  const prayed = (max: number): { minHit: number; maxHit: number } | undefined => (opts.quietPrayers ? { minHit: 0, maxHit: Math.round(max * QUIET_PRAYERS_SHARE) } : undefined);

  /** A typeless floor hit on the player now (slams, lightning, boulders, bombs, shockwave). */
  const floorHit = (c: EncounterContext, label: string, max: number, source: ActorRef): void => {
    c.queueHit({
      source, target: PLAYER, style: 'typeless', minHit: Math.round(max * MIN_SHARE), maxHit: max, prayerTick: c.now, applyTick: c.now,
      accuracy: 'always', blockedByPrayer: false, capped: false, label,
    });
  };
  const wardenRef = (): ActorRef => (s.warden ? refOf(s.warden) : NO_ACTOR);

  /** Npc form change: despawn and spawn the other form with the same hp and defence. */
  const xform = (c: EncounterContext, form: 'warden' | 'charging'): NpcState => {
    const old = s.warden!;
    c.despawnNpc(old);
    const defence = s.phase === 'p4' || opts.stage === 'Phase 4' ? DEFENCE.p4 : DEFENCE.p3;
    s.warden = c.spawnNpc(wardenSpawn(side, form, base, old.hp, Math.min(defence, old.defence)));
    return s.warden;
  };

  // ---- spawn (wardens.md 3, 10) ----

  ctx.placePlayer(pick(ctx, ENTRY));
  const startHp = opts.stage === 'Phase 4' ? Math.floor(base * ENRAGE_SHARE) - 1 : base;
  const startDef = opts.stage === 'Phase 4' ? DEFENCE.p4 : DEFENCE.p3;
  s.warden = ctx.spawnNpc(wardenSpawn(side, 'warden', base, startHp, startDef));
  s.amascut = ctx.spawnNpc(idleSpawn(NPC.amascut, 'Phantom', AMASCUT_TILE, AMASCUT_SIZE, STAND.amascut));

  // ---- P3 slams (wardens.md 4) ----

  const slam = (c: EncounterContext): void => {
    const w = s.warden!;
    const safe = ROTATION[s.rot % 3]!;
    s.rot = (s.rot + 1) % 3;
    s.nextSlot = c.now + slamCadence(cadence, w.hp, base);
    c.playSeq(refOf(w), slamSeq(safe, fast));
    const tiles = slamTiles(safe);
    const hitAt = new Map<string, number>();
    for (const p of tiles) {
      c.mapAnim(p, pick(c, SPOT.slam), 0, slamDelay(p, fast));
      hitAt.set(key(p), slamHitOffset(p, fast));
    }
    const A = c.now;
    for (const k of new Set(hitAt.values())) {
      at(A + k, (cc) => {
        const p = cc.world.player.tile;
        if (!cc.world.player.dead && hitAt.get(key(p)) === k && s.phase !== 'dead' && s.phase !== 'done') floorHit(cc, 'Warden slam', scaled(SLAM_MAX), wardenRef());
      });
    }
    const front = fast ? 2 : 3;
    s.slams.push({ at: A, safe, fast, frontDecide: A + front - 1, backDecide: A + front });
    s.log.push({ tick: A, what: `slam ${safe}` });
  };

  // ---- P3 siphons (wardens.md 5) ----

  const charge = (c: EncounterContext): void => {
    const index = s.waves;
    s.phase = 'wave';
    const C = c.now;
    const w = xform(c, 'charging');
    c.playSeq(refOf(w), SEQ.charge);
    c.soundAt(CENTRE, SOUND.charge[0], SOUND.charge[1]);
    const spawnAt = C + SIPHONS_AT;
    const n = (insanity ? RELEASE_N.insanity : RELEASE_N.normal)[index]!;
    const wave: Wave = { index, charge: C, spawnAt, releaseAt: spawnAt + n - 1, siphons: [], reversedAt: -1 };
    s.wave = wave;
    s.log.push({ tick: C, what: `charge ${index + 1}` });
    at(C + BOMB_AT, (cc) => {
      if (s.wave !== wave) return;
      for (const p of siphonTiles(index)) {
        cc.projectileToTile({ spotAnimId: SPOT.siphonBomb, source: NO_ACTOR, sourceTile: SIPHON_SOURCE, targetTile: p, startCycle: SIPHON_BOMB.start, endCycle: SIPHON_BOMB.end, startHeight: SIPHON_BOMB.startHeight, endHeight: SIPHON_BOMB.endHeight, slope: SIPHON_BOMB.slope, progress: 0 });
        cc.mapAnim(p, SPOT.shadow120, 0);
        s.ground.push({ kind: 'landing', tile: p, size: 1, from: cc.now, decide: spawnAt });
      }
      if (index === EAST_WAVE) spawnPhantom(cc, NPC[side].east, EAST_TILE);
      if (index === WEST_WAVE) spawnPhantom(cc, NPC[side].west, WEST_TILE);
    });
    at(spawnAt, (cc) => {
      if (s.wave !== wave) return;
      for (const p of siphonTiles(index)) {
        const npc = cc.spawnNpc({
          npcId: NPC.siphon, name: 'Energy Siphon', combatLevel: 0, tile: p, size: 1, standSeq: STAND.siphon, walkSeq: STAND.siphon,
          orientation: 1024, combat: SIPHON_COMBAT, blocksNpcs: false, freezable: false,
        });
        wave.siphons.push({ npc, tile: p, reversed: false });
        cc.soundAt(p, SOUND.siphonAdd[0], SOUND.siphonAdd[1]);
      }
    });
  };

  const endWave = (c: EncounterContext, tick: number): void => {
    s.wave = null;
    s.waves++;
    s.phase = 'p3';
    s.nextSlot = tick + SLAM_AFTER_WAVE;
    // Off Insanity the rotation restarts at west; on Insanity it carries on with the slam the charge replaced (4.1).
    if (!insanity) s.rot = 0;
    void c;
  };

  const reverse = (c: EncounterContext, sp: Siphon): void => {
    const wave = s.wave!;
    c.despawnNpc(sp.npc);
    sp.npc = c.spawnNpc({ ...idleSpawn(NPC.siphonReversed, 'Energy Siphon', sp.tile, 1, STAND.siphon), combat: SIPHON_COMBAT });
    c.faceTile(sp.npc, CENTRE, true);
    sp.reversed = true;
    if (!wave.siphons.every((x) => x.reversed)) return;
    const R = c.now;
    wave.reversedAt = R;
    s.log.push({ tick: R, what: 'reversed' });
    at(R + 1, (cc) => {
      if (s.wave !== wave) return;
      for (const x of wave.siphons) {
        cc.despawnNpc(x.npc);
        cc.projectileToTile({ spotAnimId: SPOT.siphonBomb, source: NO_ACTOR, sourceTile: x.tile, targetTile: SIPHON_SOURCE, startCycle: 0, endCycle: SIPHON_BOMB.back, startHeight: SIPHON_BOMB.endHeight, endHeight: SIPHON_BOMB.startHeight, slope: SIPHON_BOMB.slope, progress: 0 });
      }
    });
    at(R + 2, (cc) => {
      if (s.wave !== wave) return;
      const w = xform(cc, 'warden');
      cc.playSeq(refOf(w), SEQ.stagger);
      cc.mapAnim(SIPHON_SOURCE, SPOT.siphonEnd[0], 250, 21);
      endWave(cc, cc.now);
      s.log.push({ tick: cc.now, what: 'stagger' });
    });
    at(R + 3, (cc) => {
      // damageNpc skips modifyIncoming: keep the P3 floor of 1 hp here too.
      if (s.warden && fighting()) cc.damageNpc(s.warden, Math.min(Math.round(base * REVERSE_HIT_SHARE), s.warden.hp - 1), PLAYER);
    });
  };

  const release = (c: EncounterContext): void => {
    const wave = s.wave!;
    const left = wave.siphons.filter((x) => !x.reversed).length;
    const taken = new Set(wave.siphons.map((x) => key(x.tile)));
    for (const x of wave.siphons) {
      c.despawnNpc(x.npc);
      c.mapAnim(x.tile, pick(c, SPOT.siphonEnd), 0);
    }
    // The floor wave from (3936,5161) over every other floor tile (5.4).
    for (const p of floorTiles()) if (!taken.has(key(p))) c.mapAnim(p, pick(c, SPOT.slam), 0, shockwaveDelay(p));
    c.playSeq(refOf(s.warden!), SEQ.release);
    s.log.push({ tick: c.now, what: 'release' });
    endWave(c, c.now);
    at(c.now + RELEASE_XFORM_AT, (cc) => {
      if (s.warden && fighting() && s.warden.spawn.npcId === NPC[side].charging && !s.wave) xform(cc, 'warden');
    });
    at(c.now + 1, (cc) => {
      if (!cc.world.player.dead && cheb(cc.world.player.tile, CENTRE) <= SHOCKWAVE.radius && fighting()) floorHit(cc, 'Warden shockwave', scaled(SHOCKWAVE.perSiphon * left), wardenRef());
    });
  };

  const waveTick = (c: EncounterContext): void => {
    const wave = s.wave!;
    if (wave.siphons.length === 0) return;
    const age = c.now - wave.spawnAt;
    if (age > 0 && age % SIPHON_LOOP_EVERY === 0) {
      for (const x of wave.siphons) {
        c.soundAt(x.tile, SOUND.siphonLoop[0], SOUND.siphonLoop[1]);
        c.projectileToTile({ spotAnimId: SPOT.beam, source: wardenRef(), sourceTile: BEAM_SOURCE, targetTile: x.tile, startCycle: BEAM.start, endCycle: BEAM.end, startHeight: BEAM.startHeight, endHeight: BEAM.endHeight, slope: BEAM.slope, progress: 0 });
      }
    }
    if (c.now === wave.releaseAt && wave.reversedAt < 0 && wave.siphons.some((x) => !x.reversed)) release(c);
  };

  // ---- phantoms (wardens.md 7) ----

  const spawnPhantom = (c: EncounterContext, id: number, tile: Tile): void => {
    const npc = c.spawnNpc(idleSpawn(id, PHANTOM_NAME[id]!, tile, PHANTOM_SIZE, STAND[id as keyof typeof STAND]));
    const style = id === NPC.Elidinis.east ? 'ranged' : c.world.rng.next() < 0.5 ? 'magic' : 'ranged';
    s.phantoms.push({ npc, next: c.now + phantomFirst(insanity), style, run: 0 });
    s.log.push({ tick: c.now, what: `phantom ${id}` });
  };

  const prayerOf = (style: 'magic' | 'ranged'): Prayer => (style === 'magic' ? 'protect_from_magic' : 'protect_from_missiles');

  const phantomAttack = (c: EncounterContext, p: Phantom): void => {
    const id = p.npc.spawn.npcId;
    const A = c.now;
    p.next = A + phantomCycle(id, insanity, s.phase === 'p4');
    const me = refOf(p.npc);
    if (id === NPC.Tumeken.east) {
      if (c.world.rng.next() < ZEBAK.switchChance) p.style = p.style === 'magic' ? 'ranged' : 'magic';
      const style = p.style;
      c.playSeq(me, SEQ.zebak);
      c.projectileToTile({ spotAnimId: style === 'magic' ? SPOT.zebakMagic : SPOT.zebakRanged, source: me, sourceTile: ZEBAK.rockFrom, targetTile: ZEBAK.split, startCycle: ZEBAK.rock.start, endCycle: ZEBAK.rock.end, startHeight: ZEBAK.rock.startHeight, endHeight: ZEBAK.rock.endHeight, slope: ZEBAK.rock.slope, progress: 0 });
      at(A + ZEBAK.splitAt, (cc) => {
        cc.mapAnim(ZEBAK.split, style === 'magic' ? SPOT.zebakSplitMagic : SPOT.zebakSplitRanged, 0);
        cc.projectile({ spotAnimId: style === 'magic' ? SPOT.zebakOpenedMagic : SPOT.zebakOpenedRanged, source: NO_ACTOR, sourceTile: ZEBAK.split, target: PLAYER, startCycle: ZEBAK.opened.start, endCycle: ZEBAK.opened.end, startHeight: ZEBAK.opened.startHeight, endHeight: ZEBAK.opened.endHeight, slope: ZEBAK.opened.slope, progress: 0 });
      });
      c.queueHit({
        source: me, target: PLAYER, style, maxHit: scaled(ZEBAK.max), prayed: prayed(scaled(ZEBAK.max)), prayerTick: A + ZEBAK.readAt, applyTick: A + ZEBAK.hitAt,
        accuracy: 'always', blockedByPrayer: true, capped: true, label: `Zebak's Phantom ${style}`,
      });
      s.prayers.push({ prayer: prayerOf(style), style, tick: A + ZEBAK.readAt });
    } else if (id === NPC.Tumeken.west) {
      c.playSeq(me, SEQ.baba);
      const tile = c.world.player.tile;
      // Insanity alone speeds the boulder; Ba-Ba's path level does not (7.2).
      const land = insanity ? BABA.landInsanity : BABA.land;
      c.mapAnim(tile, insanity ? SPOT.boulderFast : SPOT.boulder, 20, 20);
      s.ground.push({ kind: 'boulder', tile, size: 1, from: A, decide: A + land - 1 });
      at(A + land, (cc) => {
        if (fighting() && !cc.world.player.dead && same(cc.world.player.tile, tile)) floorHit(cc, "Ba-Ba's Phantom boulder", scaled(BABA.max), me);
      });
    } else if (id === NPC.Elidinis.west) {
      c.playSeq(me, SEQ.kephri);
      const centre = t(p.npc.tile.x + 2, p.npc.tile.y + 2);
      c.projectileToTile({ spotAnimId: SPOT.kephriSelf, source: me, sourceTile: centre, targetTile: KEPHRI.from, startCycle: KEPHRI.self.start, endCycle: KEPHRI.self.end, startHeight: KEPHRI.self.startHeight, endHeight: KEPHRI.self.endHeight, slope: KEPHRI.self.slope, progress: 0 });
      at(A + KEPHRI.launch, (cc) => {
        if (!fighting()) return;
        const target = cc.world.player.tile;
        const big = opts.aerialAssault;
        const sw = big ? t(target.x - 1, target.y - 1) : target;
        const size = big ? 3 : 1;
        cc.projectileToTile({ spotAnimId: SPOT.kephriBomb, source: NO_ACTOR, sourceTile: KEPHRI.from, targetTile: target, startCycle: KEPHRI.bomb.start, endCycle: KEPHRI.bomb.end, startHeight: KEPHRI.bomb.startHeight, endHeight: KEPHRI.bomb.endHeight, slope: KEPHRI.bomb.slope, progress: 0 });
        cc.soundAt(t(3927, 5155), SOUND.kephriLaunch[0], SOUND.kephriLaunch[1]);
        const tiles: Tile[] = [];
        for (let dx = 0; dx < size; dx++) for (let dy = 0; dy < size; dy++) tiles.push(t(sw.x + dx, sw.y + dy));
        if (big) for (const q of tiles) cc.mapAnim(q, SPOT.shadow120, 0);
        s.ground.push({ kind: 'bomb', tile: sw, size, from: cc.now, decide: A + KEPHRI.land - 1 });
        at(A + KEPHRI.land, (c3) => {
          for (const q of tiles) c3.mapAnim(q, pick(c3, SPOT.siphonEnd), 0);
          c3.soundAt(target, SOUND.kephriBoom[0], SOUND.kephriBoom[1]);
          const pt = c3.world.player.tile;
          if (fighting() && !c3.world.player.dead && tiles.some((q) => same(q, pt))) floorHit(c3, "Kephri's Phantom bomb", scaled(KEPHRI.max), me);
        });
      });
    } else {
      // Akkha: a switch slot fires nothing; the next attack is the other style (7.3).
      if (p.run >= AKKHA.maxRun || (p.run > 0 && c.world.rng.next() < AKKHA.earlySwitch)) {
        c.playSeq(me, SEQ.akkhaSwitch);
        p.style = p.style === 'magic' ? 'ranged' : 'magic';
        p.run = 0;
        return;
      }
      p.run++;
      const style = p.style;
      c.playSeq(me, style === 'magic' ? SEQ.akkhaMagic : SEQ.akkhaRanged);
      s.prayers.push({ prayer: prayerOf(style), style, tick: A + AKKHA.launch });
      at(A + AKKHA.launch, (cc) => {
        const flight = akkhaFlight(cheb(AKKHA.from, cc.world.player.tile), style === 'magic');
        const ticks = akkhaSplat(flight);
        cc.projectile({ spotAnimId: style === 'magic' ? SPOT.akkhaMagic : SPOT.akkhaRanged, source: me, sourceTile: AKKHA.from, target: PLAYER, startCycle: 0, endCycle: flight, startHeight: AKKHA.heights.startHeight, endHeight: AKKHA.heights.endHeight, slope: AKKHA.heights.slope, progress: 0 });
        cc.queueHit({
          source: me, target: PLAYER, style, maxHit: scaled(AKKHA.max), prayed: prayed(scaled(AKKHA.max)), prayerTick: cc.now, applyTick: cc.now + ticks,
          accuracy: 'always', blockedByPrayer: true, capped: true, label: `Akkha's Phantom ${style}`,
        });
      });
    }
  };

  // ---- P4 (wardens.md 6) ----

  const enrage = (c: EncounterContext): void => {
    if (s.phase !== 'p3' && s.phase !== 'wave') return;
    if (opts.stage === 'Phase 3') {
      s.phase = 'done';
      c.message(MESSAGES.p3Done);
      return;
    }
    const E = c.now;
    const wave = s.wave;
    s.phase = 'p4';
    s.enrageTick = E;
    // A wave still up ends without its stagger or release (UNVERIFIED: recorded once, 77 kill 1).
    if (wave) {
      for (const x of wave.siphons) c.despawnNpc(x.npc);
      s.wave = null;
      xform(c, 'warden');
    }
    const w = s.warden!;
    c.playSeq(refOf(w), SEQ.enrage);
    c.heal(w, Math.round(base * ENRAGE_HEAL_SHARE), true);
    c.soundAt(CENTRE, SOUND.enrage[0], SOUND.enrage[1]);
    if (s.amascut) {
      c.playSeq(refOf(s.amascut), SEQ.amascutEnrage);
      c.spotAnim(refOf(s.amascut), SPOT.amascutEnrage, 0);
    }
    at(E + AMASCUT_XFORM_AT, (cc) => {
      if (!s.amascut) return;
      cc.despawnNpc(s.amascut);
      s.amascut = cc.spawnNpc(idleSpawn(NPC.amascutEnraged, 'Phantom', AMASCUT_TILE, AMASCUT_SIZE, STAND.amascutEnraged));
    });
    s.log.push({ tick: E, what: 'enrage' });
  };

  const standing = (): Tile[] => floorTiles().filter((p) => !s.collapsed.has(key(p)));

  const p4Tick = (c: EncounterContext): void => {
    const E = s.enrageTick;
    const since = c.now - E;
    const w = s.warden!;
    if (since >= ENRAGED_IDLE_FROM && (since - ENRAGED_IDLE_FROM) % 2 === 0) c.playSeq(refOf(w), SEQ.enragedIdle);
    if (s.amascut && since >= AMASCUT_XFORM_AT) {
      const pulse = since - AMASCUT_PULSE.first;
      if (pulse >= 0 && pulse % AMASCUT_PULSE.every === 0) c.spotAnim(refOf(s.amascut), SPOT.amascutIdle2, 0);
      else if ((since - AMASCUT_XFORM_AT) % 2 === 0 && !(pulse >= 1 && pulse % AMASCUT_PULSE.every === 1)) c.spotAnim(refOf(s.amascut), SPOT.amascutIdle, 0);
    }
    // Lightning (6.2).
    const k = since - LIGHTNING.first;
    if (k >= 0 && k % LIGHTNING.every < LIGHTNING.ticks) lightning(c, Math.floor(k / LIGHTNING.every), k % LIGHTNING.every);
    // Collapse (6.3).
    const gap = insanity ? COLLAPSE.gapInsanity : COLLAPSE.gap;
    const r = (since - COLLAPSE.first) / gap;
    if (since >= COLLAPSE.first && Number.isInteger(r) && r < COLLAPSE.rows) collapseRow(c, r);
  };

  const lightning = (c: EncounterContext, burst: number, j: number): void => {
    const floor = standing();
    const all = floorTiles().length;
    const n = burst < EARLY_BURSTS(insanity) ? BOLTS_EARLY[j]! : Math.max(BOLTS_MIN, Math.round((BOLTS_LATE[j]! * floor.length) / all));
    const chosen: Tile[] = [];
    const me = c.world.player.tile;
    if (j === 0 && floor.some((p) => same(p, me)) && c.world.rng.next() < BOLT_ON_PLAYER) chosen.push(me);
    const pool = floor.filter((p) => !chosen.some((q) => same(p, q)));
    while (chosen.length < n && pool.length) chosen.push(pool.splice(c.world.rng.int(pool.length - 1), 1)[0]!);
    const T = c.now;
    for (const p of chosen) {
      c.mapAnim(p, SPOT.shadow90, 0);
      s.ground.push({ kind: 'lightning', tile: p, size: 1, from: T, decide: T + LIGHTNING.strike - 1, burstTick: j });
    }
    const hit = new Set(chosen.map(key));
    at(T + LIGHTNING.strike, (cc) => {
      for (const p of chosen) cc.mapAnim(p, SPOT.lightning, 0);
      if (s.phase === 'p4' && !cc.world.player.dead && hit.has(key(cc.world.player.tile))) floorHit(cc, 'Red lightning', scaled(LIGHTNING.max), wardenRef());
    });
  };

  const collapseLoc = (row: number, p: Tile, h: number): { id: number; rotation: number } => {
    const dx = p.x - CENTRE.x;
    if (row === 0) return dx === -h ? { id: LOC.backWest, rotation: 1 } : dx === h ? { id: LOC.backEast, rotation: 1 } : { id: LOC.backRow, rotation: 1 };
    if (Math.abs(dx) === h) return { id: LOC.innerEnd, rotation: dx < 0 ? 3 : 1 };
    return (p.x + row) % 2 === 0 ? { id: LOC.inner[0], rotation: 3 } : { id: LOC.inner[1], rotation: 0 };
  };

  const collapseRow = (c: EncounterContext, r: number): void => {
    const y = FLOOR_Y1 - r;
    const h = halfWidth(y);
    const tiles = rowTiles(y);
    // Random order over COLLAPSE.spread ticks (6.3).
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = c.world.rng.int(i);
      [tiles[i], tiles[j]] = [tiles[j]!, tiles[i]!];
    }
    s.collapseRows = r + 1;
    s.log.push({ tick: c.now, what: `collapse ${y}` });
    tiles.forEach((p, i) => {
      const fall = (cc: EncounterContext): void => {
        if (s.phase === 'dead') return;
        const loc = collapseLoc(r, p, h);
        cc.addLoc({ id: loc.id, tile: p, shape: LOC_SHAPE, rotation: loc.rotation });
        cc.setBlocked(p, true);
        s.collapsed.add(key(p));
        cc.projectileToTile({ spotAnimId: SPOT.tile, source: NO_ACTOR, sourceTile: p, targetTile: COLLAPSE_TARGET, startCycle: TILE_FLIGHT.start, endCycle: TILE_FLIGHT.end, startHeight: TILE_FLIGHT.startHeight, endHeight: TILE_FLIGHT.endHeight, slope: TILE_FLIGHT.slope, progress: 0 });
        for (const [id, delay] of COLLAPSE_SOUNDS) cc.soundAt(p, id, COLLAPSE_SOUND_RANGE, delay);
        // Nobody was ever recorded on a falling tile: the sim pushes you a row closer (UNVERIFIED, 6.3).
        if (same(cc.world.player.tile, p)) cc.placePlayer(t(p.x, p.y - 1));
      };
      // This tick's schedule has already run: the first tiles fall now.
      const offset = Math.floor((i * COLLAPSE.spread) / tiles.length);
      if (offset === 0) fall(c);
      else at(c.now + offset, fall);
    });
  };

  // ---- death (wardens.md 6.5) ----

  const die = (c: EncounterContext, npc: NpcState): void => {
    s.phase = 'dead';
    s.deathTick = c.now;
    c.message(MESSAGES.complete(c.now - s.startTick));
    c.despawnNpc(npc);
    s.warden = null;
    DEATH_TILES.forEach((p, i) => {
      const d = c.spawnNpc(idleSpawn(NPC[side].death, `${side}'s Warden`, p, 5, STAND.death));
      c.playSeq(refOf(d), SEQ.death[i]!);
    });
    at(c.now + 3, (cc) => {
      for (const p of s.phantoms) cc.despawnNpc(p.npc);
      s.phantoms = [];
    });
    s.log.push({ tick: c.now, what: 'death' });
  };

  // ---- controllers ----

  const wardenController: NpcController = {
    tick() {},
    // The warden cannot die before her enrage: P3 hp stops at 1 (wardens.md 6.1).
    modifyIncoming(npc, hit) {
      if (s.phase === 'p3' || s.phase === 'wave') return Math.min(hit.damage, Math.max(0, npc.hp - 1));
      return hit.damage;
    },
    onHit(npc, damage, _before, c) {
      if (damage > 0) c.soundAt(CENTRE, SOUND.wardenHit[0], SOUND.wardenHit[1]);
      if ((s.phase === 'p3' || s.phase === 'wave') && npc.hp <= base * ENRAGE_SHARE) enrage(c);
    },
    onDeath(npc, c) {
      if (s.phase === 'p4') die(c, npc);
    },
  };

  // Siphons: only melee reverses them (5.3).
  const siphonController: NpcController = {
    tick() {},
    modifyIncoming(_npc, hit) {
      return hit.style === 'melee' ? hit.damage : 0;
    },
    onDeath(npc, c) {
      const sp = s.wave?.siphons.find((x) => x.npc.index === npc.index);
      if (sp && !sp.reversed) reverse(c, sp);
    },
  };

  if (opts.stage === 'Phase 4') {
    // Practice from the enrage: both phantoms up, slams off, the enrage on the next tick (wardens.md 10).
    s.waves = THRESHOLDS.length;
    spawnPhantom(ctx, NPC[side].east, EAST_TILE);
    spawnPhantom(ctx, NPC[side].west, WEST_TILE);
    s.nextSlot = Number.POSITIVE_INFINITY;
    at(ctx.now + 1, (c) => enrage(c));
  }

  return {
    state: s,
    opts,
    onTickStart(c) {
      for (const e of schedule.filter((ev) => ev.tick === c.now)) e.run(c);
      for (let i = schedule.length - 1; i >= 0; i--) if (schedule[i]!.tick <= c.now) schedule.splice(i, 1);
      s.ground = s.ground.filter((g) => g.decide >= c.now);
      s.prayers = s.prayers.filter((p) => p.tick >= c.now);
      s.slams = s.slams.filter((x) => x.backDecide >= c.now);
      if (!fighting() || !s.warden) return;
      const idle = c.now - s.startTick - 1;
      if (idle >= 0 && idle % WARDEN_IDLE_EVERY === 0) c.spotAnim(refOf(s.warden), SPOT.wardenIdle, 0);
      if (s.phase === 'p3') {
        if (c.now === s.nextSlot - 1 && s.waves < THRESHOLDS.length && s.warden.hp <= THRESHOLDS[s.waves]! * base) charge(c);
        else if (c.now === s.nextSlot) slam(c);
      } else if (s.phase === 'wave') waveTick(c);
      else if (s.phase === 'p4') p4Tick(c);
      if (c.world.player.dead) return;
      for (const p of s.phantoms) if (c.now === p.next && fighting()) phantomAttack(c, p);
    },
    controller(npc) {
      if (s.warden && npc.index === s.warden.index) return wardenController;
      if (s.wave?.siphons.some((x) => x.npc.index === npc.index && !x.reversed)) return siphonController;
      return undefined;
    },
    onPlayerHit(damage, _label, c) {
      if (opts.deadlyPrayers && damage > 0) c.drainPrayer(Math.floor(damage * DEADLY_PRAYERS_SHARE));
    },
    status: () => (s.phase === 'done' ? 'won' : s.phase === 'dead' && s.phantoms.length === 0 ? 'won' : 'running'),
    practice(id, c) {
      if (!s.warden) return;
      if (id === 'siphons' && s.phase === 'p3' && s.waves < THRESHOLDS.length) c.setNpcHp(s.warden, Math.floor(THRESHOLDS[s.waves]! * base));
      if (id === 'enrage' && (s.phase === 'p3' || s.phase === 'wave')) {
        c.setNpcHp(s.warden, Math.floor(base * ENRAGE_SHARE));
        enrage(c);
      }
    },
  };
}
