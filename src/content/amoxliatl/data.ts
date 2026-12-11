// Amoxliatl, the frost nagua of the Ruins of Tapoyauik (docs/bosses/amoxliatl.md). Every id, tile, stat and timing
// with its source: C = the cache (DEFAULT_CACHE_ID npc / seq / loc defs, region 5446 collision), W = the OSRS wiki
// ("Amoxliatl" oldid 15401516, "Amoxliatl/Strategies" 15399415, "Unstable ice" 15307552), R = the recording
// replays/bosses/OSRS-Amoxa.bin (seven kills on a main-game world, rev 239), L = the Leagues VI recording
// replays/community/bosses/OSRS-Amoxliatl-1147-rev237-LeaguesVI.bin (one kill, same mechanics). Ticks cite R unless
// marked L. UNVERIFIED = no source settles it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square 21,70 (C): the chamber; the whole fight is on plane 0. */
export const REGION = 5446;
const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

export const NPC = {
  /** The post-quest boss, 3x3 (C 13685, W Monster ID; R and L both fight this id). */
  boss: 13685,
  /** Unstable ice block, 1x1, 10 hp (C 13688, W "Unstable ice"). */
  ice: 13688,
} as const;
export const SIZE = { boss: 3, ice: 1 } as const;

/** Boss seqs (C stand 11528 / walk 11529; R names and ticks below). */
export const SEQ = {
  stand: 11528, walk: 11529,
  /** R t13, 111, 208 ... every spawn. */
  spawn: 11527,
  /** R: the standard attack, every 8 ticks. */
  attack: 11530,
  /** R t41: Icicle Crash (she points at you). */
  point: 11531,
  /** R t81: death. */
  death: 11532,
  /** R t449, 641: Unstable Ice. */
  summon: 11533,
  /** R t464: the blocks shatter (two ticks before they burst). */
  iceDestroy: 11534,
  /** Unstable ice block: C stand 11030; R t452 spawn 11536, t466 / t649 burst 11035. */
  iceStand: 11030, iceSpawn: 11536, iceBurst: 11035,
} as const;

export const SPOT = {
  /** R map_anim on every spike tile on the attack tick, delay 0. */
  spikes: 2942,
  /** R map_projanim: the Icicle Crash shard (at you) and the Unstable Ice blocks (at tiles). */
  shard: 2936,
  /** R: on you as the Icicle Crash lands (t46); on each block tile, delay 90, as an Unstable Ice shard lands (t449). */
  shardImpact: 2935,
  /** R t81: on every icy pool as she dies. */
  poolShatter: 2938,
  /** R t83: on her centre tile as she is removed. */
  despawn: 85,
} as const;

export const LOC = {
  /** Icy pool, 1x1, interact 0 (walkable), C name "Icy pool"; R loc_add shape 10, rotation 0-3. */
  pool: 54279,
  /** "Ice blockage" (Exit / Quick-exit), interact 1 (C): R t8 at (1377, 4510..4512), rotations 1 / 0 / 1. */
  exit: 54282,
} as const;
export const POOL_SHAPE = 10;
export const EXIT_TILES: readonly (readonly [Tile, number])[] = [[t(1377, 4512), 1], [t(1377, 4511), 0], [t(1377, 4510), 1]];

/** Synths (R synth_sound) and area sounds (R sound_area: [id, range, delay cycles]). */
export const SOUND = { icicleImpact: 9720, poolHurt: 4464 } as const;
export const AREA_SOUND = {
  /**
   * R: at the room's centre (1365, 4511), once on each tick new pools form (attack + 3, a burst, a broken block:
   * t20, 466, 650-653); none when your tile was a pool already (t231).
   */
  pools: [9726, 30, 30],
  /** R t452: on each block as it lands. */
  iceLands: [9713, 12, 0],
  /** R: on each block as it bursts, broken (t649) or left alone (t466). */
  iceBreaks: [9721, 12, 0],
} as const satisfies Record<string, readonly [number, number, number]>;

// ---- the room ----

/** C collision of region 5446: an octagon round (1365, 4511) and a 3-wide way in to the east. */
export const CENTRE = t(1365, 4511);
/** The octagon: |dx| <= 6, |dy| <= 6, |dx| + |dy| <= 8 from the centre (C, matches every spike tile in R). */
export const onPlatform = (q: { readonly x: number; readonly y: number }): boolean => {
  const dx = Math.abs(q.x - CENTRE.x), dy = Math.abs(q.y - CENTRE.y);
  return dx <= 6 && dy <= 6 && dx + dy <= 8;
};
/** The way in: x 1372..1376, y 4510..4512 (C; the exit locs stand at x 1377). */
export const onPathway = (q: { readonly x: number; readonly y: number }): boolean =>
  q.x >= 1372 && q.x <= 1376 && Math.abs(q.y - CENTRE.y) <= 1;
