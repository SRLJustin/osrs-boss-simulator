// Xarth's fight (docs/bosses/xarth.md): phase 1, five fireballs, the bind and the blast you hide from behind a pillar of
// rubble, three times; phase 2, ranged shots, fire on the floor and corpses that walk to him and heal him, a blast after
// every second one he absorbs.

import type { ActorRef, EncounterContext, EncounterInstance, HitRoll, NpcController, NpcState, Tile } from '../../shared';
import {
  BIND_PRAYED, CORPSE_FADE_IN, IMPACT_HEIGHT,
  ABSORBS_FOR_BLAST, ABSORB_AFTER, AFTER_BLAST, AFTER_LAST_PILLAR, AFTER_P2_BLAST, ARENA, ATTACK_BURN_CAP, ATTACK_SPEED, BIND_DAMAGE, BIND_LAND,
  BIND_ROOT, BIND_TILES, BIND_TO_BLAST, BLAST_BURN, BLAST_DAMAGE, BLAST_HIT, BOSS_TILE, BURN_AMP, BURN_CAP, BURN_EVERY, BURN_FIRST, BURN_TICKS,
  CENTRE, CORPSE_DEATH_TICKS, FREEZE_TICKS, ICE_SCEPTRE, CORPSE_GONE, CORPSE_PILES, CORPSE_RISE, DEATH_TICKS, FIRE_LOC, FIRST_ATTACK, HEAL_PER_HP, LOC_SHAPE, MAGIC_DELAY,
  MAGIC_MAX, MAGIC_PER_BIND, MAGIC_PRAYED_MAX, MELEE_MAX, MELEE_PRAYED_MAX, NPC, OPENING_RANGED, PILLARS, PLAYER_START, RANGED_DELAY, RANGED_MAX,
  RANGED_PER_CYCLE, RUBBLE_GONE, SEQ, SIZE, SOUND, SPOT, SPREAD_AFTER, SPREAD_FIRES, FIRE_LAYOUTS, THROWS_SOLO, THROW_GAP,
  THROW_ORDERS, THROW_RING, THROW_TO_RANGED, bossSpawn, corpseSpawn, rubbleSpawn, tile,
} from './data';

/** Mechanics option: begin at phase 2 (all pillars down, fires lit). */
export const PHASE2_OPTION = 'startPhase2';

const PLAYER: ActorRef = { kind: 'player', pid: 0 };
const ref = (n: NpcState): ActorRef => ({ kind: 'npc', index: n.index });
const keyOf = (t: Tile): string => `${t.x},${t.y}`;
const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const inArena = (t: Tile): boolean => t.x >= ARENA.minX && t.x <= ARENA.maxX && t.y >= ARENA.minY && t.y <= ARENA.maxY;
const under = (sw: Tile, size: number, t: Tile): boolean => t.x >= sw.x && t.x < sw.x + size && t.y >= sw.y && t.y < sw.y + size;
const underBoss = (t: Tile): boolean => under(BOSS_TILE, SIZE.boss, t);

/** Does the segment between two tile middles pass through the 2x2 of a pillar (its south-west tile)? */
function crosses(ax: number, ay: number, bx: number, by: number, p: Tile): boolean {
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const x = ax + ((bx - ax) * i) / steps;
    const y = ay + ((by - ay) * i) / steps;
    if (x >= p.x && x < p.x + SIZE.rubble && y >= p.y && y < p.y + SIZE.rubble) return true;
  }
  return false;
}

/**
 * The blast reaches a tile unless every one of his 9 tiles has a standing pillar between it and the tile (lines between
 * tile middles; R, S: exposed recorders hit every time, 113 of 113 sheltered missed).
 */
export function isExposed(t: Tile, standing: readonly Tile[]): boolean {
  for (let dx = 0; dx < SIZE.boss; dx++) for (let dy = 0; dy < SIZE.boss; dy++) {
    const sx = BOSS_TILE.x + dx + 0.5;
    const sy = BOSS_TILE.y + dy + 0.5;
    if (!standing.some((p) => crosses(sx, sy, t.x + 0.5, t.y + 0.5, p))) return true;
  }
  return false;
}

