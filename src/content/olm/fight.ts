// The running Great Olm fight (docs/bosses/olm.md 9): rises, the 4-tick head clock with its turns and catch-up,
// autos, spheres, phase specials, claw specials, the clench, crystal rain, the final stand and the kill.

import {
  PRAYER_HELPER_OPTION, type ActorRef, type CombatStyle, type EncounterContext, type EncounterInstance, type EncounterOptions,
  type HitSpec, type InputPacket, type NpcController, type NpcState, type OverlayItem, type Prayer, type Tile, type World,
} from '../../shared';
import {
  ACID_DRIP, ACID_POOL, ACID_SPRAY, AUTO_PROJ, BOMB, BURN_MSG, BURST, BURST_MSG, CHAMBER, CHEST, CLAW_DEATH, CLAW_SEQ, CLENCH,
  DEEP_BURN, DRIP_MSG, ELECTROCUTED_SEQ, FALL, FALLING, FALLING_MSG, FALL_RAIN_FROM, FINAL_STAND_AFTER, FIRE_MSG, FIRE_WALL,
  FIRST_ACTION, FIRST_RISE, HEAD_HEAL_AFTER, HEAD_SEQ, HEAL_SIGN, IDLE_REFRESH, KILL_EXIT, LIGHTNING, LIGHTNING_MSG, LOC,
  MAX_HIT, MITIGATED_BY, MITIGATION, MSG, PARTS, PHASE_SPECIAL, PLAYER_START, POOL_SHAPE, POWERS, POWER_MESSAGE, PRAYED_SHARE,
  RAIN, RANDOM_AREA, REGROW_TICKS, RISE, RISES, ROTATION, ROTATION_LAST, SIGN_IDLE, SIPHON, SIPHON_MSG, SLOT, SOUND, SOURCE,
  SPHERE, SPHERE_CHANCE, SPHERE_FLIGHTS, SPOT, SPOT_HEIGHT, START_HEIGHT, STYLE_SWITCH, SWAP, SWAP_MSG, AROUND, EXIT,
  LAUNCH_SOUND_DELAY, cheb, dyingSpawn, fireSpawn, fireSpreadSlope,
  inChamber, partSpawn, splatDelay, zoneRange, type ClawSpecial, type Facing, type Part, type Power, type Side,
} from './data';
import { olmOverlay } from './overlay';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
/** Projectile source with no actor: the renderer draws it from sourceTile (the recorded launch tile). */
const NO_ACTOR: ActorRef = { kind: 'npc', index: -1 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y && a.plane === b.plane;
const keyOf = (p: Tile): string => `${p.x},${p.y}`;
const PROTECT: readonly Prayer[] = ['protect_from_magic', 'protect_from_missiles', 'protect_from_melee'];

export type PhaseSpecial = 'acidSpray' | 'acidDrip' | 'fireWall' | 'deepBurn' | 'fallingCrystals' | 'crystalBombs' | 'siphon';
const POWER_SPECIALS: { readonly [P in Power]: readonly PhaseSpecial[] } = {
  acid: ['acidSpray', 'acidDrip'], flame: ['fireWall', 'deepBurn'], crystal: ['fallingCrystals', 'crystalBombs'],
};

/** Helper toggles (overlay.ts); absent = off so tests start plain, the setup defaults are on. */
export const OV = {
  prayer: PRAYER_HELPER_OPTION, cycle: 'ovOlmCycle', clench: 'ovOlmClench', lightning: 'ovOlmLightning', acid: 'ovOlmAcid',
  crystals: 'ovOlmCrystals', portals: 'ovOlmPortals', burn: 'ovOlmBurn', drip: 'ovOlmDrip', falling: 'ovOlmFalling',
  rain: 'ovOlmRain', bombs: 'ovOlmBombs', siphon: 'ovOlmSiphon', hideHead: 'ovOlmHideHead', phaseColour: 'ovOlmPhaseColour',
  lastPhase: 'ovOlmLastPhase',
} as const;

export interface OlmOptions {
  readonly autos: boolean;
  readonly clawSpecials: boolean;
  readonly phaseSpecials: boolean;
  readonly spheres: boolean;
  readonly rain: boolean;
  readonly clench: boolean;
  readonly firstSide: 'Random' | 'West' | 'East';
  readonly firstPower: 'Random' | 'Acid' | 'Flame' | 'Crystal';
  readonly ov: { readonly [K in keyof typeof OV]: boolean };
}

export function readOptions(o: EncounterOptions): OlmOptions {
  const side = o.firstSide === 'Random' || o.firstSide === 'East' ? o.firstSide : 'West';
  const power = o.firstPower === 'Acid' || o.firstPower === 'Flame' || o.firstPower === 'Crystal' ? o.firstPower : 'Random';
  const ov = Object.fromEntries(Object.entries(OV).map(([k, id]) => [k, id === PRAYER_HELPER_OPTION ? o[id] !== false : o[id] === true])) as unknown as OlmOptions['ov'];
  return {
    autos: o.olmAutos !== false, clawSpecials: o.clawSpecials !== false, phaseSpecials: o.phaseSpecials !== false,
    spheres: o.spheres !== false, rain: o.crystalRain !== false, clench: o.clench !== false, firstSide: side, firstPower: power, ov,
  };
}

export interface Bolt { readonly tiles: readonly Tile[]; readonly start: number; readonly first: number }
export interface Timed { readonly tile: Tile; readonly at: number }

/** Everything the overlay and tests read. */
export interface OlmState {
  /** 0-based rise; RISES - 1 = the last claw phase (then the final stand). */
  rise: number;
  side: Side;
  /** This rise's power; null = all (last rise and final stand). */
  power: Power | null;
  riseTick: number;
  /** First head action; slot k = firstAction + 4k. */
  firstAction: number;
  stage: 'waiting' | 'rising' | 'fight' | 'fallen' | 'final' | 'dead';
  head: NpcState | null;
  left: NpcState | null;
  right: NpcState | null;
  leftDead: boolean;
  rightDead: boolean;
  facing: Facing;
  style: 'magic' | 'ranged';
  catchUp: boolean;
  rotation: number;
  nextSpecialSlot: number;
  specialWaiting: boolean;
  clench: { start: number } | null;
  leftHits: { tick: number; damage: number }[];
  clawHit: { left: boolean; right: boolean };
  attacks: number;
  sinceSpecial: number;
  used: Set<PhaseSpecial>;
  lastSphere: boolean;
  headPending: number;
  lastHeadHit: number;
  heal: { from: number; until: number } | null;
  regrow: { part: 'left' | 'right'; at: number; dying: NpcState | null } | null;
  won: boolean;
  wonTick: number;
  forced: 'sphere' | 'phase' | null;
  lastAnim: { [P in Part]: number };
  // hazards, for the overlay
  pools: Map<string, { tile: Tile; from: number; until: number }>;
  bursts: { tile: Tile; large: number }[];
  bolts: Bolt[];
  portal: { tile: Tile; from: number; at: number } | null;
  burn: { start: number; count: number } | null;
  drip: { until: number } | null;
  falling: Timed[];
  fallingTarget: number;
  rain: Timed[];
  bombs: { tile: Tile; land: number; at: number }[];
  siphon: { tiles: Tile[]; at: number } | null;
  fires: NpcState[];
  /** Fire wall tiles blocked (from the wall tick to its end). */
  walls: Tile[];
  /** Pending hits the prayer helper shows: the tick their prayer is read. */
  prayers: { tick: number; prayer: Prayer }[];
  log: { tick: number; what: string }[];
}

export function createFight(ctx: EncounterContext): EncounterInstance & { readonly state: OlmState } {
  const opts = readOptions(ctx.options);
  const s: OlmState = {
    rise: 0, side: 'W', power: null, riseTick: -1, firstAction: Infinity, stage: 'waiting', head: null, left: null, right: null,
    leftDead: false, rightDead: false, facing: 'F', style: 'magic', catchUp: false, rotation: 0, nextSpecialSlot: 3,
    specialWaiting: false, clench: null, leftHits: [], clawHit: { left: false, right: false }, attacks: 0, sinceSpecial: 0,
    used: new Set(), lastSphere: false, headPending: 0, lastHeadHit: -1, heal: null, regrow: null, won: false, wonTick: -1,
    forced: null, lastAnim: { head: -1, left: -1, right: -1 }, pools: new Map(), bursts: [], bolts: [], portal: null, burn: null,
    drip: null, falling: [], fallingTarget: -1, rain: [], bombs: [], siphon: null, fires: [], walls: [], prayers: [], log: [],
  };
  let gen = 0;
  let schedule: { tick: number; gen: number; run: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, run: (c: EncounterContext) => void): void => void schedule.push({ tick, gen, run });
  /** Every npc this fight spawned (practice jumps remove them all). */
  const mine = new Set<NpcState>();
  const spawn = (c: EncounterContext, sp: Parameters<EncounterContext['spawnNpc']>[0]): NpcState => {
    const n = c.spawnNpc(sp);
    mine.add(n);
    return n;
  };
  const rng = (): number => ctx.world.rng.next();
  const pickInt = (n: number): number => ctx.world.rng.int(n);
  const last = (): boolean => s.rise === RISES - 1;
  const enraged = (): boolean => last() || s.stage === 'final';
  const headSeq = () => (enraged() ? HEAD_SEQ.enraged : HEAD_SEQ.normal);
  const playerIn = (c: EncounterContext): boolean => !c.world.player.dead && inChamber(c.world.player.tile);
  const live = (n: NpcState | null): n is NpcState => !!n && !n.dead;
  const log = (c: EncounterContext, what: string): void => void s.log.push({ tick: c.now, what });

  const anim = (c: EncounterContext, part: Part, seq: number, side: Side = s.side): void => {
    c.locAnim(PARTS[side].loc[part], seq);
    s.lastAnim[part] = c.now;
  };
  const placeLoc = (c: EncounterContext, part: Part, id: number, side: Side = s.side): void =>
    c.addLoc({ id, tile: PARTS[side].loc[part], shape: 10, rotation: PARTS[side].rot });
  const leftIdle = (): number => (s.rightDead ? CLAW_SEQ.left.gripIdle : CLAW_SEQ.left.idle);
  const idleOf = (part: Part): number => (part === 'head' ? headSeq().idle[s.facing] : part === 'left' ? leftIdle() : CLAW_SEQ.right.idle);

  /** A typeless hit now (prayer cannot touch it). */
  const hitNow = (c: EncounterContext, label: string, min: number, max: number, splat: HitSpec['splat'] = 'damage'): void => {
    const src = live(s.head) ? refOf(s.head) : NO_ACTOR;
    c.queueHit({ source: src, target: PLAYER, style: 'typeless', maxHit: max, minHit: min, prayerTick: c.now, applyTick: c.now, accuracy: 'always', blockedByPrayer: false, capped: false, label, splat });
  };
  const randomTile = (c: EncounterContext, avoid: Tile | null): Tile => {
    for (;;) {
      const p = { x: RANDOM_AREA.minX + pickInt(RANDOM_AREA.maxX - RANDOM_AREA.minX), y: RANDOM_AREA.minY + pickInt(RANDOM_AREA.maxY - RANDOM_AREA.minY), plane: 0 };
      if (!avoid || !same(p, avoid)) return p;
    }
  };
  const sourceTile = (): Tile => SOURCE[s.side][s.facing];
  /** Start height of a head projectile (by facing) and its launch sound. */
  const lift = (): number => START_HEIGHT[s.facing];
  const launchSound = (c: EncounterContext, id: number): void => c.sound(id, LAUNCH_SOUND_DELAY);
  /** One of the 8 tiles around a target, where a falling rock or crystal starts. */
  const aroundOf = (p: Tile): Tile => {
    const [dx, dy] = AROUND[pickInt(AROUND.length - 1)]!;
    return { x: p.x + dx, y: p.y + dy, plane: p.plane };
  };

  // ---- rises ----

  const clearHazards = (c: EncounterContext): void => {
    for (const p of s.pools.values()) c.removeLoc(p.tile, POOL_SHAPE);
    for (const b of s.bursts) c.removeLoc(b.tile, 10);
    for (const b of s.bombs) c.removeLoc(b.tile, 10);
    for (const f of s.fires) if (!f.dead) c.despawnNpc(f);
    for (const t of s.walls) c.setBlocked(t, false);
    s.pools.clear(); s.bursts = []; s.bolts = []; s.portal = null; s.burn = null; s.drip = null; s.falling = []; s.rain = [];
    s.bombs = []; s.siphon = null; s.fires = []; s.walls = []; s.prayers = [];
  };

  const resetPhase = (): void => {
    s.facing = 'F'; s.catchUp = false; s.rotation = 0; s.nextSpecialSlot = 3; s.specialWaiting = false; s.clench = null;
    s.leftHits = []; s.clawHit = { left: false, right: false }; s.attacks = 0; s.sinceSpecial = 0; s.used = new Set();
    s.lastSphere = false; s.headPending = 0; s.heal = null; s.regrow = null; s.leftDead = false; s.rightDead = false;
  };

  const pickPower = (c: EncounterContext, prev: Power | null): Power => {
    if (prev === null && opts.firstPower !== 'Random') return opts.firstPower.toLowerCase() as Power;
    const choices = POWERS.filter((p) => p !== prev);
    return choices[pickInt(choices.length - 1)]!;
  };

  const startRise = (c: EncounterContext, rise: number, side: Side, prevPower: Power | null): void => {
    s.rise = rise;
    s.side = side;
    s.power = last() ? null : pickPower(c, prevPower);
    s.riseTick = c.now;
    s.stage = 'rising';
    s.firstAction = c.now + (rise === 0 ? FIRST_ACTION.first : FIRST_ACTION.later);
    resetPhase();
    log(c, `rise ${rise} ${side} ${s.power ?? 'all'}`);
    if (rise > 0 && s.power) c.message(POWER_MESSAGE[s.power]);
    placeLoc(c, 'head', LOC.head.spawning);
    placeLoc(c, 'left', LOC.left.spawning);
    placeLoc(c, 'right', LOC.right.spawning);
    const spawning = (['head', 'left', 'right'] as const).map((p) => spawn(c, partSpawn(p, side, true, false)));
    at(c.now + RISE.anim, (cc) => {
      anim(cc, 'head', headSeq().spawn);
      anim(cc, 'left', CLAW_SEQ.left.spawn);
      anim(cc, 'right', CLAW_SEQ.right.spawn);
      cc.sound(SOUND.riseFall);
      // Protect from Magic queued for 4 ticks on each rise anim.
      s.prayers.push({ tick: cc.now + 4, prayer: 'protect_from_magic' });
    });
    at(c.now + RISE.xform, (cc) => {
      for (const n of spawning) cc.despawnNpc(n);
      s.head = spawn(cc, partSpawn('head', side, false, !opts.ov.hideHead));
      s.left = spawn(cc, partSpawn('left', side, false, true));
      s.right = spawn(cc, partSpawn('right', side, false, true));
      s.head.data.part = 'head';
      s.left.data.part = 'left';
      s.right.data.part = 'right';
      placeLoc(cc, 'head', LOC.head.alive);
      placeLoc(cc, 'left', LOC.left.alive);
      placeLoc(cc, 'right', LOC.right.alive);
      for (const p of ['head', 'left', 'right'] as const) anim(cc, p, idleOf(p));
      s.stage = 'fight';
    });
  };

  const nextSide = (): Side => (s.side === 'W' ? 'E' : 'W');

  const startFinalStand = (c: EncounterContext): void => {
    s.stage = 'final';
    s.power = null;
    c.message(MSG.finalStand);
    log(c, 'final stand');
    // The head turns attackable now ("Hide attack head" removed Attack until here); its npc draws nothing, so a swap is unseen.
    if (live(s.head) && s.head.spawn.attackable === false) {
      const hp = s.head.hp;
      c.despawnNpc(s.head);
      s.head = spawn(c, { ...partSpawn('head', s.side, false, true), hp });
      s.head.data.part = 'head';
    }
    if (live(s.head)) c.setNpcHp(s.head, s.head.hp + s.headPending);
    s.headPending = 0;
    if (opts.rain) rainLoop(c, c.now, () => s.stage === 'final');
  };

  // ---- the head clock ----

  const zoneHas = (c: EncounterContext, f: Facing): boolean => {
    if (!playerIn(c)) return false;
    const [lo, hi] = zoneRange(s.side, f);
    const y = c.world.player.tile.y;
    return y >= lo && y <= hi;
  };

  /** Zone pick (olm.md 5.5): middle vs the south / north halves, +1 to the half of a claw hit since the last slot. */
  const pickZone = (c: EncounterContext): Facing => {
    let middle = 0, south = 0, north = 0;
    if (playerIn(c)) {
      const y = c.world.player.tile.y;
      if (y > 5734 && y < 5746) middle++;
      if (y < 5740) south++;
      if (y > 5740) north++;
    }
    const leftSouth = s.side === 'E';
    if (s.clawHit.left) leftSouth ? south++ : north++;
    if (s.clawHit.right) leftSouth ? north++ : south++;
    const southFacing: Facing = leftSouth ? 'L' : 'R';
    const northFacing: Facing = leftSouth ? 'R' : 'L';
    if (middle >= south && middle >= north) return 'F';
    if (south === north) return s.facing === 'F' ? southFacing : s.facing;
    return south > north ? southFacing : northFacing;
  };

  const turn = (c: EncounterContext, to: Facing): void => {
    const seq = headSeq().turn[`${s.facing}${to}` as keyof ReturnType<typeof headSeq>['turn']];
    s.facing = to;
    anim(c, 'head', seq);
    log(c, `turn ${to}`);
    at(c.now + 2, (cc) => s.stage !== 'fallen' && anim(cc, 'head', idleOf('head')));
  };

  const slot = (c: EncounterContext): void => {
    const k = (c.now - s.firstAction) / SLOT;
    const kind = k % 2 === 0 ? 'auto' : 'odd';
    clenchCheck(c);
    const pick = pickZone(c);
    let attack = false;
    if (kind === 'auto') {
      if (zoneHas(c, s.facing)) attack = true;
      else {
        if (pick !== s.facing) turn(c, pick);
        s.catchUp = true;
      }
    } else {
      const turning = pick !== s.facing;
      const due = k === s.nextSpecialSlot || s.specialWaiting;
      if (due && s.stage === 'fight') clawSpecialSlot(c, k, turning && !zoneHas(c, s.facing));
      if (turning) turn(c, pick);
      attack = s.catchUp;
      s.catchUp = false;
    }
    if (attack) headAttack(c);
    s.clawHit = { left: false, right: false };
  };

  // ---- head attacks ----

  const phasePool = (): PhaseSpecial[] => {
    const all = s.power ? [...POWER_SPECIALS[s.power]] : POWERS.flatMap((p) => POWER_SPECIALS[p]);
    if (s.stage === 'final') all.push('siphon');
    return all;
  };

  const headAttack = (c: EncounterContext): void => {
    if (!live(s.head) || !zoneHas(c, s.facing)) return;
    const head = s.head;
    const forced = s.forced;
    s.forced = null;
    const lastChance = enraged() ? PHASE_SPECIAL.chanceLast : PHASE_SPECIAL.chance;
    const phaseOk = opts.phaseSpecials && s.attacks >= PHASE_SPECIAL.firstAfter && s.sinceSpecial >= PHASE_SPECIAL.gap;
    s.attacks++;
    s.sinceSpecial++;
    anim(c, 'head', headSeq().attack[s.facing]);
    at(c.now + 2, (cc) => s.stage !== 'fallen' && s.stage !== 'dead' && anim(cc, 'head', idleOf('head')));
    if (forced === 'phase' || (forced === null && phaseOk && rng() < lastChance)) {
      const pool = phasePool();
      let options = pool.filter((p) => !s.used.has(p));
      if (options.length === 0) {
        s.used.clear();
        options = pool;
      }
      const which = options[pickInt(options.length - 1)]!;
      s.used.add(which);
      s.sinceSpecial = 0;
      s.lastSphere = false;
      log(c, which);
      PHASE[which](c, head);
    } else if (forced === 'sphere' || (forced === null && opts.spheres && !s.lastSphere && rng() < SPHERE_CHANCE)) {
      s.lastSphere = true;
      sphere(c, head);
    } else {
      s.lastSphere = false;
      if (opts.autos) standardAuto(c, head);
    }
    if (rng() < STYLE_SWITCH) s.style = s.style === 'magic' ? 'ranged' : 'magic';
  };

  const maxHit = (): number => MAX_HIT[Math.min(s.rise, MAX_HIT.length - 1)]!;

  const standardAuto = (c: EncounterContext, head: NpcState): void => {
    const from = sourceTile();
    const p = c.world.player.tile;
    const end = AUTO_PROJ.endBase + AUTO_PROJ.perTile * cheb(from, p);
    const style = s.style;
    log(c, `auto ${style}`);
    c.projectile({ spotAnimId: style === 'magic' ? SPOT.magic : SPOT.ranged, source: NO_ACTOR, sourceTile: from, target: PLAYER, startCycle: AUTO_PROJ.start, endCycle: end, startHeight: lift(), endHeight: AUTO_PROJ.endHeight, slope: AUTO_PROJ.slope, progress: AUTO_PROJ.progress });
    launchSound(c, style === 'magic' ? SOUND.magic : SOUND.ranged);
    const apply = c.now + splatDelay(end);
    const max = maxHit();
    // UNVERIFIED which tick's prayer decides (2 recorded flips): read on the splat tick.
    c.queueHit({
      source: refOf(head), target: PLAYER, style, maxHit: max, prayed: { minHit: 0, maxHit: Math.floor(max * PRAYED_SHARE) },
      prayerTick: apply, applyTick: apply, accuracy: 'roll', blockedByPrayer: true, capped: false, label: `Great Olm ${style}`,
    });
    s.prayers.push({ tick: apply, prayer: style === 'magic' ? 'protect_from_magic' : 'protect_from_missiles' });
  };

  const sphere = (c: EncounterContext, head: NpcState): void => {
    const kinds = ['magic', 'ranged', 'melee'] as const;
    const kind = kinds[pickInt(2)]!;
    const sp = SPHERE[kind];
    const flight = SPHERE_FLIGHTS[pickInt(1)]!;
    log(c, `sphere ${kind}`);
    c.projectile({ spotAnimId: sp.spot, source: NO_ACTOR, sourceTile: sourceTile(), target: PLAYER, startCycle: AUTO_PROJ.start, endCycle: flight.end, startHeight: lift(), endHeight: AUTO_PROJ.endHeight, slope: AUTO_PROJ.slope, progress: AUTO_PROJ.progress });
    launchSound(c, SOUND.ranged);
    c.message(sp.msg);
    // Every overhead off on the cast tick (13/13), prayer halved when a protection prayer was up (85 -> 43).
    const pl = c.world.player;
    if (PROTECT.some((p) => pl.prayers.has(p))) c.drainPrayer(Math.floor(pl.prayerPoints / 2));
    for (const p of PROTECT) if (pl.prayers.has(p)) c.disablePrayer(p, c.now - 1, '');
    at(c.now + flight.impact, (cc) => !cc.world.player.dead && cc.spotAnim(PLAYER, sp.impact, SPOT_HEIGHT.sphereHit));
    const dmg = Math.floor(pl.skills.hitpoints.current / 2);
    const apply = c.now + flight.hit;
    c.queueHit({ source: refOf(head), target: PLAYER, style: sp.style as CombatStyle, maxHit: dmg, minHit: dmg, prayerTick: apply, applyTick: apply, accuracy: 'always', blockedByPrayer: true, capped: false, label: `Great Olm ${kind} sphere` });
    s.prayers.push({ tick: apply, prayer: sp.style === 'magic' ? 'protect_from_magic' : sp.style === 'ranged' ? 'protect_from_missiles' : 'protect_from_melee' });
  };

  // ---- phase specials (olm.md 6) ----

  const addPool = (c: EncounterContext, tile: Tile): void => {
    if (!inChamber(tile)) return;
    const k = keyOf(tile);
    const until = c.now + ACID_POOL.last[pickInt(1)]!;
    c.addLoc({ id: LOC.acidPool, tile, shape: POOL_SHAPE, rotation: 0 });
    c.soundAt(tile, SOUND.pool, 10);
    s.pools.set(k, { tile, from: c.now, until });
  };

  const PHASE: { readonly [K in PhaseSpecial]: (c: EncounterContext, head: NpcState) => void } = {
    acidSpray(c) {
      const from = sourceTile();
      const n = ACID_SPRAY.min + pickInt(ACID_SPRAY.max - ACID_SPRAY.min);
      const avoid = c.world.player.tile;
      const tiles = new Map<string, Tile>();
      while (tiles.size < n) {
        const p = randomTile(c, avoid);
        tiles.set(keyOf(p), p);
      }
      launchSound(c, SOUND.ranged);
      for (const p of tiles.values()) {
        const end = ACID_SPRAY.endBase + ACID_SPRAY.perTile * cheb(from, p);
        c.projectileToTile({ spotAnimId: SPOT.acid, source: NO_ACTOR, sourceTile: from, targetTile: p, startCycle: AUTO_PROJ.start, endCycle: end, startHeight: lift(), endHeight: 0, slope: AUTO_PROJ.slope, progress: AUTO_PROJ.progress });
        at(c.now + Math.ceil(end / 30), (cc) => addPool(cc, p));
      }
    },
    acidDrip(c) {
      const from = sourceTile();
      const end = ACID_DRIP.endBase + ACID_DRIP.perTile * cheb(from, c.world.player.tile);
      c.projectile({ spotAnimId: SPOT.acid, source: NO_ACTOR, sourceTile: from, target: PLAYER, startCycle: AUTO_PROJ.start, endCycle: end, startHeight: lift(), endHeight: 160, slope: 0, progress: AUTO_PROJ.progress });
      c.message(DRIP_MSG);
      launchSound(c, SOUND.ranged);
      s.drip = { until: c.now + ACID_DRIP.ticks + splatDelay(end) };
    },
    fireWall(c) {
      const y = c.world.player.tile.y;
      const rows = [y - 1, y + 1].filter((r) => r >= CHAMBER.minY && r <= CHAMBER.maxY);
      const head = sourceTile();
      const farX = s.side === 'W' ? CHAMBER.maxX : CHAMBER.minX;
      const toward = s.side === 'W' ? -1 : 1;
      launchSound(c, SOUND.fireWall);
      const span = CHAMBER.maxX - CHAMBER.minX;
      for (const r of rows) {
        const far = { x: farX, y: r, plane: 0 };
        c.projectileToTile({ spotAnimId: SPOT.fireCast, source: NO_ACTOR, sourceTile: head, targetTile: far, startCycle: AUTO_PROJ.start, endCycle: FIRE_WALL.castEnd, startHeight: lift(), endHeight: 0, slope: AUTO_PROJ.slope, progress: 0 });
        for (let i = 1; i <= span; i++) {
          const to = { x: farX + toward * i, y: r, plane: 0 };
          c.projectileToTile({ spotAnimId: SPOT.fireSpread, source: NO_ACTOR, sourceTile: far, targetTile: to, startCycle: FIRE_WALL.spreadStart, endCycle: FIRE_WALL.spreadEnd, startHeight: 0, endHeight: 0, slope: fireSpreadSlope(i, span), progress: 0 });
        }
      }
      const wall = c.now + (rng() < FIRE_WALL.wallOdds ? FIRE_WALL.wall[0] : FIRE_WALL.wall[1]);
      const tiles = rows.flatMap((r) => Array.from({ length: span + 1 }, (_, i) => ({ x: CHAMBER.minX + i, y: r, plane: 0 })));
      at(wall, (cc) => {
        const pl = cc.world.player;
        if (rows.includes(pl.tile.y) && inChamber(pl.tile) && !pl.dead) {
          // Out a row, away from the trapped row (2/2).
          const out = { ...pl.tile, y: pl.tile.y + (pl.tile.y < y ? -1 : 1) };
          cc.message(FIRE_MSG.leap);
          hitNow(cc, 'Great Olm fire wall', FIRE_WALL.leap[0], FIRE_WALL.leap[1]);
          if (inChamber(out)) cc.placePlayer(out);
        }
        for (const t of tiles) cc.setBlocked(t, true);
        s.walls.push(...tiles);
      });
      at(wall + FIRE_WALL.fires, (cc) => {
        for (const t of tiles) s.fires.push(spawn(cc, fireSpawn(t)));
      });
      at(wall + FIRE_WALL.end, (cc) => {
        const p = cc.world.player.tile;
        if (rows.length === 2 && p.y === y && inChamber(p) && !cc.world.player.dead) {
          cc.message(FIRE_MSG.scorch);
          hitNow(cc, 'Great Olm fire wall', FIRE_WALL.scorchMin, FIRE_WALL.scorchMax);
        }
        for (const f of s.fires) if (!f.dead) cc.despawnNpc(f);
        for (const t of s.walls) cc.setBlocked(t, false);
        s.fires = [];
        s.walls = [];
      });
    },
    deepBurn(c) {
      const from = sourceTile();
      const end = DEEP_BURN.endBase + DEEP_BURN.perTile * cheb(from, c.world.player.tile);
      const land = c.now + Math.max(1, splatDelay(end));
      c.projectile({ spotAnimId: SPOT.burn, source: NO_ACTOR, sourceTile: from, target: PLAYER, startCycle: AUTO_PROJ.start, endCycle: end, startHeight: lift(), endHeight: 160, slope: 0, progress: AUTO_PROJ.progress });
      c.sound(SOUND.burn);
      // The burn counts 45 + flight from the cast.
      s.burn = { start: c.now, count: 45 + (land - c.now) };
      at(land, (cc) => cc.message(BURN_MSG.on));
      for (let i = 0; i < DEEP_BURN.times; i++) {
        at(land + DEEP_BURN.every * i, (cc) => cc.spotAnim(PLAYER, SPOT.burnOn, SPOT_HEIGHT.burnOn));
        at(land + DEEP_BURN.every * i + 1, (cc) => hitNow(cc, 'Great Olm deep burn', DEEP_BURN.damage, DEEP_BURN.damage));
      }
      at(land + DEEP_BURN.every * (DEEP_BURN.times - 1), (cc) => cc.message(BURN_MSG.off));
    },
    fallingCrystals(c) {
      c.message(FALLING_MSG.cry);
      c.message(FALLING_MSG.target);
      const first = 1 + pickInt(1);
      s.fallingTarget = c.now + 23;
      for (let g = 0; g <= 22; g += 2) at(c.now + g, (cc) => cc.spotAnim(PLAYER, SPOT.targetGlow, 0));
      for (let i = 0; i < FALLING.drops; i++) {
        at(c.now + first + FALLING.every * i, (cc) => {
          const target = cc.world.player.tile;
          if (!inChamber(target)) return;
          cc.projectileToTile({ spotAnimId: SPOT.fallingCrystal, source: NO_ACTOR, sourceTile: aroundOf(target), targetTile: target, startCycle: 0, endCycle: FALLING.endCycle, startHeight: FALLING.startHeight, endHeight: 0, slope: FALLING.slope, progress: FALLING.progress });
          const landAt = cc.now + FALLING.land;
          s.falling.push({ tile: target, at: landAt });
          at(landAt, (c3) => {
            c3.mapAnim(target, SPOT.fallingShatter, SPOT_HEIGHT.fallingShatter);
            c3.soundAt(target, SOUND.shatter, 10);
            s.falling = s.falling.filter((f) => !(f.at === landAt && same(f.tile, target)));
            if (same(c3.world.player.tile, target) && !c3.world.player.dead) {
              c3.message(FALLING_MSG.hit);
              hitNow(c3, 'Great Olm falling crystal', FALLING.min, FALLING.max);
            }
          });
        });
      }
    },
    crystalBombs(c) {
      const from = sourceTile();
      const n = BOMB.min + pickInt(BOMB.max - BOMB.min);
      const avoid = c.world.player.tile;
      const explode = c.now + BOMB.explode;
      for (let i = 0; i < n; i++) {
        const p = randomTile(c, avoid);
        const end = BOMB.endBase + BOMB.perTile * cheb(from, p);
        const land = c.now + Math.ceil(end / 30);
        c.projectileToTile({ spotAnimId: SPOT.crystalRock, source: NO_ACTOR, sourceTile: from, targetTile: p, startCycle: AUTO_PROJ.start, endCycle: end, startHeight: lift(), endHeight: 0, slope: AUTO_PROJ.slope, progress: AUTO_PROJ.progress });
        s.bombs.push({ tile: p, land, at: explode });
        at(land, (cc) => cc.addLoc({ id: LOC.bomb, tile: p, shape: 10, rotation: 0 }));
        at(explode, (cc) => {
          cc.removeLoc(p, 10);
          cc.mapAnim(p, SPOT.bombExplode, SPOT_HEIGHT.bombExplode);
          cc.soundAt(p, SOUND.explode, 10);
          s.bombs = s.bombs.filter((b) => !(b.at === explode && same(b.tile, p)));
          const d = cheb(cc.world.player.tile, p);
          if (d <= BOMB.radius && !cc.world.player.dead) {
            const dmg = BOMB.perRing * (BOMB.radius + 1 - d);
            hitNow(cc, 'Great Olm crystal bomb', dmg, dmg);
          }
        });
      }
    },
    siphon(c, head) {
      c.message(SIPHON_MSG.cast);
      const from = sourceTile();
      const a = randomTile(c, null);
      let b = randomTile(c, a);
      while (same(a, b)) b = randomTile(c, a);
      const tiles = [a, b];
      const sap = c.now + SIPHON.sap;
      s.siphon = { tiles, at: sap };
      launchSound(c, SOUND.ranged);
      const repeats = SIPHON.repeats[pickInt(1)]!;
      for (const p of tiles) {
        const end = SIPHON.endBase + SIPHON.perTile * cheb(from, p);
        c.projectileToTile({ spotAnimId: SPOT.siphon, source: NO_ACTOR, sourceTile: from, targetTile: p, startCycle: AUTO_PROJ.start, endCycle: end, startHeight: lift(), endHeight: 0, slope: AUTO_PROJ.slope, progress: AUTO_PROJ.progress });
        c.mapAnim(p, SPOT.siphonPool, 0, end);
        for (const d of repeats) at(c.now + d, (cc) => cc.mapAnim(p, SPOT.siphonPool, 0));
      }
      at(sap, (cc) => {
        s.siphon = null;
        const pl = cc.world.player;
        if (pl.dead || !inChamber(pl.tile) || tiles.some((t) => same(t, pl.tile))) return;
        const dmg = SIPHON.min + pickInt(SIPHON.max - SIPHON.min);
        cc.message(SIPHON_MSG.sap);
        hitNow(cc, 'Great Olm life siphon', dmg, dmg);
        if (live(head)) cc.heal(head, SIPHON.heal * dmg, true);
      });
    },
  };

  // ---- claw specials (olm.md 7) ----

  const rotation = (): readonly ClawSpecial[] => (last() ? ROTATION_LAST : ROTATION);

  /** A special slot (or the next odd slot of a waiting special). `consumed`: the head turns away from an empty zone. */
  const clawSpecialSlot = (c: EncounterContext, k: number, consumed: boolean): void => {
    if (!live(s.left) || s.leftDead) return;
    if (s.clench) {
      s.specialWaiting = true;
      return;
    }
    const which = rotation()[s.rotation % rotation().length]!;
    s.rotation++;
    s.specialWaiting = false;
    s.nextSpecialSlot = k + 4;
    if (consumed) {
      log(c, `${which} consumed`);
      return;
    }
    log(c, which);
    if (opts.clawSpecials) CLAW[which](c);
  };

  const sign = (c: EncounterContext, normal: number, grip: number, hold = SIGN_IDLE): void => {
    anim(c, 'left', s.rightDead ? grip : normal);
    c.sound(SOUND.sign);
    at(c.now + hold, (cc) => live(s.left) && !s.clench && anim(cc, 'left', leftIdle()));
  };

  const shove = (c: EncounterContext, p: Tile): void => {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
    const start = pickInt(3);
    for (let i = 0; i < 4; i++) {
      const [dx, dy] = dirs[(start + i) % 4]!;
      const to = { x: p.x + dx, y: p.y + dy, plane: p.plane };
      if (inChamber(to) && c.world.collision.canStep({ ...p, size: 1 }, dx, dy)) {
        c.placePlayer(to);
        return;
      }
    }
  };

  const CLAW: { readonly [K in ClawSpecial]: (c: EncounterContext) => void } = {
    burst(c) {
      sign(c, CLAW_SEQ.left.burst, CLAW_SEQ.left.gripBurst);
      if (!playerIn(c)) return;
      const p = c.world.player.tile;
      const large = c.now + BURST.large[pickInt(1)]!;
      c.addLoc({ id: LOC.burstSmall, tile: p, shape: 10, rotation: 0 });
      s.bursts.push({ tile: p, large });
      at(large, (cc) => {
        cc.addLoc({ id: LOC.burstLarge, tile: p, shape: 10, rotation: 0 });
        if (same(cc.world.player.tile, p) && !cc.world.player.dead) {
          cc.message(BURST_MSG);
          hitNow(cc, 'Great Olm crystal burst', BURST.min, BURST.max);
          shove(cc, p);
        }
      });
      at(large + 1, (cc) => {
        cc.removeLoc(p, 10);
        cc.mapAnim(p, SPOT.burstShatter, 0);
        cc.soundAt(p, SOUND.shatter, 10);
        s.bursts = s.bursts.filter((b) => !(b.large === large && same(b.tile, p)));
      });
    },
    lightning(c) {
      sign(c, CLAW_SEQ.left.lightning, CLAW_SEQ.left.gripLightning);
      const n = LIGHTNING.min + pickInt(LIGHTNING.max - LIGHTNING.min);
      const cols: number[] = [];
      while (cols.length < n) {
        const x = CHAMBER.minX + pickInt(CHAMBER.maxX - CHAMBER.minX);
        if (!cols.includes(x)) cols.push(x);
      }
      for (const x of cols) {
        const north = pickInt(1) === 1;
        const startY = north ? CHAMBER.maxY - pickInt(1) : CHAMBER.minY + pickInt(1);
        const tiles: Tile[] = [];
        for (let y = startY; north ? y >= CHAMBER.minY : y <= CHAMBER.maxY; y += north ? -1 : 1) tiles.push({ x, y, plane: 0 });
        const bolt: Bolt = { tiles, start: c.now, first: 1 + pickInt(1) };
        s.bolts.push(bolt);
        const ticks = tiles.length - bolt.first + 1;
        for (let j = 0; j < ticks; j++) {
          at(c.now + j, (cc) => {
            const now = j === 0 ? tiles.slice(0, bolt.first) : [tiles[bolt.first + j - 1]!];
            for (const t of now) {
              cc.mapAnim(t, SPOT.lightning, 0);
              cc.soundAt(t, SOUND.lightning, 10);
              if (same(cc.world.player.tile, t) && !cc.world.player.dead) electrocute(cc);
            }
            if (j === ticks - 1) s.bolts = s.bolts.filter((b) => b !== bolt);
          });
        }
      }
    },
    swap(c) {
      sign(c, CLAW_SEQ.left.swap, CLAW_SEQ.left.gripSwap);
      if (!playerIn(c)) return;
      c.message(SWAP_MSG.start);
      const portal = randomTile(c, null);
      const tp = c.now + SWAP.teleport;
      s.portal = { tile: portal, from: c.now + SWAP.portalFrom, at: tp };
      for (let i = 0; i <= SWAP.teleport; i += 2) at(c.now + i, (cc) => cc.spotAnim(PLAYER, SPOT.portal, 0));
      for (let i = SWAP.portalFrom; i <= SWAP.teleport; i += 2) at(c.now + i, (cc) => cc.mapAnim(portal, SPOT.portal, 0));
      at(tp, (cc) => {
        s.portal = null;
        const p = cc.world.player.tile;
        if (cc.world.player.dead) return;
        if (same(p, portal)) {
          cc.message(SWAP_MSG.none);
          return;
        }
        const moved = cheb(p, portal);
        cc.message(SWAP_MSG.moved);
        cc.placePlayer(portal);
        cc.spotAnim(PLAYER, SPOT.teleport, 0);
        cc.sound(SOUND.swap);
        const dmg = Math.min(SWAP.maxDamage, SWAP.perTile * moved);
        at(tp + 1, (c3) => hitNow(c3, 'Great Olm swap', dmg, dmg));
      });
    },
    heal(c) {
      sign(c, CLAW_SEQ.left.heal, CLAW_SEQ.left.heal, HEAL_SIGN);
      s.heal = { from: c.now + 1, until: c.now + HEAL_SIGN };
    },
  };

  const electrocute = (c: EncounterContext): void => {
    c.message(LIGHTNING_MSG.hit);
    c.message(LIGHTNING_MSG.injured);
    hitNow(c, 'Great Olm lightning', 0, LIGHTNING.maxHit);
    c.playSeq(PLAYER, ELECTROCUTED_SEQ);
    // UNVERIFIED lengths: refusals were recorded up to +7; 8 ticks assumed.
    for (const p of PROTECT) c.disablePrayer(p, c.now + LIGHTNING.lock, LIGHTNING_MSG.refuse);
    c.holdPlayer(c.now + LIGHTNING.bind, false);
  };

  // ---- clench (olm.md 7.5) ----

  const clenchCheck = (c: EncounterContext): void => {
    if (!opts.clench || s.clench || last() || s.stage !== 'fight' || !live(s.left) || !live(s.right) || s.rightDead) return;
    s.leftHits = s.leftHits.filter((h) => h.tick > c.now - CLENCH.window);
    const sum = s.leftHits.reduce((a, h) => a + h.damage, 0);
    if (sum < Math.ceil(s.left.maxHp * CLENCH.share)) return;
    const clench = { start: c.now };
    s.clench = clench;
    log(c, 'clench');
    anim(c, 'left', CLAW_SEQ.left.clench);
    c.message(MSG.clench);
    at(c.now + CLENCH.clenchedIdle, (cc) => s.clench === clench && anim(cc, 'left', CLAW_SEQ.left.clenchedIdle));
    at(c.now + CLENCH.unclench, (cc) => s.clench === clench && anim(cc, 'left', CLAW_SEQ.left.unclench));
    at(c.now + CLENCH.idle, (cc) => {
      if (s.clench !== clench) return;
      s.clench = null;
      s.leftHits = [];
      if (live(s.left)) anim(cc, 'left', leftIdle());
    });
  };

  // ---- crystal rain (olm.md 8) ----

  const rainDrop = (c: EncounterContext, tile: Tile): void => {
    c.mapAnim(tile, SPOT.rainShadow, 0);
    c.projectileToTile({ spotAnimId: SPOT.crystalRock, source: NO_ACTOR, sourceTile: aroundOf(tile), targetTile: tile, startCycle: 0, endCycle: RAIN.endCycle, startHeight: RAIN.startHeight, endHeight: 0, slope: RAIN.slope, progress: RAIN.progress });
    c.sound(SOUND.rain);
    const land = c.now + RAIN.land;
    s.rain.push({ tile, at: land });
    at(land, (cc) => {
      cc.mapAnim(tile, SPOT.rainExplode, SPOT_HEIGHT.rainExplode);
      cc.soundAt(tile, SOUND.explode, 10);
      s.rain = s.rain.filter((r) => !(r.at === land && same(r.tile, tile)));
      const pl = cc.world.player;
      if (pl.dead) return;
      const d = cheb(pl.tile, tile);
      if (d === 0) hitNow(cc, 'Great Olm falling crystal', RAIN.direct[0], RAIN.direct[1]);
      else if (d === 1) hitNow(cc, 'Great Olm falling crystal', RAIN.splash[0], RAIN.splash[1]);
    });
  };

  /** Drops every 2 ticks from `from` while `until()` holds: the player's tile, then random tiles, alternating. */
  const rainLoop = (c: EncounterContext, from: number, until: () => boolean): void => {
    let aimed = true;
    const step = (tick: number): void => at(tick, (cc) => {
      if (!until()) return;
      if (aimed) {
        if (playerIn(cc)) rainDrop(cc, cc.world.player.tile);
      } else {
        for (let i = 0; i < RAIN.random; i++) rainDrop(cc, randomTile(cc, null));
      }
      aimed = !aimed;
      step(tick + RAIN.every);
    });
    step(from);
  };

  // ---- deaths ----

  const fall = (c: EncounterContext): void => {
    s.stage = 'fallen';
    log(c, 'fall');
    anim(c, 'head', HEAD_SEQ.fall);
    c.sound(SOUND.riseFall);
    if (s.head) c.despawnNpc(s.head);
    s.head = null;
    s.prayers = [];
    const side = s.side;
    const fallTick = c.now;
    at(fallTick + FALL.cave, (cc) => placeLoc(cc, 'head', LOC.head.cave, side));
    if (opts.rain) {
      const endAt = fallTick + FALL.nextRise;
      rainLoop(c, fallTick + FALL_RAIN_FROM, () => s.stage === 'fallen' && ctx.world.tick <= endAt);
    }
    const power = s.power;
    at(fallTick + FALL.nextRise, (cc) => startRise(cc, s.rise + 1, nextSide(), power));
  };

  const clawDied = (c: EncounterContext, part: 'left' | 'right', npc: NpcState): void => {
    const side = s.side;
    if (part === 'left') s.leftDead = true;
    else s.rightDead = true;
    log(c, `${part} dies`);
    anim(c, part, part === 'left' ? CLAW_SEQ.left.death : CLAW_SEQ.right.death);
    at(c.now + CLAW_DEATH.cave, (cc) => placeLoc(cc, part, part === 'left' ? LOC.left.cave : LOC.right.cave, side));
    at(c.now + CLAW_DEATH.remove, (cc) => cc.despawnNpc(npc));
    const bothDead = s.leftDead && s.rightDead;
    if (part === 'left') {
      s.clench = null;
    } else if (!bothDead && live(s.left)) {
      // The left claw holds alone: gripping set (7364 ends a clench at once, 4/4).
      const clenched = s.clench !== null;
      s.clench = null;
      at(c.now + CLAW_DEATH.remove, (cc) => {
        if (!live(s.left)) return;
        anim(cc, 'left', clenched ? CLAW_SEQ.left.gripSpawnClenched : CLAW_SEQ.left.gripSpawn);
        at(cc.now + 2, (c3) => live(s.left) && anim(c3, 'left', CLAW_SEQ.left.gripIdle));
      });
    }
    if (bothDead) {
      s.regrow = null;
      if (last()) at(c.now + FINAL_STAND_AFTER, startFinalStand);
      else at(c.now + FALL.after[pickInt(1)]!, fall);
      return;
    }
    if (last()) {
      // The first claw down regrows unless the other dies within 30 ticks (UNVERIFIED: never recorded).
      const regrowAt = c.now + CLAW_DEATH.remove + REGROW_TICKS;
      const r: NonNullable<OlmState['regrow']> = { part, at: regrowAt, dying: null };
      s.regrow = r;
      at(c.now + CLAW_DEATH.remove, (cc) => s.regrow === r && (r.dying = spawn(cc, dyingSpawn(part, side))));
      at(regrowAt, (cc) => {
        if (s.regrow !== r || s.stage !== 'fight') return;
        s.regrow = null;
        if (r.dying) cc.despawnNpc(r.dying);
        const n = spawn(cc, partSpawn(part, side, false, true));
        n.data.part = part;
        if (part === 'left') { s.left = n; s.leftDead = false; } else { s.right = n; s.rightDead = false; }
        placeLoc(cc, part, part === 'left' ? LOC.left.alive : LOC.right.alive, side);
        anim(cc, part, idleOf(part));
        log(cc, `${part} regrows`);
      });
    }
  };

  const headDied = (c: EncounterContext): void => {
    s.stage = 'dead';
    log(c, 'head dies');
    anim(c, 'head', HEAD_SEQ.fall);
    c.sound(SOUND.riseFall);
    const side = s.side;
    at(c.now + KILL_EXIT, (cc) => {
      placeLoc(cc, 'head', LOC.head.cave, side);
      cc.message(MSG.collapse);
      cc.mapAnim(EXIT.tile, SPOT.exitShatter, 0, EXIT.delay);
      cc.soundAt(EXIT.soundTile, SOUND.shatter, 10, EXIT.delay);
      at(cc.now + EXIT.chestAfter, (c3) => c3.addLoc({ id: CHEST.id, tile: CHEST.tile, shape: 10, rotation: 0 }));
      s.won = true;
      s.wonTick = cc.now;
    });
  };

  // ---- per-npc hooks ----

  const partOf = (n: NpcState): Part | null => (n.data.part as Part | undefined) ?? null;
  const controller: NpcController = {
    tick() {},
    modifyIncoming(npc, hit, c) {
      const part = partOf(npc);
      if (!part) return hit.damage;
      let dmg = hit.damage;
      if (hit.style !== 'typeless' && hit.style !== MITIGATED_BY[part]) dmg = Math.floor(dmg * (1 - MITIGATION));
      if (part === 'left') {
        if (s.clench) {
          if (hit.source.kind === 'player') c.message(MSG.protected);
          return 0;
        }
        if (s.heal && c.now >= s.heal.from && c.now <= s.heal.until && dmg > 0) {
          c.heal(npc, dmg, true);
          return 0;
        }
      }
      if (part === 'head' && s.stage !== 'final') {
        dmg = Math.min(dmg, npc.hp - 1);
        s.headPending += Math.max(0, dmg);
        s.lastHeadHit = c.now;
      }
      return dmg;
    },
    onHit(npc, damage, _before, c) {
      const part = partOf(npc);
      if (part === 'left') {
        s.clawHit.left = true;
        if (damage > 0) s.leftHits.push({ tick: c.now, damage });
      } else if (part === 'right') s.clawHit.right = true;
    },
    onDeath(npc, c) {
      const part = partOf(npc);
      if (part === 'head') headDied(c);
      else if (part === 'left' || part === 'right') clawDied(c, part, npc);
    },
  };

  // ---- the tick ----

  const tickHazards = (c: EncounterContext): void => {
    const pl = c.world.player;
    for (const [k, p] of s.pools) {
      if (c.now >= p.until) {
        c.removeLoc(p.tile, POOL_SHAPE);
        s.pools.delete(k);
      }
    }
    if (s.drip && c.now <= s.drip.until && playerIn(c) && !s.pools.has(keyOf(pl.tile))) addPool(c, pl.tile);
    if (s.drip && c.now > s.drip.until) s.drip = null;
    const pool = s.pools.get(keyOf(pl.tile));
    if (pool && pool.from < c.now && !pl.dead) hitNow(c, 'Great Olm acid', ACID_POOL.min, ACID_POOL.max, 'poison');
    if (s.burn && c.now - s.burn.start >= s.burn.count) s.burn = null;
    if (s.heal && c.now > s.heal.until) s.heal = null;
    s.prayers = s.prayers.filter((p) => p.tick > c.now);
  };

  const refreshIdles = (c: EncounterContext): void => {
    if (s.stage !== 'fight' && s.stage !== 'final') return;
    if (live(s.head) && c.now - s.lastAnim.head >= IDLE_REFRESH) anim(c, 'head', idleOf('head'));
    if (live(s.left) && !s.clench && c.now - s.lastAnim.left >= IDLE_REFRESH) anim(c, 'left', leftIdle());
    if (live(s.right) && c.now - s.lastAnim.right >= IDLE_REFRESH) anim(c, 'right', CLAW_SEQ.right.idle);
  };

  const begin = (c: EncounterContext, rise: number): void => {
    gen++;
    schedule = [];
    clearHazards(c);
    for (const n of mine) if (c.world.npc(n.index)) c.despawnNpc(n);
    mine.clear();
    s.head = s.left = s.right = null;
    s.forced = null;
    for (const side of ['W', 'E'] as const) for (const p of ['head', 'left', 'right'] as const) c.removeLoc(PARTS[side].loc[p], 10);
    const side: Side = rise % 2 === 0 ? firstSide : firstSide === 'W' ? 'E' : 'W';
    startRise(c, rise, side, null);
  };

  // First side: west in 6 of 7 recordings.
  const firstSide: Side = opts.firstSide === 'East' ? 'E' : opts.firstSide === 'West' ? 'W' : ctx.world.rng.int(1) === 0 ? 'W' : 'E';
  ctx.placePlayer(PLAYER_START);
  at(ctx.now + FIRST_RISE, (c) => startRise(c, 0, firstSide, null));

  return {
    state: s,
    onTickStart(c) {
      const due = schedule.filter((e) => e.tick <= c.now);
      while (due.length > 0) {
        schedule = schedule.filter((e) => e.tick > c.now);
        for (const e of due) if (e.gen === gen) e.run(c);
        due.length = 0;
        due.push(...schedule.filter((e) => e.tick <= c.now));
      }
      tickHazards(c);
      if (live(s.head) && s.stage === 'fight' && s.headPending > 0 && c.now - s.lastHeadHit >= HEAD_HEAL_AFTER) {
        c.heal(s.head, s.headPending, true);
        s.headPending = 0;
      }
      if ((s.stage === 'fight' || s.stage === 'final') && live(s.head) && c.now >= s.firstAction && (c.now - s.firstAction) % SLOT === 0) slot(c);
      refreshIdles(c);
    },
    controller: (n) => (partOf(n) ? controller : undefined),
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.won ? 'won' : 'running';
    },
    practice(id, c) {
      if (id === 'rise1') begin(c, 0);
      else if (id === 'rise2') begin(c, 1);
      else if (id === 'last') begin(c, RISES - 1);
      else if (id === 'final') {
        begin(c, RISES - 1);
        // Both claws down as soon as they spawn: the final stand follows (+3).
        at(c.now + RISE.xform, (cc) => {
          for (const n of [s.left, s.right]) if (live(n)) cc.damageNpc(n, n.hp, PLAYER);
        });
      } else if (id === 'killLeft' && live(s.left)) c.damageNpc(s.left, s.left.hp, PLAYER);
      else if (id === 'killRight' && live(s.right)) c.damageNpc(s.right, s.right.hp, PLAYER);
      else if (id === 'sphere') s.forced = 'sphere';
      else if (id === 'phaseSpecial') s.forced = 'phase';
    },
    onPacket(packet: InputPacket, c) {
      // Clicking the clenched claw is refused with the game's line (the attack never starts).
      if (packet.kind === 'opnpc' && s.clench && live(s.left) && packet.index === s.left.index) {
        c.message(MSG.protected);
        return true;
      }
      return false;
    },
    overlay: (w: World): readonly OverlayItem[] => olmOverlay(s, w, opts),
    // The start camera faces the first rise's head before it rises (no npc yet); the head loc stands 669 units
    // tall (model 32523).
    cameraTarget: () => ({ tile: PARTS[firstSide].npc.head, size: partSpawn('head', firstSide, false, false).size, height: 680 }),
  };
}

/** A hit spec type re-export for tests. */
export type { HitSpec };
