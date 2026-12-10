// The Royal Titans: Branda the Fire Queen and Eldric the Ice King either side of a 5-wide strip (docs/bosses/royal-titans.md).

import { spellRow, type ActorRef, type EncounterContext, type EncounterInstance, type EncounterOptions, type NpcController, type NpcState, type PlayerAttackInfo, type Tile } from '../../shared';
import {
  ACT_AFTER_STEP, ATTACK_SPEED, BACK_ACTIONS, BLAST, BLAST_MAX_HIT, BOX, BOX_CENTRE, BRANDA_ENRAGED, BRANDA_SEQ, COLUMN, DEATH_GONE,
  DOUSES, ELDRIC_ENRAGED, ELDRIC_SEQ, ELDRIC_SPAWN_DELAY, ELEMENTALS, ELEMENTAL_AREA_SPELLS, ELEMENTAL_KILL_SPEEDUP, ELEMENTAL_MAX_HIT,
  ELEMENTAL_SPEED, ELEMENTAL_SURE_MAGIC, ELEMENTAL_SURE_MAGIC_VOID, ENRAGED_SUMMON_GAP, RANGED_ACCURACY, VOID_MAGE, WALL_LINE,
  ENRAGE_PERCENT, EXPLODE_GONE, EXPLODE_MAX, EXPLODE_MAX_HIT, EXPLODE_MIN, EXPLODE_MIN_HIT, FIRE_ELEMENTAL_SEQ, FIRE_SPELLS,
  FIRST_BLAST, FIRST_RETREAT, ICE_ELEMENTAL_SEQ, LOC, MELTS, NPC, PLAYER_START, PRE_BLAST, PUSHED_TO, PUSH_MAX_HIT, PUSH_MIN_HIT,
  ROW_MAX, ROW_MIN, SAY, SHOUT_BEFORE_WALK, SOUND, SOUND_DELAY, SPOT, STOMPS, STOMP_DELAY_PER_TILE, STOMP_DEPTH, STOMP_HIT_DELAY,
  STOMP_MAX_HIT, STOMP_PIERCE_MAX, STRIP, SUMMON_DAMAGE_STEP, SUMMON_MIN_GAP, SUMMON_ROW, SUMMON_SPAWN, TELEPORT_ARRIVE,
  TELEPORT_MAX_WAIT, TITAN_SIZE, WALK_DELAY, WALL_AIMED_ONE_IN, WALL_FORM, WALL_LIFE, WALL_ROW_MAX, WALL_ROW_MIN, WALL_STAND_MAX,
  WALL_STAND_MIN, WATER_SPELLS, blastGap, elementalSpawn, roundsFor, titanSpawn, wallClearDelay, wallSpawn,
} from './data';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const refOf = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const key = (x: number, y: number): number => x * 100000 + y;
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y && a.plane === b.plane;

export const ELEMENTALS_OPTION = 'elementals';
export const WALLS_OPTION = 'walls';

export interface RoyalTitansOptions { readonly elementals: boolean; readonly walls: boolean }

/** A missing value is the default, so tests start plain. */
export function readOptions(o: EncounterOptions): RoyalTitansOptions {
  return { elementals: o[ELEMENTALS_OPTION] !== false, walls: o[WALLS_OPTION] !== false };
}

type Walk = 'none' | 'retreat' | 'shift' | 'approach';
interface Move {
  walk: Walk;
  walkFrom: number;
  dest: Tile | null;
  front: boolean;
  backActions: number;
  stompsLeft: number;
  nextAction: number;
  shoutAt: number;
  lastTile: Tile | null;
  stuck: number;
}

export interface Titan {
  readonly fire: boolean;
  readonly npc: NpcState;
  readonly move: Move;
  subdued: boolean;
  /** Enraged, not yet teleported in. */
  pending: boolean;
  /** Enraged: tick of the next attack round. */
  nextRound: number;
  lastSummon: number | null;
  /** Pre-enrage: a summon is owed (each 100 hp either titan loses). */
  owed: boolean;
  /** Practice: the next action is a wall cast. */
  forceWall: boolean;
}

export type Element = 'fire' | 'ice';
export interface Wall { readonly element: Element; readonly tile: Tile; readonly npc: NpcState; readonly formed: number }
export interface Elemental { readonly fire: boolean; readonly npc: NpcState; readonly owner: Titan; nextAttack: number; readonly explodeAt: number; goneAt: number }

export interface RoyalTitansState {
  readonly titans: Titan[];
  readonly walls: Map<number, Wall>;
  readonly elementals: Map<number, Elemental>;
  enraged: boolean;
  enragedAt: number;
  lastTeleport: number | null;
  nextBlast: number;
  blastActive: boolean;
  /** The current blast's safe tile, null between blasts. */
  safe: Tile | null;
  /** Tick of the next blast wave hitting the box, -1 when none. */
  nextWave: number;
}

export interface RoyalTitansInstance extends EncounterInstance { readonly state: RoyalTitansState }