/** The arena's edge ring a throw lands on: Chebyshev 8 from his middle, no corners. */
export const THROW_TILES: readonly Tile[] = (() => {
  const out: Tile[] = [];
  for (let x = CENTRE.x - THROW_RING; x <= CENTRE.x + THROW_RING; x++) for (let y = CENTRE.y - THROW_RING; y <= CENTRE.y + THROW_RING; y++) {
    const t = tile(x, y);
    const ring = cheb(t, CENTRE) === THROW_RING;
    const corner = Math.abs(x - CENTRE.x) === THROW_RING && Math.abs(y - CENTRE.y) === THROW_RING;
    if (ring && !corner) out.push(t);
  }
  return out;
})();

/** The 12 tiles beside his 3x3 (side contact, where a corpse stops). */
const SIDE_TILES: readonly Tile[] = (() => {
  const out: Tile[] = [];
  for (let i = 0; i < SIZE.boss; i++) {
    out.push(tile(BOSS_TILE.x - 1, BOSS_TILE.y + i), tile(BOSS_TILE.x + SIZE.boss, BOSS_TILE.y + i));
    out.push(tile(BOSS_TILE.x + i, BOSS_TILE.y - 1), tile(BOSS_TILE.x + i, BOSS_TILE.y + SIZE.boss));
  }
  return out;
})();
const besideBoss = (t: Tile): boolean => SIDE_TILES.some((s) => s.x === t.x && s.y === t.y);

/**
 * A corpse's next tile: toward the side tile nearest it (Chebyshev, ties by the shorter Manhattan), straight along the
 * longer axis until the gaps are equal, then diagonal (R + S: 3152 of 3152 recorded corpse steps; diagonal-first fits
 * 1753). Null once beside him.
 */
export function corpseStep(at: Tile): Tile | null {
  const man = (t: Tile): number => Math.abs(t.x - at.x) + Math.abs(t.y - at.y);
  let goal = SIDE_TILES[0]!;
  for (const t of SIDE_TILES) {
    const d = cheb(t, at) - cheb(goal, at);
    if (d < 0 || (d === 0 && man(t) < man(goal))) goal = t;
  }
  const dx = goal.x - at.x;
  const dy = goal.y - at.y;
  if (dx === 0 && dy === 0) return null;
  if (Math.abs(dx) > Math.abs(dy)) return tile(at.x + Math.sign(dx), at.y);
  if (Math.abs(dy) > Math.abs(dx)) return tile(at.x, at.y + Math.sign(dy));
  return tile(at.x + Math.sign(dx), at.y + Math.sign(dy));
}

export type Phase = 'waiting' | 'p1' | 'p2' | 'dead';
type P1Next = 'attack' | 'bind' | 'blast';
type Slot = 'throw' | 'ranged';

export interface Corpse {
  readonly npc: NpcState;
  readonly rose: number;
  arrivedAt: number | null;
  absorbedAt: number | null;
  /** Bound by a freeze cast whose hit landed, through this tick (-1 = never). */
  frozenUntil: number;
  /** An ice spell cast at it that has not landed yet: its tick and its freeze. */
  cast: { tick: number; ticks: number } | null;
}

export interface XarthState {
  phase: Phase;
  nextAt: number;
  p1Next: P1Next;
  magics: number;
  /** Indexes into PILLARS still standing. */
  standing: number[];
  /** The bind's target tiles and the tick they land. */
  bind: { lands: number; tiles: Tile[] } | null;
  /** Tick the coming blast hits (phase 1 or 2), -1 = none. */
  blastHits: number;
  slots: Slot[];
  absorbsSinceBlast: number;
  corpses: Corpse[];
  fires: Map<string, Tile>;
  /** This fight's corpse throw order (index into THROW_ORDERS) and the corpses thrown so far. */
  throwOrder: number;
  thrown: number;
  burn: { attackStacks: number; attackUntil: number; fireUntil: number[]; nextAt: number };
  startTick: number;
  deathTick: number;
  log: { tick: number; what: string }[];
}

