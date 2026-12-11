// Vorkath, the post-quest dragon of Ungael (docs/bosses/vorkath.md). Every id, tile, stat and timing with its
// source: R = recordings (replays/community/bosses/OSRS-Vorkath-3279-rev234-GridMaster.bin, 45 kills, plus
// replays/bosses/OSRS-Vorkath.bin), C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim / loc defs, map
// square 35,63 collision), W = the OSRS wiki ("Vorkath" oldid 15423291, "Vorkath/Strategies" oldid 15424033,
// "Zombified Spawn" oldid 15364737). UNVERIFIED = no recording or wiki number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Ungael crater, map square 35,63 (C): world tile = local + (2240, 4032). */
export const REGION = 9023;
const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Her south-west tile (R npc add, every kill) and where the ice chunks set the player down (R t5048 teleport). */
export const BOSS_TILE = t(2269, 4062);
export const PLAYER_START = t(2272, 4054);
export const BOSS_SIZE = 7;

export const NPC = { boss: 8061, spawn: 8063 } as const;

/** Npc seqs (C defs, R ids on the matching attacks). */
export const SEQ = {
  idle: 7948, walk: 7947, wake: 7950, melee: 7951, breath: 7952, acid: 7957, high: 7960, death: 7949,
  spawnIdle: 7888, spawnWalk: 7887, spawnDefend: 7889, spawnExplode: 7890, spawnDeath: 7891,
} as const;

export const SPOT = {
  rangedShot: 1477, rangedImpact: 1478, magicShot: 1479, magicImpact: 1480,
  dragonfire: 393, dragonfireImpact: 1466, venomBreath: 1470, venomImpact: 1472, prayerBreath: 1471, prayerImpact: 1473,
  ice: 395, frozen: 369, fireball: 1481, acid: 1483, rapid: 1482, rapidImpact: 131, spawnThrown: 1484,
  /** The spawn's explosion: map anim on its tile, height 30, delay 22 (R 8 of 8 explosions). */
  spawnExplosion: 1460,
} as const;

/** The acid on the floor (R loc_add_change_v2: shape 10, random rotation 0-3; C: no collision). */
export const ACID_LOC = 32000;
export const ACID_SHAPE = 10;

/** Synths: [id, delay in cycles] (R synth_sound on the tick of each event). */
export const SOUND = {
  shotStart: [408, 10], breathStart: [3750, 15], rangedLaunch: [1965, 20], magicLaunch: [222, 20],
  dragonfireLaunch: [585, 0], venomLaunch: [587, 0], prayerLaunch: [284, 0], iceLaunch: [586, 0],
  rangedImpact: 3403, magicImpact: 223, dragonfireImpact: 156, venomImpact: 129, prayerImpact: 135, iceImpact: 168,
  melee: 1521, wake: [[1522, 25], [1518, 115]], fireball: [1519, 20], acid: [736, 20], rapid: [3749, 2], spawnThrow: [1784, 28],
  explode: [[232, 0], [208, 22]], hit: 410, death: 1523, spawnHit: 231,
} as const;
/** Area sounds: [id, range] (R sound_area). */
export const AREA_SOUND = {
  acid: [3308, 5], rapidImpact: [158, 12], fireballImpact: [163, 12], spawnLand: [232, 16], spawnDeath: [230, 12],
} as const;

export const MESSAGES = {
  frozen: '<col=ff3045>You have been frozen!</col>',
  unfrozen: '<col=229628>You become unfrozen as you kill the spawn.</col>',
  exploded: '<col=ff3045>The spawn violently explodes, unfreezing you as it does so.</col>',
  /** R: on the corrupting breath's landing tick when a prayer was on. */
  disabled: '<col=ff3045>Your prayers have been disabled!</col>',
} as const;

// ---- stats (W infobox "Post-quest"; C npc def levels 560 / 214 / 308 / 750 / 308 / 150) ----

export const ATTACK_SPEED = 5;
export const BOSS_HP = 750;
export const SPAWN_HP = 38;

export const BOSS_COMBAT: NpcCombat = {
  hitpoints: BOSS_HP, attack: 560, strength: 308, defence: 214, ranged: 308, magic: 150,
  defenceBonus: { stab: 26, slash: 108, crush: 108, magic: 240, ranged: 26 },
  attackBonus: 16, attackBonuses: { melee: 16, ranged: 78, magic: 150 }, attackSpeed: ATTACK_SPEED,
};

/** W "Zombified Spawn" Post-quest: 38 hp, level 82 attack and strength, defence 6, magic defence -100. */
export const SPAWN_COMBAT: NpcCombat = {
  hitpoints: SPAWN_HP, attack: 82, strength: 82, defence: 6, ranged: 1, magic: 1,
  defenceBonus: { stab: 3, slash: 3, crush: 3, magic: -100, ranged: 3 },
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 }, attackSpeed: 4,
};