const seqOf = (t: Titan) => (t.fire ? BRANDA_SEQ : ELDRIC_SEQ);
const inBox = (p: Tile): boolean => p.x >= BOX.x0 && p.x < BOX.x0 + BOX.w && p.y >= BOX.y0 && p.y < BOX.y0 + BOX.h && p.plane === 0;
const pick = <X>(c: EncounterContext, xs: readonly X[]): X => xs[c.world.rng.int(xs.length - 1)]!;
const chebyshev = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Stomp columns in front of a titan at SW x: Branda east, Eldric west. */
function frontColumns(fire: boolean, x: number): number[] {
  return Array.from({ length: STOMP_DEPTH }, (_, i) => (fire ? x + TITAN_SIZE + i : x - STOMP_DEPTH + i));
}
/** The player is on the 5 x 3 stomp tiles of a titan at its SW tile. */
export function inStomp(fire: boolean, sw: Tile, p: Tile): boolean {
  return p.plane === sw.plane && frontColumns(fire, sw.x).includes(p.x) && p.y >= sw.y && p.y < sw.y + TITAN_SIZE;
}

/** The refusal line for an attack on a wall, null when the spell clears it (WALL_LINE). */
export function wallRefusal(fire: boolean, spell: number | undefined): string | null {
  if (spell !== undefined && (fire ? DOUSES : MELTS).has(spell)) return null;
  const name = spell === undefined ? undefined : spellRow(spell)?.name;
  if (name === undefined) return fire ? WALL_LINE.fireWeak : WALL_LINE.iceWeak;
  if (!/^(Wind|Water|Earth|Fire|Ice) /.test(name)) return WALL_LINE.notElemental;
  const right = fire ? /^(Water|Ice) /.test(name) : name.startsWith('Fire ');
  return right ? (fire ? WALL_LINE.fireWeak : WALL_LINE.iceWeak) : (fire ? WALL_LINE.fireWrong : WALL_LINE.iceWrong);
}

/** Full void mage worn. */
function voidMage(eq: EncounterContext['world']['player']['equipment']): boolean {
  return (Object.keys(VOID_MAGE) as (keyof typeof VOID_MAGE)[]).every((s) => (VOID_MAGE[s] as readonly number[]).includes(eq[s]?.id ?? -1));
}

