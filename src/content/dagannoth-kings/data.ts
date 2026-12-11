// Dagannoth Kings numbers (docs/bosses/dagannoth-kings.md). Sources: [OFF] = replays/bosses/OSRS-DagonnothKings.bin
// (official world, 4 kills of each king), [GM] = replays/community/bosses/OSRS-DagannothKings-3433-rev235-GridMaster.bin
// (47 kills of each, boosted player, 50-tick respawns; its lair is the slayer copy 64 tiles south), [CACHE] = cache dumps
// of the npc, seq and spotanim defs and map square 11589, [W page oldid] = the wiki as fetched 2026-12-10 (Dagannoth_Rex
// 15406477, Dagannoth_Prime 15406479, Dagannoth_Supreme 15406478, Dagannoth_Kings/Strategies 15418068, Spinolyp 15199461).
// UNVERIFIED = neither recording nor wiki gives the number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The kings' lair, map square (45 << 8 | 69) [CACHE]; plane 0. */
export const REGION = 11589;
export const PLANE = 0;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/**
 * The island's walkable floor [MAP: buildCollision of region 11589 plane 0], one row per y: [y, x0, x1]. Everything
 * round it is water (blocked floor) where the spinolyps swim.
 */
export const FLOOR: readonly (readonly [number, number, number])[] = [
  [4435, 2912, 2916], [4436, 2906, 2922], [4437, 2903, 2924], [4438, 2902, 2925], [4439, 2901, 2926], [4440, 2901, 2926],
  [4441, 2900, 2927], [4442, 2900, 2927], [4443, 2900, 2927], [4444, 2899, 2928], [4445, 2899, 2928], [4446, 2899, 2928],
  [4447, 2899, 2928], [4448, 2899, 2928], [4449, 2900, 2928], [4450, 2899, 2928], [4451, 2899, 2927], [4452, 2899, 2927],
  [4453, 2899, 2926], [4454, 2901, 2926], [4455, 2901, 2926], [4456, 2901, 2926], [4457, 2901, 2926], [4458, 2903, 2924],
  [4459, 2903, 2924], [4460, 2903, 2922], [4461, 2903, 2922], [4462, 2907, 2917], [4463, 2911, 2912],
];

export const onFloor = (x: number, y: number): boolean => FLOOR.some(([fy, x0, x1]) => fy === y && x >= x0 && x <= x1);

export const NPC = { supreme: 2265, prime: 2266, rex: 2267, spinolyp: 5947 } as const;
export type King = 'rex' | 'prime' | 'supreme';
export const KINGS: readonly King[] = ['rex', 'prime', 'supreme'];

/**
 * Seqs [CACHE, OFF, GM]: the three share one skeleton (framemap 16): stand 2850, walk 2849, defend 2852, death 2856 and
 * one attack each - Rex 2853 (melee), Prime 2854 (magic), Supreme 2855 (ranged).
 */
export const SEQ = { stand: 2850, walk: 2849, defend: 2852, rex: 2853, prime: 2854, supreme: 2855, death: 2856 } as const;
/** Spinolyp seqs [CACHE stand / walk; OFF attack, defend, death]. */
export const SPIN_SEQ = { stand: 2867, walk: 2863, attack: 2868, defend: 2869, death: 2866 } as const;

/**
 * Spotanims [OFF, GM]: Prime's water wave 162; on the player at its cast, delay = flight end: 477 (whirlpool) when the
 * roll hits, 85 (splash, height 124) when it misses. Supreme's spine 475: no gfx on a hit, the splash 85 on a miss
 * [OFF 52 of 54 misses, GM 69 of 121; the rest lost the slot to the player's own gfx]. Spinolyp magic 94 (water
 * strike), its impact 95 or the splash 85; its ranged spine 294.
 */
export const SPOT = { primeShot: 162, primeHit: 477, splash: 85, supremeShot: 475, spinMagic: 94, spinMagicHit: 95, spinRanged: 294 } as const;

/**
 * Sounds [OFF, GM]: area sounds (range 10) Prime's cast 213 and Supreme's throw 1624 at the king's SW tile; at the
 * player's tile with delay = flight end, 1072 Prime hit, 214 Supreme hit, 212 spinolyp magic hit, 227 any miss; the
 * spinolyp's ranged throw 1623 at its tile. Synths to the player [OFF]: 1075 on every Rex attack, 1074 a king hit by
 * the player, 1073 a king's death.
 */