export const onFloor = (q: { readonly x: number; readonly y: number }): boolean => onPlatform(q) || onPathway(q);

/** R t8 / L t327: the player arrives here. */
export const PLAYER_START = t(1376, 4511);
/** She appears 5 ticks after you arrive (R t8 -> 13, L t327 -> 332). */
export const SPAWN_DELAY = 5;
/** R: she appears here (south-west tile) facing east, every spawn of R and L. */
export const BOSS_START = t(1362, 4510);
/** R t13: spawn facing east, instant (JAU11). */
export const SPAWN_ANGLE = 1536;
/** R t13: her line on the first spawn. */
export const SPAWN_LINE = 'Euat! You are not welcome here!';

// ---- stats ----

/** W "Combat stats" (C agrees: att 0, def 80, str 0, hp 520, rng 0, mag 170). */
export const COMBAT: NpcCombat = {
  hitpoints: 520, attack: 0, strength: 0, defence: 80, ranged: 0, magic: 170,
  // W: stab +100, slash +100, crush +40, magic +100, ranged +200 (light / standard / heavy alike).
  defenceBonus: { stab: 100, slash: 100, crush: 40, magic: 100, ranged: 200 },
  // W aggressive stats: magic attack +160 (magic strength +15%: the listed max hit already holds it).
  attackBonus: 0,
  attackBonuses: { melee: 0, ranged: 0, magic: 160 },
  attackSpeed: 8,
};
export const COMBAT_LEVEL = 263; // W, C

/**
 * C 13688: hp 10, att 1, def 0, str 1, rng 1, mag 1. Defence bonuses are not on the wiki: 0, unused, since every melee
 * hit breaks a block (W) and nothing else hurts one.
 */
export const ICE_COMBAT: NpcCombat = {
  hitpoints: 10, attack: 1, strength: 1, defence: 0, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 },
  attackBonus: 0, attackSpeed: 4,
};

/** W infobox: 22 standard, 34 Icicle Crash. */
export const MAX_HIT = { standard: 22, icicle: 34 } as const;
/** W Strategies: an icy pool deals 6-10 a tick (R: 9, 6, 9, 10, 7, 6 at t223-274). */
export const POOL_DAMAGE: readonly [number, number] = [6, 10];
/**
 * A pool hurts from 3 ticks after it forms: R t572 and t613 stood on 2-tick-old pools with no damage, every hit
 * was on a pool 8+ ticks old (t223-229, 274); kill t111 shattered its 2-tick-old pool a tick late, as it turned 3.
 * Ages 3-7 have no recorded sample (UNVERIFIED in that span).
 */
export const POOL_ACTIVE = 3;
/** Spikes rising under you: R 12 (t77), 7 (t231), 15 (t611), L 10, 6. The wiki gives no range: 6-15 is UNVERIFIED. */
export const SPIKE_DAMAGE: readonly [number, number] = [6, 15];
/** W: each block that shatters heals her 16-25 (R t466: 21 and 16). */
export const ICE_HEAL: readonly [number, number] = [16, 25];

// ---- timings (ticks) ----

/** R: she attacks 4 ticks after she appears (t13 -> 17, 111 -> 115, 208 -> 212 ... 7 of 7; L 332 -> 336). */
export const FIRST_ATTACK = 4;
/** She stands still for 2 ticks after she appears (R 7 of 7, L; first step t16 = spawn + 3). */
export const WALK_HOLD = 3;
/**
 * She steps toward you only when you are 3+ tiles from her body (R t16, 17, 175, 647, 649, 650); never at 1-2 (R 33
 * ticks, L 2, out of melee reach with no step, e.g. t18, 28, 69, 226). She attacks from wherever she is.
 * With you under her she takes one step in a random straight direction (R t338 north, t455 south, the same spot),
 * but not before her first attack (R t415, spawn + 3, no step; one sample, UNVERIFIED).
 */
export const FOLLOW_DISTANCE = 3;
/** W, R: standard attacks 8 apart; a special also comes 8 after the attack before it (Icicle Crash). */
export const ATTACK_SPEED = 8;
/** R: after Icicle Crash her next attack comes 9 later (t41 -> 50, 147 -> 156, 236 -> 245, 343 -> 352, 550 -> 559, 664 -> 673). */
export const AFTER_ICICLE = 9;
/** R: Unstable Ice comes 9 after the attack before it (440 -> 449, 632 -> 641) and the next attack 7 after (-> 456, -> 648). */
export const UNSTABLE_DELAY = 1;
export const AFTER_UNSTABLE = 7;
/** W: a special after every 2-4 standard attacks (R kills 5 and 7: 2 after the first special). */
export const STANDARDS_BETWEEN: readonly [number, number] = [2, 4];
/** The first special of a kill comes after 3-4 standard attacks: R 3, 4, 3, 4, 4, 4, 4 and L 4 (8 of 8, never 2). */
export const STANDARDS_FIRST: readonly [number, number] = [3, 4];