export function createFight(ctx: EncounterContext): RoyalTitansInstance {
  const opts = readOptions(ctx.options);
  ctx.placePlayer(PLAYER_START);

  const timers: { tick: number; fn: (c: EncounterContext) => void }[] = [];
  const at = (tick: number, fn: (c: EncounterContext) => void) => timers.push({ tick, fn });

  const state: RoyalTitansState = {
    titans: [], walls: new Map(), elementals: new Map(), enraged: false, enragedAt: -1, lastTeleport: null,
    nextBlast: Infinity, blastActive: false, safe: null, nextWave: -1,
  };
  const titanOf = new Map<number, Titan>();
  const wallNpcs = new Map<number, Wall>();
  let lastSpell: number | undefined;

  function addTitan(c: EncounterContext, fire: boolean): Titan {
    const npc = c.spawnNpc(titanSpawn(fire));
    c.playSeq(refOf(npc), fire ? BRANDA_SEQ.spawn : ELDRIC_SEQ.spawn);
    c.setTarget(npc, PLAYER);
    const move: Move = {
      walk: 'retreat', walkFrom: c.now + FIRST_RETREAT, dest: null, front: false, backActions: 0, stompsLeft: 0,
      nextAction: Infinity, shoutAt: -1, lastTile: null, stuck: 0,
    };
    const t: Titan = { fire, npc, move, subdued: false, pending: false, nextRound: Infinity, lastSummon: null, owed: false, forceWall: false };
    state.titans.push(t);
    titanOf.set(npc.index, t);
    return t;
  }

  const other = (t: Titan): Titan | undefined => state.titans.find((x) => x !== t);
  const partnerUp = (t: Titan): boolean => { const o = other(t); return o !== undefined && !o.subdued; };
  const ownAlive = (t: Titan): number => [...state.elementals.values()].filter((e) => e.owner === t && !e.npc.dead && e.goneAt < 0).length;
  /** Face 6 tiles toward the box on the titan's SW row [REC 1303: (2906,9562) -> (2912,9562)]. */
  const faceBox = (c: EncounterContext, t: Titan) => c.faceTile(t.npc, T(t.npc.tile.x + (t.fire ? 6 : -6), t.npc.tile.y));

  function stompHit(c: EncounterContext, t: Titan, label: string) {
    const pierce = !partnerUp(t);
    c.queueHit({
      source: refOf(t.npc), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: STOMP_MAX_HIT,
      prayed: pierce ? { minHit: 0, maxHit: STOMP_PIERCE_MAX } : undefined,
      prayerTick: c.now + STOMP_HIT_DELAY, applyTick: c.now + STOMP_HIT_DELAY, accuracy: 'roll', blockedByPrayer: true, capped: true, label,
    });
  }

  function stomp(c: EncounterContext, t: Titan) {
    const sw = t.npc.tile;
    c.playSeq(refOf(t.npc), seqOf(t).stomp);
    faceBox(c, t);
    for (const x of frontColumns(t.fire, sw.x)) {
      const out = t.fire ? x - sw.x - TITAN_SIZE : sw.x - 1 - x;
      for (let dy = 0; dy < TITAN_SIZE; dy++) c.mapAnim(T(x, sw.y + dy), SPOT.stomp, 0, out * STOMP_DELAY_PER_TILE);
    }
    if (inStomp(t.fire, sw, c.world.player.tile)) stompHit(c, t, `${t.npc.spawn.name} stomp`);
  }

  /** Enraged: the stomp covers the whole box [REC 1591: 3211 on all 35 tiles]. */
  function boxStomp(c: EncounterContext, t: Titan) {
    c.playSeq(refOf(t.npc), seqOf(t).stomp);
    c.faceTile(t.npc, BOX_CENTRE);
    for (let y = BOX.y0; y < BOX.y0 + BOX.h; y++) for (let x = BOX.x0; x < BOX.x0 + BOX.w; x++) c.mapAnim(T(x, y), SPOT.stomp, 0);
    if (inBox(c.world.player.tile)) stompHit(c, t, `${t.npc.spawn.name} stomp`);
  }

  // ---- elementals ----

  function summon(c: EncounterContext, t: Titan) {
    c.playSeq(refOf(t.npc), seqOf(t).summon);
    if (t.fire) c.spotAnim(refOf(t.npc), SPOT.brandaSummon, 0);
    t.lastSummon = c.now;
    t.owed = false;
    if (!opts.elementals) return;
    const x = BOX.x0 + c.world.rng.int(BOX.w - 1);
    const y0 = state.enraged ? (t.fire ? BOX.y0 + 4 : BOX.y0) : (t.fire ? SUMMON_ROW.fire : SUMMON_ROW.ice) + c.world.rng.int(2);
    at(c.now + SUMMON_SPAWN, (c2) => {
      // A titan subdued before the spawn tick summons nothing [REC 1649 summon, Branda down 1651, no fire].
      if (t.subdued) return;
      for (let i = 0; i < ELEMENTALS; i++) spawnElemental(c2, t, T(x, y0 + i));
    });
  }

  function spawnElemental(c: EncounterContext, owner: Titan, tile: Tile) {
    const fire = owner.fire;
    const npc = c.spawnNpc(elementalSpawn(fire, tile));
    const s = fire ? FIRE_ELEMENTAL_SEQ : ICE_ELEMENTAL_SEQ;
    c.playSeq(refOf(npc), s.spawn);
    c.spotAnim(refOf(npc), fire ? SPOT.fireSpawn : SPOT.iceSpawn, 0);
    c.setTarget(npc, PLAYER);
    const life = EXPLODE_MIN + c.world.rng.int(EXPLODE_MAX - EXPLODE_MIN);
    state.elementals.set(npc.index, { fire, npc, owner, nextAttack: c.now + 1, explodeAt: c.now + life, goneAt: -1 });
  }

  function killElemental(c: EncounterContext, e: Elemental) {
    // The titan's source: a wall or blast kill is not the player's (no attack delay off).
    if (!e.npc.dead && e.goneAt < 0) c.damageNpc(e.npc, e.npc.hp, refOf(e.owner.npc));
  }

  /** Spells that also hit the elementals in the 3x3, for their max with enough magic attack (ELEMENTAL_AREA_SPELLS). */
  function elementalAttack(n: NpcState, a: PlayerAttackInfo, c: EncounterContext) {
    if (a.spell === undefined || !ELEMENTAL_AREA_SPELLS.has(a.spell)) return null;
    const bonus = c.playerBonuses().attack.magic;
    const sure = bonus >= ELEMENTAL_SURE_MAGIC || (bonus >= ELEMENTAL_SURE_MAGIC_VOID && voidMage(c.world.player.equipment));
    const near = [...state.elementals.values()]
      .filter((e) => e.npc !== n && !e.npc.dead && e.goneAt < 0 && chebyshev(e.npc.tile, n.tile) <= 1)
      .map((e) => e.npc);
    return { alsoHit: near, ...(sure ? { alwaysHit: true, maxHit: true } : {}) };
  }

  function dropElemental(c: EncounterContext, e: Elemental) {
    state.elementals.delete(e.npc.index);
    c.despawnNpc(e.npc);
  }

  const elementalController: NpcController = {
    tick(n, c) {
      const e = state.elementals.get(n.index);
      if (!e) return;
      if (e.goneAt >= 0) {
        if (c.now >= e.goneAt) dropElemental(c, e);
        return;
      }
      if (n.dead) return;
      const p = c.world.player;
      if (c.now >= e.explodeAt) {
        c.playSeq(refOf(n), e.fire ? FIRE_ELEMENTAL_SEQ.explode : ICE_ELEMENTAL_SEQ.explode);
        c.mapAnim(n.tile, e.fire ? SPOT.fireExplode : SPOT.iceExplode, 0);
        c.setNpcAttackable(n, false);
        e.goneAt = c.now + (e.fire ? EXPLODE_GONE.fire : EXPLODE_GONE.ice);
        if (!p.dead && chebyshev(n.tile, p.tile) <= 1) {
          c.queueHit({
            source: refOf(n), target: PLAYER, style: 'typeless', minHit: EXPLODE_MIN_HIT, maxHit: EXPLODE_MAX_HIT,
            prayerTick: c.now + 1, applyTick: c.now + 1, accuracy: 'always', blockedByPrayer: false, capped: true, label: `${n.spawn.name} explosion`,
          });
        }
        return;
      }
      if (p.dead) return;
      if (!c.world.inMeleeRange({ ...n.tile, size: 1 }, { ...p.tile, size: 1 })) {
        c.stepToward(n, p.tile);
        return;
      }
      if (c.now < e.nextAttack) return;
      c.face(n, PLAYER);
      c.playSeq(refOf(n), e.fire ? FIRE_ELEMENTAL_SEQ.attack : ICE_ELEMENTAL_SEQ.attack);
      c.queueHit({
        source: refOf(n), target: PLAYER, style: 'melee', meleeType: 'crush', maxHit: ELEMENTAL_MAX_HIT,
        prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: `${n.spawn.name} melee`,
      });
      e.nextAttack = c.now + ELEMENTAL_SPEED;
    },
    modifyIncoming(n, hit) {
      const e = state.elementals.get(n.index);
      // Weak to the opposite element: double damage [W Royal Titans/Strategies].
      if (e && hit.style === 'magic' && lastSpell !== undefined && (e.fire ? WATER_SPELLS : FIRE_SPELLS).has(lastSpell)) return hit.damage * 2;
      return hit.damage;
    },
    modifyPlayerAttack: elementalAttack,
    onHit(n, _damage, hpBefore, c, source) {
      if (source.kind !== 'player' || hpBefore <= 0 || n.hp > 0) return;
      // No ctx call takes ticks off a running delay (delayPlayerAttack only adds): set the engine field.
      const p = c.world.player as { attackTimer: number };
      p.attackTimer = Math.max(0, p.attackTimer - ELEMENTAL_KILL_SPEEDUP);
    },
    onDeath(n, c) {
      const e = state.elementals.get(n.index);
      if (!e) return;
      c.playSeq(refOf(n), e.fire ? FIRE_ELEMENTAL_SEQ.death : ICE_ELEMENTAL_SEQ.death);
      c.spotAnim(refOf(n), e.fire ? SPOT.fireDeath : SPOT.iceDeath, 0);
      e.goneAt = c.now + DEATH_GONE;
    },
  };

  // ---- walls ----

  const gfx = (el: Element) => (el === 'fire'
    ? { cast: SPOT.fireCast, strip: SPOT.fireStrip, gone: SPOT.fireGone, s1: SOUND.fireCast, d1: SOUND_DELAY.fireCast, s2: SOUND.fireCast2, d2: SOUND_DELAY.fireCast2, sg: SOUND.fireGone, dg: SOUND_DELAY.fireGone }
    : { cast: SPOT.iceCast, strip: SPOT.iceStrip, gone: SPOT.iceGone, s1: SOUND.iceCast, d1: SOUND_DELAY.iceCast, s2: SOUND.iceCast2, d2: SOUND_DELAY.iceCast2, sg: SOUND.iceGone, dg: SOUND_DELAY.iceGone });

  function castWall(c: EncounterContext, t: Titan) {
    c.playSeq(refOf(t.npc), seqOf(t).wall);
    if (t.fire) c.spotAnim(refOf(t.npc), SPOT.brandaWall, 0);
    faceBox(c, t);
    if (!opts.walls) return;
    const py = c.world.player.tile.y;
    const aimed = c.world.rng.int(WALL_AIMED_ONE_IN - 1) === 0 && py >= WALL_ROW_MIN && py <= WALL_ROW_MAX;
    const row = aimed ? py : WALL_ROW_MIN + c.world.rng.int(WALL_ROW_MAX - WALL_ROW_MIN);
    const el: Element = t.fire ? 'fire' : 'ice';
    const g = gfx(el);
    const tiles = Array.from({ length: STRIP.x1 - STRIP.x0 + 1 }, (_, i) => T(STRIP.x0 + i, row));
    for (const tile of tiles) {
      c.mapAnim(tile, g.cast, 0);
      c.soundAt(tile, g.s1, 1, g.d1);
      c.soundAt(tile, g.s2, 1, g.d2);
    }
    at(c.now + WALL_FORM, (c2) => formWall(c2, t, el, tiles));
  }

  function formWall(c: EncounterContext, t: Titan, el: Element, tiles: readonly Tile[]) {
    const formed: Wall[] = [];
    for (const tile of tiles) {
      if (same(c.world.player.tile, tile) && !c.world.player.dead) {
        c.queueHit({
          source: refOf(t.npc), target: PLAYER, style: 'typeless', minHit: WALL_STAND_MIN, maxHit: WALL_STAND_MAX, prayerTick: c.now, applyTick: c.now,
          accuracy: 'always', blockedByPrayer: false, capped: true, label: el === 'fire' ? 'Fire wall' : 'Icicle wall',
        });
        continue;
      }
      const old = state.walls.get(key(tile.x, tile.y));
      if (old && old.element !== el) {
        putOut(c, old, true, true);
        continue;
      }
      if (old) {
        state.walls.delete(key(tile.x, tile.y));
        wallNpcs.delete(old.npc.index);
        c.despawnNpc(old.npc);
      }
      c.addLoc({ id: el === 'fire' ? LOC.fire : LOC.ice, tile, shape: 10, rotation: 0 });
      c.setBlocked(tile, true);
      const npc = c.spawnNpc(wallSpawn(el === 'fire', tile));
      const w: Wall = { element: el, tile, npc, formed: c.now };
      state.walls.set(key(tile.x, tile.y), w);
      wallNpcs.set(npc.index, w);
      formed.push(w);
      // An emerging wall kills the opposite elemental under it [W].
      for (const e of state.elementals.values()) if (e.fire !== (el === 'fire') && same(e.npc.tile, tile)) killElemental(c, e);
    }
    if (formed.length) {
      at(c.now + WALL_LIFE, (c2) => {
        for (const w of formed) if (state.walls.get(key(w.tile.x, w.tile.y)) === w) expireWall(c2, w);
      });
    }
  }

  function dropWall(c: EncounterContext, w: Wall) {
    state.walls.delete(key(w.tile.x, w.tile.y));
    wallNpcs.delete(w.npc.index);
    c.despawnNpc(w.npc);
  }

  function expireWall(c: EncounterContext, w: Wall) {
    const g = gfx(w.element);
    dropWall(c, w);
    c.removeLoc(w.tile, 10);
    c.setBlocked(w.tile, false);
    c.mapAnim(w.tile, g.gone, 0);
    c.soundAt(w.tile, g.sg, 1, g.dg);
  }

  /** Put out early: loc 29733 takes its place [REC 1283, 1348]. */
  function putOut(c: EncounterContext, w: Wall, sound: boolean, drawGone: boolean) {
    const g = gfx(w.element);
    dropWall(c, w);
    c.addLoc({ id: LOC.putOut, tile: w.tile, shape: 10, rotation: 0 });
    c.setBlocked(w.tile, false);
    if (drawGone) c.mapAnim(w.tile, g.gone, 0);
    if (sound) c.soundAt(w.tile, g.sg, 1, g.dg);
  }

  // ---- enrage and the Elemental Blast ----

  function enrage(c: EncounterContext) {
    if (state.enraged) return;
    state.enraged = true;
    state.enragedAt = c.now;
    state.nextBlast = Infinity;
    for (const t of state.titans) t.pending = !t.subdued;
  }

  function settle(c: EncounterContext) {
    if (!state.enraged || state.nextBlast !== Infinity || state.titans.some((t) => t.pending && !t.subdued)) return;
    state.nextBlast = (state.lastTeleport ?? c.now) + TELEPORT_ARRIVE + FIRST_BLAST;
  }

  function teleport(c: EncounterContext, t: Titan) {
    t.pending = false;
    c.playSeq(refOf(t.npc), seqOf(t).teleport);
    if (t.fire) c.spotAnim(refOf(t.npc), SPOT.brandaTeleport, 0);
    c.say(t.npc, pick(c, SAY.enrage));
    const sw = t.fire ? BRANDA_ENRAGED : ELDRIC_ENRAGED;
    const g = gfx(t.fire ? 'fire' : 'ice');
    for (let y = sw.y; y < sw.y + TITAN_SIZE; y++) {
      for (let x = STRIP.x0; x <= STRIP.x1; x++) {
        c.mapAnim(T(x, y), g.strip, 0);
        const w = state.walls.get(key(x, y));
        if (w) putOut(c, w, false, false);
      }
    }
    t.nextRound = c.now + TELEPORT_ARRIVE + FIRST_BLAST;
    state.lastTeleport = c.now;
    settle(c);
    at(c.now + TELEPORT_ARRIVE, (c2) => {
      if (t.subdued) return;
      c2.moveNpc(t.npc, sw, 'teleport');
      c2.playSeq(refOf(t.npc), seqOf(t).spawn);
      if (t.fire) c2.spotAnim(refOf(t.npc), SPOT.brandaArrive, 0);
      c2.faceTile(t.npc, BOX_CENTRE);
      c2.addLoc({ id: t.fire ? LOC.brandaFloorWest : LOC.eldricFloorWest, tile: T(sw.x - 1, sw.y), shape: 10, rotation: 0 });
      c2.addLoc({ id: t.fire ? LOC.brandaFloorEast : LOC.eldricFloorEast, tile: T(sw.x + TITAN_SIZE, sw.y), shape: 10, rotation: 0 });
      for (let dx = 0; dx < TITAN_SIZE; dx++) for (let dy = 0; dy < TITAN_SIZE; dy++) c2.addLoc({ id: LOC.blocker, tile: T(sw.x + dx, sw.y + dy), shape: 10, rotation: 0 });
      // The arrival rows are closed to the player from here on (UNVERIFIED which loc blocks the end columns).
      for (let y = sw.y; y < sw.y + TITAN_SIZE; y++) for (let x = STRIP.x0; x <= STRIP.x1; x++) c2.setBlocked(T(x, y), true);
      const p = c2.world.player.tile;
      if (!c2.world.player.dead && p.y >= sw.y && p.y < sw.y + TITAN_SIZE) {
        c2.placePlayer(PUSHED_TO);
        c2.queueHit({
          source: refOf(t.npc), target: PLAYER, style: 'typeless', minHit: PUSH_MIN_HIT, maxHit: PUSH_MAX_HIT, prayerTick: c2.now, applyTick: c2.now,
          accuracy: 'always', blockedByPrayer: false, capped: true, label: `${t.npc.spawn.name} landing`,
        });
      }
    });
  }

  const blasting = (t: Titan | undefined): t is Titan => t !== undefined && !t.subdued && !t.pending;

  /**
   * The x6 ranged accuracy window (RANGED_ACCURACY): off its front column until it starts the walk back in, and once
   * enraged through each blast.
   */
  function rangedBoost(t: Titan, now: number): boolean {
    if (t.subdued) return false;
    if (state.enraged && !t.pending) return state.blastActive;
    const m = t.move;
    const front = t.fire ? COLUMN.brandaFront : COLUMN.eldricFront;
    return t.npc.tile.x !== front && !(m.walk === 'approach' && now >= m.walkFrom);
  }

  function startBlast(c: EncounterContext): boolean {
    if (state.blastActive) return false;
    const branda = state.titans.find((t) => t.fire);
    const eldric = state.titans.find((t) => !t.fire);
    const b = blasting(branda) ? branda : undefined;
    const e = blasting(eldric) ? eldric : undefined;
    if (!b && !e) return false;
    state.blastActive = true;
    state.nextBlast = c.now + blastGap(roundsFor(c.world.rng.int(3)));
    // Safe row: the middle three with both [REC 1570, 1606, 1635], else the row furthest from the one blasting [REC 1664..1801].
    const [lo, hi] = b && e ? [BOX.y0 + 2, BOX.y0 + 4] : e ? [BOX.y0 + BOX.h - 1, BOX.y0 + BOX.h - 1] : [BOX.y0, BOX.y0];
    const safe = T(BOX.x0 + c.world.rng.int(BOX.w - 1), lo + c.world.rng.int(hi - lo));
    state.safe = safe;
    c.addLoc({ id: LOC.safe, tile: safe, shape: 22, rotation: 0 });
    const raster = (x: number, y: number) => (y - BOX.y0) * BOX.w + (x - BOX.x0);
    // With both, Eldric owns the tiles before the safe one in raster order [REC: 18 ice / 16 fire at 1577, 15 / 19 at 1613].
    const iceOwns = (x: number, y: number) => (b && e ? raster(x, y) < raster(safe.x, safe.y) : e !== undefined);
    for (const t of [b, e]) {
      if (!t) continue;
      c.playSeq(refOf(t.npc), seqOf(t).charge);
      if (t.fire) c.spotAnim(refOf(t.npc), SPOT.brandaCharge, 0);
      t.nextRound = c.now + BLAST.recover;
    }
    at(c.now + BLAST.shout, (c2) => {
      for (const t of [b, e]) if (t && !t.subdued) c2.say(t.npc, pick(c2, t.fire ? SAY.brandaBlast : SAY.eldricBlast));
    });
    at(c.now + BLAST.release, (c2) => {
      for (const t of [b, e]) {
        if (!t || t.subdued) continue;
        c2.playSeq(refOf(t.npc), seqOf(t).blast);
        if (t.fire) c2.spotAnim(refOf(t.npc), SPOT.brandaBlast, 0);
      }
    });
    state.nextWave = c.now + BLAST.waves[0]!;
    BLAST.waves.forEach((dt, i) => at(c.now + dt, (c2) => {
      state.nextWave = i + 1 < BLAST.waves.length ? c.now + BLAST.waves[i + 1]! : -1;
      wave(c2, safe, iceOwns, b, e);
    }));
    at(c.now + BLAST.safeGone, (c2) => {
      c2.removeLoc(safe, 22);
      state.safe = null;
      state.blastActive = false;
    });
    return true;
  }

  function wave(c: EncounterContext, safe: Tile, iceOwns: (x: number, y: number) => boolean, b: Titan | undefined, e: Titan | undefined) {
    const p = c.world.player;
    for (let y = BOX.y0; y < BOX.y0 + BOX.h; y++) {
      for (let x = BOX.x0; x < BOX.x0 + BOX.w; x++) {
        if (x === safe.x && y === safe.y) continue;
        const ice = iceOwns(x, y);
        const owner = ice ? e : b;
        // A titan subdued mid-charge leaves its half unblasted [W].
        if (!owner || owner.subdued) continue;
        const tile = T(x, y);
        c.mapAnim(tile, ice ? SPOT.iceTile : SPOT.fireTile, 0);
        // An elemental of the other element on a blasted tile dies [W].
        for (const el of state.elementals.values()) if (el.fire === ice && same(el.npc.tile, tile)) killElemental(c, el);
        if (!p.dead && same(p.tile, tile)) {
          c.queueHit({
            source: refOf(owner.npc), target: PLAYER, style: 'typeless', maxHit: BLAST_MAX_HIT, prayerTick: c.now, applyTick: c.now,
            accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Elemental Blast',
          });
        }
      }
    }
  }

  // ---- titans ----

  function preEnrageAction(c: EncounterContext, t: Titan) {
    const m = t.move;
    const p = c.world.player;
    let stomped = false;
    if (t.forceWall) {
      t.forceWall = false;
      castWall(c, t);
    } else if (m.front && inStomp(t.fire, t.npc.tile, p.tile)) {
      // Stomps go before an owed summon [REC 1407, 1481]; off the rows the titan acts and retreats [REC 6 of 6 front casts].
      stomp(c, t);
      stomped = true;
    } else if (t.owed && (t.lastSummon === null || c.now - t.lastSummon >= SUMMON_MIN_GAP)) {
      summon(c, t);
    } else {
      castWall(c, t);
    }
    m.nextAction = Infinity;
    m.walkFrom = c.now + WALK_DELAY;
    if (m.front) {
      if (stomped && --m.stompsLeft > 0) {
        m.nextAction = c.now + ATTACK_SPEED;
        return;
      }
      m.front = false;
      m.backActions = 0;
      m.walk = 'retreat';
    } else if (++m.backActions < BACK_ACTIONS) {
      m.walk = 'shift';
    } else {
      m.front = true;
      m.stompsLeft = STOMPS[c.world.rng.int(STOMPS.length - 1)]!;
      m.walk = 'approach';
      m.shoutAt = m.walkFrom - SHOUT_BEFORE_WALK;
    }
  }

  function preEnrage(c: EncounterContext, t: Titan) {
    const m = t.move;
    const n = t.npc;
    if (c.now === m.shoutAt) c.say(n, pick(c, t.fire ? SAY.brandaApproach : SAY.eldricApproach));
    if (m.walk !== 'none') {
      if (c.now < m.walkFrom) return;
      const back = t.fire ? COLUMN.brandaBack : COLUMN.eldricBack;
      if (!m.dest) {
        if (m.walk === 'retreat') m.dest = T(back, n.tile.y);
        else if (m.walk === 'shift') {
          const rows = Array.from({ length: ROW_MAX - ROW_MIN + 1 }, (_, i) => ROW_MIN + i).filter((y) => y !== n.tile.y);
          m.dest = T(back, rows[c.world.rng.int(rows.length - 1)]!);
        } else {
          // The target on the titan's middle row [REC 1347: player y 9565 -> SW y 9564].
          m.dest = T(t.fire ? COLUMN.brandaFront : COLUMN.eldricFront, Math.min(ROW_MAX, Math.max(ROW_MIN, c.world.player.tile.y - 1)));
        }
      }
      if (same(n.tile, m.dest) || m.stuck >= 3) {
        m.walk = 'none';
        m.dest = null;
        m.stuck = 0;
        m.lastTile = null;
        faceBox(c, t);
        m.nextAction = c.now + ACT_AFTER_STEP - 1;
        return;
      }
      m.stuck = m.lastTile && same(m.lastTile, n.tile) ? m.stuck + 1 : 0;
      m.lastTile = n.tile;
      const step = T(n.tile.x + Math.sign(m.dest.x - n.tile.x), n.tile.y + Math.sign(m.dest.y - n.tile.y));
      c.moveNpc(n, step, 'walk');
      return;
    }
    if (c.now >= m.nextAction) preEnrageAction(c, t);
  }

  function enragedTick(c: EncounterContext, t: Titan) {
    if (c.now >= state.nextBlast && !state.blastActive && startBlast(c)) return;
    if (state.blastActive || c.now < t.nextRound || c.now > state.nextBlast - PRE_BLAST) return;
    if (ownAlive(t) === 0 && (t.lastSummon === null || c.now - t.lastSummon >= ENRAGED_SUMMON_GAP)) summon(c, t);
    else boxStomp(c, t);
    t.nextRound = c.now + ATTACK_SPEED <= state.nextBlast - PRE_BLAST ? c.now + ATTACK_SPEED : state.nextBlast;
  }

  function subdue(c: EncounterContext, t: Titan) {
    if (t.subdued) return;
    t.subdued = true;
    t.pending = false;
    const down = t.fire ? NPC.brandaDown : NPC.eldricDown;
    c.transformNpc(t.npc, { npcId: down, standSeq: seqOf(t).inactive, walkSeq: -1, attackable: false });
    c.playSeq(refOf(t.npc), seqOf(t).down);
    const el: Element = t.fire ? 'fire' : 'ice';
    // Its walls go with it, 29733 + the gone anim, no sound [REC 3398 t530]; its own elementals too [REC 1651: Eldric's
    // trio fights on], all on the last.
    for (const w of [...state.walls.values()]) if (w.element === el) putOut(c, w, false, true);
    const last = !partnerUp(t);
    for (const e of [...state.elementals.values()]) if (last || e.owner === t) dropElemental(c, e);
    settle(c);
  }

  const titanController: NpcController = {
    tick(n, c) {
      const t = titanOf.get(n.index);
      if (!t || t.subdued || n.dead) return;
      if (!state.enraged) preEnrage(c, t);
      else if (t.pending) {
        const m = t.move;
        const due = m.walk === 'none' ? c.now >= m.nextAction : c.now >= m.walkFrom;
        if (due || c.now - state.enragedAt >= TELEPORT_MAX_WAIT) teleport(c, t);
      } else enragedTick(c, t);
    },
    onHit(n, _damage, hpBefore, c) {
      const t = titanOf.get(n.index);
      if (!t || t.subdued) return;
      if (!state.enraged && Math.floor((n.maxHp - hpBefore) / SUMMON_DAMAGE_STEP) < Math.floor((n.maxHp - n.hp) / SUMMON_DAMAGE_STEP)) {
        for (const x of state.titans) x.owed = true;
      }
      if (!state.enraged && n.hp > 0 && n.hp * 100 <= n.maxHp * ENRAGE_PERCENT) enrage(c);
    },
    onDeath(n, c) {
      const t = titanOf.get(n.index);
      if (t) subdue(c, t);
    },
    modifyPlayerAttack(n, a, c) {
      const t = titanOf.get(n.index);
      return t && a.style === 'ranged' && rangedBoost(t, c.now) ? { accuracy: RANGED_ACCURACY } : null;
    },
  };

  const wallController: NpcController = {
    tick() {},
    modifyIncoming: () => 0,
    // Douse / Melt is the npc's attack op: it casts the autocast spell, and anything that does not clear is refused.
    refuseAttack(n, a) {
      const w = wallNpcs.get(n.index);
      return w ? wallRefusal(w.element === 'fire', a.spell) : null;
    },
  };

  // Each faces the box on its add [REC 1269: Branda (2912,9566), 1271: Eldric (2908,9566)].
  faceBox(ctx, addTitan(ctx, true));
  at(ctx.now + ELDRIC_SPAWN_DELAY, (c) => faceBox(c, addTitan(c, false)));

  return {
    state,
    onTickStart(c) {
      const due = timers.filter((x) => x.tick <= c.now);
      if (!due.length) return;
      for (let i = timers.length - 1; i >= 0; i--) if (timers[i]!.tick <= c.now) timers.splice(i, 1);
      for (const x of due) x.fn(c);
    },
    controller(n) {
      if (titanOf.has(n.index)) return titanController;
      if (state.elementals.has(n.index)) return elementalController;
      if (wallNpcs.has(n.index)) return wallController;
      return undefined;
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return state.titans.length === 2 && state.titans.every((t) => t.subdued) ? 'won' : 'running';
    },
    onPlayerAttack(target, c, spell) {
      lastSpell = spell;
      const w = wallNpcs.get(target.index);
      if (!w) return;
      if (wallRefusal(w.element === 'fire', spell) !== null) return;
      // No attack delay for a clearing cast [W].
      c.readyPlayerAttack();
      const d = chebyshev(c.world.player.tile, w.tile);
      at(c.now + wallClearDelay(d), (c2) => {
        for (let x = w.tile.x - 1; x <= w.tile.x + 1; x++) {
          const near = state.walls.get(key(x, w.tile.y));
          if (near && near.element === w.element) putOut(c2, near, false, true);
        }
      });
    },
    practice(id, c) {
      if (id === 'start') c.placePlayer(PLAYER_START);
      else if (id === 'enrage') {
        for (const t of state.titans) if (!t.subdued) c.setNpcHp(t.npc, Math.floor((t.npc.maxHp * ENRAGE_PERCENT) / 100));
        enrage(c);
      } else if (id === 'summon') {
        for (const t of state.titans) { t.owed = true; t.lastSummon = null; }
      } else if (id === 'wall') {
        for (const t of state.titans) t.forceWall = true;
      } else if (id === 'blast') {
        if (state.enraged && !state.blastActive && state.nextBlast !== Infinity) state.nextBlast = c.now + 1;
      }
    },
  };
}
