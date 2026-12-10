// Nex and her four mages in the Ancient Prison (docs/bosses/nex.md). Solo: one player; what grows with the team (reaver
// count, targeting) is listed there as UNVERIFIED.

import {
  Collision, type ActorRef, type EncounterContext, type EncounterInstance, type EncounterOptions, type NpcController, type NpcState,
  type Prayer, type Tile, type World,
} from '../../shared';
import {
  ATTACK_SPEED, ATTACKS_PER_SPECIAL, CENTRE_SW, CHOKE, CONTAIN, CURSE_ATTACKS, CURSE_ORDER, DARKNESS, DASH, DASH_ENDS, DEFLECT_BACK,
  FREEZE, IMMUNE_MARGIN, INTRO, INTRO_FACE, LEECH, LOC, LOC_SHAPE, MAGE_DESPAWN, MAGE_FIRST, MAGE_NO_PROJ_TICKS, MAGES, MAX_HIT,
  MSG, NEX_FLIGHT, NEX_HEIGHTS, NEXT_PHASE_DELAY, NPC, PHASE_FIRST, PHASE_SPECIALS, PHASES, PLAYER_START, PRAYED_KEEP, PRISON,
  REAVER_FIRST, REAVER_FLIGHT, REAVER_OFFSET, SACRIFICE, SAY, SEQ, SIPHON, SMASH, SOUL_SPLIT_HEAL, SOUND, SOUND_DELAY, SPECIAL_RECOVER,
  SPOT, THRESHOLD, WRATH, ZAROS_EXTRA, ZAROS_HEAL, MAGE_FLIGHT, failSay, hitTicks, mageFlightEnd, mageSpawn, nexFlightEnd, nexSpawn,
  reaverSpawn, type Curse, type MageId, type Phase, type Special,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const footprint = (n: NpcState) => ({ ...n.tile, size: n.spawn.size });
const playerArea = (w: World) => ({ ...w.player.tile, size: 1 });
const centreOf = (n: NpcState): Tile => ({ x: n.tile.x + 1, y: n.tile.y + 1, plane: n.tile.plane });
const cheb = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const PROTECT: readonly Prayer[] = ['protect_from_melee', 'protect_from_missiles', 'protect_from_magic'];

/** Option ids (index.ts lists them). */
export const START_OPTION = 'startPhase';
export const INTRO_OPTION = 'intro';
export const START_CHOICES = ['Smoke', 'Shadow', 'Blood', 'Ice', 'Zaros'] as const;

export interface NexOptions { readonly start: Phase; readonly intro: boolean }

/** A missing value is the default (Smoke, with the intro), so tests start plain. */
export function readOptions(o: EncounterOptions): NexOptions {
  const i = START_CHOICES.indexOf(o[START_OPTION] as (typeof START_CHOICES)[number]);
  return { start: PHASES[Math.max(0, i)]!, intro: o[INTRO_OPTION] !== false };
}

export type ActionKind = 'melee' | 'magic' | 'ranged' | Special;
export interface ActionLog { readonly tick: number; readonly phase: Phase; readonly kind: ActionKind; readonly land: number }

export interface NexState {
  nex: NpcState;
  mages: Map<MageId, NpcState>;
  reavers: NpcState[];
  phase: Phase | 'intro';
  /** Mage made attackable by "<mage>, don't fail me!". */
  vulnerable: MageId | null;
  nextAction: number;
  /** Attacks since the last special (a phase opens with a special). */
  sinceSpecial: number;
  /** Which of the phase's two specials comes next. */
  specialIndex: number;
  /** Damage on Nex heals her until this tick (Blood Siphon). */
  siphonUntil: number;
  /** Nex is immune through this tick (Smoke Dash). */
  immuneUntil: number;
  darkness: boolean;
  darkTicks: number;
  engulfed: boolean;
  chokeUntil: number;
  curse: Curse;
  zarosAttacks: number;
  /** Tick she said "Taste my wrath!", and the tick the fight ended. */
  wrathTick: number | null;
  wonTick: number | null;
  actions: ActionLog[];
  phaseStarts: { phase: Phase; tick: number }[];
  /** Practice: the next action is the phase's next special. */
  forceSpecial: boolean;
}

export interface NexInstance extends EncounterInstance { readonly state: NexState }

function walkable(w: World, x: number, y: number, plane: number): boolean {
  return (w.collision.flags(x, y, plane) & Collision.BlockMovementFull) === 0;
}

/** The bridge Smoke Dash runs down: the one the player stands on, else the nearest end (UNVERIFIED rule). */
export function dashEnd(p: Tile): Tile {
  const c = CENTRE_SW;
  if (p.y >= c.y && p.y <= c.y + 2 && (p.x < c.x || p.x > c.x + 2)) return p.x < c.x ? DASH_ENDS.west : DASH_ENDS.east;
  if (p.x >= c.x && p.x <= c.x + 2 && (p.y < c.y || p.y > c.y + 2)) return p.y < c.y ? DASH_ENDS.south : DASH_ENDS.north;
  const ends = Object.values(DASH_ENDS);
  return ends.reduce((a, b) => (cheb({ ...b, x: b.x + 1, y: b.y + 1 }, p) < cheb({ ...a, x: a.x + 1, y: a.y + 1 }, p) ? b : a));
}

/** The 3-wide strip of a bridge from its end to the centre (both 3x3 footprints included). */
export function inDashStrip(end: Tile, p: Tile): boolean {
  const x0 = Math.min(end.x, CENTRE_SW.x), x1 = Math.max(end.x, CENTRE_SW.x) + 2;
  const y0 = Math.min(end.y, CENTRE_SW.y), y1 = Math.max(end.y, CENTRE_SW.y) + 2;
  return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
}

export function createFight(ctx: EncounterContext): NexInstance {
  const o = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);
  const nex = ctx.spawnNpc(nexSpawn());
  const s: NexState = {
    nex, mages: new Map(), reavers: [], phase: 'intro', vulnerable: null, nextAction: Infinity, sinceSpecial: 0, specialIndex: 0,
    siphonUntil: -1, immuneUntil: -1, darkness: false, darkTicks: 0, engulfed: false, chokeUntil: -1, curse: 'none', zarosAttacks: 0,
    wrathTick: null, wonTick: null, actions: [], phaseStarts: [], forceSpecial: false,
  };
  const controllers = new Map<number, NpcController>();
  const mageNext = new Map<number, number>();
  const reaverNext = new Map<number, number>();
  const deaths = new Map<number, number>();

  // Scheduled events (onTickStart runs and drops every entry <= now; one made for this tick is run directly).
  let queue: { tick: number; fn: (c: EncounterContext) => void }[] = [];
  const at = (c: EncounterContext, tick: number, fn: (c: EncounterContext) => void) => {
    if (tick <= c.now) fn(c);
    else queue.push({ tick, fn });
  };

  const phaseIndex = (p: Phase) => PHASES.indexOf(p);
  const mageOf = (p: Phase): MageId | null => (p === 'zaros' ? null : MAGES[phaseIndex(p)]!);

  function spawnMage(c: EncounterContext, m: MageId) {
    const n = c.spawnNpc(mageSpawn(m));
    s.mages.set(m, n);
    controllers.set(n.index, mageController(m));
    return n;
  }

  function leech(c: EncounterContext, m: NpcState) {
    c.playSeq(refOf(m), SEQ.mageCast);
    c.projectile({
      spotAnimId: SPOT.leech, source: refOf(m), sourceTile: m.tile, target: refOf(nex), startCycle: LEECH.start, endCycle: LEECH.end,
      startHeight: LEECH.startHeight, endHeight: LEECH.endHeight, slope: LEECH.slope, progress: 0,
    });
    c.soundAt(m.tile, SOUND.leech[0], SOUND.leech[1], SOUND_DELAY.leech);
  }

  function killReavers(c: EncounterContext, heal: boolean) {
    for (const r of s.reavers) {
      if (r.dead) continue;
      if (heal) {
        const end = nexFlightEnd(cheb(r.tile, centreOf(nex)));
        c.projectile({
          spotAnimId: SPOT.siphonProj, source: refOf(r), sourceTile: r.tile, target: refOf(nex), startCycle: NEX_FLIGHT.start, endCycle: end,
          startHeight: NEX_HEIGHTS.siphon[0], endHeight: NEX_HEIGHTS.siphon[1], slope: NEX_FLIGHT.slope, progress: NEX_FLIGHT.progress,
        });
        c.heal(nex, r.hp, true);
      }
      c.despawnNpc(r);
    }
    s.reavers = [];
  }

  function startPhase(c: EncounterContext, p: Phase) {
    s.phase = p;
    s.vulnerable = null;
    s.sinceSpecial = ATTACKS_PER_SPECIAL;
    s.specialIndex = p === 'smoke' ? 0 : c.world.rng.int(1);
    s.darkness = false;
    s.engulfed = false;
    s.darkTicks = 0;
    s.nextAction = c.now + PHASE_FIRST;
    s.phaseStarts.push({ phase: p, tick: c.now });
    c.say(nex, SAY.fill[p]);
    killReavers(c, false);
    const m = mageOf(p);
    if (m) {
      const n = s.mages.get(m);
      if (n && !n.dead) leech(c, n);
      return;
    }
    // NOW, THE POWER OF ZAROS!
    c.playSeq(refOf(nex), SEQ.turmoil);
    c.spotAnim(refOf(nex), SPOT.turmoil, 0);
    c.heal(nex, ZAROS_HEAL, true);
    s.curse = 'none';
    s.zarosAttacks = 0;
  }

  function makeVulnerable(c: EncounterContext, m: MageId) {
    s.vulnerable = m;
    c.say(nex, failSay(m));
    const n = s.mages.get(m);
    if (n) {
      mageNext.set(n.index, c.now + MAGE_FIRST);
      c.setTarget(n, PLAYER);
    }
  }

  // ---- Nex's attacks ----

  function nexMagic(c: EncounterContext, p: Phase) {
    const d = cheb(centreOf(nex), c.world.player.tile);
    const end = nexFlightEnd(d);
    const land = c.now + hitTicks(end) + (p === 'zaros' ? ZAROS_EXTRA : 0);
    const ranged = p === 'shadow';
    const spot = { smoke: SPOT.smoke, shadow: SPOT.shadow, blood: SPOT.blood, ice: SPOT.ice, zaros: SPOT.zaros }[p];
    const heights = NEX_HEIGHTS[p];
    c.playSeq(refOf(nex), p === 'blood' || p === 'ice' ? SEQ.castAlt : SEQ.cast);
    const snd = SOUND[p];
    c.soundAt(centreOf(nex), snd[0], snd[1]);
    c.projectile({
      spotAnimId: spot, source: refOf(nex), sourceTile: nex.tile, target: PLAYER, startCycle: NEX_FLIGHT.start, endCycle: end,
      startHeight: heights[0], endHeight: heights[1], slope: NEX_FLIGHT.slope, progress: NEX_FLIGHT.progress,
    });
    const impact = { smoke: SPOT.smokeImpact, shadow: -1, blood: SPOT.bloodImpact, ice: SPOT.iceImpact, zaros: SPOT.zarosImpact }[p];
    if (impact >= 0) c.spotAnim(PLAYER, impact, 0, end);
    // Shadow shots hit harder the closer (W); UNVERIFIED: 60 at melee range, 5 less per tile of edge distance, at least 10.
    const edge = c.world.distance(footprint(nex), playerArea(c.world));
    const maxHit = ranged ? Math.max(10, MAX_HIT.ranged - 5 * Math.max(0, edge - 1)) : MAX_HIT.magic;
    const keep = ranged ? PRAYED_KEEP.ranged : p === 'blood' ? PRAYED_KEEP.magicBlood : PRAYED_KEEP.magic;
    c.queueHit({
      source: refOf(nex), target: PLAYER, style: ranged ? 'ranged' : 'magic', maxHit, prayed: { minHit: 0, maxHit: Math.floor(maxHit * keep) },
      prayerTick: land, applyTick: land, accuracy: 'roll', blockedByPrayer: true, capped: true, label: `Nex ${p}`,
      onRoll: (roll) => {
        if (roll.damage <= 0) return;
        if (p === 'blood') c.heal(nex, Math.floor(roll.damage * SIPHON.barrageHeal), true);
        if (p === 'ice') {
          c.drainPrayer(Math.floor(roll.damage / 2));
          if (roll.prayed !== 'protect_from_magic') c.holdPlayer(land + FREEZE.nex, false);
        }
        if (p === 'zaros') c.drainPrayer(5);
      },
    });
    s.actions.push({ tick: c.now, phase: p, kind: ranged ? 'ranged' : 'magic', land });
  }

  function nexMelee(c: EncounterContext, p: Phase) {
    c.playSeq(refOf(nex), SEQ.melee);
    const keep = p === 'zaros' ? PRAYED_KEEP.meleeZaros : PRAYED_KEEP.melee;
    c.queueHit({
      source: refOf(nex), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: MAX_HIT.melee,
      prayed: { minHit: 0, maxHit: Math.floor(MAX_HIT.melee * keep) },
      prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Nex melee',
    });
    s.actions.push({ tick: c.now, phase: p, kind: 'melee', land: c.now });
  }

  function setCurse(c: EncounterContext, curse: Curse) {
    if (curse === s.curse) return;
    s.curse = curse;
    c.transformNpc(nex, { npcId: curse === 'soulSplit' ? NPC.soulSplit : curse === 'deflect' ? NPC.deflect : NPC.nex });
  }

  // ---- specials ----

  function special(c: EncounterContext, p: Exclude<Phase, 'zaros'>): number {
    const kind = PHASE_SPECIALS[p][s.specialIndex % 2]!;
    s.specialIndex++;
    s.darkness = false;
    s.engulfed = false;
    s.darkTicks = 0;
    const t0 = c.now;
    const me = refOf(nex);
    const say = { choke: SAY.choke, dash: SAY.dash, smash: SAY.smash, darkness: SAY.darkness, sacrifice: SAY.sacrifice, siphon: SAY.siphon, contain: SAY.contain, prison: SAY.prison }[kind];
    c.say(nex, say);
    switch (kind) {
      case 'choke':
        c.playSeq(me, SEQ.castAlt);
        c.soundAt(centreOf(nex), SOUND.choke[0], SOUND.choke[1]);
        at(c, t0 + CHOKE.on, (x) => {
          x.message(MSG.smokeOn);
          s.chokeUntil = t0 + CHOKE.on + CHOKE.ticks;
        });
        // A cough (and prayer drain) every 3 ticks while the smoke lasts.
        for (let k = CHOKE.on + 1; k < CHOKE.on + CHOKE.ticks; k += CHOKE.coughEvery) at(c, t0 + k, (x) => x.drainPrayer(CHOKE.drain));
        at(c, t0 + CHOKE.on + CHOKE.ticks, (x) => x.message(MSG.smokeOff));
        break;
      case 'dash': {
        const end = dashEnd(c.world.player.tile);
        c.playSeq(me, SEQ.dash, 80);
        s.immuneUntil = t0 + DASH.move + 2;
        at(c, t0 + DASH.face, (x) => x.faceTile(nex, { x: end.x + 1, y: end.y + 1, plane: end.plane }));
        at(c, t0 + DASH.say2, (x) => x.say(nex, SAY.dash2));
        at(c, t0 + DASH.move, (x) => {
          x.moveNpc(nex, end, 'teleport');
          x.forceMoveNpc(nex, CENTRE_SW, 0, DASH.slide);
          x.soundAt(centreOf(nex), SOUND.dash[0], SOUND.dash[1]);
          if (!x.world.player.dead && inDashStrip(end, x.world.player.tile)) {
            x.queueHit({
              source: me, target: PLAYER, style: 'typeless', maxHit: MAX_HIT.dash, prayerTick: x.now, applyTick: x.now,
              accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Nex Smoke Dash',
            });
          }
        });
        break;
      }
      case 'smash': {
        const tile = c.world.player.tile;
        c.playSeq(me, SEQ.smash);
        c.addLoc({ id: LOC.shadow, tile, shape: LOC_SHAPE, rotation: 0 });
        at(c, t0 + SMASH.burst, (x) => {
          x.removeLoc(tile, LOC_SHAPE);
          x.mapAnim(tile, SPOT.shadowBarrageImpact, 0);
          x.soundAt(tile, SOUND.smashBurst[0], SOUND.smashBurst[1]);
          const p2 = x.world.player.tile;
          if (!x.world.player.dead && p2.x === tile.x && p2.y === tile.y) {
            x.queueHit({
              source: me, target: PLAYER, style: 'typeless', maxHit: MAX_HIT.smash, prayerTick: x.now, applyTick: x.now,
              accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Nex Shadow Smash',
            });
          }
        });
        break;
      }
      case 'darkness':
        c.playSeq(me, SEQ.blast);
        c.soundAt(centreOf(nex), SOUND.darkness[0], SOUND.darkness[1]);
        s.darkness = true;
        break;
      case 'sacrifice':
        c.message(MSG.marked);
        c.soundAt(centreOf(nex), SOUND.sacrifice[0], SOUND.sacrifice[1]);
        at(c, t0 + SACRIFICE.check, (x) => {
          if (x.world.player.dead || nex.dead) return;
          if (x.world.distance(footprint(nex), playerArea(x.world)) >= SACRIFICE.escape) {
            x.message(MSG.escaped);
            return;
          }
          x.message(MSG.failed);
          x.playSeq(me, SEQ.castAlt);
          x.soundAt(centreOf(nex), SOUND.sacrificeHit[0], SOUND.sacrificeHit[1]);
          const land = t0 + SACRIFICE.hit;
          x.spotAnim(PLAYER, SPOT.sacrificeImpact, 0, (land - x.now) * 30 - 14);
          x.queueHit({
            source: me, target: PLAYER, style: 'magic', maxHit: MAX_HIT.sacrifice, prayerTick: land, applyTick: land,
            accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Nex Blood Sacrifice',
            onRoll: (roll) => {
              if (roll.damage > 0) x.heal(nex, Math.floor(roll.damage * SACRIFICE.heal), true);
              x.drainPrayer(Math.floor(x.world.player.prayerPoints * SACRIFICE.prayerDrain));
            },
          });
        });
        break;
      case 'siphon': {
        c.playSeq(me, SEQ.siphon);
        c.spotAnim(me, SPOT.siphon, 0);
        c.soundAt(centreOf(nex), SOUND.siphon[0], SOUND.siphon[1]);
        killReavers(c, true);
        s.siphonUntil = t0 + SIPHON.ticks - 1;
        for (let i = 0; i < SIPHON.reavers; i++) {
          const tile = { x: nex.tile.x + REAVER_OFFSET.dx, y: nex.tile.y + REAVER_OFFSET.dy, plane: nex.tile.plane };
          const r = c.spawnNpc(reaverSpawn(walkable(c.world, tile.x, tile.y, tile.plane) ? tile : nex.tile));
          c.spotAnim(refOf(r), SPOT.summon, 0);
          c.setTarget(r, PLAYER);
          s.reavers.push(r);
          reaverNext.set(r.index, t0 + REAVER_FIRST);
          controllers.set(r.index, reaverController());
        }
        break;
      }
      case 'contain': {
        c.playSeq(me, SEQ.smash);
        at(c, t0 + CONTAIN.form, (x) => {
          if (nex.dead) return;
          const placed: Tile[] = [];
          for (let dx = -1; dx <= 3; dx++) {
            for (let dy = -1; dy <= 3; dy++) {
              if (dx >= 0 && dx <= 2 && dy >= 0 && dy <= 2) continue;
              const tile = { x: nex.tile.x + dx, y: nex.tile.y + dy, plane: nex.tile.plane };
              if (!walkable(x.world, tile.x, tile.y, tile.plane)) continue;
              const pt = x.world.player.tile;
              if (pt.x === tile.x && pt.y === tile.y) continue;
              x.addLoc({ id: LOC.contain, tile, shape: LOC_SHAPE, rotation: x.world.rng.int(3) });
              placed.push(tile);
            }
          }
          x.soundAt(centreOf(nex), SOUND.icicles[0], SOUND.icicles[1]);
          if (!x.world.player.dead && x.world.distance(footprint(nex), playerArea(x.world)) <= 1) {
            x.queueHit({
              source: me, target: PLAYER, style: 'ranged', maxHit: MAX_HIT.contain, prayed: { minHit: 0, maxHit: Math.floor(MAX_HIT.contain * PRAYED_KEEP.ice) },
              prayerTick: x.now, applyTick: x.now, accuracy: 'always', blockedByPrayer: true, capped: true, label: 'Nex Containment',
            });
            x.message(MSG.spiked);
            for (const pr of PROTECT) x.disablePrayer(pr, x.now, MSG.noProtect);
          }
          at(x, t0 + CONTAIN.clear, (y) => placed.forEach((tile) => y.removeLoc(tile, LOC_SHAPE)));
        });
        break;
      }
      case 'prison': {
        const d = cheb(centreOf(nex), c.world.player.tile);
        const end = nexFlightEnd(d);
        c.playSeq(me, SEQ.castAlt);
        c.soundAt(centreOf(nex), SOUND.prison[0], SOUND.prison[1]);
        c.projectile({
          spotAnimId: SPOT.prisonProj, source: me, sourceTile: nex.tile, target: PLAYER, startCycle: NEX_FLIGHT.start, endCycle: end,
          startHeight: NEX_HEIGHTS.prison[0], endHeight: NEX_HEIGHTS.prison[1], slope: NEX_FLIGHT.slope, progress: NEX_FLIGHT.progress,
        });
        at(c, t0 + PRISON.form, (x) => {
          if (x.world.player.dead) return;
          const pt = x.world.player.tile;
          const placed: Tile[] = [];
          for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
              if (dx === 0 && dy === 0) continue;
              const tile = { x: pt.x + dx, y: pt.y + dy, plane: pt.plane };
              if (!walkable(x.world, tile.x, tile.y, tile.plane)) continue;
              x.addLoc({ id: LOC.prison, tile, shape: LOC_SHAPE, rotation: x.world.rng.int(3) });
              placed.push(tile);
            }
          }
          x.soundAt(pt, SOUND.icicles[0], 8);
          x.message(MSG.prison);
          x.message(MSG.noProtect);
          x.holdPlayer(t0 + PRISON.shatter - 1, false);
          // UNVERIFIED: protection prayers stay off 5 ticks, so Protect from Missiles can be back on for the shatter (W).
          for (const pr of PROTECT) x.disablePrayer(pr, x.now + 4, MSG.noProtect);
          at(x, t0 + PRISON.shatter, (y) => {
            placed.forEach((tile) => y.removeLoc(tile, LOC_SHAPE));
            y.message(MSG.shatter);
          });
          const land = t0 + PRISON.hit;
          x.queueHit({
            source: me, target: PLAYER, style: 'ranged', maxHit: MAX_HIT.prison, prayed: { minHit: 0, maxHit: Math.floor(MAX_HIT.prison * PRAYED_KEEP.ice) },
            prayerTick: land, applyTick: land, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Nex Ice Prison',
          });
        });
        break;
      }
    }
    s.actions.push({ tick: t0, phase: p, kind, land: t0 });
    return SPECIAL_RECOVER[kind];
  }

  // ---- controllers ----

  function chase(c: EncounterContext) {
    const p = c.world.player;
    for (let i = 0; i < 2; i++) {
      if (c.world.distance(footprint(nex), playerArea(c.world)) <= 1) return;
      if (!c.stepToward(nex, p.tile)) return;
    }
  }

  function wrath(c: EncounterContext) {
    const t0 = c.now;
    s.wrathTick = t0;
    killReavers(c, false);
    c.transformNpc(nex, { npcId: NPC.dying });
    c.say(nex, SAY.wrath);
    at(c, t0 + WRATH.seq, (x) => x.playSeq(refOf(nex), SEQ.death));
    at(c, t0 + WRATH.cloud, (x) => {
      const ctr = centreOf(nex);
      x.mapAnim(ctr, SPOT.wrathCloud, 0);
      for (const [dx, dy, delay] of [[-3, 0, 8], [0, -3, 12], [3, 0, 20], [0, 3, 28], [-2, 2, 36], [2, -2, 36]] as const) {
        x.mapAnim({ x: ctr.x + dx, y: ctr.y + dy, plane: ctr.plane }, SPOT.wrathSmall, 0, delay);
      }
      x.soundAt(ctr, SOUND.wrath1[0], SOUND.wrath1[1], SOUND_DELAY.wrath1);
      x.soundAt(ctr, SOUND.wrath2[0], SOUND.wrath2[1], SOUND_DELAY.wrath2);
    });
    at(c, t0 + WRATH.hit, (x) => {
      if (!x.world.player.dead && cheb(centreOf(nex), x.world.player.tile) <= WRATH.reach) {
        x.queueHit({
          source: refOf(nex), target: PLAYER, style: 'typeless', maxHit: MAX_HIT.wrath, prayerTick: x.now, applyTick: x.now,
          accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Nex wrath',
        });
      }
      x.despawnNpc(nex);
      for (const m of s.mages.values()) if (!m.dead) x.despawnNpc(m);
      s.wonTick = x.now;
    });
  }

  const nexController: NpcController = {
    tick(n, c) {
      if (n.dead || s.wrathTick !== null || s.phase === 'intro') return;
      const p = c.world.player;
      if (p.dead) return;
      const phase = s.phase;
      // Embrace Darkness: in her melee range too long, the darkness hits every tick there.
      if (s.darkness) {
        if (c.world.inMeleeRange(footprint(n), playerArea(c.world))) {
          s.darkTicks++;
          if (s.darkTicks > DARKNESS.engulfAfter) {
            if (!s.engulfed) c.message(MSG.engulf);
            s.engulfed = true;
            c.queueHit({
              source: refOf(n), target: PLAYER, style: 'typeless', minHit: DARKNESS.minHit, maxHit: DARKNESS.maxHit, prayerTick: c.now,
              applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Nex darkness',
            });
          }
        } else {
          s.darkTicks = 0;
          s.engulfed = false;
        }
      }
      const edge = c.world.distance(footprint(n), playerArea(c.world));
      const inRange = edge >= 1 && edge <= 10 && c.world.collision.hasLineOfSight(footprint(n), playerArea(c.world));
      if (c.now < s.nextAction) {
        if (!inRange && c.now > s.immuneUntil && c.now > s.siphonUntil) chase(c);
        return;
      }
      if (phase !== 'zaros' && (s.sinceSpecial >= ATTACKS_PER_SPECIAL || s.forceSpecial)) {
        s.forceSpecial = false;
        s.sinceSpecial = 0;
        c.face(n, PLAYER);
        s.nextAction = c.now + special(c, phase);
        return;
      }
      if (!inRange) {
        chase(c);
        return;
      }
      c.face(n, PLAYER);
      if (phase === 'zaros') {
        setCurse(c, CURSE_ORDER[Math.floor(s.zarosAttacks / CURSE_ATTACKS) % CURSE_ORDER.length]!);
        s.zarosAttacks++;
      }
      if (c.world.inMeleeRange(footprint(n), playerArea(c.world))) nexMelee(c, phase);
      else nexMagic(c, phase);
      s.sinceSpecial++;
      s.nextAction = c.now + ATTACK_SPEED;
    },
    modifyIncoming(n, hit, c) {
      if (s.phase === 'intro' || s.wrathTick !== null || c.now <= s.immuneUntil) return 0;
      if (c.now <= s.siphonUntil) {
        c.heal(n, hit.damage, true);
        return 0;
      }
      if (s.phase === 'zaros') {
        if (s.curse === 'deflect' && hit.style === 'melee') {
          const back = Math.floor(hit.damage * DEFLECT_BACK);
          if (back > 0) {
            c.queueHit({
              source: refOf(n), target: PLAYER, style: 'typeless', minHit: back, maxHit: back, prayerTick: c.now, applyTick: c.now,
              accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Nex deflect',
            });
          }
          return 0;
        }
        return hit.damage;
      }
      const i = phaseIndex(s.phase);
      const floor = THRESHOLD[i]! - IMMUNE_MARGIN;
      const room = Math.max(0, n.hp - floor);
      if (room === 0) c.message(MSG.nexImmune);
      return Math.min(hit.damage, room);
    },
    onHit(n, _damage, _before, c) {
      if (s.phase === 'intro' || s.phase === 'zaros' || s.vulnerable !== null) return;
      const i = phaseIndex(s.phase);
      if (n.hp <= THRESHOLD[i]!) makeVulnerable(c, MAGES[i]!);
    },
    onDeath(_n, c) {
      wrath(c);
    },
  };

  function mageController(m: MageId): NpcController {
    return {
      tick(n, c) {
        if (n.dead) {
          if (c.now >= (deaths.get(n.index) ?? Infinity) + MAGE_DESPAWN) c.despawnNpc(n);
          return;
        }
        if (s.vulnerable !== m || c.world.player.dead) return;
        if (c.now < (mageNext.get(n.index) ?? Infinity)) return;
        mageNext.set(n.index, c.now + n.spawn.combat.attackSpeed);
        c.face(n, PLAYER);
        c.playSeq(refOf(n), SEQ.mageCast);
        const snd = SOUND[m];
        c.soundAt(n.tile, snd[0], snd[1]);
        const d = cheb(n.tile, c.world.player.tile);
        let land = c.now + MAGE_NO_PROJ_TICKS;
        if (m === 'fumus' || m === 'glacies') {
          const end = mageFlightEnd(d);
          land = c.now + hitTicks(end);
          c.projectile({
            spotAnimId: m === 'fumus' ? SPOT.smokeBarrage : SPOT.iceBarrage, source: refOf(n), sourceTile: n.tile, target: PLAYER,
            startCycle: MAGE_FLIGHT.start, endCycle: end, startHeight: MAGE_FLIGHT.startHeight, endHeight: m === 'glacies' ? 0 : MAGE_FLIGHT.endHeight,
            slope: MAGE_FLIGHT.slope, progress: MAGE_FLIGHT.progress,
          });
        } else {
          c.spotAnim(PLAYER, m === 'umbra' ? SPOT.shadowBarrageImpact : SPOT.bloodBarrageImpact, 0, 60);
        }
        c.queueHit({
          source: refOf(n), target: PLAYER, style: 'magic', maxHit: MAX_HIT.mage, prayerTick: land, applyTick: land, accuracy: 'roll',
          blockedByPrayer: true, capped: true, label: `${n.spawn.name} barrage`,
          onRoll: (roll) => {
            if (m === 'glacies' && roll.accuracy !== 'miss') c.holdPlayer(land + FREEZE.glacies, false);
          },
        });
      },
      modifyIncoming(n, hit, c) {
        if (s.vulnerable === m) return hit.damage;
        c.message(MSG.mageImmune(m));
        return 0;
      },
      onDeath(n, c) {
        deaths.set(n.index, c.now);
        c.playSeq(refOf(n), SEQ.mageDeath);
        const next = PHASES[phaseIndex(s.phase as Phase) + 1]!;
        s.vulnerable = null;
        s.nextAction = Infinity;
        at(c, c.now + NEXT_PHASE_DELAY, (x) => startPhase(x, next));
      },
    };
  }

  function reaverController(): NpcController {
    return {
      tick(n, c) {
        if (n.dead) {
          if (c.now >= (deaths.get(n.index) ?? Infinity) + 2) c.despawnNpc(n);
          return;
        }
        if (c.world.player.dead || c.now < (reaverNext.get(n.index) ?? Infinity)) return;
        reaverNext.set(n.index, c.now + n.spawn.combat.attackSpeed);
        c.face(n, PLAYER);
        c.playSeq(refOf(n), SEQ.reaverAttack);
        const end = Math.max(REAVER_FLIGHT.min, REAVER_FLIGHT.base + REAVER_FLIGHT.perTile * cheb(n.tile, c.world.player.tile));
        c.projectile({
          spotAnimId: SPOT.reaverRush, source: refOf(n), sourceTile: n.tile, target: PLAYER, startCycle: REAVER_FLIGHT.start, endCycle: end,
          startHeight: REAVER_FLIGHT.startHeight, endHeight: REAVER_FLIGHT.endHeight, slope: REAVER_FLIGHT.slope, progress: REAVER_FLIGHT.progress,
        });
        const land = c.now + hitTicks(end);
        c.queueHit({
          source: refOf(n), target: PLAYER, style: 'magic', maxHit: MAX_HIT.reaver, prayerTick: land, applyTick: land, accuracy: 'roll',
          blockedByPrayer: true, capped: true, label: 'Blood Reaver',
        });
      },
      // W: hitting a reaver Nex summoned heals the player half the damage.
      onHit(_n, damage, _before, c) {
        if (damage > 1) c.healPlayer(Math.floor(damage / 2), false);
      },
      onDeath(n, c) {
        deaths.set(n.index, c.now);
        c.playSeq(refOf(n), SEQ.reaverDeath);
        s.reavers = s.reavers.filter((r) => r !== n);
      },
    };
  }

  controllers.set(nex.index, nexController);

  // ---- start ----

  function jumpTo(c: EncounterContext, p: Phase) {
    queue = [];
    killReavers(c, false);
    s.wrathTick = null;
    const i = phaseIndex(p);
    for (const [k, m] of [...s.mages]) {
      if (MAGES.indexOf(k) < i) {
        if (!m.dead) c.despawnNpc(m);
        s.mages.delete(k);
      }
    }
    MAGES.forEach((m, k) => {
      if (k >= i && !s.mages.has(m)) spawnMage(c, m);
    });
    if (nex.spawn.npcId !== NPC.nex) c.transformNpc(nex, { npcId: NPC.nex });
    s.curse = 'none';
    c.setNpcAttackable(nex, true);
    c.moveNpc(nex, CENTRE_SW, 'teleport');
    c.setTarget(nex, PLAYER);
    c.setNpcHp(nex, i === 0 ? nex.maxHp : THRESHOLD[i - 1]!);
    startPhase(c, p);
  }

  function intro(c: EncounterContext) {
    const t0 = c.now;
    c.say(nex, SAY.atLast);
    c.playSeq(refOf(nex), SEQ.blast);
    c.soundAt(centreOf(nex), SOUND.atLast[0], SOUND.atLast[1]);
    MAGES.forEach((m, k) => {
      at(c, t0 + INTRO.mages[k]!, (x) => {
        x.say(nex, `${mageSpawn(m).name}!`);
        x.faceAngle(nex, INTRO_FACE[k]!);
        x.playSeq(refOf(nex), k % 2 === 0 ? SEQ.cast : SEQ.castAlt);
        const snd = k % 2 === 0 ? SOUND.introCast : SOUND.introCastAlt;
        x.soundAt(centreOf(nex), snd[0], snd[1]);
        const n = spawnMage(x, m);
        x.spotAnim(refOf(n), SPOT.mageTeleport, 0);
        x.soundAt(n.tile, SOUND.mageSpawn[0], SOUND.mageSpawn[1]);
        leech(x, n);
      });
    });
    at(c, t0 + INTRO.fill, (x) => {
      x.transformNpc(nex, { npcId: NPC.nex });
      x.setNpcAttackable(nex, true);
      x.setTarget(nex, PLAYER);
      x.face(nex, PLAYER);
      startPhase(x, 'smoke');
    });
  }

  if (o.start === 'smoke' && o.intro) intro(ctx);
  else jumpTo(ctx, o.start);

  return {
    state: s,
    controller: (n) => controllers.get(n.index),
    onTickStart(c) {
      const due = queue.filter((e) => e.tick <= c.now).sort((a, b) => a.tick - b.tick);
      queue = queue.filter((e) => e.tick > c.now);
      for (const e of due) e.fn(c);
    },
    onPlayerHit(damage, _label, c, hit) {
      const fromNex = hit?.source.kind === 'npc' && hit.source.index === nex.index;
      if (fromNex && damage > 0 && s.phase === 'zaros' && s.curse === 'soulSplit' && !nex.dead) soulSplitHeal(c, nex);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.wonTick !== null && c.now >= s.wonTick ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'special') s.forceSpecial = true;
      else if (id === 'heal' && !nex.dead) c.setNpcHp(nex, nex.maxHp);
      else if ((PHASES as readonly string[]).includes(id)) {
        c.placePlayer(PLAYER_START);
        jumpTo(c, id as Phase);
      }
    },
  };
}

/** Soul split: her damaging hits heal her 7-8 (R6), with the soul projectile from the player. Used by the instance. */
export function soulSplitHeal(c: EncounterContext, nex: NpcState): number {
  const heal = SOUL_SPLIT_HEAL[0] + c.world.rng.int(SOUL_SPLIT_HEAL[1] - SOUL_SPLIT_HEAL[0]);
  c.projectile({
    spotAnimId: SPOT.soulSplit, source: PLAYER, sourceTile: c.world.player.tile, target: refOf(nex), startCycle: 0, endCycle: 60,
    startHeight: 120, endHeight: 190, slope: 5, progress: 0,
  });
  c.heal(nex, heal, true);
  return heal;
}