export const SOUND = {
  primeCast: 213, supremeThrow: 1624, primeHit: 1072, supremeHit: 214, spinMagicHit: 212, miss: 227, spinThrow: 1623,
  rexAttack: 1075, kingHurt: 1074, kingDeath: 1073,
} as const;
export const SOUND_RANGE = 10;

export const SIZE = 3;

/**
 * Levels [W infoboxes; CACHE the same except Prime magic and Supreme ranged 254]. Bonuses [W]: no attack bonuses;
 * defence Rex +255 melee, +10 magic, +255 ranged; Prime +255 melee, +255 magic, +10 ranged; Supreme +10 melee, +255
 * magic, +550 ranged. All three: 35% earth weakness [W, 25 June 2025 update] - the sim's weakness table is not here.
 */
export const COMBAT: { readonly [K in King]: NpcCombat } = {
  rex: {
    hitpoints: 255, attack: 255, strength: 255, defence: 255, ranged: 255, magic: 0, attackBonus: 0,
    defenceBonus: { stab: 255, slash: 255, crush: 255, magic: 10, ranged: 255 }, rangedDefence: { light: 255, standard: 255, heavy: 255 },
    attackSpeed: 4,
  },
  prime: {
    hitpoints: 255, attack: 255, strength: 255, defence: 255, ranged: 0, magic: 255, attackBonus: 0,
    defenceBonus: { stab: 255, slash: 255, crush: 255, magic: 255, ranged: 10 }, rangedDefence: { light: 10, standard: 10, heavy: 10 },
    attackSpeed: 4,
  },
  supreme: {
    hitpoints: 255, attack: 255, strength: 255, defence: 128, ranged: 255, magic: 255, attackBonus: 0,
    defenceBonus: { stab: 10, slash: 10, crush: 10, magic: 255, ranged: 550 }, rangedDefence: { light: 550, standard: 550, heavy: 550 },
    attackSpeed: 4,
  },
};

export const NAME: { readonly [K in King]: string } = { rex: 'Dagannoth Rex', prime: 'Dagannoth Prime', supreme: 'Dagannoth Supreme' };
export const LEVEL = 303;

/** Max hits [W]: Rex 26 slash, Prime 50 magic, Supreme 30 ranged. Recorded highest: 23, 18, 26 [OFF, GM]. */
export const MAX_HIT: { readonly [K in King]: number } = { rex: 26, prime: 50, supreme: 30 };

/** Every king attacks every 4 ticks [OFF 231 of 233 gaps, GM 286 of 286; W]. */
export const ATTACK_SPEED = 4;

/**
 * Aggression [W Strategies]: Rex within 5 tiles of his south-west tile, Prime and Supreme within 7 (Chebyshev). An idle
 * king attacks on the first npc turn that sees the player in that range [OFF: Prime 3 of 3, Supreme 3 of 3 the tick
 * after the player's step to distance 7 or less, GM: a respawned king the tick after it appears].
 */
export const AGGRO_RANGE: { readonly [K in King]: number } = { rex: 5, prime: 7, supreme: 7 };

/**
 * Prime and Supreme attack from where they stand [OFF, GM: no steps while attacking]; recorded up to 9 / 10 tiles from
 * their SW tile. UNVERIFIED: the range itself (10) and that they step toward a player farther out.
 */
export const RANGED_REACH = 10;

/**
 * Flights [Prime / Supreme: OFF 97 / 67, GM 161 / 148]: launch cycle 10, end = 46 + 5 per tile of Chebyshev distance from the king's SW
 * tile to the player's tile. Prime 162: heights 220 -> 100, slope 20, progress 50. Supreme 475: 210 -> 100, slope 40,
 * progress 50. The hit is on attack + floor(end / 30) [hit-count peaks per end cycle: 51 / 56 -> +1, 61..86 -> +2]; the
 * prayer is read at the cast [OFF: 9 of 9 hits prayed at the cast, unprayed on the landing tick, splat 0]. Rex's
 * melee lands on the attack tick [the hit-count peak: OFF 126 hits on 83 attack ticks, GM 137 on 119].
 */
