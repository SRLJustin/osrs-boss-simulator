// Muttadiles numbers (docs/bosses/muttadiles.md). Sources:
// [GM4] = replays/community/bosses/cox/OSRS-CoX-820-rev234-GridMaster.bin (normal mode, 4 players, the room at rotation 0
//   so its tiles are the template's), [GM1] = replays/community/bosses/cox/OSRS-CoX-843-rev234-GridMaster.bin (normal mode,
//   solo, the room at rotation 2), [CM] = replays/bosses/cox/OSRS-COX-CM{,2,3}.bin (Challenge Mode trios),
//   [W] = the wiki Muttadile page oldid 15387644 (fetched 2026-12-10), [CACHE] = cache dumps, [MAP] = collision built from
//   region 13395 plane 1. Ticks are transcript ticks. UNVERIFIED = neither a recording nor the wiki gives the number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The muttadile room's template map square (52 << 8 | 83): x 3328..3359, y 5312..5343 [GM4 / GM1 build_area]. */
export const REGION = 13395;
export const PLANE = 1;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** The walkable floor's bounding box [MAP]; the pool in the north-west (x 3335..3353, y 5330+) is solid. */
export const ROOM = { x0: 3332, x1: 3353, y0: 5317, y1: 5329 } as const;

/** Npcs [CACHE, GM4]: small (3x3), large (5x5), the large one submerged (5x5, unattackable), the meat tree (2x2). */
export const NPC = { small: 7562, large: 7563, submerged: 7561, tree: 7564 } as const;
export const SIZE = { small: 3, large: 5 } as const;

/**
 * Seqs [CACHE names, GM4 / GM1 / CM]: idle 7417 (both on land), idle in the water 7425, walk 7419, defend 7418,
 * bite 7420 (melee and eating), bark 7421 (ranged), lazor 7422 (the large one's magic), emerge 7423, slam 7424 (stomp),
 * death 7426.
 */
export const SEQ = {
  idle: 7417, idleWater: 7425, walk: 7419, defend: 7418, bite: 7420, bark: 7421, lazor: 7422, emerge: 7423, slam: 7424, death: 7426,
} as const;

/** Projectile spotanims [GM4, GM1, CM]: 1291 the spit (ranged, both), 393 the magic ball (submerged and large). */
export const SPOT = { spit: 1291, magic: 393 } as const;

/**
 * Projectile flights [GM4 / GM1, every one at any player]: end cycle = base + 5 per tile, the distance measured from the
 * npc's centre tile (the transcript's source coord) to the player. Small spit: launch 5, base 61, heights 100 -> 146,
 * angle 5, progress 115 (GM4 28 of 28, GM1 6 of 6; d 3 -> 76, 4 -> 81, 5 -> 86, 7 -> 96, 8 -> 101). Large spit: launch 5,
 * base 56, heights 185 -> 146, angle 5, progress 250 (GM4 12 of 12, CM likewise). Magic (water and large): launch 61,
 * base 56, heights 250 -> 146, angle 5, progress 128 (GM4 60 of 60; d 9 -> 101, 10 -> 106, 12 -> 116).
 */
export const SPIT_FLIGHT = {
  start: 5, perTile: 5, endHeight: 146, slope: 5,
  base: { small: 61, large: 56 }, startHeight: { small: 100, large: 185 }, progress: { small: 115, large: 250 },
} as const;
export const MAGIC_FLIGHT = { start: 61, base: 56, perTile: 5, startHeight: 250, endHeight: 146, slope: 5, progress: 128 } as const;
export const flightEnd = (base: number, perTile: number, d: number): number => base + perTile * d;
/**
 * Ticks from the attack to the hitsplat for a flight ending on cycle `end`: floor(end / 30) [GM4 / GM1, 34 of 34 at the
 * recorder: spit 76 / 81 / 86 -> +2, 96 / 101 -> +3 (GM4 t3590, 3622, 3700, 3934, 3961); magic 101 / 106 / 116 -> +3
 * (GM4 t3591, GM1 t627)]. Prayer read at the hitsplat, UNVERIFIED.
 */
export const landTicks = (end: number): number => Math.max(1, Math.floor(end / 30));

/**
 * Protection prayers block the bite but only reduce the spit and the magic ["protection prayers block the melee attacks,
 * while only reducing their ranged and magic attacks", wiki Chambers of Xeric/Strategies]. Recorded: a spit of 23 under
 * Protect from Missiles [GM4 t3592], a water ball of 4 under Protect from Magic [GM1 t636]. The share let through is
 * UNVERIFIED: GM4 scales hits by at least 1.375 (stomp 99 against 72), so that spit puts it at 0.55 or more if the scale is
 * exactly that; one half is used.
 */
