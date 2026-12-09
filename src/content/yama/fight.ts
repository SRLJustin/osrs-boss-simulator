// The running Yama fight (docs/bosses/yama.md): phase 1 and 2 attack slots with glyph specials, shadow waves, fire
// streaks and void flares; the Judge of Yama between phases; phase 3's shadow crashes; and the contracts. The duo
// fight is played solo: Yama always targets you (yama.md 8).

import type { ActorRef, CombatStyle, EncounterContext, EncounterInstance, EncounterOptions, HitSpec, InputPacket, NpcController, NpcState, OverlayItem, Prayer, Tile, World } from '../../shared';
import {
  BREATH, CONSUMABLES, CONTRACTS, DAMAGE, FLARE_HP, FLARE_PAIRS, GLYPHS_A, GLYPHS_B, JUDGE, JUDGE_CENTRE, JUDGE_LAND, LOC, LOC_SHAPE, MESSAGES,
  PLAYER_START, SAY, SEQ, SOUND, SPELL_BOTTOM, SPELL_COLUMNS, SPOT, STONES, STREAK_ROWS, STREAK_WAIT, STYLE_OF, TIMING, FLOOR_ROWS, YAMA_TILE,
  crashShadows, crashSides, flareSpawn, floorTiles, judgeSpawn, meteorSpawn, onFloor, other, p3Slot, rulesOf, spellSpawn, thresholds,
  waveHalfTicks, yamaCombat, yamaSpawn, type Contract, type ContractRules, type CrashLine, type Element,
} from './data';
import { yamaOverlay } from './overlay';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const key = (p: Tile): string => `${p.x},${p.y}`;
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const PROTECT: readonly Prayer[] = ['protect_from_magic', 'protect_from_missiles', 'protect_from_melee'];
/** Divine Severance's first flares after the phase start [REC] (file 252 t2362 kill: P1 7, 27; P2 10, 30; P3 20, 40, 60). */
const FLARE_EVERY_FIRST = { p1: 7, p2: 10, p3: 20 } as const;

/** Assist option ids (Yama helper overlays); absent = off so tests start plain. */
export const OV = {
  marker: 'ovYamaMarker',
  ticks: 'ovYamaTicks',
  glyphs: 'ovYamaGlyphs',
  waves: 'ovYamaWaves',
  streaks: 'ovYamaStreaks',
  crash: 'ovYamaCrash',
  flares: 'ovYamaFlares',
  judge: 'ovYamaJudge',
} as const;

export interface YamaOptions {
  readonly contract: Contract | null;
  readonly rules: ContractRules;
  readonly prayerHelper: boolean;
  readonly ov: { readonly [K in keyof typeof OV]: boolean };
}

/** The Contract option's first value: no contract. */
export const NORMAL = 'Normal';

// A contract name, else the normal fight (an unknown value too). Replays from the old Normal / Contracts chooser
// carry `fight`, and their normal fights a hidden contract default.
export function readOptions(o: EncounterOptions): YamaOptions {
  const named = CONTRACTS.find((c) => c === o.contract) ?? null;
  const contract = o.fight === 'Normal' ? null : o.fight === 'Contract' ? (named ?? 'Forfeit Breath') : named;
  return {
    contract, rules: rulesOf(contract), prayerHelper: o.ovPrayer !== false,
    ov: Object.fromEntries(Object.entries(OV).map(([k, id]) => [k, o[id] === true])) as unknown as YamaOptions['ov'],
  };
}

export type Phase = 'p1' | 'judge1' | 'p2' | 'judge2' | 'p3' | 'dying' | 'won';

export interface Glyph { readonly tile: Tile; readonly element: Element; used: boolean; respawn: number }
export interface Flare { readonly npc: NpcState; readonly element: Element; readonly maxHp: number; readonly explode: number }
export interface Wave { readonly spot: number; readonly spawn: number }
export interface Streak { readonly y: number; readonly dir: 1 | -1; readonly x0: number; readonly spawn: number; head: number; covered: number[] }
export interface Crash { readonly centre: Tile; readonly tiles: readonly Tile[]; readonly fire: number; readonly check: number }
export interface Shot { readonly style: CombatStyle; readonly tick: number }
export interface Bomb { readonly tile: Tile; readonly land: number }
export interface Spell { readonly npc: NpcState }

/** Everything the tests and the overlay read. */
export interface YamaState {
  phase: Phase;
  yama: NpcState | null;
  maxHp: number;
  /** Phase start: the summon (P1) or the landing back (P2, P3). */
  phaseStart: number;
  slotBase: number;
  slot: number;
  nextSlot: number;
  /** The element of P1's first special; set A of the glyphs holds it. */
  firstSpec: Element;
  nextSpec: Element;
  autoElement: Element;
  /** Specials and flare summons done this phase. */
  specs: number;
  flaresDone: boolean;
  portalFlag: boolean;
  /** Yama walks to you after a melee hit on him (or always: Sensory Clouding). */
  chase: boolean;
  glyphs: Glyph[];
  immune: { fire: number; shadow: number };
  /** The special in flight (cast to land) and the next one's land estimate, for the glyph markers. */
  specInFlight: { element: Element; land: number } | null;
  flares: Flare[];
  waves: Wave[];
  streaks: Streak[];
  crashes: Crash[];
  shots: Shot[];
  judge: NpcState | null;
  judgeLand: number;
  judgeAttacks: number;
  judgeProtect: 'melee' | 'magic';
  bombs: Bomb[];
  spells: Spell[];
  meteor: { npc: NpcState; centre: Tile; hit: number } | null;
  breath: number;
  wonTick: number;
  log: { tick: number; what: string }[];
}