export interface XarthInstance extends EncounterInstance {
  readonly state: XarthState;
  /** Burn stacks held now (W: 8% more damage taken each). */
  stacks(now: number): number;
}

interface Task {
  readonly tick: number;
  readonly run: () => void;
}

export function createFight(ctx: EncounterContext): XarthInstance {
  const startP2 = ctx.options[PHASE2_OPTION] === true;
  ctx.placePlayer(PLAYER_START);
  const boss = ctx.spawnNpc(bossSpawn());
  const bossRef = ref(boss);
  ctx.setTarget(boss, PLAYER);
  // R: invisible blocking locs (26209) over his 3x3, he never moves.
  for (let dx = 0; dx < SIZE.boss; dx++) for (let dy = 0; dy < SIZE.boss; dy++) ctx.setBlocked(tile(BOSS_TILE.x + dx, BOSS_TILE.y + dy), true);

  const s: XarthState = {
    phase: 'waiting', nextAt: Infinity, p1Next: 'attack', magics: 0, standing: PILLARS.map((_, i) => i), bind: null, blastHits: -1, slots: [],
    absorbsSinceBlast: 0, corpses: [], fires: new Map(), throwOrder: ctx.world.rng.int(THROW_ORDERS.length - 1), thrown: 0, burn: { attackStacks: 0, attackUntil: -1, fireUntil: [], nextAt: -1 }, startTick: -1,
    deathTick: -1, log: [],
  };
  let tasks: Task[] = [];
  let prevSlot: Slot | null = null;

  const between = (lo: number, hi: number): number => lo + ctx.world.rng.int(hi - lo);
  const pick = <T>(list: readonly T[]): T => list[ctx.world.rng.int(list.length - 1)]!;
  const later = (ticks: number, run: () => void): void => void tasks.push({ tick: ctx.now + ticks, run });
  const note = (what: string): void => void s.log.push({ tick: ctx.now, what });
  const live = (n: NpcState): NpcState | undefined => {
    const o = ctx.world.npc(n.index);
    return o && o.spawn.npcId === n.spawn.npcId && !o.dead ? o : undefined;
  };
  const playerTile = (): Tile => ctx.world.player.tile;

  // ---- burn (W: 8% more damage taken a stack; S: the rest) ----
  function stacks(now: number): number {
    const attack = now <= s.burn.attackUntil ? s.burn.attackStacks : 0;
    return Math.min(BURN_CAP, attack + s.burn.fireUntil.filter((t) => now <= t).length);
  }
  const amp = (max: number): number => Math.floor(max * (1 + BURN_AMP * stacks(ctx.now)));
  /** S, R: being set alight restarts the burn clock, also with a burn running. */
  function ignite(first: number): void {
    s.burn.nextAt = ctx.now + first;
  }
  function addAttackStacks(n: number, first: number): void {
    if (ctx.now > s.burn.attackUntil) s.burn.attackStacks = 0;
    s.burn.attackStacks = Math.min(ATTACK_BURN_CAP, s.burn.attackStacks + n);
    s.burn.attackUntil = ctx.now + BURN_TICKS;
    ignite(first);
  }
  function burnHit(): void {
    const n = stacks(ctx.now);
    if (n <= 0) return;
    ctx.queueHit({
      source: bossRef, target: PLAYER, style: 'typeless', minHit: n, maxHit: n, prayerTick: ctx.now, applyTick: ctx.now, accuracy: 'always',
      blockedByPrayer: false, capped: true, label: 'Burn',
    });
  }
  /** S: each tick ending on a fire adds a stack of its own and burns at once (241, 242, 243), the next burn 4 later. */
  function burnTurn(): void {
    const now = ctx.now;
    s.burn.fireUntil = s.burn.fireUntil.filter((t) => now <= t);
    if (s.phase === 'dead' || ctx.world.player.dead) return;
    if (s.fires.has(keyOf(playerTile()))) {
      s.burn.fireUntil.push(now + BURN_TICKS);
      burnHit();
      s.burn.nextAt = now + BURN_EVERY;
      return;
    }
    if (stacks(now) <= 0) {
      s.burn.nextAt = -1;
      return;
    }
    if (s.burn.nextAt >= 0 && now >= s.burn.nextAt) {
      burnHit();
      s.burn.nextAt = now + BURN_EVERY;
    }
  }

  // ---- fire on the floor ----
  function light(t: Tile): void {
    if (s.fires.has(keyOf(t))) return;
    s.fires.set(keyOf(t), t);
    ctx.addLoc({ id: FIRE_LOC, tile: t, shape: LOC_SHAPE, rotation: 0 });
  }
  const freeFloor = (t: Tile): boolean => inArena(t) && !underBoss(t) && !s.fires.has(keyOf(t));
  function startFires(): void {
    for (const p of CORPSE_PILES) ctx.addLoc({ id: p.loc, tile: p.tile, shape: LOC_SHAPE, rotation: 0 });
    for (const t of pick(FIRE_LAYOUTS)) light(t);
  }
  /** A new fire beside a burning one (S: every new fire touches an old one). */
  function spread(n: number): void {
    for (let i = 0; i < n; i++) {
      const burning = [...s.fires.values()];
      if (burning.length === 0) return;
      for (let attempt = 0; attempt < 32; attempt++) {
        const from = pick(burning);
        const t = tile(from.x + between(-1, 1), from.y + between(-1, 1));
        if (freeFloor(t)) {
          light(t);
          break;
        }
      }
    }
  }

  // ---- start ----
  function begin(now: number): void {
    s.phase = 'p1';
    s.startTick = now;
    s.nextAt = now + FIRST_ATTACK;
    if (startP2) skipToPhase2();
  }

  // ---- attacks ----
  const bossArea = () => ({ ...BOSS_TILE, size: SIZE.boss });
  const adjacent = (): boolean => ctx.world.inMeleeRange(bossArea(), { ...playerTile(), size: 1 });

  function melee(now: number): void {
    ctx.playSeq(bossRef, SEQ.melee);
    ctx.spotAnim(bossRef, SPOT.melee, 0);
    ctx.queueHit({
      source: bossRef, target: PLAYER, style: 'melee', meleeType: 'slash', maxHit: amp(MELEE_MAX), prayed: { minHit: 0, maxHit: amp(MELEE_PRAYED_MAX) },
      prayerTick: now, applyTick: now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Xarth melee',
    });
    note('melee');
  }

  /** S, R: the impact spot shows on the hit tick unless the attack missed. */
  const impact = (id: number, height: number) => (r: HitRoll): void => {
    if (r.accuracy !== 'miss') ctx.spotAnim(PLAYER, id, height);
  };

  function fireball(now: number): void {
    ctx.playSeq(bossRef, SEQ.magic);
    ctx.face(boss, PLAYER);
    ctx.projectile({
      spotAnimId: SPOT.fireball, source: bossRef, sourceTile: CENTRE, target: PLAYER, startCycle: 30, endCycle: 90, startHeight: 470, endHeight: 120,
      slope: 0, progress: 160,
    });
    ctx.sound(SOUND.fireball, 90);
    ctx.queueHit({
      source: bossRef, target: PLAYER, style: 'magic', maxHit: amp(MAGIC_MAX), prayed: { minHit: 0, maxHit: amp(MAGIC_PRAYED_MAX) },
      prayerTick: now + MAGIC_DELAY, applyTick: now + MAGIC_DELAY, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Xarth magic',
      onRoll: impact(SPOT.fireballHit, IMPACT_HEIGHT.fireball),
    });
    note('magic');
  }

  function ranged(now: number): void {
    ctx.playSeq(bossRef, SEQ.ranged);
    ctx.spotAnim(bossRef, SPOT.rangedCast, 0);
    ctx.face(boss, PLAYER);
    ctx.projectile({
      spotAnimId: SPOT.ranged, source: bossRef, sourceTile: CENTRE, target: PLAYER, startCycle: 60, endCycle: 120, startHeight: 470, endHeight: 120,
      slope: 10, progress: 200,
    });
    ctx.sound(SOUND.ranged, 120);
    ctx.queueHit({
      source: bossRef, target: PLAYER, style: 'ranged', maxHit: amp(RANGED_MAX), prayerTick: now + RANGED_DELAY, applyTick: now + RANGED_DELAY,
      accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'Xarth ranged', onRoll: impact(SPOT.rangedHit, IMPACT_HEIGHT.ranged),
    });
    note('ranged');
  }

  /** The bind: rooted, and a projectile on his tile and one beside it, landing 4 ticks on (R, W). */
  function bind(now: number): void {
    ctx.playSeq(bossRef, SEQ.bind);
    ctx.spotAnim(PLAYER, SPOT.bindStun, 0);
    ctx.holdPlayer(now + BIND_ROOT, false);
    for (const [id, range, delay] of SOUND.bind) ctx.soundAt(CENTRE, id, range, delay);
    ctx.sound(SOUND.bindSynth);
    ctx.sound(SOUND.bound);
    for (let i = 1; i <= BIND_ROOT; i++) later(i, () => s.phase !== 'dead' && ctx.sound(SOUND.bound));
    const p = playerTile();
    const tiles: Tile[] = [p];
    // S: the random tile is one of the 3x3 with his own tile in it; on his tile it is the same single projectile.
    const around: Tile[] = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const t = tile(p.x + dx, p.y + dy);
      if (inArena(t) && !underBoss(t)) around.push(t);
    }
    for (let i = 1; i < BIND_TILES && around.length > 0; i++) {
      const t = pick(around);
      if (!tiles.some((o) => o.x === t.x && o.y === t.y)) tiles.push(t);
    }
    for (const t of tiles) {
      ctx.projectileToTile({
        spotAnimId: SPOT.bindProjectile, source: bossRef, sourceTile: CENTRE, targetTile: t, startCycle: 60, endCycle: 120, startHeight: 470, endHeight: 0,
        slope: 30, progress: 128,
      });
      ctx.mapAnim(t, SPOT.bindShadow, 0, 30);
      ctx.mapAnim(t, SPOT.bindImpact, 0, 120);
    }
    s.bind = { lands: now + BIND_LAND, tiles };
    later(BIND_LAND, () => {
      const b = s.bind;
      s.bind = null;
      if (!b || s.phase === 'dead') return;
      for (const t of b.tiles) ctx.soundAt(t, SOUND.bindImpact, 4);
      const at = playerTile();
      if (!b.tiles.some((t) => t.x === at.x && t.y === at.y)) return;
      // R + S: not raised by the burn; Protect from Magic tops it at 19.
      ctx.queueHit({
        source: bossRef, target: PLAYER, style: 'magic', minHit: BIND_DAMAGE.min, maxHit: BIND_DAMAGE.max, prayed: BIND_PRAYED, prayerTick: ctx.now,
        applyTick: ctx.now, accuracy: 'always', blockedByPrayer: true, capped: true, label: 'Xarth bind',
      });
    });
    note('bind');
  }

  function blastAnim(): void {
    ctx.playSeq(bossRef, SEQ.blast, 30);
    ctx.spotAnim(bossRef, SPOT.blastCharge, 0, 30);
    for (const [id, range, delay] of SOUND.blast) ctx.soundAt(CENTRE, id, range, delay);
  }
  /** The explosion over the tiles it reaches, ring by ring out from him (R: delay = ring - 1 cycles). */
  function explode(exposed: (t: Tile) => boolean): void {
    for (let x = ARENA.minX; x <= ARENA.maxX; x++) for (let y = ARENA.minY; y <= ARENA.maxY; y++) {
      const t = tile(x, y);
      const ring = cheb(t, CENTRE);
      if (ring >= 2 && exposed(t)) ctx.mapAnim(t, SPOT.explosion, 0, ring - 1);
    }
    ctx.soundAt(CENTRE, SOUND.explode, 15);
  }
  function blastHit(): void {
    ctx.queueHit({
      source: bossRef, target: PLAYER, style: 'typeless', minHit: amp(BLAST_DAMAGE.min), maxHit: amp(BLAST_DAMAGE.max), prayerTick: ctx.now,
      applyTick: ctx.now, accuracy: 'always', blockedByPrayer: false, capped: true, label: 'Xarth blast',
    });
  }

  /** Phase 1 blast: hits 3 ticks on unless a pillar shelters the player; the pillar nearest him collapses (R, S). */
  function p1Blast(now: number): void {
    blastAnim();
    s.blastHits = now + BLAST_HIT;
    const last = s.standing.length <= 1;
    later(BLAST_HIT, () => {
      s.blastHits = -1;
      if (s.phase === 'dead') return;
      const standing = s.standing.map((i) => PILLARS[i]!.tile);
      const at = playerTile();
      explode((t) => isExposed(t, standing));
      if (isExposed(at, standing)) blastHit();
      // R: the pillar nearest the recorder (by its south-west tile) fell in 114 of 121 blasts; the rest followed the team.
      let best = s.standing[0]!;
      for (const i of s.standing) if (cheb(PILLARS[i]!.tile, at) < cheb(PILLARS[best]!.tile, at)) best = i;
      collapse(best);
      if (s.standing.length === 0) {
        startFires();
        toPhase2();
      }
    });
    s.magics = 0;
    s.p1Next = 'attack';
    s.nextAt = now + (last ? AFTER_LAST_PILLAR : AFTER_BLAST);
    note('blast');
  }

  function collapse(i: number): void {
    s.standing = s.standing.filter((o) => o !== i);
    const p = PILLARS[i]!;
    ctx.removeLoc(p.tile, LOC_SHAPE);
    const r = ctx.spawnNpc(rubbleSpawn(p.tile));
    ctx.playSeq(ref(r), SEQ.rubbleCollapse);
    ctx.spotAnim(ref(r), SPOT.rubbleCollapse, 0);
    later(RUBBLE_GONE, () => live(r) && ctx.despawnNpc(r));
    note(`collapse ${p.name}`);
  }

  /** Practice and the phase 2 option: the pillars fall and the fires light at once, his first ranged 7 ticks later as after the last real collapse (R, S). */
  function skipToPhase2(): void {
    tasks = [];
    s.bind = null;
    s.blastHits = -1;
    for (const i of [...s.standing]) collapse(i);
    startFires();
    s.nextAt = ctx.now + AFTER_LAST_PILLAR - BLAST_HIT;
    toPhase2();
  }

  function toPhase2(): void {
    s.phase = 'p2';
    s.slots = Array<Slot>(OPENING_RANGED).fill('ranged');
    note('phase 2');
  }

  // ---- phase 2 ----
  function refill(): void {
    if (s.slots.length === 0) s.slots = [...Array<Slot>(THROWS_SOLO).fill('throw'), ...Array<Slot>(RANGED_PER_CYCLE).fill('ranged')];
  }

  function p2Blast(now: number): void {
    blastAnim();
    s.absorbsSinceBlast = 0;
    s.blastHits = now + BLAST_HIT;
    later(BLAST_HIT, () => {
      s.blastHits = -1;
      if (s.phase !== 'p2') return;
      explode(() => true);
      blastHit();
      spread(1);
    });
    s.nextAt = now + AFTER_P2_BLAST;
    note('blast');
  }

  /** A fireball at the next edge tile of this fight's order; a corpse rises where it lands (R, S). */
  function throwCorpse(first: boolean): void {
    ctx.playSeq(bossRef, SEQ.magic);
    const order = THROW_ORDERS[s.throwOrder]!;
    const t = order[s.thrown++ % order.length]!;
    ctx.projectileToTile({
      spotAnimId: SPOT.fireball, source: bossRef, sourceTile: CENTRE, targetTile: t, startCycle: 30, endCycle: 90, startHeight: 470, endHeight: 50,
      slope: 0, progress: 160,
    });
    later(CORPSE_RISE, () => raise(t, first));
    note('throw');
  }

  function raise(t: Tile, spreadFires: boolean): void {
    if (s.phase !== 'p2') return;
    const npc = ctx.spawnNpc(corpseSpawn(t));
    ctx.spotAnim(ref(npc), SPOT.corpseFire, 0);
    // S, R: it fades in as it rises, turned to his middle.
    ctx.fadeNpc(npc, 255, 0, 0, CORPSE_FADE_IN);
    ctx.face(npc, bossRef);
    s.corpses.push({ npc, rose: ctx.now, arrivedAt: null, absorbedAt: null, frozenUntil: -1, cast: null });
    if (spreadFires) later(between(SPREAD_AFTER.min, SPREAD_AFTER.max), () => s.phase === 'p2' && spread(SPREAD_FIRES));
    note('corpse');
  }

  function p2Turn(now: number): void {
    if (s.absorbsSinceBlast >= ABSORBS_FOR_BLAST) {
      p2Blast(now);
      return;
    }
    refill();
    const slot = s.slots.shift()!;
    // R: a ranged slot becomes his melee when the target stands beside him (3097, 3118).
    if (slot === 'throw') throwCorpse(prevSlot !== 'throw');
    else if (adjacent()) melee(now);
    else ranged(now);
    prevSlot = slot;
    refill();
    const next = s.slots[0]!;
    s.nextAt = now + (slot === 'throw' ? (next === 'throw' ? THROW_GAP : THROW_TO_RANGED) : ATTACK_SPEED);
  }

  // ---- corpses ----
  function corpseTurn(n: NpcState, c: EncounterContext): void {
    const k = s.corpses.find((o) => o.npc.index === n.index);
    if (!k || k.absorbedAt !== null || s.phase !== 'p2' || c.now <= k.rose) return;
    if (besideBoss(n.tile)) {
      // W: a corpse bound next to him is not absorbed; here it is 2 ticks after its last bound tick (UNVERIFIED).
      if (c.now <= k.frozenUntil) k.arrivedAt = c.now;
      k.arrivedAt ??= c.now;
      if (c.now >= k.arrivedAt + ABSORB_AFTER) absorb(k, n);
      return;
    }
    const next = corpseStep(n.tile);
    if (next) c.stepToward(n, next);
    if (besideBoss(live(n)?.tile ?? n.tile)) k.arrivedAt = c.now;
  }

  /** W Corpse, S: he heals twice the corpse's hitpoints; it is gone 2 ticks later. */
  function absorb(k: Corpse, n: NpcState): void {
    k.absorbedAt = ctx.now;
    // S, R: its ops go as it is absorbed.
    ctx.setNpcAttackable(n, false);
    ctx.playSeq(ref(n), SEQ.corpseAbsorbed);
    ctx.spotAnim(ref(n), SPOT.corpseAbsorbed, 0);
    ctx.spotAnim(bossRef, SPOT.absorb, 0);
    const b = live(boss);
    if (b) ctx.heal(b, Math.min(b.maxHp - b.hp, n.hp * HEAL_PER_HP), true);
    s.absorbsSinceBlast++;
    later(CORPSE_GONE, () => {
      if (live(n)) ctx.despawnNpc(n);
      s.corpses = s.corpses.filter((o) => o !== k);
    });
    note('absorb');
  }

  // ---- the boss's turn ----
  function bossTurn(n: NpcState, c: EncounterContext): void {
    const now = c.now;
    for (let guard = 0; guard < 64; guard++) {
      const i = tasks.findIndex((t) => t.tick <= now);
      if (i < 0) break;
      const [due] = tasks.splice(i, 1);
      due!.run();
    }
    if (s.phase === 'waiting') begin(now);
    burnTurn();
    if (n.dead || s.phase === 'dead' || c.world.player.dead || now < s.nextAt) return;
    if (s.phase === 'p2') {
      p2Turn(now);
      return;
    }
    if (s.p1Next === 'bind') {
      bind(now);
      s.p1Next = 'blast';
      s.nextAt = now + BIND_TO_BLAST;
      return;
    }
    if (s.p1Next === 'blast') {
      p1Blast(now);
      return;
    }
    if (adjacent()) melee(now);
    else fireball(now);
    s.magics++;
    if (s.magics >= MAGIC_PER_BIND) s.p1Next = 'bind';
    s.nextAt = now + ATTACK_SPEED;
  }

  const bossController: NpcController = {
    tick: bossTurn,
    // W: a fire shield makes him immune to melee in phase 1.
    modifyIncoming: (_n, hit) => (s.phase !== 'p2' && hit.style === 'melee' ? 0 : hit.damage),
    onDeath(n, c) {
      s.phase = 'dead';
      s.deathTick = c.now;
      s.bind = null;
      s.blastHits = -1;
      tasks = [];
      c.playSeq(bossRef, SEQ.death);
      ctx.spotAnim(bossRef, SPOT.death, 0);
      for (const k of s.corpses) if (live(k.npc)) c.despawnNpc(k.npc);
      s.corpses = [];
      later(DEATH_TICKS, () => live(n) && c.despawnNpc(n));
      note('death');
    },
  };
  const corpseController: NpcController = {
    tick: corpseTurn,
    /** The engine freezes on the cast's tick when it lands; the encounter learns of it as the hit lands. */
    onHit(n) {
      const k = s.corpses.find((o) => o.npc.index === n.index);
      if (!k?.cast) return;
      k.frozenUntil = Math.max(k.frozenUntil, k.cast.tick + k.cast.ticks);
      k.cast = null;
    },
    onDeath(n, c) {
      s.corpses = s.corpses.filter((k) => k.npc.index !== n.index);
      c.playSeq(ref(n), SEQ.corpseDeath);
      c.spotAnim(ref(n), SPOT.corpseFireOut, 0);
      c.spotAnim(ref(n), SPOT.corpseDeath, 0);
      later(CORPSE_DEATH_TICKS, () => {
        const o = ctx.world.npc(n.index);
        if (o && o.spawn.npcId === NPC.corpse) ctx.despawnNpc(o);
      });
    },
  };
  const idle: NpcController = { tick() {} };

  return {
    state: s,
    stacks,
    controller(n) {
      if (n.index === boss.index) return bossController;
      if (n.spawn.npcId === NPC.corpse) return corpseController;
      return idle;
    },
    onPlayerAttack(target, c, spell) {
      const k = s.corpses.find((o) => o.npc.index === target.index);
      const ticks = spell === undefined ? undefined : FREEZE_TICKS.get(spell);
      if (!k || ticks === undefined) return;
      const sceptre = c.world.player.equipment.weapon?.id === ICE_SCEPTRE;
      k.cast = { tick: c.now, ticks: sceptre ? Math.floor(ticks * 1.1) : ticks };
    },
    onPlayerHit(damage, label) {
      // S: a fireball that hurts sets the player alight (+1 stack); W: an exposed blast adds 3, S: the phase 2 blast leaves 3.
      if (label === 'Xarth magic' && damage > 0) addAttackStacks(1, BURN_FIRST.fireball);
      else if (label === 'Xarth blast') addAttackStacks(BLAST_BURN, BURN_FIRST.blast);
    },
    status(c) {
      if (c.world.player.dead) return 'lost';
      return s.deathTick >= 0 && c.now >= s.deathTick + DEATH_TICKS ? 'won' : 'running';
    },
    practice(id, c) {
      const b = live(boss);
      if (!b) return;
      if (id === 'start') {
        c.placePlayer(PLAYER_START);
      } else if (id === 'phase2') {
        if (s.phase === 'waiting') begin(c.now);
        if (s.phase === 'p1') skipToPhase2();
      } else if (id === 'bind') {
        if (s.phase === 'p1' && s.p1Next === 'attack') {
          s.p1Next = 'bind';
          s.nextAt = c.now;
        }
      } else if (id === 'corpse') {
        if (s.phase === 'p2') raise(pick(THROW_TILES), false);
      } else if (id === 'blast') {
        if (s.phase === 'p2') s.absorbsSinceBlast = ABSORBS_FOR_BLAST;
      }
    },
  };
}
