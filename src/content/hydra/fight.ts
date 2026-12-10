// The running Alchemical Hydra fight (docs/bosses/hydra.md): four forms, three attacks a style, the shield and the
// vents that take it away, and the poison, lightning and fire specials. A form change despawns the npc and
// spawns the next form's (a seq of another skeleton on the old npc would tear it).
// Hazards read the player's tile at the start of a tick (where the last tick left them) and land that tick.

import { Collision } from '../../shared';
import type { ActorRef, EncounterContext, EncounterInstance, HitSpec, NpcController, NpcState, Tile } from '../../shared';
import type { InputPacket } from '../../shared';
import {
  AFTER_SPAWN, ATTACK_TICKS, BOSS_SIZE, BOSS_START, CHANGE_TICKS, CLOSE_IN, DEATH_TICKS, ENRAGED_ATTACK_TICKS, ENRAGED_FIRST, FIRE, FIRST_ATTACK, FLIGHT,
  GEYSER_SEQ, HEADS, HITPOINTS, LAST_FORM_AFTER, LIGHTNING, LIGHTNING_CENTRE, MESSAGES, NPC, OCTANTS, PHASE_BELOW, PLAYER_SHOVE_SEQ, PLAYER_START,
  POISON, POISON_INTERVAL, REACH, ROAR, SCAN, SEQ, SHIELD_PHASE, SHIELD_SHARE, SOUND, SPECIAL_AT, SPECIAL_EVERY, SPOT, STYLES, STYLE_EVERY,
  SWAY_AFTER, VENTS, VENT_COUNTS_AFTER, VENT_EVERY, VENT_LOC, VENT_ON_TICKS, VENT_SHAPE, WEAKENED_BY, bossSpawn, deadSpawn,
  empoweredMax, flightEnd, hitDelay, poisonHit, transitionSpawn, type Colour,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const key = (p: { x: number; y: number }): string => p.x + ',' + p.y;
const same = (a: { x: number; y: number }, b: { x: number; y: number }): boolean => a.x === b.x && a.y === b.y;
const cheb = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Tiles between a tile and a footprint: 0 under it, 1 beside it. */
const gapTo = (p: Tile, sw: Tile): number => Math.max(sw.x - p.x, 0, p.x - (sw.x + BOSS_SIZE - 1), sw.y - p.y, p.y - (sw.y + BOSS_SIZE - 1));
const footprint = (sw: Tile): Tile[] => {
  const out: Tile[] = [];
  for (let dx = 0; dx < BOSS_SIZE; dx++) for (let dy = 0; dy < BOSS_SIZE; dy++) out.push(T(sw.x + dx, sw.y + dy));
  return out;
};

export interface Pool { readonly tile: Tile; readonly from: number; readonly until: number }
export interface Current { tile: Tile; readonly from: number; shown: number }
export interface Flame { readonly tile: Tile; readonly activeAt: number; readonly until: number }

type Style = 'ranged' | 'magic';
const opposite = (s: Style): Style => (s === 'ranged' ? 'magic' : 'ranged');

/** Everything the tests read. */
export interface HydraState {
  boss: NpcState | null;
  phase: number;
  changing: boolean;
  dead: boolean;
  deathTick: number;
  shielded: boolean;
  empowered: boolean;
  style: Style;
  basics: number;
  attacks: number;
  nextAttack: number;
  ventOffset: number;
  lastEruption: number | null;
  pools: Pool[];
  currents: Current[];
  flames: Flame[];
  trackers: { tile: Tile; until: number }[];
  /** Where the tracking fire last stood (a scorch during the special restarts the chase from here). */
  lastTracker: Tile | null;
  blocked: { tiles: Tile[]; until: number } | null;
  fire: { stage: 'walk' | 'breath'; since: number; diagonal: string; releaseAt?: number } | null;
  burn: { since: number; hits: number } | null;
  poison: { severity: number; next: number } | null;
  /** What the boss did, in order, for the tests. */
  log: { tick: number; what: string; n?: number }[];
}

export type HydraInstance = EncounterInstance & { readonly state: HydraState };

export function createFight(ctx: EncounterContext): HydraInstance {
  const s: HydraState = {
    boss: null, phase: 0, changing: false, dead: false, deathTick: -1, shielded: true, empowered: false,
    style: ctx.world.rng.int(1) === 0 ? 'ranged' : 'magic', basics: 0, attacks: 0, nextAttack: FIRST_ATTACK,
    ventOffset: ctx.world.rng.int(VENT_EVERY - 1), lastEruption: null, pools: [], currents: [], flames: [], trackers: [], lastTracker: null, blocked: null,
    fire: null, burn: null, poison: null, log: [],
  };
  let epoch = 0;
  let pendingChange = false;
  let lastPlayer: Tile | null = null;
  const tasks: { tick: number; run: (c: EncounterContext) => void; outlives: boolean }[] = [];
  /** Run `run` ticks from now; one made while tasks run and due now is run in the same drain. */
  const later = (c: EncounterContext, ticks: number, run: (c: EncounterContext) => void, outlives = false): void => void tasks.push({ tick: c.now + ticks, run, outlives });
  const log = (c: EncounterContext, what: string, n?: number): void => void s.log.push({ tick: c.now, what, ...(n === undefined ? {} : { n }) });
  const rnd = (c: EncounterContext, lo: number, hi: number): number => lo + c.world.rng.int(hi - lo);

  // The floor as the map has it, before any fire blocks tiles (a vent is floor: its loc has no collision).
  const floor = new Set<string>();
  for (let x = SCAN.x0; x <= SCAN.x1; x++) for (let y = SCAN.y0; y <= SCAN.y1; y++) {
    if ((ctx.world.collision.flags(x, y, 0) & Collision.BlockMovementFull) === 0) floor.add(x + ',' + y);
  }
  const isFloor = (p: Tile): boolean => floor.has(key(p));
  const canStand = (sw: Tile): boolean => footprint(sw).every(isFloor);

  const bossRef = (): ActorRef => (s.boss ? refOf(s.boss) : PLAYER);
  const middle = (): Tile => T((s.boss?.tile.x ?? BOSS_START.x) + (BOSS_SIZE >> 1), (s.boss?.tile.y ?? BOSS_START.y) + (BOSS_SIZE >> 1));
  const alive = (): boolean => !!s.boss && !s.boss.dead && !s.dead && !s.changing;

  const hurt = (c: EncounterContext, label: string, range: readonly [number, number] | readonly number[], splat?: 'poison', after = 0): void => {
    const spec: HitSpec = {
      source: bossRef(), target: PLAYER, style: 'typeless', minHit: range[0]!, maxHit: range[1]!, prayerTick: c.now, applyTick: c.now + after,
      accuracy: 'always', blockedByPrayer: false, capped: false, label, ...(splat ? { splat } : {}),
    };
    c.queueHit(spec);
  };

  // ---- where its heads launch from ----

  const facingName = (target: Tile): string => {
    const half = (BOSS_SIZE - 1) / 2;
    const dx = target.x - (s.boss!.tile.x + half);
    const dy = target.y - (s.boss!.tile.y + half);
    if (dx === 0 && dy === 0) return 'S';
    return OCTANTS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8]!;
  };
  /** First head from the table; a second one from the same tile pulled into the footprint's inner 4x4 (UNVERIFIED). */
  const launchTiles = (style: Style, target: Tile, count: number): Tile[] => {
    const [x, y] = HEADS[facingName(target)]![style];
    const sw = s.boss!.tile;
    const out = [T(sw.x + x, sw.y + y)];
    if (count > 1) out.push(T(sw.x + Math.min(4, Math.max(1, x)), sw.y + Math.min(4, Math.max(1, y))));
    return out;
  };

  // ---- spawn / forms ----

  const setForm = (c: EncounterContext, spawn: ReturnType<typeof bossSpawn>): NpcState => {
    const n = c.spawnNpc(spawn);
    s.boss = n;
    c.setTarget(n, PLAYER);
    return n;
  };
  const enterPhase = (c: EncounterContext, phase: number): void => {
    s.phase = phase;
    s.shielded = SHIELD_PHASE[phase]!;
    s.empowered = false;
    s.attacks = 0;
    s.changing = false;
    s.nextAttack = Math.max(s.nextAttack, c.now + 1);
    // The enraged form alternates from the opposite of this, so its first attack is ENRAGED_FIRST.
    if (phase === 3) s.style = opposite(ENRAGED_FIRST);
  };

  const clearSpecials = (c: EncounterContext, keepFire: boolean): void => {
    s.currents = [];
    s.trackers = [];
    s.lastTracker = null;
    if (!keepFire) {
      s.flames = [];
      if (s.blocked) for (const t of s.blocked.tiles) c.setBlocked(t, false);
      s.blocked = null;
    }
    s.fire = null;
  };

  const beginChange = (c: EncounterContext): void => {
    const boss = s.boss;
    if (!boss || boss.dead) return;
    const from = s.phase;
    epoch++;
    s.changing = true;
    const tile = boss.tile;
    const hp = boss.hp;
    c.despawnNpc(boss);
    const tr = c.spawnNpc(transitionSpawn(from, tile, hp));
    s.boss = tr;
    c.playSeq(refOf(tr), SEQ.phaseOut[from]!);
    clearSpecials(c, true);
    log(c, 'phaseOut', from);
    later(c, CHANGE_TICKS[from]!, endChange);
  };
  const endChange = (c: EncounterContext): void => {
    const tr = s.boss;
    if (!tr || tr.dead || !s.changing) return;
    const from = s.phase;
    const tile = tr.tile;
    const hp = tr.hp;
    c.despawnNpc(tr);
    const n = setForm(c, bossSpawn(from + 1, tile, hp));
    enterPhase(c, from + 1);
    s.nextAttack = c.now + AFTER_SPAWN[s.phase]!;
    c.playSeq(refOf(n), SEQ.phaseIn[from]!);
    if (s.phase === 3) c.message(MESSAGES.enraged);
    log(c, 'phaseIn', s.phase);
  };

  // ---- vents ----

  const ventStep = (c: EncounterContext): void => {
    if ((c.now - s.ventOffset) % VENT_EVERY === 0 && c.now >= s.ventOffset) {
      s.lastEruption = c.now;
      for (const colour of Object.keys(VENTS) as Colour[]) {
        c.locAnim(VENTS[colour], GEYSER_SEQ.erupt);
        c.soundAt(VENTS[colour], SOUND.geyser, 10, 38);
      }
      later(c, VENT_ON_TICKS, (cc) => {
        for (const colour of Object.keys(VENTS) as Colour[]) cc.locAnim(VENTS[colour], GEYSER_SEQ.off);
      });
    }
    if (s.lastEruption === null || c.now !== s.lastEruption + VENT_COUNTS_AFTER || !alive()) return;
    const want = WEAKENED_BY[s.phase];
    for (const colour of Object.keys(VENTS) as Colour[]) {
      if (gapTo(VENTS[colour], s.boss!.tile) !== 0) continue;
      if (colour === want) {
        if (!s.shielded) continue;
        s.shielded = false;
        s.empowered = false;
        c.message(MESSAGES.weakened);
        c.say(s.boss!, ROAR);
        c.soundAt(middle(), SOUND.roar, 15);
        log(c, 'weakened', s.phase);
      } else {
        s.empowered = true;
        c.message(MESSAGES.empowered);
        log(c, 'empowered', s.phase);
      }
    }
  };

  // ---- basic attacks ----

  const basicAttack = (c: EncounterContext, boss: NpcState, style: Style): void => {
    const p = c.world.player;
    const base = STYLES[s.phase]![style];
    const maxHit = s.empowered ? empoweredMax(base.maxHit) : base.maxHit;
    const tiles = cheb(boss.tile, p.tile);
    const end = flightEnd(tiles);
    const delay = hitDelay(tiles);
    c.playSeq(refOf(boss), SEQ[style][s.phase]!);
    c.soundAt(p.tile, style === 'ranged' ? SOUND.rangedHit : SOUND.magicHit, 1, end);
    launchTiles(style, p.tile, base.hits).forEach((from, i) => {
      c.projectile({
        spotAnimId: style === 'ranged' ? SPOT.ranged : SPOT.magic, source: refOf(boss), sourceTile: from, target: PLAYER,
        startCycle: FLIGHT.start, endCycle: end, startHeight: FLIGHT.startHeights[i]!, endHeight: FLIGHT.endHeight, slope: 0, progress: FLIGHT.progress[i]!,
      });
      c.queueHit({
        // The prayer of the attack tick counts (FLIGHT): read now, land later.
        source: refOf(boss), target: PLAYER, style: style === 'ranged' ? 'ranged' : 'magic', maxHit, prayerTick: c.now, applyTick: c.now + delay,
        accuracy: 'roll', blockedByPrayer: true, capped: true, label: `Hydra ${style}`,
      });
    });
    log(c, style, maxHit);
  };

  // ---- poison ----

  const poisonPlayer = (c: EncounterContext, severity: number): void => {
    if (s.poison && poisonHit(s.poison.severity) > poisonHit(severity)) return;
    s.poison = { severity, next: s.poison && s.poison.severity > 0 ? s.poison.next : c.now + POISON_INTERVAL };
  };
  const landBlob = (c: EncounterContext, tile: Tile, aimed: boolean): void => {
    const angle = c.world.rng.int(7);
    c.mapAnim(tile, SPOT.poolLanding[angle]!, 0);
    if (aimed) c.soundAt(tile, SOUND.landing, 2);
    const p = c.world.player;
    if (!p.dead && cheb(p.tile, tile) <= 1) {
      hurt(c, 'Poison', [0, POISON.splashMaxHit], 'poison');
      poisonPlayer(c, aimed ? POISON.poisonAimed : POISON.poisonNear);
    }
    const from = c.now + POISON.poolShowsAfter;
    s.pools = s.pools.filter((pool) => !same(pool.tile, tile));
    s.pools.push({ tile, from, until: from + POISON.poolTicks - 1 });
    later(c, POISON.poolShowsAfter, (cc) => {
      if (s.pools.some((pool) => same(pool.tile, tile) && pool.from === from)) cc.mapAnim(tile, SPOT.poolLanded[angle]!, 0);
    }, true);
  };
  const throwPoison = (c: EncounterContext, boss: NpcState): void => {
    const p = c.world.player;
    const count = s.phase === 3 && firesStand(c.now) ? POISON.blobsWhileFire : POISON.blobs;
    const centre = p.tile;
    const tiles: Tile[] = [T(centre.x, centre.y)];
    const around: Tile[] = [];
    for (let dx = -POISON.spread; dx <= POISON.spread; dx++) for (let dy = -POISON.spread; dy <= POISON.spread; dy++) {
      const tile = T(centre.x + dx, centre.y + dy);
      if ((dx || dy) && isFloor(tile)) around.push(tile);
    }
    while (tiles.length < count && around.length) tiles.push(around.splice(c.world.rng.int(around.length - 1), 1)[0]!);
    const from = launchTiles('ranged', centre, 1)[0]!;
    c.playSeq(refOf(boss), SEQ.special[s.phase]!);
    const startHeight = s.phase === 3 ? POISON.flight.startHeightEnraged : POISON.flight.startHeight;
    tiles.forEach((tile, i) => {
      const end = POISON.flight.base + POISON.flight.perTile * cheb(from, tile);
      c.projectileToTile({
        spotAnimId: SPOT.poison, source: refOf(boss), sourceTile: from, targetTile: tile, startCycle: POISON.flight.start, endCycle: end,
        startHeight, endHeight: POISON.flight.endHeight, slope: 0, progress: 0,
      });
      c.mapAnim(tile, SPOT.poisonSplash, 0, end);
      c.soundAt(tile, SOUND.poison, 5, end);
      later(c, Math.max(1, Math.floor(end / 30)), (cc) => landBlob(cc, tile, i === 0), true);
    });
    log(c, 'poison', tiles.length);
  };

  // ---- lightning ----

  const castLightning = (c: EncounterContext, boss: NpcState): void => {
    const from = launchTiles('magic', LIGHTNING_CENTRE, 1)[0]!;
    const end = LIGHTNING.caster.base + LIGHTNING.caster.perTile * cheb(from, LIGHTNING_CENTRE);
    c.playSeq(refOf(boss), SEQ.special[s.phase]!);
    c.projectileToTile({
      spotAnimId: SPOT.lightningCaster, source: refOf(boss), sourceTile: from, targetTile: LIGHTNING_CENTRE, startCycle: LIGHTNING.caster.start,
      endCycle: end, startHeight: LIGHTNING.caster.startHeight, endHeight: LIGHTNING.caster.endHeight, slope: 0, progress: 0,
    });
    c.mapAnim(LIGHTNING_CENTRE, SPOT.lightningCaster, LIGHTNING.caster.endHeight, end);
    const e = epoch;
    later(c, LIGHTNING.spreadAfter, (cc) => {
      if (e === epoch) spreadLightning(cc);
    });
    log(c, 'lightning');
  };
  const spreadLightning = (c: EncounterContext): void => {
    const blocks = [...LIGHTNING.blocks];
    for (let n = 0; blocks.length; n++) {
      const b = blocks.splice(c.world.rng.int(blocks.length - 1), 1)[0]!;
      const tile = T(rnd(c, b.x0, b.x1), rnd(c, b.y0, b.y1));
      const f = LIGHTNING.travel(n);
      c.projectileToTile({
        spotAnimId: SPOT.lightning, source: bossRef(), sourceTile: LIGHTNING_CENTRE, targetTile: tile, startCycle: f.start, endCycle: f.end,
        startHeight: f.startHeight, endHeight: f.endHeight, slope: 0, progress: 0,
      });
      s.currents.push({ tile, from: c.now + 1 + n, shown: 0 });
    }
    log(c, 'spread', s.currents.length);
  };
  const stepCurrents = (c: EncounterContext): void => {
    const p = c.world.player;
    const left: Current[] = [];
    for (const cur of s.currents) {
      if (c.now < cur.from) {
        left.push(cur);
        continue;
      }
      if (cur.shown > 0) cur.tile = T(cur.tile.x + Math.sign(p.tile.x - cur.tile.x), cur.tile.y + Math.sign(p.tile.y - cur.tile.y));
      cur.shown++;
      c.mapAnim(cur.tile, SPOT.shock, 0);
      c.soundAt(cur.tile, SOUND.shock, 3);
      if (!p.dead && same(cur.tile, p.tile)) {
        hurt(c, 'Hydra lightning', LIGHTNING.damage);
        c.message(MESSAGES.paralysed);
        c.holdPlayer(c.now + LIGHTNING.bindTicks - 1, false);
        log(c, 'shock');
        continue;
      }
      if (cur.shown < LIGHTNING.lifetime) left.push(cur);
    }
    s.currents = left;
  };

  // ---- fire ----

  const firesStand = (tick: number): boolean => s.blocked !== null && tick < s.blocked.until;
  const faceDirection = (c: EncounterContext, boss: NpcState, dir: string): void => {
    const [dx, dy] = FIRE.steps[dir]!;
    const angle = (Math.round(Math.atan2(-dx * 15, -dy * 15) * (2048 / (Math.PI * 2))) + 2048) % 2048;
    c.faceAngle(boss, angle, true);
  };
  const flame = (c: EncounterContext, tile: Tile, delayCycles: number): void => {
    c.mapAnim(tile, SPOT.fire, 0, delayCycles);
    s.flames.push({ tile, activeAt: c.now + FIRE.activeAfter(delayCycles), until: c.now + Math.floor((delayCycles + FIRE.fireLastsCycles) / 30) });
  };
  const fireTravel = (c: EncounterContext, boss: NpcState, to: Tile): void => {
    const f = FIRE.travel;
    c.projectileToTile({
      spotAnimId: SPOT.fireTravel, source: refOf(boss), sourceTile: T(boss.tile.x + f.from[0], boss.tile.y + f.from[1]), targetTile: to,
      startCycle: f.start, endCycle: f.end, startHeight: f.startHeight, endHeight: f.endHeight, slope: 0, progress: 0,
    });
  };
  /** Row k of a breath: a straight wall 4 wide out of a side, or a diagonal band's L of 5 tiles off a corner. */
  const breathRow = (boss: NpcState, dir: string, k: number): Tile[] => {
    const [dx, dy] = FIRE.steps[dir]!;
    const { x, y } = boss.tile;
    const out: Tile[] = [];
    if (dx === 0 || dy === 0) {
      for (let i = 1; i <= FIRE.wall.width; i++) {
        out.push(T(dx === 0 ? x + i : dx > 0 ? x + BOSS_SIZE + k : x - 1 - k, dy === 0 ? y + i : dy > 0 ? y + BOSS_SIZE + k : y - 1 - k));
      }
    } else {
      const bx = (dx > 0 ? x + BOSS_SIZE - 1 : x) + dx * (1 + k);
      const by = (dy > 0 ? y + BOSS_SIZE - 1 : y) + dy * (1 + k);
      for (let j = 0; j <= 2; j++) out.push(T(bx, by - dy * j));
      for (let j = 1; j <= 2; j++) out.push(T(bx - dx * j, by));
    }
    return out.filter(isFloor);
  };
  /** A breath out of one side or corner of its footprint (FIRE.sides). */
  const breath = (c: EncounterContext, boss: NpcState, dir: string): void => {
    const [dx, dy] = FIRE.steps[dir]!;
    const straight = dx === 0 || dy === 0;
    faceDirection(c, boss, dir);
    c.playSeq(refOf(boss), SEQ.special[s.phase]!);
    const length = straight ? FIRE.wall.length : FIRE.band.length;
    for (let k = 0; k < length; k++) {
      const row = breathRow(boss, dir, k);
      const delay = straight ? FIRE.wall.first + FIRE.wall.perTile * k : FIRE.band.first + FIRE.band.perStep * k;
      for (const tile of row) {
        if (k === 0) fireTravel(c, boss, tile);
        flame(c, tile, delay);
      }
      if (row[0]) c.soundAt(row[0], SOUND.fire, k === 0 ? 15 : 10, delay);
    }
    log(c, 'breath');
  };
  /** The tracking fire's steps this tick toward the player's tile: two while more than a tile off, none on it. */
  const stepTracker = (c: EncounterContext, t: { tile: Tile }): void => {
    const p = c.world.player.tile;
    const count = cheb(t.tile, p) > FIRE.trackFast ? 2 : 1;
    for (let i = 0; i < count && !same(t.tile, p); i++) {
      t.tile = T(t.tile.x + Math.sign(p.x - t.tile.x), t.tile.y + Math.sign(p.y - t.tile.y));
      flame(c, t.tile, FIRE.trackFire(i));
      c.soundAt(t.tile, SOUND.tracking, 15, FIRE.trackFire(i));
    }
    s.lastTracker = t.tile;
  };
  const tracking = (c: EncounterContext, boss: NpcState, dir: string): void => {
    const [dx, dy] = FIRE.steps[dir]!;
    faceDirection(c, boss, dir);
    c.playSeq(refOf(boss), SEQ.special[s.phase]!);
    const at = (d: number, base: number): number => (d > 0 ? base + BOSS_SIZE : d < 0 ? base - 1 : base + FIRE.trackSide);
    const t = { tile: T(at(dx, boss.tile.x), at(dy, boss.tile.y)), until: c.now + FIRE.trackTicks };
    s.trackers.push(t);
    fireTravel(c, boss, t.tile);
    flame(c, t.tile, FIRE.wall.first);
    c.soundAt(t.tile, SOUND.tracking, 15, FIRE.wall.first);
    stepTracker(c, t);
    log(c, 'tracking');
  };
  /** The player's octant from its footprint: a side while within its rows or columns, else a corner. */
  const octantOf = (boss: NpcState, p: Tile): string => {
    const { x, y } = boss.tile;
    const ns = p.y > y + BOSS_SIZE - 1 ? 'N' : p.y < y ? 'S' : '';
    const ew = p.x > x + BOSS_SIZE - 1 ? 'E' : p.x < x ? 'W' : '';
    if (ns || ew) return ns + ew;
    const half = (BOSS_SIZE - 1) / 2;
    return (p.y >= y + half ? 'N' : 'S') + (p.x >= x + half ? 'E' : 'W');
  };
  /** Solid while its fires stand: its footprint blocked where it stands now, and a player under it pushed out. */
  const block = (c: EncounterContext, boss: NpcState): void => {
    const tiles = footprint(boss.tile);
    s.blocked = { tiles, until: c.now + FIRE.blockerTicks };
    for (const t of tiles) c.setBlocked(t, true);
    const p = c.world.player;
    if (!p.dead && gapTo(p.tile, boss.tile) === 0) {
      const { x, y } = boss.tile;
      const out = [T(p.tile.x, y + BOSS_SIZE), T(p.tile.x, y - 1), T(x + BOSS_SIZE, p.tile.y), T(x - 1, p.tile.y)].filter(isFloor);
      if (out.length) c.placePlayer(out[c.world.rng.int(out.length - 1)]!);
    }
    c.setTarget(boss, null);
  };
  /** One step back toward its spawn tile, diagonal first; the player in the way does not stop it. */
  const walkStep = (c: EncounterContext, boss: NpcState): void => {
    const { x, y } = boss.tile;
    const dx = Math.sign(BOSS_START.x - x);
    const dy = Math.sign(BOSS_START.y - y);
    if (!dx && !dy) return;
    const step = [T(x + dx, y + dy), T(x + dx, y), T(x, y + dy)].find((to) => !same(to, boss.tile) && canStand(to));
    if (step) c.moveNpc(boss, step, 'walk');
  };
  const fireTurn = (c: EncounterContext, boss: NpcState): void => {
    const f = s.fire!;
    const p = c.world.player;
    if (f.stage === 'walk') {
      if (c.now === f.since || (!same(boss.tile, BOSS_START) && c.now - f.since < FIRE.walkTicksMax)) return;
      block(c, boss);
      s.fire = { stage: 'breath', since: c.now, diagonal: octantOf(boss, p.tile) };
      return;
    }
    const k = c.now - f.since;
    const [first, second] = FIRE.sides[f.diagonal]!;
    if (k === FIRE.stunAfter && !p.dead) {
      c.message(MESSAGES.stunned);
      c.holdPlayer(c.now + FIRE.stunTicks - 1, false);
    } else if (k === FIRE.breathEvery) breath(c, boss, first);
    else if (k === FIRE.breathEvery * 2) breath(c, boss, second);
    else if (k === FIRE.breathEvery * 3) {
      tracking(c, boss, f.diagonal);
      f.releaseAt = c.now + FIRE.nextAttackAfter;
      s.nextAttack = f.releaseAt;
    }
    if (f.releaseAt !== undefined && c.now + 1 >= f.releaseAt) {
      s.fire = null;
      c.setTarget(boss, PLAYER);
    }
  };
  const stepFire = (c: EncounterContext): void => {
    const p = c.world.player;
    s.trackers = s.trackers.filter((t) => c.now <= t.until);
    for (const t of s.trackers) stepTracker(c, t);
    s.flames = s.flames.filter((f) => c.now <= f.until);
    const before = lastPlayer;
    lastPlayer = p.tile;
    if (p.dead) return;
    const here = s.flames.filter((f) => same(f.tile, p.tile) && c.now >= f.activeAt);
    const caught = here.some((f) => f.activeAt === c.now) || (here.length > 0 && !(before && same(before, p.tile)));
    if (!caught) return;
    c.message(MESSAGES.scorched);
    s.burn = { since: c.now, hits: 0 };
    hurt(c, 'Hydra fire', FIRE.scorch);
    shove(c);
    // Caught during the special: the tracking fire chases from where it stopped.
    if (s.fire?.stage === 'breath' && s.lastTracker) s.trackers = [{ tile: s.lastTracker, until: c.now + FIRE.chaseTicks }];
  };
  /** Off the burning tile, south-west first, never onto fire or its blocked footprint (FIRE.shove). */
  const shove = (c: EncounterContext): void => {
    const p = c.world.player.tile;
    const burning = (t: Tile): boolean => s.flames.some((f) => same(f.tile, t));
    const solid = (t: Tile): boolean => !!s.blocked && s.blocked.tiles.some((b) => same(b, t));
    for (const [dx, dy] of FIRE.shove) {
      const to = T(p.x + dx, p.y + dy);
      if (!isFloor(to) || burning(to) || solid(to)) continue;
      c.placePlayer(to);
      lastPlayer = to;
      break;
    }
    c.playSeq(PLAYER, PLAYER_SHOVE_SEQ);
  };
  const burnStep = (c: EncounterContext): void => {
    const b = s.burn;
    if (b && c.now > b.since && (c.now - b.since) % FIRE.burn.every === 0) {
      b.hits++;
      const done = b.hits >= FIRE.burn.hits;
      c.message(done ? MESSAGES.cleared : MESSAGES.burning);
      hurt(c, 'Burn', [FIRE.burn.damage, FIRE.burn.damage], undefined, FIRE.burn.hitAfterMessage);
      if (done) s.burn = null;
    }
    if (s.blocked && c.now >= s.blocked.until) {
      for (const t of s.blocked.tiles) c.setBlocked(t, false);
      s.blocked = null;
    }
  };

  // ---- poison pools and the player's poison ----

  const stepPools = (c: EncounterContext): void => {
    const p = c.world.player;
    s.pools = s.pools.filter((pool) => c.now <= pool.until);
    if (!p.dead && s.pools.some((pool) => c.now >= pool.from && same(pool.tile, p.tile))) hurt(c, 'Poison pool', POISON.poolDamage, 'poison');
    const ps = s.poison;
    if (ps && c.now >= ps.next) {
      hurt(c, 'Poison', [poisonHit(ps.severity), poisonHit(ps.severity)], 'poison');
      ps.severity--;
      ps.next = c.now + POISON_INTERVAL;
      if (ps.severity <= 0) s.poison = null;
    }
  };

  // ---- the boss's turn ----

  const special = (c: EncounterContext, boss: NpcState): void => {
    if (s.phase === 2) {
      s.fire = { stage: 'walk', since: c.now, diagonal: '' };
      c.setTarget(boss, null);
      log(c, 'fire');
    } else if (s.phase === 1) castLightning(c, boss);
    else throwPoison(c, boss);
  };
  const move = (c: EncounterContext, boss: NpcState): boolean => {
    if (s.fire?.stage === 'walk') {
      walkStep(c, boss);
      return true;
    }
    if (s.fire) return true;
    const p = c.world.player;
    if (p.dead) return true;
    const gap = gapTo(p.tile, boss.tile);
    if (gap <= CLOSE_IN) return false;
    const dx = p.tile.x < boss.tile.x ? -1 : p.tile.x > boss.tile.x + BOSS_SIZE - 1 ? 1 : 0;
    const dy = p.tile.y < boss.tile.y ? -1 : p.tile.y > boss.tile.y + BOSS_SIZE - 1 ? 1 : 0;
    const { x, y } = boss.tile;
    const step = [T(x + dx, y + dy), T(x + dx, y), T(x, y + dy)].find((to) => !same(to, boss.tile) && canStand(to));
    if (step) c.moveNpc(boss, step, 'walk');
    return false;
  };
  const turn = (c: EncounterContext, boss: NpcState): void => {
    if (s.fire) {
      fireTurn(c, boss);
      if (s.fire) return;
    }
    const p = c.world.player;
    if (p.dead || c.now < s.nextAttack) return;
    const gap = gapTo(p.tile, boss.tile);
    if (gap === 0 || gap > REACH) return;
    const n = s.attacks + 1;
    const isSpecial = n === SPECIAL_AT || (n > SPECIAL_AT && (n - SPECIAL_AT) % SPECIAL_EVERY === 0);
    s.attacks = n;
    s.nextAttack = c.now + (s.phase === 3 ? ENRAGED_ATTACK_TICKS : ATTACK_TICKS);
    if (isSpecial) {
      special(c, boss);
      return;
    }
    const style = s.phase === 3 || s.basics >= STYLE_EVERY ? opposite(s.style) : s.style;
    if (style !== s.style) s.basics = 0;
    s.style = style;
    s.basics++;
    if (s.phase < 3 && s.basics === STYLE_EVERY) {
      const e = epoch;
      later(c, SWAY_AFTER, (cc) => {
        if (s.dead || !s.boss) return;
        // The sound plays even when a falling head cuts the seq (R t648).
        cc.soundAt(middle(), SOUND.switch, 15, 5);
        if (e !== epoch || s.changing || s.fire?.stage === 'walk') return;
        cc.playSeq(refOf(s.boss), SEQ.sway[s.phase]!);
        log(cc, 'sway');
      });
    }
    basicAttack(c, boss, style);
  };

  const controller: NpcController = {
    tick(n, c) {
      if (n !== s.boss || !alive()) return;
      if (move(c, n)) {
        if (s.fire) turn(c, n);
        return;
      }
      turn(c, n);
    },
    onHit(n, _damage, _hpBefore, c) {
      if (n !== s.boss || s.changing || pendingChange || s.phase >= 3 || n.hp <= 0 || n.hp > PHASE_BELOW[s.phase]!) return;
      pendingChange = true;
      later(c, 0, (cc) => {
        pendingChange = false;
        if (!s.dead && !s.changing && s.boss && !s.boss.dead) beginChange(cc);
      });
    },
    modifyIncoming(n, hit) {
      if (n !== s.boss || !s.shielded || hit.damage <= 0) return hit.damage;
      return Math.floor(hit.damage * SHIELD_SHARE);
    },
    onDeath(n, c) {
      if (n !== s.boss) return;
      s.dead = true;
      s.deathTick = c.now;
      epoch++;
      pendingChange = false;
      clearSpecials(c, false);
      s.burn = null;
      c.playSeq(refOf(n), s.changing ? SEQ.phaseOut[s.phase]! : s.phase === 3 ? SEQ.death : SEQ.phaseOut[s.phase]!);
      c.soundAt(middle(), SOUND.death, 15);
      log(c, 'death');
      const tile = n.tile;
      later(c, LAST_FORM_AFTER, (cc) => {
        cc.despawnNpc(n);
        const d = cc.spawnNpc(deadSpawn(tile));
        cc.playSeq(refOf(d), SEQ.finalDeath);
        later(cc, DEATH_TICKS - LAST_FORM_AFTER, (c3) => c3.despawnNpc(d), true);
      }, true);
      for (let i = tasks.length - 1; i >= 0; i--) if (!tasks[i]!.outlives) tasks.splice(i, 1);
    },
  };

  // ---- start ----

  ctx.placePlayer(PLAYER_START);
  setForm(ctx, bossSpawn(0));
  ctx.face(s.boss!, PLAYER);
  // The map's vents become runtime locs so they can play their eruption (a map loc has no anim command).
  for (const colour of Object.keys(VENTS) as Colour[]) {
    ctx.removeLoc(VENTS[colour], VENT_SHAPE);
    ctx.addLoc({ id: VENT_LOC[colour], tile: VENTS[colour], shape: VENT_SHAPE, rotation: 0 });
    ctx.locAnim(VENTS[colour], GEYSER_SEQ.off);
  }

  /** Jump into a phase (the Practice panel): the form, with the hitpoints it enters it at. */
  const jump = (c: EncounterContext, phase: number): void => {
    const old = s.boss;
    epoch++;
    pendingChange = false;
    tasks.length = 0;
    clearSpecials(c, false);
    s.pools = [];
    s.burn = null;
    s.poison = null;
    const tile = old && !old.dead ? old.tile : BOSS_START;
    if (old) c.despawnNpc(old);
    const hp = phase === 0 ? HITPOINTS : PHASE_BELOW[phase - 1]!;
    setForm(c, bossSpawn(phase, tile, hp));
    enterPhase(c, phase);
  };

  return {
    state: s,
    onTickStart(c) {
      for (let again = true; again;) {
        again = false;
        for (let i = 0; i < tasks.length; i++) {
          if (tasks[i]!.tick <= c.now) {
            const [t] = tasks.splice(i, 1);
            t!.run(c);
            again = true;
            break;
          }
        }
      }
      if (!s.dead) {
        ventStep(c);
        burnStep(c);
      }
      stepPools(c);
      if (!s.dead) {
        stepCurrents(c);
        stepFire(c);
      }
    },
    controller: (n) => (n.spawn.npcId >= NPC.serpentine && n.spawn.npcId <= NPC.dead ? controller : undefined),
    status: (c) => (c.world.player.dead ? 'lost' : s.dead && c.now >= s.deathTick + DEATH_TICKS ? 'won' : 'running'),
    // The shield's message comes with each of the player's attacks, a roll of 0 too (R t22 / 26 / 31 / 35 / 39).
    onPlayerAttack(target, c) {
      if (s.boss && target.index === s.boss.index && s.shielded && !s.changing) c.message(MESSAGES.absorbed);
    },
    onPacket(packet: InputPacket, c) {
      if (s.changing && packet.kind === 'opnpc' && s.boss && packet.index === s.boss.index) {
        c.message(MESSAGES.changingForm);
        return true;
      }
      return false;
    },
    practice(id, c) {
      if (id === 'start') jump(c, 0);
      else if (id === 'electric') jump(c, 1);
      else if (id === 'flame') jump(c, 2);
      else if (id === 'enraged') jump(c, 3);
      else if (id === 'special') {
        s.attacks = SPECIAL_AT - 1;
        s.nextAttack = c.now + 1;
      }
    },
  };
}