export type YamaInstance = EncounterInstance & { readonly state: YamaState; readonly opts: YamaOptions };

export function createFight(ctx: EncounterContext): YamaInstance {
  const opts = readOptions(ctx.options);
  const r = opts.rules;
  const contract = opts.contract;
  const [thr1, thr2] = thresholds(contract);
  const rng = () => ctx.world.rng;
  const pick = <T,>(xs: readonly T[]): T => xs[rng().int(xs.length - 1)]!;
  const first: Element = rng().int(1) === 0 ? 'fire' : 'shadow';
  const s: YamaState = {
    phase: 'p1', yama: null, maxHp: r.hitpoints, phaseStart: 0, slotBase: 0, slot: 0, nextSlot: -1, firstSpec: first, nextSpec: first,
    autoElement: other(first), specs: 0, flaresDone: false, portalFlag: false, chase: r.alwaysMelee, glyphs: [], immune: { fire: -1, shadow: -1 },
    specInFlight: null, flares: [], waves: [], streaks: [], crashes: [], shots: [], judge: null, judgeLand: -1, judgeAttacks: 0, judgeProtect: 'melee',
    bombs: [], spells: [], meteor: null, breath: BREATH.max, wonTick: -1, log: [],
  };
  const prayerOn = new Map<Prayer, number>();
  const schedule: { tick: number; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void): void => void schedule.push({ tick, run });
  const log = (c: EncounterContext, what: string): void => void s.log.push({ tick: c.now, what });
  const yamaRef = (): ActorRef => (s.yama ? refOf(s.yama) : NO_ACTOR);
  const inFight = (): boolean => s.phase === 'p1' || s.phase === 'p2' || s.phase === 'p3';
  const p3 = (): boolean => s.phase === 'p3';
  const speed = (): number => (p3() ? 7 : r.speed);
  const inReach = (c: EncounterContext): boolean => !!s.yama && c.world.inMeleeRange({ ...s.yama.tile, size: 5 }, { ...c.world.player.tile, size: 1 });
  const immuneTo = (e: Element, tick: number): boolean => s.immune[e] >= tick;
  const wretchedMin = (max: number): number => (r.wretched && s.yama ? Math.floor(max * (1 - s.yama.hp / s.maxHp)) : 0);

  const typeless = (c: EncounterContext, label: string, max: number, applyTick: number, min = 0): void => {
    const spec: HitSpec = { source: yamaRef(), target: PLAYER, style: 'typeless', minHit: min, maxHit: max, prayerTick: applyTick, applyTick, accuracy: 'always', blockedByPrayer: false, capped: false, label };
    c.queueHit(spec);
  };
  /** Waves and crashes turn protection prayers off and lock them briefly (lock length UNVERIFIED, yama.md 4.2). */
  const injure = (c: EncounterContext): void => {
    c.message(MESSAGES.injured);
    for (const p of PROTECT) c.disablePrayer(p, c.now + 1, MESSAGES.injured);
  };

  // ---- glyphs (yama.md 3) ----

  const placeGlyphs = (c: EncounterContext): void => {
    s.glyphs = [...GLYPHS_A.map((tile) => ({ tile, element: s.firstSpec, used: false, respawn: -1 })), ...GLYPHS_B.map((tile) => ({ tile, element: other(s.firstSpec), used: false, respawn: -1 }))];
    for (const g of s.glyphs) c.addLoc({ id: g.element === 'fire' ? LOC.fire : LOC.shadow, tile: g.tile, shape: LOC_SHAPE, rotation: 0 });
  };
  const fadeGlyphs = (c: EncounterContext): void => {
    for (const g of s.glyphs) c.addLoc({ id: LOC.used, tile: g.tile, shape: LOC_SHAPE, rotation: 0 });
    s.glyphs = [];
  };
  const glyphTick = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    for (const g of s.glyphs) {
      if (g.used && r.cycle === 3 && g.respawn >= 0 && c.now >= g.respawn) {
        // Contracts: "glyphs respawn faster" [W]; 20 ticks UNVERIFIED.
        g.used = false;
        c.addLoc({ id: g.element === 'fire' ? LOC.fire : LOC.shadow, tile: g.tile, shape: LOC_SHAPE, rotation: 0 });
      }
      if (g.used || p.x !== g.tile.x + 1 || p.y !== g.tile.y + 1) continue;
      g.used = true;
      g.respawn = c.now + 20;
      s.immune[g.element] = c.now + r.glyphImmunity;
      c.addLoc({ id: g.element === 'fire' ? LOC.fireFade : LOC.shadowFade, tile: g.tile, shape: LOC_SHAPE, rotation: 0 });
      at(c.now + 1, (cc) => cc.addLoc({ id: LOC.used, tile: g.tile, shape: LOC_SHAPE, rotation: 0 }));
      c.spotAnim(PLAYER, g.element === 'fire' ? SPOT.fireImmune : SPOT.shadowImmune, 0);
      c.message(MESSAGES.absorb(g.element));
      const d = s.yama ? c.world.distance({ ...s.yama.tile, size: 5 }, { ...g.tile, size: 3 }) : 9;
      // Shadow drains 1 from 5 tiles out (R 49 shadow glyphs in 43 duo kills: a fall of 1 in 24 of 33, 2 in 8).
      const pen = (g.element === 'shadow' && d >= 5 ? 1 : DAMAGE.glyph[Math.min(d, 4)]!) * r.glyphPenalty;
      if (g.element === 'fire') typeless(c, 'Glyph of Fire', pen, c.now, pen);
      else c.drainPrayer(pen);
      const until = s.immune[g.element];
      at(until, (cc) => void (s.immune[g.element] === until && cc.message(MESSAGES.fades(g.element))));
      log(c, `absorb ${g.element}`);
    }
  };

  // ---- attacks (yama.md 2) ----

  const auto = (c: EncounterContext, e: Element): void => {
    const style = STYLE_OF[e];
    const max = contract ? DAMAGE.autoContract : DAMAGE.auto;
    const hit = c.now + TIMING.autoHit;
    c.playSeq(yamaRef(), SEQ.cast, 30);
    c.spotAnim(yamaRef(), style === 'ranged' ? SPOT.rangedCast : SPOT.magicCast, 0, 30);
    c.spotAnim(PLAYER, style === 'ranged' ? SPOT.rangedOnPlayer : SPOT.magicOnPlayer, 0);
    const prayedMax = r.prayerSevered ? 0 : p3() ? Math.max(DAMAGE.autoPrayedP3, Math.floor(max * r.pierce)) : Math.floor(max * r.pierce);
    const spec: HitSpec = {
      source: yamaRef(), target: PLAYER, style, maxHit: max, minHit: wretchedMin(max), prayed: prayedMax > 0 ? { minHit: 0, maxHit: prayedMax } : undefined,
      prayerTick: hit, applyTick: hit, accuracy: 'roll', blockedByPrayer: prayedMax === 0, capped: false, label: `Yama ${style}`,
    };
    c.queueHitIf(spec, () => immuneTo(e, hit));
    at(hit, (cc) => void (immuneTo(e, hit) && cc.message(MESSAGES.absorbs(e))));
    s.shots.push({ style, tick: hit });
    log(c, `auto ${style}`);
    if (r.crashAfterAuto && !p3()) at(c.now + 4 - TIMING.crashFirst, (cc) => crash(cc, 1, false));
  };

  const melee = (c: EncounterContext): void => {
    const max = contract ? DAMAGE.autoContract : DAMAGE.auto;
    const hit = c.now + TIMING.meleeHit;
    c.playSeq(yamaRef(), SEQ.melee);
    c.face(s.yama!, PLAYER);
    const prayedMax = r.prayerSevered ? 0 : Math.max(p3() ? DAMAGE.meleePrayedP3 : DAMAGE.meleePrayed, Math.floor(max * r.pierce));
    c.queueHit({
      source: yamaRef(), target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: max, minHit: wretchedMin(max), prayed: prayedMax > 0 ? { minHit: 0, maxHit: prayedMax } : undefined,
      prayerTick: hit, applyTick: hit, accuracy: 'roll', blockedByPrayer: prayedMax === 0, capped: false, label: 'Yama melee',
    });
    s.shots.push({ style: 'melee', tick: hit });
    log(c, 'melee');
    // P3: a melee summons a flare [W] [REC] (MEL and a flare on the same tick).
    if (p3()) summonFlares(c, 1, false);
  };

  const special = (c: EncounterContext, e: Element): void => {
    s.specs++;
    s.autoElement = e;
    s.nextSpec = other(e);
    if (s.phase === 'p2') return p2Special(c, e);
    const land = c.now + (contract ? TIMING.specLandContract : TIMING.specLand);
    c.playSeq(yamaRef(), SEQ.special);
    c.spotAnim(yamaRef(), e === 'fire' ? SPOT.fireSpecCast : SPOT.shadowSpecCast, 0);
    c.projectile({ spotAnimId: e === 'fire' ? SPOT.fireSpecProj : SPOT.shadowSpecProj, source: yamaRef(), sourceTile: { ...s.yama!.tile, x: s.yama!.tile.x + 2, y: s.yama!.tile.y + 2 }, target: PLAYER, startCycle: 65, endCycle: 30 * (land - c.now), startHeight: 2000, endHeight: 0, slope: 60, progress: 100 });
    c.message(e === 'fire' ? MESSAGES.fireSpec : MESSAGES.shadowSpec);
    s.specInFlight = { element: e, land };
    at(land, (cc) => {
      s.specInFlight = null;
      if (immuneTo(e, land)) return cc.message(MESSAGES.absorbs(e));
      if (e === 'fire') cc.spotAnim(PLAYER, SPOT.fireSpecImpact, 0);
      typeless(cc, e === 'fire' ? 'Yama fire special' : 'Yama shadow special', contract ? DAMAGE.specialContract : DAMAGE.special, land);
    });
    log(c, `special ${e}`);
  };

  /** P2: Meteor Strike (fire) or Shadow Stomp (shadow) (yama.md 4.1). */
  const p2Special = (c: EncounterContext, e: Element): void => {
    c.playSeq(yamaRef(), SEQ.stomp);
    if (e === 'fire') {
      c.say(s.yama!, pick(SAY.meteor));
      c.spotAnim(yamaRef(), SPOT.meteorCast, 0);
      const hit = c.now + TIMING.meteorHit;
      s.specInFlight = { element: e, land: hit };
      at(c.now + TIMING.meteorNpc, (cc) => {
        cc.message(MESSAGES.fireSpec);
        const centre = cc.world.player.tile;
        const npc = cc.spawnNpc(meteorSpawn(centre));
        cc.playSeq(refOf(npc), SEQ.meteor);
        cc.spotAnim(refOf(npc), SPOT.meteorFall, 0);
        s.meteor = { npc, centre, hit };
      });
      at(hit, (cc) => {
        s.specInFlight = null;
        const m = s.meteor;
        if (!m) return;
        cc.soundAt(m.centre, SOUND.meteor, 15);
        if (immuneTo('fire', hit)) return cc.message(MESSAGES.absorbs('fire'));
        const d = cheb(cc.world.player.tile, m.centre);
        if (d > 3) return;
        const max = DAMAGE.meteor[d]!;
        typeless(cc, 'Yama meteor', max, hit, d <= 1 ? max : 0);
        at(hit + 1, (c2) => {
          c2.message(MESSAGES.alight);
          for (let i = 0; i < DAMAGE.burnHits; i++) at(hit + 1 + i * DAMAGE.burnEvery, (c3) => typeless(c3, 'Burn', 1, c3.now, 1));
        });
      });
      at(c.now + TIMING.meteorGone, (cc) => {
        if (s.meteor) cc.despawnNpc(s.meteor.npc);
        s.meteor = null;
      });
      log(c, 'meteor');
      return;
    }
    c.say(s.yama!, pick(SAY.stomp));
    c.spotAnim(yamaRef(), SPOT.stompCast, 0);
    const hit = c.now + TIMING.stompHit;
    s.specInFlight = { element: e, land: hit };
    at(c.now + 2, (cc) => cc.message(MESSAGES.shadowStomp));
    at(hit, (cc) => {
      s.specInFlight = null;
      if (immuneTo('shadow', hit)) return cc.message(MESSAGES.absorbs('shadow'));
      cc.spotAnim(PLAYER, SPOT.stompOnPlayer, 0);
      typeless(cc, 'Yama shadow stomp', DAMAGE.stomp, hit);
      cc.drainPrayer(DAMAGE.stompDrain);
      cc.holdPlayer(hit + 1, false);
      cc.message(MESSAGES.binds);
    });
    log(c, 'stomp');
  };

  // ---- void flares (yama.md 5) ----

  const summonFlares = (c: EncounterContext, count: number, cast: boolean): void => {
    if (cast) c.playSeq(yamaRef(), SEQ.cast);
    const pairs = count >= 4 ? [...FLARE_PAIRS] : [pick(FLARE_PAIRS)];
    const tiles = pairs.flatMap((p) => [...p]).filter((tl) => !s.flares.some((f) => !f.npc.dead && same(f.npc.tile, tl)));
    const half = (i: number): boolean => p3() ? true : count >= 4 && i >= 2;
    const spawn = (cc: EncounterContext): void => {
      if (!inFight()) return;
      tiles.slice(0, count).forEach((tile, i) => {
        const full = r.flareHp ?? FLARE_HP;
        const hp = r.flareHp ?? (half(i) ? Math.floor(FLARE_HP / 2) : FLARE_HP);
        const npc = cc.spawnNpc(flareSpawn(tile, Math.min(full, hp)));
        cc.playSeq(refOf(npc), SEQ.flareSpawn);
        const fuse = p3() ? TIMING.flareFuseP3 : TIMING.flareFuse;
        s.flares.push({ npc, element: i % 2 === 0 ? 'fire' : 'shadow', maxHp: FLARE_HP, explode: cc.now + fuse });
      });
      log(cc, `flares ${count}`);
    };
    if (cast) at(c.now + TIMING.flareAfterCast, spawn);
    else spawn(c);
  };

  const flareTick = (c: EncounterContext): void => {
    for (const f of [...s.flares]) {
      if (f.npc.dead || c.now !== f.explode) continue;
      const ref = refOf(f.npc);
      c.playSeq(ref, SEQ.flareExplode);
      c.spotAnim(ref, f.element === 'fire' ? SPOT.flareFireBlast : SPOT.flareShadowBlast, 0);
      c.spotAnim(PLAYER, f.element === 'fire' ? SPOT.flareFireOnPlayer : SPOT.flareShadowOnPlayer, 0, 30);
      const share = f.npc.hp / f.maxHp;
      const full = p3() ? DAMAGE.flareP3 : DAMAGE.flare;
      const dmg = Math.max(1, Math.round(full * share * (p3() ? 2 : 1)));
      at(c.now + 1, (cc) => {
        if (immuneTo(f.element, cc.now)) return cc.message(MESSAGES.absorbs(f.element));
        if (r.flareLethal) typeless(cc, 'Void flare', 150, cc.now, 150);
        else typeless(cc, 'Void flare', dmg, cc.now, Math.max(0, dmg - 2));
        // The heal scales with the flare's health [W]; equal to its damage UNVERIFIED.
        if (s.yama && !s.yama.dead && inFight()) cc.heal(s.yama, dmg, true);
      });
      at(c.now + 2, (cc) => {
        if (!f.npc.dead) cc.despawnNpc(f.npc);
        s.flares = s.flares.filter((x) => x !== f);
      });
    }
  };
  const clearFlares = (c: EncounterContext): void => {
    for (const f of s.flares) if (!f.npc.dead) c.despawnNpc(f.npc);
    s.flares = [];
  };

  // ---- hazards (yama.md 4) ----

  const wave = (c: EncounterContext, spot: number): void => {
    for (const tl of floorTiles()) c.mapAnim(tl, spot, 0, 15 * waveHalfTicks(spot, tl.x, tl.y));
    s.waves.push({ spot, spawn: c.now });
    log(c, `wave ${spot}`);
  };
  /** Tick a wave reaches a tile; standing on it at the end of the tick before is a hit [PL] (16 of 17 recorded hits). */
  const waveDue = (w: Wave, x: number, y: number): number => w.spawn + Math.floor(waveHalfTicks(w.spot, x, y) / 2);
  const waveTick = (c: EncounterContext): void => {
    s.waves = s.waves.filter((w) => c.now - w.spawn <= 30);
    const p = c.world.player.tile;
    if (!onFloor(p.x, p.y)) return;
    for (const w of s.waves) {
      if (waveDue(w, p.x, p.y) !== c.now) continue;
      typeless(c, 'Shadow wave', contract ? DAMAGE.waveContract : DAMAGE.wave, c.now);
      injure(c);
    }
  };

  const streaks = (c: EncounterContext): void => {
    const rows = [...FLOOR_ROWS].sort(() => rng().next() - 0.5).slice(0, STREAK_ROWS).map(([y, runs]) => ({ y, a: runs[0]![0], b: runs[runs.length - 1]![1] })).sort((a, b) => a.y - b.y);
    const west = rng().int(1) === 0;
    rows.forEach((row, i) => {
      const dir: 1 | -1 = (i % 2 === 0) === west ? 1 : -1;
      const x0 = dir === 1 ? row.a - 1 : row.b + 1;
      s.streaks.push({ y: row.y, dir, x0, spawn: c.now, head: x0, covered: [x0] });
    });
    log(c, 'streaks');
  };
  const streakTick = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    const still = same(p, c.world.player.prevTile);
    for (const st of [...s.streaks]) {
      const age = c.now - st.spawn;
      if (age < STREAK_WAIT) {
        st.covered = [st.x0];
        c.mapAnim({ x: st.x0, y: st.y, plane: 0 }, SPOT.streak, 0, 15);
      } else {
        const steps = age === STREAK_WAIT ? 1 : 2;
        st.covered = Array.from({ length: steps }, (_, i) => st.head + st.dir * (i + 1));
        st.head += st.dir * steps;
        st.covered.forEach((x, i) => c.mapAnim({ x, y: st.y, plane: 0 }, SPOT.streak, 0, steps === 1 ? 30 : 15 * (i + 1)));
      }
      if (st.y === p.y && st.covered.includes(p.x) && age >= STREAK_WAIT && still) {
        typeless(c, 'Fire streak', DAMAGE.streak, c.now);
        c.message(MESSAGES.seared);
        c.holdPlayer(c.now + 1, false);
      }
      if (st.head < 1486 || st.head > 1520) s.streaks = s.streaks.filter((x) => x !== st);
    }
  };

  /** Shadow crash: `sets` fireball lines on the player, 3 ticks apart (yama.md 4.3). */
  const crash = (c: EncounterContext, sets: number, cast: boolean): void => {
    if (cast) c.playSeq(yamaRef(), SEQ.cast);
    const card: CrashLine[] = rng().int(1) === 0 ? ['ew', 'ns'] : ['ns', 'ew'];
    const diag: CrashLine[] = rng().int(1) === 0 ? ['nwse', 'nesw'] : ['nesw', 'nwse'];
    const lines: CrashLine[] = [card[0]!, diag[0]!, card[1]!, diag[1]!, card[0]!];
    for (let i = 0; i < sets; i++) {
      const fire = c.now + TIMING.crashFirst + i * TIMING.crashEvery;
      at(fire, (cc) => {
        if (!inFight()) return;
        const centre = cc.world.player.tile;
        const line = lines[i]!;
        cc.mapAnim(centre, SPOT.crashBall, 0, 0);
        for (const [dx, dy] of crashSides(line)) cc.mapAnim({ ...centre, x: centre.x + dx, y: centre.y + dy }, SPOT.crashBall, 0, 3);
        const shadows = crashShadows(line);
        const tiles = shadows.map((d) => ({ ...centre, x: centre.x + d.dx, y: centre.y + d.dy }));
        const check = fire + TIMING.crashShadow;
        s.crashes.push({ centre, tiles, fire, check });
        at(check, (c2) => {
          s.crashes = s.crashes.filter((x) => x.check !== check || !same(x.centre, centre));
          for (const d of shadows) c2.mapAnim({ ...centre, x: centre.x + d.dx, y: centre.y + d.dy }, SPOT.crashShadow, 0, d.delay);
          const p = c2.world.player.tile;
          if (tiles.some((tl) => same(tl, p))) {
            typeless(c2, 'Shadow crash', contract ? DAMAGE.crashContract : DAMAGE.crash, c2.now);
            injure(c2);
          }
        });
      });
    }
    log(c, `crash ${sets}`);
  };

  /** The hazard before a P1 / P2 special: the special's element [REC] (yama.md 4). */
  const hazard = (c: EncounterContext, e: Element, slotTick: number): void => {
    if (e === 'shadow') {
      const firstWave = rng().int(1) === 0 ? 3265 : 3266;
      at(slotTick - 2, (cc) => inFight() && wave(cc, firstWave));
      if (s.phase === 'p2' || contract === 'Forfeit Breath' || contract === 'Familiar Acquisition') at(slotTick + 2, (cc) => inFight() && wave(cc, firstWave === 3265 ? 3266 : 3265));
    } else {
      at(slotTick - 1, (cc) => inFight() && streaks(cc));
      if (s.phase === 'p2') at(slotTick + 13, (cc) => inFight() && streaks(cc));
    }
  };

  // ---- the attack slot (yama.md 2) ----

  const slotTick = (k: number): number => s.slotBase + k * speed();
  const isSpecSlot = (k: number): boolean => k >= 1 && (k - 1) % r.cycle === 0;

  const doSlot = (c: EncounterContext): void => {
    const yama = s.yama!;
    const k = s.slot++;
    s.nextSlot = slotTick(s.slot);
    if (s.phase !== 'p3') {
      const thr = s.phase === 'p1' ? thr1 : thr2;
      if (s.portalFlag) return portal(c);
      if (yama.hp <= thr * s.maxHp) s.portalFlag = true;
      if (isSpecSlot(k)) {
        const e = s.nextSpec;
        const flareTurn = e === 'shadow' && s.specs >= 1 && !s.flaresDone && r.flareEvery === 0 && rng().int(1) === 0;
        if (flareTurn) {
          s.flaresDone = true;
          s.nextSpec = other(e);
          summonFlares(c, r.flares, true);
        } else special(c, e);
        // The hazard before the next special.
        const nk = k + r.cycle;
        hazard(c, s.nextSpec, slotTick(nk));
        return;
      }
      if (inReach(c)) return melee(c);
      return auto(c, s.autoElement);
    }
    // Phase 3 [REC] (yama.md 2.4).
    const sl = p3Slot(k, !!contract);
    if (sl.waves) {
      wave(c, 3265);
      wave(c, 3266);
    }
    if (sl.flares) summonFlares(c, contract === 'Acquisition' || contract === 'Bloodied Blows' ? 4 : 2, false);
    const sets = contract === 'Acquisition' ? 5 : 3;
    if (inReach(c)) return melee(c);
    if (sl.crash === 'replace') return crash(c, sets, true);
    if (sl.crash === 'with') crash(c, sets, false);
    auto(c, s.autoElement);
    s.autoElement = other(s.autoElement);
  };

  // ---- phases ----

  const startArena = (c: EncounterContext, phase: 'p1' | 'p2' | 'p3', land: number): void => {
    s.phase = phase;
    s.phaseStart = land;
    s.slot = 0;
    s.specs = 0;
    s.flaresDone = false;
    s.portalFlag = false;
    s.chase = r.alwaysMelee;
    s.nextSpec = s.firstSpec;
    s.autoElement = phase === 'p3' ? s.firstSpec : other(s.firstSpec);
    s.slotBase = land + (phase === 'p1' ? TIMING.firstSlotP1 : TIMING.firstSlotLater);
    s.nextSlot = s.slotBase;
    if (phase === 'p3' && s.yama) {
      // Phase 3 defence bonuses [W]: a new form with the same hp (no engine command changes stats).
      const hp = s.yama.hp;
      c.despawnNpc(s.yama);
      s.yama = c.spawnNpc({ ...yamaSpawn(contract, hp), combat: yamaCombat(contract, true) });
      c.setTarget(s.yama, PLAYER);
    }
    if (phase !== 'p3') at(land + (phase === 'p1' ? TIMING.glyphsAfterSummon : TIMING.glyphsAfterLand), (cc) => placeGlyphs(cc));
    if (r.flareEvery > 0) {
      const first = FLARE_EVERY_FIRST[phase] - TIMING.flareAfterCast;
      for (let k = 0; k < 40; k++) at(land + first + k * r.flareEvery, (cc) => s.phase === phase && summonFlares(cc, 2, true));
    }
    log(c, `start ${phase}`);
  };

  const portal = (c: EncounterContext): void => {
    const next = s.phase === 'p1' ? 'judge1' : 'judge2';
    s.phase = next;
    s.nextSlot = -1;
    c.say(s.yama!, pick(SAY.portal));
    c.playSeq(yamaRef(), SEQ.portal);
    c.spotAnim(yamaRef(), SPOT.portal, 0);
    c.spotAnim(PLAYER, SPOT.portalPlayer, 0);
    s.waves = [];
    s.streaks = [];
    s.crashes = [];
    at(c.now + TIMING.portalFade, (cc) => {
      fadeGlyphs(cc);
      cc.playSeq(PLAYER, SEQ.playerPortal);
      clearFlares(cc);
    });
    at(c.now + TIMING.portalTele, (cc) => startJudge(cc));
    log(c, 'portal');
  };

  const startJudge = (c: EncounterContext): void => {
    c.placePlayer(JUDGE_LAND);
    c.playSeq(PLAYER, SEQ.playerLand);
    c.spotAnim(PLAYER, SPOT.landPlayer, 0);
    s.judge = c.spawnNpc(judgeSpawn());
    s.judgeLand = c.now;
    s.judgeAttacks = 0;
    s.judgeProtect = 'melee';
    c.setNpcOverhead(s.judge, 'melee');
    c.setTarget(s.judge, PLAYER);
    // The stones are hopped for you on the recorded ticks (the game needs a Jump click per stone, yama.md 6).
    c.holdPlayer(c.now + STONES[STONES.length - 1]!.at - 1, false);
    for (const st of STONES) {
      at(c.now + st.at, (cc) => {
        cc.placePlayer(st.tile);
        if (st !== STONES[STONES.length - 1]) cc.playSeq(PLAYER, SEQ.playerHop);
      });
    }
    log(c, 'judge');
  };

  const judgeAttackDue = (n: number): number => {
    if (contract) return s.judgeLand + JUDGE.firstAttack + n * JUDGE.contractEvery;
    const early = Math.min(n, JUDGE.earlyCount - 1);
    return s.judgeLand + JUDGE.firstAttack + early * JUDGE.earlyEvery + Math.max(0, n - (JUDGE.earlyCount - 1)) * JUDGE.every;
  };

  const judgeTick = (c: EncounterContext): void => {
    const j = s.judge;
    if (!j || j.dead) return;
    c.boostNextPlayerHit(c.now + 1);
    // Fire spells fall a tile a tick (visual: the hops pass between them, yama.md 6).
    for (const sp of [...s.spells]) {
      if (sp.npc.dead) continue;
      if (sp.npc.tile.y <= SPELL_BOTTOM) {
        c.despawnNpc(sp.npc);
        s.spells = s.spells.filter((x) => x !== sp);
      } else c.moveNpc(sp.npc, { ...sp.npc.tile, y: sp.npc.tile.y - 1 }, 'walk');
    }
    if (c.now !== judgeAttackDue(s.judgeAttacks)) return;
    const n = ++s.judgeAttacks;
    c.playSeq(refOf(j), SEQ.judgeAttack);
    log(c, `judge attack ${n}`);
    // Fireball once you stand on the last stone (end of the tick before): spells on the first 3 attacks at the
    // recorded hops (R 73 of 73 attacks from the 3rd with the player there, 11 of 11 spells without).
    const hopping = c.now - 1 < s.judgeLand + STONES[STONES.length - 2]!.at;
    if (hopping && !contract) {
      const cols = [...SPELL_COLUMNS].sort(() => rng().next() - 0.5).slice(0, 2);
      for (const x of cols) s.spells.push({ npc: c.spawnNpc(spellSpawn(x)) });
    } else {
      const p = c.world.player.tile;
      const targets = contract ? [p, c.world.player.prevTile] : [p];
      for (const tile of targets) {
        const land = c.now + JUDGE.bombTicks;
        c.projectileToTile({ spotAnimId: SPOT.judgeBomb, source: refOf(j), sourceTile: JUDGE_CENTRE, targetTile: tile, startCycle: 0, endCycle: 30 * JUDGE.bombTicks, startHeight: 345, endHeight: 0, slope: 30, progress: 128 });
        c.mapAnim(tile, SPOT.judgeBombWarn, 0, 30);
        c.mapAnim(tile, SPOT.judgeBombLand, 0, 120);
        s.bombs.push({ tile, land });
        at(land, (cc) => {
          s.bombs = s.bombs.filter((b) => b.land !== land || !same(b.tile, tile));
          if (same(cc.world.player.tile, tile) && s.judge && !s.judge.dead) typeless(cc, 'Judge fire bomb', JUDGE.bombMax, cc.now);
        });
      }
    }
    if ((JUDGE.shakeOn as readonly number[]).includes(n)) typeless(c, 'Cavern shake', JUDGE.shake[1], c.now, JUDGE.shake[0]);
  };

  const judgeDeath = (c: EncounterContext, j: NpcState): void => {
    const next = s.phase === 'judge1' ? 'p2' : 'p3';
    c.playSeq(refOf(j), SEQ.judgeDeath);
    at(c.now + 1, (cc) => cc.spotAnim(PLAYER, SPOT.portalPlayer, 0));
    for (const sp of s.spells) if (!sp.npc.dead) c.despawnNpc(sp.npc);
    s.spells = [];
    s.bombs = [];
    at(c.now + JUDGE.despawnAfter, (cc) => {
      cc.despawnNpc(j);
      s.judge = null;
      if (s.yama) cc.moveNpc(s.yama, YAMA_TILE, 'teleport');
    });
    at(c.now + JUDGE.returnAfter, (cc) => {
      cc.placePlayer(PLAYER_START);
      cc.playSeq(PLAYER, SEQ.playerLand);
      cc.spotAnim(PLAYER, SPOT.landPlayer, 0);
      startArena(cc, next, cc.now);
    });
    log(c, 'judge dead');
  };

  // ---- controllers ----

  const yamaController: NpcController = {
    tick(npc, c) {
      if (s.phase !== 'p1' && s.phase !== 'p2') return;
      if (c.now === s.nextSlot || c.now + 1 === s.nextSlot) return;
      // Melee stance: he walks to you; ranged / magic stance: he stays [W] (yama.md 2.3).
      if ((s.chase || r.alwaysMelee) && !inReach(c)) c.stepToward(npc, c.world.player.tile);
    },
    modifyIncoming(npc, hit) {
      if (!inFight()) return 0;
      if (hit.source.kind === 'player') s.chase = r.alwaysMelee || hit.style === 'melee';
      // After the threshold, 50% damage resistance until the portal [W].
      if (s.phase !== 'p3') {
        const thr = s.phase === 'p1' ? thr1 : thr2;
        if (npc.hp <= thr * s.maxHp) return Math.floor(hit.damage / 2);
      }
      return hit.damage;
    },
    onDeath(npc, c) {
      s.phase = 'dying';
      s.nextSlot = -1;
      c.playSeq(refOf(npc), SEQ.despawn);
      c.spotAnim(refOf(npc), SPOT.despawn, 0);
      clearFlares(c);
      s.waves = [];
      s.streaks = [];
      s.crashes = [];
      at(c.now + 5, (cc) => {
        cc.message(MESSAGES.success);
        s.phase = 'won';
        s.wonTick = cc.now;
      });
      log(c, 'dead');
    },
  };

  const flareController: NpcController = {
    tick() {},
    onDeath(npc, c) {
      c.playSeq(refOf(npc), SEQ.flareDie);
      s.flares = s.flares.filter((f) => f.npc !== npc);
      at(c.now + 3, (cc) => cc.despawnNpc(npc));
    },
  };

  const judgeController: NpcController = {
    tick() {},
    // Prays ranged always plus the style you last used (melee first) [W]; you always hit its max (boostNextPlayerHit).
    modifyIncoming(_npc, hit, c) {
      if (hit.source.kind !== 'player') return hit.damage;
      if (hit.style === 'ranged' || hit.style === s.judgeProtect) return 0;
      if (hit.style === 'melee' || hit.style === 'magic') {
        s.judgeProtect = hit.style;
        if (s.judge) c.setNpcOverhead(s.judge, hit.style === 'melee' ? 'melee' : 'magic');
      }
      return hit.damage;
    },
    onDeath(npc, c) {
      judgeDeath(c, npc);
    },
  };

  // ---- start ----

  s.yama = ctx.spawnNpc(yamaSpawn(contract, r.hitpoints));
  ctx.placePlayer(PLAYER_START);
  ctx.playSeq(refOf(s.yama), SEQ.summon);
  ctx.spotAnim(refOf(s.yama), SPOT.summon, 0);
  ctx.setTarget(s.yama, PLAYER);
  ctx.message(pick(SAY.start), 'npc', 'Yama');
  if (r.rangeDelta) ctx.modifyPlayer({ attackRangeDelta: r.rangeDelta });
  if (r.breath) ctx.setBossBarExtra({ value: s.breath, max: BREATH.max });
  startArena(ctx, 'p1', ctx.now);

  const jumpTo = (c: EncounterContext, phase: 'p2' | 'p3'): void => {
    schedule.length = 0;
    clearFlares(c);
    if (s.judge && !s.judge.dead) c.despawnNpc(s.judge);
    s.judge = null;
    s.waves = [];
    s.streaks = [];
    s.crashes = [];
    s.shots = [];
    for (const sp of s.spells) if (!sp.npc.dead) c.despawnNpc(sp.npc);
    s.spells = [];
    fadeGlyphs(c);
    const share = phase === 'p2' ? thr1 : thr2;
    if (s.yama) {
      c.setNpcHp(s.yama, Math.floor(share * s.maxHp));
      c.moveNpc(s.yama, YAMA_TILE, 'teleport');
    }
    c.placePlayer(PLAYER_START);
    startArena(c, phase, c.now);
  };

  return {
    state: s,
    opts,
    onTickStart(c) {
      for (const e of schedule.filter((ev) => ev.tick === c.now)) e.run(c);
      for (let i = schedule.length - 1; i >= 0; i--) if (schedule[i]!.tick <= c.now) schedule.splice(i, 1);
      s.shots = s.shots.filter((x) => x.tick >= c.now);
      if (c.world.player.dead) return;
      if (s.phase === 'p1' || s.phase === 'p2') glyphTick(c);
      flareTick(c);
      waveTick(c);
      streakTick(c);
      judgeTick(c);
      if (inFight() && s.yama && !s.yama.dead && c.now === s.nextSlot) doSlot(c);
      if (r.prayerSevered) {
        // Protection prayers are forced off two ticks after activation [W].
        for (const p of PROTECT) {
          if (!c.world.player.prayers.has(p)) prayerOn.delete(p);
          else if (!prayerOn.has(p)) prayerOn.set(p, c.now);
          else if (c.now - prayerOn.get(p)! >= 2) {
            c.disablePrayer(p, c.now - 1, '');
            prayerOn.delete(p);
          }
        }
      }
      if (r.breath && inFight() && c.now > 0 && c.now % BREATH.every === 0) setBreath(c, s.breath - 1);
    },
    controller(npc) {
      if (s.yama && npc.index === s.yama.index) return yamaController;
      if (s.judge && npc.index === s.judge.index) return judgeController;
      if (s.flares.some((f) => f.npc.index === npc.index)) return flareController;
      return undefined;
    },
    status: () => (s.phase === 'won' ? 'won' : 'running'),
    overlay: (w: World): readonly OverlayItem[] => yamaOverlay(s, w, opts),
    practice(id, c) {
      if (id === 'p2' || id === 'p3') jumpTo(c, id);
    },
    onPacket(packet: InputPacket, c) {
      if (!r.blockConsumables || packet.kind !== 'inv') return false;
      const item = c.world.player.inventory[packet.slot];
      if (!item || !CONSUMABLES.has(item.id) || packet.op > 1) return false;
      // Familiar Acquisition: no healing or prayer from consumables [W]; message wording UNVERIFIED.
      c.message("Yama's contract forbids you from doing that.");
      return true;
    },
    onPlayerHit(damage, _label, c) {
      if (r.breath && damage > 0) setBreath(c, s.breath - damage);
    },
  };

  function setBreath(c: EncounterContext, v: number): void {
    s.breath = Math.max(0, v);
    c.setBossBarExtra({ value: s.breath, max: BREATH.max });
    if (s.breath === 0 && !c.world.player.dead) c.killPlayer('Out of breath (Contract of Forfeit Breath)');
  }
}
