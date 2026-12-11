// The running Araxxor fight (docs/bosses/araxxor.md): melee, ranged or magic every 6 ticks, a special every seventh
// attack (the first egg's colour chooses it), nine eggs hatching one at a time, acid pools that last 199 ticks, and below 25%
// the 4-tick cleave. A hit on the player is recorded a tick after the engine applies it (docs/engine.md 3.2).

import { Collision, type ActorRef, type EncounterContext, type EncounterInstance, type EncounterOptions, type HitSpec, type NpcController, type NpcState, type Tile } from '../../shared';
import {
  ACIDIC_DEATH, ACIDIC_FIRST, ACIDIC_HOLD, ACID_MAX_X, ARANEA, ARAXYTES_GONE, ARAXYTE_HP, ARAXYTE_TURN, ARAXYTE_WAKE, ATTACK_TICKS, BALL_DAMAGE, BALL_LAND,
  BALL_LAND_DISTANCE, BALL_TARGET_TICKS, BOSS_HP, BURST, CLEAVE_CUT, CLEAVE_DAMAGE, CLEAVE_HIT, CLEAVE_POOL, CLEAVE_REACH, CLEAVE_TARGET_TICKS, CYCLES_PER_TICK,
  DEATH_TICKS, DISTANT_HIT, DISTANT_REACH, DRIP_LAND, DRIP_POOLS, DRIP_TICKS, EGGS_FACE, EGGS_GONE, EGG_CRUMBLE_TICKS, EGG_OPTION, EGG_TILES, ENRAGED_ATTACK_TICKS,
  ENRAGED_HATCH_TICKS, ENRAGE_BODY_TICKS, ENRAGE_FIRST_ATTACK, ENRAGE_SHARE, FIRST_ATTACK, FIRST_HATCH, HATCH_TICKS, MAGIC_IMPACT_HEIGHT, MAX_HIT, MIRROR_GONE,
  MIRROR_RECOIL, MIRROR_SHARE, MIRROR_SHARE_TICKS, NPC, PATTERNS, PLAYER_START, POOL_DAMAGE, POOL_LOC, POOL_SHAPE, POOL_TICKS, PRAYED, PRAYER_DRAIN, PROJ, RUPTURA_FUSE,
  RUPTURA_GONE, RUPTURA_NPC_BLAST, RUPTURA_ON_NPC, RUPTURA_ON_PLAYER, RUPTURA_PLAYER_BLAST, SELF_CUT, SEQ, SIZE, SOUND, SPECIAL_EVERY, SPECIAL_OF, SPOT, SPRAY,
  STILL_TICKS, STYLE_OPTION, araxyteSpawn, ballSpawn, bossSpawn, corpseSpawn, eggSpawn, type Araxyte, type Special,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const key = (p: { x: number; y: number }): string => `${p.x},${p.y}`;
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Tiles between a tile and a footprint: 0 under it, 1 beside it (diagonals too). */
const gapTo = (p: Tile, f: Tile, size: number): number => Math.max(f.x - p.x, 0, p.x - (f.x + size - 1), f.y - p.y, 0, p.y - (f.y + size - 1));
const middleOf = (n: NpcState): Tile => T(n.tile.x + Math.floor(n.spawn.size / 2), n.tile.y + Math.floor(n.spawn.size / 2));
const landingTicks = (endCycles: number): number => Math.floor(endCycles / CYCLES_PER_TICK) + 1;

/** Mechanics option values; absent = off so tests start plain. */
export interface AraxxorOptions {
  readonly colour: 'any' | 'green' | 'white' | 'red';
  readonly style: 'auto' | 'ranged' | 'magic';
}

export function readOptions(o: EncounterOptions): AraxxorOptions {
  const colour = String(o[EGG_OPTION] ?? 'Any').toLowerCase();
  const style = String(o[STYLE_OPTION] ?? 'Auto').toLowerCase();
  return {
    colour: colour === 'green' || colour === 'white' || colour === 'red' ? colour : 'any',
    style: style === 'ranged' || style === 'magic' ? style : 'auto',
  };
}

export interface EggState { readonly index: number; readonly kind: Araxyte; state: 'egg' | 'hatched' | 'destroyed' | 'spoiled'; npc: NpcState | null }
export interface AraxyteState { readonly kind: Araxyte; readonly npc: NpcState; readonly hatchTick: number; readonly wakeTick: number; fuse: number | null; nextAct: number }

/** Everything the tests read. */
export interface AraxxorState {
  phase: 'fight' | 'dying' | 'dead';
  boss: NpcState;
  colour: 'green' | 'white' | 'red';
  special: Special;
  attacks: number;
  sinceSpecial: number;
  nextAttack: number;
  nextHatch: number;
  enraged: boolean;
  enragedBody: boolean;
  deathTick: number;
  eggs: EggState[];
  araxytes: AraxyteState[];
  pools: Map<string, Tile>;
  ball: { npc: NpcState; middle: Tile; dir: readonly [number, number]; hit: boolean; burstTick: number; landed: number } | null;
  log: { tick: number; what: string }[];
}

export type AraxxorInstance = EncounterInstance & { readonly state: AraxxorState; readonly opts: AraxxorOptions };

interface Queued { readonly tick: number; readonly run: (c: EncounterContext) => void; readonly outlives: boolean }

export function createFight(ctx: EncounterContext): AraxxorInstance {
  const opts = readOptions(ctx.options);
  const colours = ['green', 'white', 'red'] as const;
  const colour = opts.colour === 'any' ? colours[ctx.world.rng.int(colours.length - 1)]! : opts.colour;
  const pattern: Araxyte[] = [...PATTERNS[colour], ...PATTERNS[colour], ...PATTERNS[colour]];

  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bossSpawn());
  const s: AraxxorState = {
    phase: 'fight', boss, colour, special: SPECIAL_OF[pattern[0]!], attacks: 0, sinceSpecial: 0, nextAttack: ctx.now + FIRST_ATTACK,
    nextHatch: ctx.now + FIRST_HATCH, enraged: false, enragedBody: false, deathTick: -1, eggs: [], araxytes: [], pools: new Map(), ball: null, log: [],
  };
  const bossRef = refOf(boss);
  const spawnTick = ctx.now;
  let queue: Queued[] = [];
  const later = (c: EncounterContext, ticks: number, run: (cc: EncounterContext) => void, outlives = false): void => void queue.push({ tick: c.now + ticks, run, outlives });
  const rng = (c: EncounterContext) => c.world.rng;
  const roll = (c: EncounterContext, [lo, hi]: readonly [number, number]): number => lo + rng(c).int(hi - lo);
  const note = (c: EncounterContext, what: string): void => void s.log.push({ tick: c.now, what });

  // What he does and where, between ticks.
  let targetTick = 0; // until then he has no target
  let araneaReady = { range: 0, cleave: 0 };
  let acidHitTick = -1;
  let trail: (Tile | undefined)[] = [undefined, undefined];
  let drip: { from: number; until: number; gfxUntil: number; stood: boolean } | null = null;
  let dripOwed: Tile | null = null;
  const controllers = new Map<number, NpcController>();
  const poolUntil = new Map<string, number>();

  s.eggs = EGG_TILES.map((tile, index) => {
    const kind = pattern[index]!;
    const npc = ctx.spawnNpc(eggSpawn(kind, tile));
    ctx.faceTile(npc, EGGS_FACE, true);
    ctx.playSeq(refOf(npc), SEQ.eggSpawn);
    blockEgg(ctx, tile, true);
    controllers.set(npc.index, eggController(index));
    return { index, kind, state: 'egg' as const, npc };
  });
  ctx.setTarget(boss, PLAYER);
  ctx.face(boss, PLAYER);
  ctx.playSeq(bossRef, SEQ.spawn);
  note(ctx, 'spawn');

  function blockEgg(c: EncounterContext, tile: Tile, on: boolean): void {
    for (let dx = 0; dx < SIZE.egg; dx++) for (let dy = 0; dy < SIZE.egg; dy++) c.setBlocked(T(tile.x + dx, tile.y + dy), on);
  }

  const alive = (): boolean => s.phase === 'fight' && !boss.dead;
  const isOpen = (c: EncounterContext, tile: Tile): boolean => (c.world.collision.flags(tile.x, tile.y, 0) & Collision.BlockMovementFull) === 0;
  const isAcid = (c: EncounterContext, tile: Tile): boolean => tile.x <= ACID_MAX_X && isOpen(c, tile);

  // ---- hits ----

  const hitOn = (c: EncounterContext, spec: Omit<HitSpec, 'target' | 'prayerTick' | 'applyTick' | 'capped'> & { delay?: number }, cancelIf?: () => boolean): void => {
    const { delay = 0, ...rest } = spec;
    const full: HitSpec = { ...rest, target: PLAYER, prayerTick: c.now + delay, applyTick: c.now + delay, capped: true };
    c.queueHitIf(full, () => (cancelIf?.() ?? false));
  };
  const bossGone = (): boolean => s.phase !== 'fight';
  /** Acid and blasts: no roll, no prayer; the pool's venom hitsplat is the sim's poison one (venom itself is not modelled). */
  const typeless = (c: EncounterContext, source: ActorRef, label: string, min: number, max: number, delay = 0, splat?: 'poison'): void =>
    hitOn(c, { source, style: 'typeless', minHit: min, maxHit: max, accuracy: 'always', blockedByPrayer: false, label, splat });
  const poolHit = (c: EncounterContext): void => typeless(c, bossRef, 'Acid pool', POOL_DAMAGE[0], POOL_DAMAGE[1], 0, 'poison');

  // ---- acid ----

  /** A pool on a tile; acid landing on one already there restarts its 199 ticks. Returns whether it is new. */
  function placePool(c: EncounterContext, tile: Tile): boolean {
    if (!isAcid(c, tile)) return false;
    const fresh = !s.pools.has(key(tile));
    poolUntil.set(key(tile), c.now + POOL_TICKS);
    if (!fresh) return false;
    s.pools.set(key(tile), tile);
    c.addLoc({ id: POOL_LOC, tile, shape: POOL_SHAPE, rotation: 0 });
    return true;
  }

  function expirePools(c: EncounterContext): void {
    for (const [k, until] of poolUntil) {
      if (until > c.now) continue;
      poolUntil.delete(k);
      const tile = s.pools.get(k);
      s.pools.delete(k);
      if (tile) c.removeLoc(tile, POOL_SHAPE);
    }
  }

  const flight = (shape: { spot: number; start: number; startHeight: number; endHeight: number; slope: number; progress: number }, end: number) => ({
    spotAnimId: shape.spot, startCycle: Math.min(shape.start, end), endCycle: end, startHeight: shape.startHeight, endHeight: shape.endHeight, slope: shape.slope, progress: shape.progress,
  });

  /** Blobs from a tile, each landing by its own distance: a splash, then the pool, which hurts a player on that tile as it lands (W). */
  function throwBlobs(c: EncounterContext, from: Tile, tiles: readonly Tile[], shape: typeof PROJ.spray | typeof PROJ.burst | typeof PROJ.acidicDeath, source: ActorRef): void {
    for (const tile of tiles) {
      const end = shape.base + 10 * cheb(from, tile);
      c.projectileToTile({ ...flight(shape, end), source, sourceTile: from, targetTile: tile });
      c.mapAnim(tile, SPOT.splat, 0, end);
      later(c, landingTicks(end), (cc) => {
        if (cc.world.player.dead) return;
        if (same(cc.world.player.tile, tile)) {
          poolHit(cc);
          acidHitTick = cc.now;
        }
        placePool(cc, tile);
      });
    }
  }

  // ---- the specials ----

  function dripAt(c: EncounterContext): void {
    const from = middleOf(boss);
    c.projectile({ ...flight(PROJ.drip, PROJ.drip.end), source: bossRef, sourceTile: from, target: PLAYER });
    later(c, DRIP_LAND, (cc) => {
      if (cc.world.player.dead) return;
      cc.message('Araxxor covers you in venom. It slowly drips off you and covers the floor.');
      drip = { from: cc.now + 1, until: cc.now + DRIP_POOLS, gfxUntil: cc.now + DRIP_TICKS - 1, stood: false };
      cc.spotAnim(PLAYER, SPOT.drip, 0);
      cc.sound(SOUND.drip.id, SOUND.drip.delay);
    });
  }

  /** The drip: the tile he stood on the tick before (and ran through) gets a pool on each of the next 6 ticks after it lands. */
  function stepDrip(c: EncounterContext): void {
    if (!drip) return;
    if (c.now <= drip.gfxUntil && c.now > drip.from - 1) c.spotAnim(PLAYER, SPOT.drip, 0);
    if (c.now >= drip.from && c.now <= drip.until) {
      if (c.now === drip.from && dripOwed) {
        placePool(c, dripOwed);
        dripOwed = null;
      }
      const [before, last] = trail;
      const here = last ?? c.world.player.tile;
      const tiles = [here];
      // A run of two tiles: the one between too.
      if (before && last && cheb(before, last) === 2) tiles.unshift(T(before.x + Math.sign(last.x - before.x), before.y + Math.sign(last.y - before.y)));
      if (tiles.filter((t) => placePool(c, t)).length === 0) drip.stood = true;
    }
    if (c.now >= Math.max(drip.until, drip.gfxUntil)) {
      if (drip.stood) dripOwed = c.world.player.tile;
      drip = null;
    }
  }

  /** The spray: nine blobs on different acid-free tiles within 3 of the player, none under him. */
  function spray(c: EncounterContext): void {
    const m = middleOf(boss);
    const p = c.world.player.tile;
    const open: Tile[] = [];
    for (let x = p.x - SPRAY.spread; x <= p.x + SPRAY.spread; x++)
      for (let y = p.y - SPRAY.spread; y <= p.y + SPRAY.spread; y++)
        if (cheb(m, T(x, y)) > Math.floor(SIZE.boss / 2) && isAcid(c, T(x, y)) && !s.pools.has(key(T(x, y)))) open.push(T(x, y));
    const tiles: Tile[] = [];
    while (tiles.length < SPRAY.blobs && open.length > 0) tiles.push(...open.splice(rng(c).int(open.length - 1), 1));
    throwBlobs(c, m, tiles, PROJ.spray, bossRef);
  }

  /** The acid ball: toward the nearest of eight directions, 2 ticks later at his edge; it rolls 2 tiles a tick to a wall and bursts. */
  function throwBall(c: EncounterContext): void {
    const m = middleOf(boss);
    const p = c.world.player.tile;
    const ox = p.x - m.x, oy = p.y - m.y;
    const eighth = (Math.round(Math.atan2(oy, ox) / (Math.PI / 4)) * Math.PI) / 4;
    const dir: readonly [number, number] = ox === 0 && oy === 0 ? [0, 1] : [Math.round(Math.cos(eighth)) + 0, Math.round(Math.sin(eighth)) + 0];
    const landing = T(m.x + dir[0] * BALL_LAND_DISTANCE, m.y + dir[1] * BALL_LAND_DISTANCE);
    c.faceTile(boss, T(m.x + dir[0] * 8, m.y + dir[1] * 8));
    dropTarget(c, BALL_TARGET_TICKS);
    c.sound(SOUND.ball.id, SOUND.ball.delay);
    later(c, BALL_LAND, (cc) => {
      if (s.ball || !alive()) return;
      const npc = cc.spawnNpc(ballSpawn(T(landing.x - 1, landing.y - 1), boss.spawn.orientation));
      cc.playSeq(refOf(npc), SEQ.ballRoll);
      s.ball = { npc, middle: landing, dir, hit: false, burstTick: -1, landed: cc.now };
    });
  }

  function stepBall(c: EncounterContext): void {
    const b = s.ball;
    if (!b) return;
    if (b.burstTick >= 0) {
      if (c.now === b.burstTick) c.playSeq(refOf(b.npc), SEQ.ballBurst);
      else if (c.now > b.burstTick) {
        c.despawnNpc(b.npc);
        s.ball = null;
      }
      return;
    }
    if (c.now === b.landed) return;
    const { middle: m, dir } = b;
    placePool(c, m);
    placePool(c, T(m.x - dir[0], m.y - dir[1]));
    const steps = isOpen(c, T(m.x + 2 * dir[0], m.y + 2 * dir[1])) ? 2 : 1;
    c.moveNpc(b.npc, T(m.x + dir[0] * steps - 1, m.y + dir[1] * steps - 1), 'run');
    b.middle = T(m.x + dir[0] * steps, m.y + dir[1] * steps);
    c.playSeq(refOf(b.npc), SEQ.ballRoll);
    if (steps < 2) {
      // Blobs from where it set off this tick, onto tiles without acid.
      const tiles = new Map<string, Tile>();
      for (let n = 0; n < BURST.tries && tiles.size < BURST.blobs; n++) {
        const t = T(m.x + rng(c).int(2 * BURST.spread) - BURST.spread, m.y + rng(c).int(2 * BURST.spread) - BURST.spread);
        if (isAcid(c, t) && !s.pools.has(key(t))) tiles.set(key(t), t);
      }
      throwBlobs(c, m, [...tiles.values()], PROJ.burst, bossRef);
      c.sound(SOUND.burst.id, SOUND.burst.delay);
      b.burstTick = c.now + 1;
    }
  }

  /** The ball's 3 x 3 hurts as it rolls too, once a ball (W; once is UNVERIFIED). */
  function ballHit(c: EncounterContext): void {
    const b = s.ball;
    if (!b || b.hit || (b.burstTick >= 0 && c.now >= b.burstTick) || c.world.player.dead || cheb(b.middle, c.world.player.tile) > 1) return;
    b.hit = true;
    typeless(c, bossRef, "Araxxor's acid ball", BALL_DAMAGE[0], BALL_DAMAGE[1], 0, 'poison');
  }

  // ---- Araxxor ----

  function dropTarget(c: EncounterContext, ticks: number): void {
    c.setTarget(boss, null);
    c.face(boss, null);
    targetTick = c.now + ticks;
  }

  const hasBoots = (c: EncounterContext): boolean => c.world.player.equipment.feet?.id === ARANEA.boots;
  /** The Aranea boots negate one such attack in 8 (ranged) or 20 (cleave) ticks, with a message. */
  function araneaNegates(c: EncounterContext, kind: 'range' | 'cleave'): boolean {
    if (!hasBoots(c) || c.now < araneaReady[kind]) return false;
    araneaReady = { ...araneaReady, [kind]: c.now + ARANEA[kind] };
    c.message(ARANEA.message);
    return true;
  }

  /** WIKI: magic or ranged, whichever of the player's defence rolls is lower; the sim reads no defence rolls, so Auto is magic (R+ 41 of 41 from range, all in melee gear). */
  const distantStyle = (): 'ranged' | 'magic' => (opts.style === 'ranged' ? 'ranged' : 'magic');

  function decide(c: EncounterContext): 'melee' | 'distant' | 'special' | 'cleave' | null {
    const p = c.world.player;
    if (c.now < s.nextAttack || p.dead || (!s.enraged && boss.hp < BOSS_HP * ENRAGE_SHARE)) return null;
    const gap = gapTo(p.tile, boss.tile, SIZE.boss);
    if (s.enraged) return gap <= CLEAVE_REACH ? 'cleave' : gap <= DISTANT_REACH ? 'distant' : null;
    if (gap > 0 && gap <= DISTANT_REACH && s.sinceSpecial >= SPECIAL_EVERY - 1) return 'special';
    if (gap <= 1) return 'melee';
    return gap <= DISTANT_REACH ? 'distant' : null;
  }

  function melee(c: EncounterContext): void {
    c.playSeq(bossRef, SEQ.melee);
    c.sound(SOUND.melee.id, SOUND.melee.delay);
    // WIKI: crush. The engine has no venom: the hit is damage only.
    hitOn(c, { source: bossRef, style: 'melee', meleeType: 'crush', maxHit: MAX_HIT.melee, prayed: PRAYED.melee, accuracy: 'roll', blockedByPrayer: true, label: 'Araxxor melee' }, bossGone);
  }

  function distant(c: EncounterContext): void {
    const style = distantStyle();
    const shape = style === 'magic' ? PROJ.magic : PROJ.ranged;
    c.playSeq(bossRef, style === 'magic' ? SEQ.magic : SEQ.ranged);
    c.projectile({ ...flight(shape, shape.end), source: bossRef, sourceTile: middleOf(boss), target: PLAYER });
    const snd = style === 'magic' ? SOUND.magic : SOUND.ranged;
    c.sound(snd.id, snd.delay);
    if (style === 'magic') c.spotAnim(PLAYER, SPOT.magicImpact, MAGIC_IMPACT_HEIGHT, shape.end);
    // The boots negate it when it lands (UNVERIFIED: here also one that would have missed).
    hitOn(c, {
      source: bossRef, style, maxHit: MAX_HIT[style], prayed: PRAYED[style], accuracy: 'roll', blockedByPrayer: true, delay: DISTANT_HIT,
      label: style === 'magic' ? 'Araxxor magic' : 'Araxxor ranged',
    }, () => bossGone() || (style === 'ranged' && araneaNegates(c, 'range')));
  }

  function special(c: EncounterContext): void {
    c.playSeq(bossRef, s.special === 'drip' ? SEQ.drip : s.special === 'spray' ? SEQ.spray : SEQ.ball);
    if (s.special === 'drip') dripAt(c);
    else if (s.special === 'spray') spray(c);
    else throwBall(c);
  }

  /** A line of three tiles through the player's, across the blow (a player north or south gets an east-west line). */
  function cleaveLine(tile: Tile): Tile[] {
    const m = middleOf(boss);
    return Math.abs(tile.x - m.x) > Math.abs(tile.y - m.y) ? [T(tile.x, tile.y - 1), tile, T(tile.x, tile.y + 1)] : [T(tile.x - 1, tile.y), tile, T(tile.x + 1, tile.y)];
  }

  function cleave(c: EncounterContext): void {
    const tile = c.world.player.tile;
    const gap = gapTo(tile, boss.tile, SIZE.boss);
    const under = gap === 0;
    const offCorner = gap > 1 && (tile.x < boss.tile.x || tile.x > boss.tile.x + SIZE.boss - 1) && (tile.y < boss.tile.y || tile.y > boss.tile.y + SIZE.boss - 1);
    const line = cleaveLine(tile);
    dropTarget(c, CLEAVE_TARGET_TICKS);
    c.playSeq(bossRef, SEQ.cleave);
    c.say(boss, 'Skree!');
    // Whoever ends the tick after the swing in the line is hit, wherever they were as it began (read before the player's step 2 ticks on).
    hitOn(c, {
      source: bossRef, style: 'melee', meleeType: 'crush', minHit: CLEAVE_DAMAGE[0], maxHit: CLEAVE_DAMAGE[1], prayed: PRAYED.cleave, accuracy: 'always', blockedByPrayer: true,
      delay: CLEAVE_HIT, label: 'Araxxor cleave',
    }, () => bossGone() || !line.some((t) => same(t, c.world.player.tile)) || araneaNegates(c, 'cleave'));
    const cut = under ? roll(c, SELF_CUT) : null;
    // A player under him makes him cut himself, and the araxyte on the struck tile takes the blow (W).
    later(c, CLEAVE_CUT, (cc) => {
      if (!alive()) return;
      if (cut !== null) cc.damageNpc(boss, cut, bossRef);
      for (const a of s.araxytes) if (!a.npc.dead && gapTo(tile, a.npc.tile, SIZE.araxyte) === 0) cc.damageNpc(a.npc, roll(cc, CLEAVE_DAMAGE), bossRef);
    });
    later(c, CLEAVE_POOL, (cc) => {
      if (!alive()) return;
      for (const t of under || offCorner ? [tile] : line) placePool(cc, t);
    });
  }

  function enrage(c: EncounterContext): void {
    s.enraged = true;
    s.nextAttack = c.now + ENRAGE_FIRST_ATTACK;
    s.nextHatch = Math.min(s.nextHatch, c.now + ENRAGED_HATCH_TICKS);
    c.playSeq(bossRef, SEQ.enrage);
    note(c, 'enrage');
    later(c, ENRAGE_BODY_TICKS, (cc) => {
      if (!alive()) return;
      s.enragedBody = true;
      cc.playSeq(bossRef, SEQ.enraged);
    });
  }

  function moveBoss(c: EncounterContext, attack: string | null): void {
    const p = c.world.player;
    if (p.dead || c.now < spawnTick + STILL_TICKS) return;
    if (!boss.target) {
      if (c.now < targetTick) return;
      c.setTarget(boss, PLAYER);
      c.face(boss, PLAYER);
    }
    if (attack === 'cleave' || (attack === 'special' && s.special === 'ball')) return;
    const gap = gapTo(p.tile, boss.tile, SIZE.boss);
    if (gap === 0) return;
    const beside = (p.tile.x >= boss.tile.x && p.tile.x < boss.tile.x + SIZE.boss) || (p.tile.y >= boss.tile.y && p.tile.y < boss.tile.y + SIZE.boss);
    if (gap <= 1 && beside) return;
    c.stepToward(boss, p.tile);
  }

  const bossController: NpcController = {
    tick(n, c) {
      if (n.dead || s.phase !== 'fight') return;
      const attack = decide(c);
      if (c.now >= s.nextHatch) {
        s.nextHatch += s.enraged ? ENRAGED_HATCH_TICKS : HATCH_TICKS;
        hatch(c);
      }
      if (!s.enraged && boss.hp < BOSS_HP * ENRAGE_SHARE) enrage(c);
      if (attack) {
        if (!s.enraged) {
          s.attacks++;
          s.sinceSpecial = attack === 'special' ? 0 : s.sinceSpecial + 1;
        }
        if (attack === 'cleave') cleave(c);
        else if (attack === 'special') special(c);
        else if (attack === 'melee') melee(c);
        else distant(c);
        s.nextAttack = c.now + (s.enraged ? ENRAGED_ATTACK_TICKS : ATTACK_TICKS);
        note(c, attack);
      }
      moveBoss(c, attack);
    },
    /** A fifth of what a player deals to him goes to the first Mirrorback hatched 3 ticks ago; it throws half of that back. */
    modifyIncoming(_n, hit, c) {
      if (hit.source.kind !== 'player' || hit.damage <= 0) return hit.damage;
      const m = s.araxytes.find((a) => a.kind === 'mirrorback' && !a.npc.dead && c.now >= a.hatchTick + MIRROR_SHARE_TICKS);
      const share = Math.floor(hit.damage / MIRROR_SHARE);
      if (!m || share <= 0) return hit.damage;
      c.damageNpc(m.npc, share, bossRef);
      recoil(c, Math.floor(share / MIRROR_RECOIL), m.npc);
      return hit.damage - share;
    },
    onDeath(_n, c) {
      die(c);
    },
  };

  function recoil(c: EncounterContext, damage: number, from: NpcState): void {
    c.sound(SOUND.recoil.id, SOUND.recoil.delay);
    typeless(c, refOf(from), 'Mirrorback Araxyte reflection', damage, damage);
  }

  // ---- eggs and araxytes ----

  function hatch(c: EncounterContext): void {
    const next = s.eggs.find((e) => e.state === 'egg');
    if (!next) return;
    const egg = next.npc!;
    blockEgg(c, EGG_TILES[next.index]!, false);
    if (egg.dead) {
      next.state = 'destroyed';
      hatch(c); // WIKI: the next in turn hatches instead
      return;
    }
    const left = ARAXYTE_HP - (egg.maxHp - egg.hp); // WIKI: the egg's damage carries over
    const tile = EGG_TILES[next.index]!;
    if (left <= 0) {
      // WIKI: an egg dealt more than the araxyte's hitpoints does not hatch, and its turn is lost.
      next.state = 'spoiled';
      c.playSeq(refOf(egg), SEQ.eggCrumble);
      later(c, 2, (cc) => cc.despawnNpc(egg));
      return;
    }
    next.state = 'hatched';
    c.despawnNpc(egg);
    const npc = c.spawnNpc(araxyteSpawn(next.kind, tile, left, egg.spawn.orientation));
    c.playSeq(refOf(npc), SEQ.hatch);
    c.spotAnim(refOf(npc), SPOT.hatch[next.kind], 0);
    const a: AraxyteState = { kind: next.kind, npc, hatchTick: c.now, wakeTick: c.now + ARAXYTE_WAKE, fuse: null, nextAct: c.now + (next.kind === 'acidic' ? ACIDIC_FIRST : ARAXYTE_WAKE) };
    s.araxytes.push(a);
    controllers.set(npc.index, araxyteController(a));
    note(c, `hatch ${next.kind}`);
  }

  function eggController(index: number): NpcController {
    return {
      tick() {},
      onDeath(n, c) {
        const e = s.eggs[index]!;
        if (e.state === 'egg') e.state = 'destroyed';
        blockEgg(c, EGG_TILES[index]!, false);
        c.playSeq(refOf(n), SEQ.eggCrumble);
        later(c, 3, (cc) => cc.despawnNpc(n), true);
      },
    };
  }

  function araxyteController(a: AraxyteState): NpcController {
    const n = a.npc;
    const ref = refOf(n);
    return {
      tick(_n, c) {
        if (n.dead || s.phase !== 'fight') return;
        const p = c.world.player;
        if (!n.target && c.now >= a.hatchTick + ARAXYTE_TURN) {
          c.setTarget(n, PLAYER);
          c.face(n, PLAYER);
        }
        if (c.now < a.wakeTick || p.dead || a.fuse !== null) return;
        const gap = gapTo(p.tile, n.tile, SIZE.araxyte);
        if (a.kind === 'ruptura') {
          // It walks to the player and blows up 2 ticks after it reaches them, wherever they are.
          if (gap <= 1) lightFuse(c, a);
          else c.stepToward(n, p.tile);
          return;
        }
        if (a.kind === 'mirrorback') {
          if (gap > 1) c.stepToward(n, p.tile);
          else if (c.now >= a.nextAct) bite(c, a);
          return;
        }
        if (gap > ACIDIC_HOLD) {
          c.stepToward(n, p.tile);
          return;
        }
        if (c.now < a.nextAct || gap === 0) return;
        spit(c, a, gap);
      },
      modifyIncoming(_n, hit, c) {
        // WIKI: a melee hit on a Mirrorback from beside it throws half back (a halberd from a tile away does not).
        if (a.kind === 'mirrorback' && hit.source.kind === 'player' && hit.style === 'melee' && hit.damage > 0 && gapTo(c.world.player.tile, n.tile, SIZE.araxyte) <= 1)
          recoil(c, Math.floor(Math.min(hit.damage, n.hp) / MIRROR_RECOIL), n);
        return hit.damage;
      },
      onDeath(_n, c) {
        c.setTarget(n, null);
        if (a.kind === 'acidic' && s.phase === 'fight') acidicBurst(c, n);
        c.playSeq(ref, a.kind === 'mirrorback' ? SEQ.mirrorbackDeath : SEQ.explode);
        later(c, a.kind === 'mirrorback' ? MIRROR_GONE + 1 : 3, (cc) => cc.despawnNpc(n), true);
        s.araxytes = s.araxytes.filter((x) => x !== a);
      },
    };
  }

  function bite(c: EncounterContext, a: AraxyteState): void {
    a.nextAct = c.now + ATTACK_TICKS;
    c.playSeq(refOf(a.npc), SEQ.mirrorbackAttack);
    hitOn(c, { source: refOf(a.npc), style: 'melee', meleeType: 'stab', maxHit: MAX_HIT.bite, accuracy: 'roll', blockedByPrayer: true, label: 'Mirrorback Araxyte bite' }, () => a.npc.dead);
  }

  function spit(c: EncounterContext, a: AraxyteState, gap: number): void {
    a.nextAct = c.now + ATTACK_TICKS;
    const end = PROJ.acidic.base + 10 * gap;
    // Whole ticks the spit takes, as recorded: 1 from 1-2 tiles, 2 from 3-5, 3 from 6-8 (UNVERIFIED).
    const delay = Math.max(1, Math.floor(end / CYCLES_PER_TICK) - 1);
    c.playSeq(refOf(a.npc), SEQ.acidicAttack);
    c.projectile({ ...flight(PROJ.acidic, end), source: refOf(a.npc), sourceTile: middleOf(a.npc), target: PLAYER });
    c.soundAt(c.world.player.tile, SOUND.spit.id, SOUND.spit.range, SOUND.spit.delay);
    hitOn(c, { source: refOf(a.npc), style: 'ranged', maxHit: MAX_HIT.acidic, accuracy: 'roll', blockedByPrayer: true, delay, label: 'Acidic Araxyte spit' }, () => a.npc.dead);
  }

  /** A Ruptura that has reached the player explodes 2 ticks later: the blast on the player a tick on, on npcs 2 on, gone 4 on. */
  function lightFuse(c: EncounterContext, a: AraxyteState): void {
    a.fuse = c.now;
    const n = a.npc;
    later(c, RUPTURA_FUSE, (cc) => {
      if (n.dead) return;
      const share = n.hp / n.maxHp; // WIKI: proportional to its health
      cc.playSeq(refOf(n), SEQ.explode);
      cc.spotAnim(refOf(n), SPOT.rupturaExplosion, 0);
      cc.setTarget(n, null);
      later(cc, RUPTURA_PLAYER_BLAST, (c3) => {
        const g = gapTo(c3.world.player.tile, n.tile, SIZE.araxyte);
        if (s.phase === 'fight' && !c3.world.player.dead && g < RUPTURA_ON_PLAYER.length) {
          const dmg = Math.floor(RUPTURA_ON_PLAYER[g]! * share);
          typeless(c3, refOf(n), "Ruptura Araxyte's explosion", dmg, dmg);
        }
      });
      later(cc, RUPTURA_NPC_BLAST, (c3) => {
        if (s.phase !== 'fight') return;
        for (const other of c3.world.npcs) {
          if (other === n || other.dead || other === s.ball?.npc) continue;
          const g = Math.max(
            n.tile.x - (other.tile.x + other.spawn.size - 1), other.tile.x - (n.tile.x + SIZE.araxyte - 1),
            n.tile.y - (other.tile.y + other.spawn.size - 1), other.tile.y - (n.tile.y + SIZE.araxyte - 1), 0);
          if (g < RUPTURA_ON_NPC.length && other.spawn.attackable !== false) c3.damageNpc(other, Math.floor(RUPTURA_ON_NPC[g]! * share), refOf(n));
        }
      });
      later(cc, RUPTURA_GONE, (c3) => {
        s.araxytes = s.araxytes.filter((x) => x !== a);
        c3.despawnNpc(n);
      }, true);
    }, true);
  }

  /** The Acidic's death: it bursts into 13 blobs within 4 tiles. */
  function acidicBurst(c: EncounterContext, n: NpcState): void {
    const m = middleOf(n);
    c.spotAnim(refOf(n), SPOT.acidicDeath, 0);
    const tiles = new Map<string, Tile>();
    for (let i = 0; i < ACIDIC_DEATH.blobs; i++) {
      const t = T(m.x + rng(c).int(2 * ACIDIC_DEATH.spread) - ACIDIC_DEATH.spread, m.y + rng(c).int(2 * ACIDIC_DEATH.spread) - ACIDIC_DEATH.spread);
      if (isAcid(c, t)) tiles.set(key(t), t);
    }
    throwBlobs(c, m, [...tiles.values()], PROJ.acidicDeath, refOf(n));
  }

  // ---- his death ----

  /** The acid goes with the killing hit; araxytes die with him, the eggs crumble a tick later and all are gone before the corpse. */
  function die(c: EncounterContext): void {
    s.phase = 'dying';
    s.deathTick = c.now;
    note(c, 'death');
    queue = queue.filter((q) => q.outlives);
    drip = null;
    c.playSeq(bossRef, SEQ.death);
    for (const t of s.pools.values()) c.removeLoc(t, POOL_SHAPE);
    s.pools.clear();
    poolUntil.clear();
    if (s.ball) {
      c.despawnNpc(s.ball.npc);
      s.ball = null;
    }
    for (const a of s.araxytes) {
      if (a.npc.dead) continue;
      c.setTarget(a.npc, null);
      c.playSeq(refOf(a.npc), a.kind === 'mirrorback' ? SEQ.mirrorbackDeath : SEQ.explode);
      later(c, ARAXYTES_GONE, (cc) => cc.despawnNpc(a.npc), true);
    }
    s.araxytes = [];
    for (const e of s.eggs) {
      if (e.state !== 'egg' || !e.npc || e.npc.dead) continue;
      const npc = e.npc;
      later(c, EGG_CRUMBLE_TICKS, (cc) => cc.playSeq(refOf(npc), SEQ.eggCrumble), true);
      later(c, EGGS_GONE, (cc) => {
        blockEgg(cc, EGG_TILES[e.index]!, false);
        cc.despawnNpc(npc);
      }, true);
    }
    // 5 ticks into his death animation he is his corpse, 3 x 3 in his middle.
    later(c, DEATH_TICKS, (cc) => {
      const at = T(boss.tile.x + 2, boss.tile.y + 2);
      cc.despawnNpc(boss);
      const corpse = cc.spawnNpc(corpseSpawn(at, boss.spawn.orientation));
      cc.playSeq(refOf(corpse), SEQ.corpseIdle);
      s.phase = 'dead';
    }, true);
  }

  controllers.set(boss.index, bossController);

  const instance: AraxxorInstance = {
    state: s,
    opts,
    onTickStart(c) {
      const p = c.world.player;
      // Acid hurts a player who ended the last tick on it, unless a landing blob already did (W).
      if (alive() && !p.dead && s.pools.has(key(p.tile)) && acidHitTick !== c.now - 1) poolHit(c);
      trail = [trail[1], p.tile];
      const due = queue.filter((q) => q.tick <= c.now);
      queue = queue.filter((q) => q.tick > c.now);
      for (const q of due) q.run(c);
      if (!alive()) return;
      expirePools(c);
      stepDrip(c);
      stepBall(c);
      ballHit(c);
    },
    controller: (n) => controllers.get(n.index),
    status: (c) => (c.world.player.dead ? 'lost' : s.phase === 'dead' ? 'won' : 'running'),
    onPlayerHit(damage, label, c) {
      // His magic drains Prayer, 9% of what is left, when the hit does damage (W; rounding UNVERIFIED).
      if (label === 'Araxxor magic' && damage > 0) c.drainPrayer(Math.floor(c.world.player.prayerPoints * PRAYER_DRAIN));
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      else if (id === 'enrage' && alive() && !s.enraged) c.setNpcHp(boss, Math.floor(BOSS_HP * ENRAGE_SHARE) - 1);
      else if (id === 'special') s.sinceSpecial = SPECIAL_EVERY - 1;
      else if (id === 'hatch') s.nextHatch = c.now;
    },
  };
  return instance;
}
