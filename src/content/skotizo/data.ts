// Skotizo numbers (docs/bosses/skotizo.md). Sources: [REC tick] = replays/bosses/OSRS-Skotizo.bin (5 kills, rev 239,
// before the 2026-07-22 arena change), [CACHE] = cache 2746 dumps (npc defs, seqs, region 9048 map), [W page oldid] =
// the wiki as fetched 2026-12-10 (Skotizo 15404238, Skotizo/Strategies 15424517, Awakened_altar 15365332,
// Reanimated_demon_spawn 15199889, Dark_Ankou 15375068). UNVERIFIED = neither a recording nor the wiki gives it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Skotizo's lair, map square (35 << 8 | 88) [CACHE; REC template coords]. */
export const REGION = 9048;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/**
 * The walkable floor of the current (smaller) arena [CACHE region 9048 collision]: x 2257..2287, y 5650..5677. The
 * recording's room was two tiles wider on every side (the player stood on x 2255..2289, y 5648..5679) [REC].
 */
export const FLOOR = { x0: 2257, x1: 2287, y0: 5650, y1: 5677 } as const;

export const NPC = { skotizo: 7286, spawn: 7287, ankou: 7296 } as const;

/** Altar sides, the order the altar HUD lists them (script 1313 args: west, east, south, north) [REC t102, t105, t113, t121]. */
export type Side = 'west' | 'east' | 'south' | 'north';
export const SIDES: readonly Side[] = ['west', 'east', 'south', 'north'];

/** Awakened (open) and dormant (closed) altar npc forms per side [CACHE names, REC xforms]. */
export const ALTAR_NPC: { readonly [S in Side]: { readonly open: number; readonly closed: number } } = {
  north: { open: 7288, closed: 7289 },
  east: { open: 7290, closed: 7291 },
  south: { open: 7292, closed: 7293 },
  west: { open: 7294, closed: 7295 },
};

/** Altar locs drawn over the npc: 28923 awakened, 28924 dormant (shape 10) [REC loc_add_change]. */
export const ALTAR_LOC = { open: 28923, closed: 28924 } as const;

/**
 * Altar tiles and loc rotations. Recorded (old room): north (2270, 5680) rot 2, east (2290, 5664) rot 3, south
 * (2272, 5647) rot 0, west (2254, 5664) rot 1 [REC t35]. UNVERIFIED: the current room's walls moved in two tiles a side,
 * so each altar is moved two tiles in with them, onto the wall tile beside the floor.
 */
export const ALTAR_AT: { readonly [S in Side]: { readonly tile: Tile; readonly rotation: number } } = {
  north: { tile: t(2270, 5678), rotation: 2 },
  east: { tile: t(2288, 5664), rotation: 3 },
  south: { tile: t(2272, 5649), rotation: 0 },
  west: { tile: t(2256, 5664), rotation: 1 },
};

/** Skotizo's seqs [CACHE def stand / walk, REC]: 69 magic cast, 4680 melee, 4676 defend, 4624 death. */
export const SEQ = { stand: 4675, walk: 4674, magic: 69, melee: 4680, defend: 4676, death: 4624 } as const;
/** Reanimated demon spawn [CACHE def; REC 177 attacks with 64, 15 deaths with 67]; 65 block = cache name DEMON_BLOCK, UNVERIFIED. */
export const SPAWN_SEQ = { stand: 66, walk: 63, attack: 64, block: 65, death: 67 } as const;
/** Dark ankou: stand / walk from its def [CACHE]; UNVERIFIED attack 422, block 424, death 836 (human seqs, its skeleton). */
export const ANKOU_SEQ = { stand: 808, walk: 819, attack: 422, block: 424, death: 836 } as const;
/** Altar loc anims [REC]: 1472 awakening (4 ticks before the open form), 1475 put out; 1473 the open npc's stand. */
export const ALTAR_SEQ = { awaken: 1472, active: 1473, dormant: 1471, putOut: 1475 } as const;

/** Spotanims [REC]: 1242 the magic projectile, 1243 its impact on the player, 188 the smoke puff on a spawn's tile. */
export const SPOT = { magic: 1242, impact: 1243, puff: 188 } as const;

/**
 * Area sounds [REC]: 3006 his cast (his tile, range 10), 3007 the impact (player tile, delay = flight end, range 10),
 * 1930 the summon (his tile, range 5, one per spawn), 2412 an altar put out (delay 10, range 5), 403 a spawn dying
 * (range 10); 403 also as the player's own sound on his killing tick (5 of 5: t287, t472, t634, t900, t1240).
 */
export const SOUND = { cast: 3006, impact: 3007, summon: 1930, altarOut: 2412, spawnDeath: 403, death: 403 } as const;

export const SIZE = 5;