/** R: the spikes rise and the pool forms 3 ticks after the attack (t17 -> 20, 25 -> 28, ... every attack of R and L). */
export const SPIKE_DELAY = 3;
/**
 * Spike tiles (R, 49 attacks; L, 4): your tile (the one you stood on as she attacked), seven of the eight round it
 * (one stays clear; none on an icy pool), and a random share of the floor 2-6 tiles out (Chebyshev; recorded
 * density per ring 2..6 below; none further out). 25-50 tiles in all.
 */
export const SPIKE_RING_CHANCE: readonly number[] = [1, 7 / 8, 0.23, 0.23, 0.33, 0.32, 0.34];
export const SPIKE_REACH = 6;

/** R: the shard lands 5 ticks after she points (t41 -> 46, 147 -> 152, 236 -> 241, 343 -> 348, 478 -> 483, 550 -> 555; L 368). */
export const ICICLE_TICKS = 5;
// L t368 -> 370: she died with the shard in flight and nothing landed at t373 (no splat, impact or sound).
/** R map_projanim: start 50, end 150, angle 128, progress 83, start height 448, end height 0 (every one). */
export const ICICLE_PROJECTILE = { start: 50, end: 150, slope: 128, progress: 83, startHeight: 448, endHeight: 0 } as const;
/** R map_projanim of the blocks: start 50, end 90, angle 255, progress 83, heights 448 -> 0; the block appears 3 ticks on. */
export const ICE_PROJECTILE = { start: 50, end: 90, slope: 255, progress: 83, startHeight: 448, endHeight: 0 } as const;
export const ICE_LANDS = 3;
/** W: 1-4 blocks (R: 2 at t449, 4 at t641). */
export const ICE_COUNT: readonly [number, number] = [1, 4];
/**
 * R: every block landed an even number of tiles from you on each axis, at most 4 ((0,-2), (2,-2); (2,-2), (4,-2),
 * (4,0), (4,2)), off her body. The lattice beyond those six tiles is UNVERIFIED.
 */
export const ICE_STEP = 2;
export const ICE_REACH = 4;
/**
 * A block left alone bursts into icy pools on every floor tile within 2 steps (|dx| + |dy| <= 2, 13 tiles): R t466,
 * 17 pools for two blocks, every one inside those diamonds (the wiki's "3x3" misses the 4 tips; the recording wins).
 */
export const BURST_REACH = 2;
/** R t452 -> 464: 12 ticks after they land she plays the shatter seq; t466 (14) they burst; t467 (15) gone (W: 15 ticks). */
export const ICE_SHATTER_SEQ = 12;
export const ICE_BURST = 14;
export const ICE_GONE = 15;
/**
 * R t464 -> 470: the shatter seq took her attack turn (456 + 8) and her next attack came 6 later (one sample;
 * UNVERIFIED as a rule).
 */
export const AFTER_SHATTER = 6;
/** R t648 -> 649 -> 650: a broken block bursts the tick after the hit and leaves one pool on its tile the tick after. */
export const BROKEN_BURST = 1;
export const BROKEN_GONE = 2;

/** R: removed 2 ticks after the death seq (t81 -> 83, 178 -> 180, 277 -> 279 ... 7 of 7, L). */
export const DEATH_TICKS = 2;
/**
 * Killed within 6 ticks of her last standard attack, the death seq comes a tick after the killing splat (R t177 ->
 * 178 at 5, t682 -> 683 at 1); at 6 or more on the same tick (R at 6, 7, 7, 8, 14, L at 10). The pools shatter on the
 * killing tick; one under 3 ticks old shatters with the death seq (R t178). The rule fits all 8 kills; the cause is
 * UNVERIFIED.
 */
export const LATE_DEATH = 6;

export function bossSpawn(tile: Tile = BOSS_START): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'Amoxliatl', combatLevel: COMBAT_LEVEL, tile, size: SIZE.boss, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: SPAWN_ANGLE, combat: COMBAT, boss: true,
  };
}

export function iceSpawn(tile: Tile): NpcSpawn {
  // C: the block never walks (walk -1); it stands on its stand seq.
  return {
    npcId: NPC.ice, name: 'Unstable ice', combatLevel: 0, tile, size: SIZE.ice, standSeq: SEQ.iceStand, walkSeq: -1,
    orientation: 0, combat: ICE_COMBAT,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 11527 AMOXLIATL_SPAWN, 11532 AMOXLIATL_DEATH). */
export const STAGE_SEQ = { spawn: 11527, despawn: 11532 } as const;