export const FLIGHT = {
  prime: { start: 10, base: 46, perTile: 5, startHeight: 220, endHeight: 100, slope: 20, progress: 50 },
  supreme: { start: 10, base: 46, perTile: 5, startHeight: 210, endHeight: 100, slope: 40, progress: 50 },
} as const;
export const flightEnd = (f: { readonly base: number; readonly perTile: number }, d: number): number => f.base + f.perTile * d;
/** Ticks from the attack to the hit for a flight ending on cycle `end` (never the attack tick itself). */
export const landTicks = (end: number): number => Math.max(1, Math.floor(end / 30));

/** Removed 2 ticks after the death seq [OFF 12 of 12, GM 141 of 141]. */
export const DESPAWN_AFTER_DEATH = 2;
/** Respawn 150 ticks after death [W]; recorded 149 ticks after the removal [OFF 10 of 10]. Practice only here. */
export const RESPAWN_TICKS = 149;

/**
 * Respawn tiles (SW) [OFF 10 of 10, GM 117 of 141 the same tiles 64 south]: Supreme (2906, 4448), Prime (2911, 4451),
 * Rex (2913, 4445). Facing: random in the game; the sim faces them south.
 */
export const SPAWN: { readonly [K in King]: Tile } = { rex: t(2913, 4445), prime: t(2911, 4451), supreme: t(2906, 4448) };

/** The ladder's landing tile, where the player enters [OFF t11, GM 2 entries (2900, 4385) in the slayer copy]. */
export const ENTRY = t(2900, 4449);

export type AggroMode = 'Wiki ranges' | 'All three';
export const AGGRO_MODES: readonly AggroMode[] = ['Wiki ranges', 'All three'];

/** Spinolyp row [CACHE levels; W bonuses, max hit 10, speed 4 (OFF 570 gaps of 4, GM 544)]. */
export const SPIN_COMBAT: NpcCombat = {
  hitpoints: 100, attack: 10, strength: 10, defence: 10, ranged: 100, magic: 1, attackBonus: 0,
  defenceBonus: { stab: 100, slash: 100, crush: 100, magic: 50, ranged: 50 }, attackSpeed: 4,
};
export const SPIN_MAX_HIT = 10;
export const SPIN_LEVEL = 76;
/**
 * Spinolyp flights [magic / ranged: OFF 286 / 370, GM 302 / 316], end = 46 + 5 per tile from its tile like the kings': magic 94 launch 51,
 * heights 172 -> 124, slope 16, progress 64; ranged 294 launch 10, heights 110 -> 110, slope 25, progress 50. Recorded
 * from 4 to 15 tiles. The magic one is ranged-based [W] and drains 1 prayer point when it hits [W].
 * UNVERIFIED: the style is a coin flip (286 / 370 [OFF]).
 */
export const SPIN_FLIGHT = {
  magic: { start: 51, base: 46, perTile: 5, startHeight: 172, endHeight: 124, slope: 16, progress: 64 },
  ranged: { start: 10, base: 46, perTile: 5, startHeight: 110, endHeight: 110, slope: 25, progress: 50 },
} as const;
export const SPIN_RANGE = 15;
/** Respawn 10 ticks after death [W Spinolyp]. UNVERIFIED: removal 2 ticks after the death seq, like the kings. */
export const SPIN_RESPAWN = 10;
/**
 * Spinolyp tiles: the water tiles they attacked from most [OFF: 90, 72, 39, 20, 24 attacks]. UNVERIFIED: five at a time
 * and standing still (the game has 25 that swim and dive [W]; 7 to 9 different ones attacked per 100 ticks [OFF]).
 */
export const SPIN_TILES: readonly Tile[] = [t(2923, 4460), t(2927, 4453), t(2928, 4443), t(2900, 4455), t(2918, 4435)];

export function kingSpawn(k: King, tile: Tile = SPAWN[k]): NpcSpawn {
  return {
    npcId: NPC[k], name: NAME[k], combatLevel: LEVEL, tile, size: SIZE, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: 0, combat: COMBAT[k], boss: true,
  };
}

export function spinolypSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.spinolyp, name: 'Spinolyp', combatLevel: SPIN_LEVEL, tile, size: 1, standSeq: SPIN_SEQ.stand, walkSeq: SPIN_SEQ.walk,
    orientation: 0, combat: SPIN_COMBAT,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 2856 DAGANNOTH_MEGANOTH_DEATH). */
export const STAGE_SEQ = { despawn: 2856 } as const;