/** Levels [CACHE stats = W infobox]; bonuses [W Skotizo 15404238]: +160 melee attack, +31 strength, +0 magic attack. */
export const SKOTIZO_COMBAT: NpcCombat = {
  hitpoints: 450, attack: 240, strength: 250, defence: 200, ranged: 1, magic: 280,
  attackBonus: 160, attackBonuses: { melee: 160, ranged: 0, magic: 0 },
  // Melee +80 each, magic +80 (lowered from +130 on 2025-04-09), ranged +130.
  defenceBonus: { stab: 80, slash: 80, crush: 80, magic: 80, ranged: 130 },
  attackSpeed: 6,
};

/** Reanimated demon spawn [CACHE 80 / 71 / 70 / 85 = W]: no bonuses but -10 magic defence. */
export const SPAWN_COMBAT: NpcCombat = {
  hitpoints: 85, attack: 80, strength: 70, defence: 71, ranged: 1, magic: 1,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: -10, ranged: 0 }, attackSpeed: 4,
};

/** Dark Ankou [CACHE 100 / 100 / 70 / 60 = W]: no bonuses. */
export const ANKOU_COMBAT: NpcCombat = {
  hitpoints: 60, attack: 100, strength: 70, defence: 100, ranged: 1, magic: 1,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackSpeed: 4,
};

/** Awakened altar [CACHE 100 hp, levels 1 = W]; bonuses unknown on the wiki, UNVERIFIED 0. */
export const ALTAR_COMBAT: NpcCombat = {
  hitpoints: 100, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  attackBonus: 0, defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackSpeed: 4,
};

/**
 * Max hits [W]: Skotizo 38 (one number for both styles; UNVERIFIED that melee and magic share it - the recorded
 * player held Protect from Magic throughout; his two melee hits were 14 and 18, t226 / t805), spawn 8 slash, ankou 8
 * crush. Melee type: stab [W attack style].
 */
export const MAX_HIT = { skotizo: 38, spawn: 8, ankou: 8 } as const;

/**
 * Attack clock [REC]: his magic every 6 ticks while he stands (59 of 115 projectile gaps are 6; every longer gap
 * follows a walk or the player out of range); first attack 8 ticks after the player arrives (5 of 5 kills).
 * Spawns attack every 4 ticks (100 of 162 gaps; the rest are chases) and swing the tick after they appear (t138 -> t139).
 */
export const ATTACK_SPEED = { skotizo: 6, spawn: 4, ankou: 4 } as const;
export const FIRST_ATTACK = 8;

/**
 * Magic reach: he walks toward the player only at edge distance 13 or more (63 of 63 recorded walks) and casts up to
 * 12 [REC]. "Skotizo does not approach to use melee attacks" [W Strategies]. In melee reach he melees (the wiki: he
 * "tends to prefer using melee while in melee distance"; 2 of 2 recorded adjacent attacks were melee, t226 / t805).
 * UNVERIFIED: that he always melees there.
 */
export const MAGIC_RANGE = 12;

/**
 * The magic projectile [REC 121 casts]: launch cycle 30, heights 300 -> 124, slope 16, progress 226, end = 30 + 10 per
 * tile of Chebyshev distance from his south-west tile to the player (d 5 -> 80 ... d 16 -> 190). The hit, its
 * prayer read and the impact spotanim are on the tick the end falls in: cast + floor(end / 30) (80 -> 2, 110 -> 3,
 * 120 -> 4, 150 -> 5, 190 -> 6; 92 casts matched).
 */
export const FLIGHT = { start: 30, base: 30, perTile: 10, startHeight: 300, endHeight: 124, slope: 16, progress: 226 } as const;
export const flightEnd = (d: number): number => FLIGHT.base + FLIGHT.perTile * d;
export const landTicks = (end: number): number => Math.max(1, Math.floor(end / 30));

/**
 * Altars [W Awakened_altar 15365332, Mod Ash]: each altar gets its own period of 50..129 ticks at the start; every
 * period it awakens if it is dormant. Recorded: west every 66 ticks (66, 132, 198, 264), east 63, north 74, south 82
 * (kill 1, ticks from entry) and the first awakening 52..68 ticks in (5 of 5). The loc plays 1472 and the altar
 * turns awake 4 ticks later (23 of 25; t98 -> t102, t109 -> t113, t117 -> t121). Since 2026-07-22 a put-out altar cannot wake
 * for one minute (100 ticks) [W]; the recording predates it (south woke again 17 ticks after it was put out, t147 -> t164).
 */
export const ALTAR_PERIOD = { min: 50, max: 129 } as const;
export const AWAKEN_DELAY = 4;
export const ALTAR_COOLDOWN = 100;
/** Put out: 1475 and the sound the tick after the killing hit, the dormant form 3 ticks after it (26 of 26) [REC]. */
export const PUT_OUT_ANIM_DELAY = 1;
export const PUT_OUT_FORM_DELAY = 3;