export const PRAYED_SHARE = 0.5;
export const prayedMax = (max: number): number => Math.floor(max * PRAYED_SHARE);

/**
 * Area sounds [GM4, GM1, CM]: 385 with every spit (range 10), 162 with every magic ball (delay 10; range 15 from the water,
 * 10 from the large one on land), 163 with the stomp (delay 30, range 6).
 */
export const SOUND = { spit: 385, magic: 162, stomp: 163 } as const;
export const SOUND_RANGE = { spit: 10, magicWater: 15, magicLand: 10, stomp: 6 } as const;
export const SOUND_DELAY = { magic: 10, stomp: 30 } as const;

/** Ticks between attacks [W: 4; GM4 runs of 4 and 5 with walking between]. */
export const ATTACK_SPEED = 4;
/** First attack of the small one after the start. UNVERIFIED (the recorders stepped in at range and it barked at once). */
export const FIRST_ATTACK = 2;
/** Attack range in tiles for spit and magic. UNVERIFIED (recorded attacks from up to 8 tiles; the water reaches 12). */
export const ATTACK_RANGE = 10;

/** Max hits [W]: small 28 melee, 30 ranged; large 48 melee, 45 ranged, 23 magic, 72 stomp (Mod Ash: 50% over melee). */
export const MAX_HIT = { smallMelee: 28, smallRanged: 30, largeMelee: 48, largeRanged: 45, largeMagic: 23, stomp: 72, water: 23 } as const;

/**
 * The submerged large one [GM4 t3555..t3789: 34 volleys with a ball, all on one 6-tick grid; CM 3913..3979 on the same 6-tick
 * grid]: each volley picks each player in line of sight with chance 1/3 [W, Mod Ash 19 Aug 2020] - GM1 (solo) got 3 balls
 * in 5 volleys. Its first volley 6 ticks in is UNVERIFIED; its max hit is the large one's magic (UNVERIFIED for the water).
 */
export const WATER = { period: 6, first: 6, chance: 1 / 3 } as const;

/**
 * The small one dies on D (seq 7426) and is gone on D+3 [GM1 648 -> 651, GM4 3784 -> 3787, CM 3975 -> 3978]. The large one
 * starts to emerge on D+5 (seq 7423) and steps one tile south a tick for 5 ticks, then turns into 7563 on D+10
 * [GM1 653 -> 658, GM4 3789 -> 3794]; first attack 4 ticks later [GM1 662, GM4 3798]. The water volleys run up to the
 * emerge tick [GM4 3789, GM1 651].
 */
export const EMERGE = { despawn: 3, start: 5, steps: 5, firstAttack: 4 } as const;
/** The large one: death seq on D, gone on D+3 [GM1 669 -> 672]. */
export const DESPAWN_AFTER_DEATH = 3;

/**
 * The meat tree [W, GM1, GM4]. Below 50% hp a muttadile walks to the tree and eats: three bites on three ticks (seq 7420,
 * a heal splat each), then its next attack 4 ticks after the first bite, and only after an attack may it eat again; at
 * most 3 meals [W; GM1 small 629 / 635 / 641, GM4 large 3845 / 3870 / 3910]. Each bite heals 37 at 250 hp [GM1, 9 bites]
 * = floor(15% of max hp) (the 15% rule UNVERIFIED). It gives up after 25 ticks without reaching the tree [W "~15 or so
 * seconds", UNVERIFIED].
 */
export const MEAT = { below: 0.5, bites: 3, healFraction: 0.15, meals: 3, attackAfter: 4, giveUp: 25 } as const;

/** Large one's style [W]: ranged or magic from a distance, a switch only after 3 of the same (melee not counted). */
export const STYLE_MIN = 3;
/** Chance to switch once STYLE_MIN is reached. UNVERIFIED (GM4 runs: 4 ranged, 4 magic, 3, 3, 2+ ranged). */
export const STYLE_SWITCH_CHANCE = 0.5;
/**
 * Large one in melee reach: stomp or bite. 3 stomps in 10 melee attacks [GM4 t3798..3947: bite 3798, 3828, stomp 3831,
 * 3835, bite 3881, 3897, 3901, 3938, stomp 3943, bite 3947]; the rate itself is UNVERIFIED.
 */
export const STOMP_CHANCE = 0.3;
/** The stomp's hitsplat lands a tick after seq 7424 [GM4 3831 -> 3832, 3835 -> 3836]. */
export const STOMP_DELAY = 1;