/** W max hits: magic 30, ranged 32 (R ranged splats reach 28 over ~270 hits, none above), melee 32. */
export const MAX_HIT = { melee: 32, ranged: 32, magic: 30 } as const;
/**
 * W: the bomb is "80-120 directly, half beside it". R: bomb splats of 27, 46, 51, 51, 57, 69 and 75 (14 bombs read,
 * the rest dodged or half) - none near a floor of 80, so the roll is 0-120 (UNVERIFIED lower bound).
 */
export const FIREBALL_MAX = 120;
/** W: rapid fire 25-41 regardless of protection. */
export const RAPID_RANGE = [25, 41] as const;
/** W: acid up to 10 a tick, healed to her. The 1 floor is UNVERIFIED. */
export const POOL_RANGE = [1, 10] as const;
/** W: up to 60 at full hp, scaled by the hp left. */
export const SPAWN_EXPLOSION_MAX = 60;

// ---- dragonfire (W Vorkath/Strategies "Dragonfire Protection") ----

/** Worn shields that hold off dragonfire (C names: anti-dragon shield, dragonfire shield, dragonfire ward, ancient wyvern shield). 33186 UNVERIFIED. */
export const DRAGONFIRE_SHIELDS: ReadonlySet<number> = new Set([1540, 11283, 22002, 21633, 33186]);
/** Highest breath roll: unprotected 80, Protect from Magic 30 (W: with a super antifire it is 10), a shield 20 (W: 10 with a plain antifire). */
export const BREATH_MAX = { open: 80, prayer: 30, shield: 20 } as const;
/** Antifire option: what the potion takes off the roll (W: super 20, plain 10). */
export const ANTIFIRE_OPTION = 'antifire';
export const ANTIFIRE_CHOICES = ['Super antifire', 'Antifire', 'None'] as const;
export const ANTIFIRE_CUT: Readonly<Record<string, number>> = { 'Super antifire': 20, Antifire: 10, None: 0 };
/**
 * The venomous and prayer-disabling breaths hit 5 softer than the plain one (R: under Protect from Magic and a super
 * antifire the fiery breath reaches 9 in 333 hits, the venomous 5 in 276 and the corrupting 5 in 201).
 */
export const BREATH_PENALTY = 5;

// ---- timings (R = the 45-kill recording unless noted) ----

/** She wakes on the fight's first tick; untouchable for 7 ticks (R wake seq t5085, hits count from t5092). */
export const RISE_IMMUNE = 7;
/** Her first attack 8 ticks after the wake seq (R t5085 -> t5093). */
export const FIRST_ATTACK = 8;
/** Six standard attacks, then a special, the two in turn (W; R t5093-5118 then ice at t5123, acid at t5169). */
export const STANDARDS_BEFORE_SPECIAL = 6;
/** Ticks a special's turn is re-checked while it runs. */
export const PHASE_RECHECK = 2;

/** Shot flight (R map_projanim_v2 ranged/magic/breath: start 30, 142 -> 124 high, slope 14, progress 128). */
export const SHOT = { start: 30, startHeight: 142, endHeight: 124, slope: 14, progress: 128 } as const;
/**
 * End cycle of a shot: 60 + 5 a tile (Chebyshev) from her middle tile (R: 2,020 of 2,020 player shots and breaths in
 * the seven Vorkath recordings; counting from her head misses the diagonals, where the head sits on a corner).
 */
export const shotEnd = (centreTiles: number): number => 60 + 5 * centreTiles;
/** Chebyshev distance of a tile from her middle tile. */
export const centreDistance = (boss: Tile, tile: Tile): number =>
  Math.max(Math.abs(tile.x - (boss.x + (BOSS_SIZE >> 1))), Math.abs(tile.y - (boss.y + (BOSS_SIZE >> 1))));
/** The hit lands on the last tick that starts before the flight ends: 2 ticks at 80 and 85, 3 at 90 (R: breaths at t5098 / 5108 / 5113 splat 2 ticks on). */
export const shotTicks = (end: number): number => Math.max(1, Math.floor(end / 30));

/** Flights at a tile: [start, end] cycles, heights, slope (R map_projanim_v2, all with progress 128). */
export const TILE_FLIGHT = {
  fireball: { start: 0, end: 120, startHeight: 340, endHeight: 38, slope: 46 },
  acid: { start: 32, end: 90, startHeight: 340, endHeight: 0, slope: 46 },
  rapid: { start: 0, end: 30, startHeight: 138, endHeight: 30, slope: 22 },
  spawn: { start: 32, end: 120, startHeight: 340, endHeight: 0, slope: 46 },
} as const;
export const TILE_PROGRESS = 128;