/**
 * Damage cut per awake altar [W Strategies, Mod Ash]: 25% each with any weapon (100% at four), 15% each (60% at four)
 * with Arclight or Emberlight; either of those puts an altar out with any hit that lands (a 0 does not: t1092 0,
 * t1095 100) [REC]. UNVERIFIED: the rounding (floored here).
 */
export const ALTAR_CUT = { other: 0.25, arclight: 0.15 } as const;
export const ARCLIGHTS: readonly number[] = [19675, 29589];

/**
 * Summons ("Gar mulno ful taglo!"): three spawns, never more than three alive [W]. The chant timer runs from the
 * start, 25..52 ticks a roll (15 recorded gaps), and chants only while he is below half hp: every recorded chant (20 of
 * 20) was below half, the first ones 38, 19, 9, 5 and 4 ticks after his hp first fell under half [REC t100 -> t138,
 * t396 -> t415, t574 -> t583, t797 -> t802, t1029 -> t1033] - never on the crossing tick, never more than 52 after.
 * The wiki's two thirds does not fit (kill 1 chanted 53 ticks after it). A chant spawns only the missing ones. Spawns
 * appear 6..10 tiles west of his south-west tile and 10 south .. 7 north of it, each with a smoke puff (15 of 15)
 * [REC]. UNVERIFIED: the half-hp threshold exactly, and the uniform pick.
 */
export const SUMMON_BELOW = 0.5;
export const CHANT_GAP = { min: 25, max: 52 } as const;
export const SPAWN_BOX = { dxMin: -10, dxMax: -6, dyMin: -10, dyMax: 7 } as const;
export const MAX_SPAWNS = 3;
export const CHANT = 'Gar mulno ful taglo!';

/**
 * Dark ankou [W Dark_Ankou 15375068, Mod Ash]: while an altar is awake a random timer runs that summons one, never
 * more than one alive. None appeared in the 5 recorded kills. UNVERIFIED: the timer (200..500 ticks here), the tile
 * (a random floor tile) and that it goes straight for the player.
 */
export const ANKOU_TIMER = { min: 200, max: 500 } as const;

/**
 * Death [REC 5 of 5]: 4624 on the killing hit, removed 15 ticks later; on that tick the spawns play 67 with sound 403
 * and are removed 5 ticks after (4 of 5), and the awake altars go dormant (t302). Spawns and ankou killed by the
 * player: UNVERIFIED 5 / 2 ticks.
 */
export const DESPAWN = { skotizo: 15, spawn: 5, ankou: 2 } as const;

/**
 * Entry: the player and Skotizo start on one of the five recorded pairs (all inside the current floor) [REC t35,
 * t357, t535, t719, t970]; each kill's boss spawn faced south.
 */
export const STARTS: readonly { readonly player: Tile; readonly boss: Tile }[] = [
  { player: t(2279, 5668), boss: t(2272, 5654) },
  { player: t(2279, 5657), boss: t(2270, 5666) },
  { player: t(2279, 5652), boss: t(2279, 5665) },
  { player: t(2275, 5662), boss: t(2272, 5669) },
  { player: t(2258, 5661), boss: t(2264, 5664) },
];

/** Spawns walk through Skotizo but not through each other [W Strategies]: he does not block npcs. */
export function skotizoSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.skotizo, name: 'Skotizo', combatLevel: 321, tile, size: SIZE, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: 0, combat: SKOTIZO_COMBAT, boss: true, blocksNpcs: false,
  };
}

export function demonSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.spawn, name: 'Reanimated demon spawn', combatLevel: 87, tile, size: 1, standSeq: SPAWN_SEQ.stand,
    walkSeq: SPAWN_SEQ.walk, orientation: 0, combat: SPAWN_COMBAT,
  };
}

export function ankouSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.ankou, name: 'Dark Ankou', combatLevel: 95, tile, size: 1, standSeq: ANKOU_SEQ.stand,
    walkSeq: ANKOU_SEQ.walk, orientation: 0, combat: ANKOU_COMBAT,
  };
}

/** An altar npc in its wall tile: dormant = 'Altar' with no Attack op, awake = 'Awakened Altar' with 100 hp. */
export function altarSpawn(side: Side, awake: boolean): NpcSpawn {
  return {
    npcId: awake ? ALTAR_NPC[side].open : ALTAR_NPC[side].closed, name: awake ? 'Awakened Altar' : 'Altar', combatLevel: 0,
    tile: ALTAR_AT[side].tile, size: 1, standSeq: awake ? ALTAR_SEQ.active : ALTAR_SEQ.dormant, walkSeq: -1,
    orientation: 0, combat: ALTAR_COMBAT, attackable: awake, freezable: false,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 4681 DEMON_UPDATE_APPEAR, 4677 DEMON_UPDATE_DEATH). */
export const STAGE_SEQ = { spawn: 4681, despawn: 4677 } as const;