/** Tiles [GM4]. The small one's SW tile, the water's (the large one's) SW tile, the meat tree, the entrance. */
export const SPAWN = {
  player: t(3343, 5314),
  small: t(3343, 5318),
  water: t(3337, 5330),
  /** Where it stands after the 5 steps south [GM4 3794]. */
  emerged: t(3337, 5325),
} as const;
/** Spawn facings, JAU11 [GM4 spawnangle]: the small one north-west, the submerged one south. */
export const FACING = { small: 768, water: 0 } as const;

/**
 * Runtime locs [GM4 loc_add]: the meat tree 30012 (2x2) at (3350, 5317); the entrance tendrils 29767 at (3343, 5313) rot 0
 * and (3344, 5313) rot 1; the exit crystal 30018 (2x2) at (3352, 5327). Chopped down = 30013 "Meat tree" (the empty
 * tree's gameval name; its use for a chopped tree is UNVERIFIED).
 */
export const LOC = {
  treeFull: 30012, treeEmpty: 30013, tendrils: 29767, crystal: 30018,
} as const;
export const TREE = { tile: t(3350, 5317), size: 2 } as const;
export const TENDRILS: readonly { readonly tile: Tile; readonly rotation: number }[] = [
  { tile: t(3343, 5313), rotation: 0 }, { tile: t(3344, 5313), rotation: 1 },
];
export const CRYSTAL = t(3352, 5327);

/**
 * Stats [W 15387644, normal mode, solo]. Small: 250 hp, 150 attack / strength / ranged, 138 defence, 1 magic; aggressive +71
 * attack, +83 ranged, +0 magic; defence stab -5, slash +72, crush +50, magic +60, ranged 0. Large: 250 hp, 250 attack /
 * strength / ranged / magic, 220 defence; +88 attack, +82 ranged, +0 magic; defence -5 / +82 / +60, magic +75, ranged 0.
 */
export const SMALL_COMBAT: NpcCombat = {
  hitpoints: 250, attack: 150, strength: 150, defence: 138, ranged: 150, magic: 1,
  attackBonus: 71, attackBonuses: { melee: 71, ranged: 83, magic: 0 },
  defenceBonus: { stab: -5, slash: 72, crush: 50, magic: 60, ranged: 0 },
  rangedDefence: { light: 0, standard: 0, heavy: 0 },
  attackSpeed: ATTACK_SPEED,
};
export const LARGE_COMBAT: NpcCombat = {
  hitpoints: 250, attack: 250, strength: 250, defence: 220, ranged: 250, magic: 250,
  attackBonus: 88, attackBonuses: { melee: 88, ranged: 82, magic: 0 },
  defenceBonus: { stab: -5, slash: 82, crush: 60, magic: 75, ranged: 0 },
  rangedDefence: { light: 0, standard: 0, heavy: 0 },
  attackSpeed: ATTACK_SPEED,
};

/** Melee type of the bite and the stomp: crush [W, Mod Ash 30 Nov 2023 for the stomp; the bite's UNVERIFIED]. */
export const MELEE_TYPE = 'crush' as const;

/**
 * Combat levels: the wiki lists none (stats scale with the party). UNVERIFIED: computed from the solo stats with the npc
 * combat level formula (small 194, large 280).
 */
export const LEVEL = { small: 194, large: 280 } as const;

export function smallSpawn(): NpcSpawn {
  return {
    npcId: NPC.small, name: 'Muttadile', combatLevel: LEVEL.small, tile: SPAWN.small, size: SIZE.small,
    standSeq: SEQ.idle, walkSeq: SEQ.walk, orientation: FACING.small, combat: SMALL_COMBAT, boss: true,
    // Freezable: "both muttadiles can now be damaged while frozen" [W changes 29 Nov 2023].
    freezable: true,
  };
}

/** The large one in the water: no attack op until it has emerged [GM4 enabled_ops on the form change]. */
export function waterSpawn(): NpcSpawn {
  return {
    npcId: NPC.submerged, name: 'Muttadile', combatLevel: LEVEL.large, tile: SPAWN.water, size: SIZE.large,
    standSeq: SEQ.idleWater, walkSeq: SEQ.walk, orientation: FACING.water, combat: LARGE_COMBAT, attackable: false, freezable: false,
  };
}

export function largeSpawn(tile: Tile, orientation: number, hp?: number): NpcSpawn {
  return {
    npcId: NPC.large, name: 'Muttadile', combatLevel: LEVEL.large, tile, size: SIZE.large,
    standSeq: SEQ.idle, walkSeq: SEQ.walk, orientation, combat: LARGE_COMBAT, boss: true, freezable: true,
    ...(hp !== undefined ? { hp } : {}),
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 7426 DOHGADYLE_DEATH). */
export const STAGE_SEQ = { despawn: 7426 } as const;