/** The fireball leaves a tick after she rears up and lands 4 ticks later (R: seq T, projectile T+1, splat T+5). */
export const FIREBALL_LEAVE = 1;
export const FIREBALL_LAND = 4;

export const ACID_POOLS_LAND = 3; // R t5169 -> loc adds t5172
export const ACID_FIRST_SHOT = 4; // R t5169 -> first rapid shot t5173
export const ACID_SHOTS = 25; // R t5173-5197
export const ACID_NEXT_ATTACK = 33; // R t5169 -> t5202 (her next attack 33 ticks after the acid seq)
/** Pools: 56 or 57 per phase (R 19 / 62 of 81). */
export const ACID_GRID = { x: 2262, y: 4055, cells: 7, cellSize: 3, edgeNear: 4, edgeFar: 14, edgeSpread: 3 } as const;

/** The ice breath freezes on landing (R "You have been frozen!" T+2), the spawn is thrown then and lands 4 ticks on. */
export const FREEZE_TICKS = 100; // W: until the spawn is gone; UNVERIFIED cap (a minute)
export const SPAWN_THROW_LAND = 4; // R t5125 -> add t5129 (94 of 94)
/** The spawn lands this many tiles (Chebyshev) from the player (R 94 of 94; W says ten). */
export const SPAWN_DISTANCE = 8;
/** The unfreeze comes 3 ticks after the killing hit, the spawn is removed 5 ticks after it (R 87 of 87: death seq +3, del +2 later). */
export const SPAWN_UNFREEZE = 3;
export const SPAWN_REMOVE = 5;
/**
 * She attacks again the tick after the unfreeze (R 150 of 187 spawn deaths; the rest 2-7 ticks) or after the
 * explosion seq (R 7 of 8). The spawn explodes on the tick it steps beside the player, with that step; its hit lands
 * and it is removed a tick later (R 8 of 8).
 */
export const AFTER_UNFREEZE = 1;
/** A spawn that never reaches the player explodes where it stands (UNVERIFIED). */
export const SPAWN_FUSE = 60;
/** Ticks from her death seq to removal (R, 45 kills: death seq 200 cycles). */
export const DEATH_TICKS = 6;

/**
 * Her standard attack mix (R, 2,957 non-melee standard attacks in the seven recordings: ranged 822, magic 723,
 * dragonfire 437, venom 343, prayer 254, fireball 378; not even, and no prayer or distance rule found in it).
 * Melee beside her: 145 of 926 turns with the player on a side tile (R).
 */
export const ATTACK_MIX: readonly (readonly [string, number])[] = [
  ['ranged', 822], ['magic', 723], ['dragonfire', 437], ['venom', 343], ['prayer', 254], ['fireball', 378],
];
export const MELEE_SHARE = 0.16;

export function bossSpawn(): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'Vorkath', combatLevel: 732, tile: BOSS_TILE, size: BOSS_SIZE, standSeq: SEQ.idle, walkSeq: SEQ.walk,
    orientation: 0, combat: BOSS_COMBAT, boss: true,
  };
}

export function spawnSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.spawn, name: 'Zombified Spawn', combatLevel: 64, tile, size: 1, standSeq: SEQ.spawnIdle, walkSeq: SEQ.spawnWalk,
    orientation: 0, combat: SPAWN_COMBAT, blocksNpcs: false,
  };
}

// ---- geometry ----

/** Edge to edge Chebyshev distance of a tile from her footprint (0 = under her, 1 = beside, diagonals too). */
export function edgeDistance(boss: Tile, tile: Tile): number {
  const dx = Math.max(boss.x - tile.x, 0, tile.x - (boss.x + BOSS_SIZE - 1));
  const dy = Math.max(boss.y - tile.y, 0, tile.y - (boss.y + BOSS_SIZE - 1));
  return Math.max(dx, dy);
}
export const underBoss = (boss: Tile, tile: Tile): boolean => edgeDistance(boss, tile) === 0;
export const sameTile = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
export const chebyshev = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/**
 * Her head: two tiles from her middle toward the target, rounded (R: 1,043 of 1,181 shots, breaths and bombs left
 * from this tile, read from the projectile source and target; the rest fit a player who moved). Shots, bombs and
 * pools all start there.
 */
export function headTile(boss: Tile, target: Tile): Tile {
  const cx = boss.x + (BOSS_SIZE >> 1);
  const cy = boss.y + (BOSS_SIZE >> 1);
  const len = Math.hypot(target.x - cx, target.y - cy) || 1;
  return t(cx + Math.round((2 * (target.x - cx)) / len), cy + Math.round((2 * (target.y - cy)) / len));
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 7949 DS2_VORKATH_DEATH). */
export const STAGE_SEQ = { despawn: 7949 } as const;
