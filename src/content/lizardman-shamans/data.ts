// Lizardman shamans, the Chambers of Xeric shaman room (docs/bosses/lizardman-shamans.md). Sources: [CM] =
// replays/bosses/cox/OSRS-COX-CM.bin, [CM2] = replays/bosses/cox/OSRS-COX-CM2.bin (Challenge Mode raids, the only
// recordings with this room; ticks are transcript ticks), [CACHE] = cache dumps (npc defs, seq lengths, region 13138),
// [W page oldid] = the wiki as fetched 2026-12-10 (Lizardman shaman (Chambers of Xeric) 15408842, Chambers of
// Xeric/Strategies 15410559; Lizardman_shaman 15408837 and Lizardman_shaman/Strategies 15429001 are the surface shamans, whose
// attacks the raid ones share [W 15408842]). The Solo recording has no shaman room. [S] = the surface (Lizardman
// Temple, 2x2 form 8565) shamans in replays/community/minigames/OSRS-FightCaves-3276-rev234-GridMaster.bin (ticks
// 6250..6830), for the shared attacks the raid recordings do not show. UNVERIFIED = neither a recording nor the wiki
// gives the number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Template map square of the room ((3264 >> 6) << 8 | (5248 >> 6)) [CACHE]; its plane 0 holds this layout. */
export const REGION = 13138;
export const PLANE = 0;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/**
 * The room's floor on plane 0 [CACHE collision]: x 3302..3323, y 5253..5274, a wall block at x 3307..3313, y 5254..5256
 * north of the south entrance corridor (x 3310..3313 at y 5252, x 3310..3311 below) and the exit passage north (x 3310..
 * 3315 at y 5273..5275, x 3311..3312 above). One of the room's layouts [W Strategies "several layouts"]: which one the
 * recordings ran is UNVERIFIED (doc 2).
 */
export const ROOM = { x0: 3302, x1: 3323, y0: 5253, y1: 5274 } as const;

/** Npc ids [CM, CACHE]: the two shaman forms (a / b; same model and stats), their spawn and the exit blocker. */
export const NPC = { shamanA: 7573, shamanB: 7574, spawn: 6768, blocker: 7575 } as const;
export const SIZE = { shaman: 3, spawn: 1 } as const;

/**
 * Shaman seqs [CACHE names, CM]: stand / walk (npc def), both spits 7193, defend 7194, death 7196, jump 7152, landing
 * 6946, summon 7157. Melee is the tail swipe 7158 with area sound 2548 (range 6), hitting on its attack tick: not in
 * the raid recordings (the players kept range), 4 of 4 on the surface shamans [S t6747, t6755, t6781, t6810].
 */
export const SEQ = { stand: 7191, walk: 7195, melee: 7158, spit: 7193, defend: 7194, death: 7196, jump: 7152, land: 6946, summon: 7157 } as const;
/** Spawn seqs [CM]: 7160 as it rises, 7159 (hands to head) before it explodes; stand / walk the def's 7191 / 7195. */
export const SPAWN_SEQ = { rise: 7160, windup: 7159 } as const;

/** Spotanims [CM]: 1291 the spit, 1293 the acid blob, 1294 its splash, 1295 a spawn's explosion. */
export const SPOT = { spit: 1291, acid: 1293, splash: 1294, explode: 1295 } as const;

/**
 * Area sounds [CM, CM2]: 385 on every spit (range 10), 1070 the acid splash, 2467 the jump, 1695 the landing, 3033 the
 * spawns appearing, 1021 an explosion (all range 8), 665 a spawn's wind-up (delay 20, range 5).
 */
export const SOUND = { spit: 385, splash: 1070, jump: 2467, land: 1695, summon: 3033, explode: 1021, windup: 665, melee: 2548 } as const;
export const SOUND_RANGE = { spit: 10, other: 8, windup: 5, melee: 6 } as const;
export const WINDUP_SOUND_DELAY = 20;

const BONUS = {
  // [W 15408842] Aggressive: +58 attack, +52 strength, +0 magic, +0 magic damage, +56 ranged, +49 ranged strength.
  attackBonus: 58, attackBonuses: { melee: 58, ranged: 56, magic: 0 },
  // Defence: stab +102, slash +160, crush +150, magic +160; ranged light -10, standard +0, heavy +0.
  defenceBonus: { stab: 102, slash: 160, crush: 150, magic: 160, ranged: 0 },
  rangedDefence: { light: -10, standard: 0, heavy: 0 },
  attackSpeed: 4,
} as const;

export type Mode = 'Normal' | 'Challenge Mode';
export const MODES: readonly Mode[] = ['Normal', 'Challenge Mode'];

/**
 * Levels [W 15408842], shown for a maxed solo player (they scale with the team's highest combat level): Normal 190 hp,
 * 130 attack / strength / magic / ranged, 210 defence; Challenge Mode 285 hp, 195, 315.
 */
export const COMBAT: { readonly [M in Mode]: NpcCombat } = {
  Normal: { hitpoints: 190, attack: 130, strength: 130, defence: 210, ranged: 130, magic: 130, ...BONUS },
  'Challenge Mode': { hitpoints: 285, attack: 195, strength: 195, defence: 315, ranged: 195, magic: 195, ...BONUS },
};

/**
 * Max hits. The wiki gives "65 (unconfirmed)", so these are the standard npc formula on the levels above,
 * floor(0.5 + (level + 9) * (bonus + 64) / 640): ranged 25 / 36, melee 25 / 37 (UNVERIFIED). Recorded: a ranged spit of
 * 15 [CM t1990 -> t1993], the only damaging one. Acid: up to 39 [W 15408842 "dealing up to 39"], at least 25 [W
 * Lizardman_shaman "25-30" on the surface] (UNVERIFIED range; recorded 30 [CM t2075]). Jump 20-25, explosion 5-10
 * [W Lizardman_shaman, the surface shamans] (UNVERIFIED in the raid).
 */
export const MAX_HIT: { readonly [M in Mode]: { readonly ranged: number; readonly melee: number } } = {
  Normal: { ranged: 25, melee: 25 },
  'Challenge Mode': { ranged: 36, melee: 37 },
};
export const ACID_DAMAGE = { min: 25, max: 39 } as const;
export const JUMP_DAMAGE = { min: 20, max: 25 } as const;
export const EXPLOSION_DAMAGE = { min: 5, max: 10 } as const;

/** Attack clock: every spit, summon and jump starts 4 ticks after the last [CM 27 attack starts, CM2]. */
export const ATTACK_SPEED = 4;
/** Attack range, edge distance with line of sight [W Lizardman_shaman/Strategies 15429001, the surface shamans]. */
export const ATTACK_RANGE = 8;
/** First attack once the player is in range: UNVERIFIED (the recordings join the room mid-fight). */
export const FIRST_ATTACK = 2;

/**
 * The spit [CM t2019, t2023, t2059; CM2 t1782]: launch cycle 61, heights 420 -> 146, slope 5, progress 128, end =
 * 66 + 5 per tile of distance from the shaman's footprint edge (CM 86 at 4, 91 at 5, 106 at 8; the surface shamans
 * [S] 71 at 1 up to 91 at 5, the bulk of 151 spits). It lands on attack + floor(end / 30) and the
 * protection prayer is read on the attack tick: Protect from Missiles switched on a tick after the spit did not stop
 * its 15 [CM t1990 -> t1991 prayer -> t1993 hit]; prayed spits are blocked (CM t2059 -> t2061, [S] 5 of 5).
 */
export const SPIT = { start: 61, base: 66, perTile: 5, startHeight: 420, endHeight: 146, slope: 5, progress: 128 } as const;
/**
 * The acid blob [CM t1994, t2006, t2035, t2043, t2072]: launch 61, heights 420 -> 5, slope 30, progress 128, end =
 * 60 + 30 per two tiles of edge distance, 60 + 30 * floor(d / 2): every recorded end is a multiple of 30 (CM 90, 150,
 * 180; [S] 43 casts 60 / 90 / 120 / 150 at d 1 / 2-3 / 4-5 / 6). The splash (1294) and its damage on attack +
 * floor(end / 30) (7 of 7). Shown as a poison splat (hitsplat 65, 30 at CM t2075); prayer does not stop it
 * [W Lizardman_shaman]. Area 3x3 round the target tile: UNVERIFIED ([S] one hit and one miss at 2 tiles).
 */
export const ACID = { start: 61, base: 60, perTwoTiles: 30, startHeight: 420, endHeight: 5, slope: 30, progress: 128, radius: 1 } as const;
/** End cycle of a spit `d` tiles from the shaman's footprint edge. */
export const spitEnd = (d: number): number => SPIT.base + SPIT.perTile * d;
/** End cycle of an acid blob `d` tiles from the shaman's footprint edge. */
export const acidEnd = (d: number): number => ACID.base + ACID.perTwoTiles * Math.floor(d / 2);
/** Ticks from the attack to the landing of a flight ending on cycle `end`. */
export const landTicks = (end: number): number => Math.max(1, Math.floor(end / 30));

/**
 * The jump [CM t1980, t2051, t2063; CM2 t1790, t1824]: seq 7152, then on +6 (5 of 5) a teleport onto the target with
 * the landing seq 6946. The landing footprint is the 3x3 centred on the player's tile at the jump, and the jump is not
 * used when that 3x3 is blocked [W Lizardman_shaman]; damage to a player inside it on landing. Next attack: +2 to +4
 * after the landing (CM t1990, t2059, t2072), the earliest used. It cannot be attacked in the air [W Lizardman_shaman].
 * Its model hidden while in the air: UNVERIFIED.
 */
export const JUMP = { land: 6, nextAttack: 2 } as const;

/**
 * Spawns [CM t1976, t2027; CM2 t1786, t1869]: 3 appear on summon + 2 (4 of 4) on tiles round the player, rise (7160),
 * walk at the player from +3 (16 of 18 spawns; the others +4, +5), start the wind-up (7159) on +5 / +7 / +9 and
 * explode on +8 / +10 / +12 (12 of 12), where they stand. They outlive their shaman: the last shaman's spawns still
 * explode after it is gone (CM t2082 death -> t2086, t2088; CM2 t1871 -> t1879, t1881 hit 10, t1883). Explosion
 * area 5x5 (2 tiles) [W Lizardman_shaman]; damage typeless, 5-10 with no fall-off by distance ([S] 6 at 0, 6 and 5
 * at 1, 9 at 2). One summon at most every 20 ticks per shaman: the shortest recorded gap (CM t2027 -> t2047; 29 the
 * other) - UNVERIFIED as a rule.
 */
export const SUMMON = { count: 3, appear: 2, walkFrom: 3, windup: [5, 7, 9], explode: [8, 10, 12], radius: 2, cooldown: 20 } as const;

/**
 * Exit blockers (npc 7575) once the last shaman dies: they show on death + 4 with seq 7159 and sound 665 (range 7) and
 * explode 3 ticks later, mapanim 1295 and sound 1021 (range 5) (CM t2082 -> t2086 -> t2089; CM2 t1871 -> t1877 ->
 * t1880, so +4 to +6). Their two tiles in the exit passage are UNVERIFIED (the raid's rotated chunks); no damage
 * is recorded, so they deal none here.
 */
export const BLOCKER = { show: 4, explode: 3, primeRange: 7, explodeRange: 5 } as const;
export const BLOCKER_TILES: readonly Tile[] = [t(3311, 5275), t(3312, 5275)];

/**
 * Poison [CM]: varp 102 set to 59 (12 damage = ceil(59 / 5)) on the tick of a spit that hit, before it landed
 * (t1990), and the first poison splat 31 ticks later (t2021, 12), then every 30 ticks [W Poison 15421204],
 * one point off the counter each time. A cure set the counter to -20 and it climbed by one every 30 ticks: 600 ticks
 * of immunity (t2022), the 6 minutes of a Sanfew serum [W Sanfew_serum 15404651]. Which attacks poison: a spit or melee
 * swipe on its attack tick, by chance and whether it hits or is prayed - 5 of 11 recorded (CM t1990 a spit of 15; [S]
 * prayed 0-splat spits t6721, t6802, t6818 and the swipe t6755 did, 3 missed spits, 2 prayed spits and the swipe t6781
 * did not; the rate 1 in 2 is UNVERIFIED); the acid that hits [W 15408842 "Poisonous (12)", W Lizardman_shaman]. Cure:
 * a Sanfew serum (the only cure in the item tables).
 */
export const POISON = { counter: 59, first: 31, interval: 30, immunity: 600, attackOneIn: 2 } as const;
export const SANFEW = [10925, 10927, 10929, 10931] as const;

/** Death: seq 7196, removed 3 ticks later [CM t2010 -> t2013]. */
export const DESPAWN = 3;

/** Shamans by party size [W Chambers of Xeric/Strategies 15410559]: 1-4 two, 5-9 three, 10-14 four, 15+ five. */
export const PARTY = ['Solo (2 shamans)', '5-9 (3 shamans)', '10-14 (4 shamans)', '15+ (5 shamans)'] as const;
export type Party = (typeof PARTY)[number];
export const SHAMAN_COUNT: { readonly [P in Party]: number } = { 'Solo (2 shamans)': 2, '5-9 (3 shamans)': 3, '10-14 (4 shamans)': 4, '15+ (5 shamans)': 5 };

/**
 * Shaman SW tiles: the first two where CM2 first saw them (t1782 7574 (3310, 5270), t1800 7573 (3304, 5265)); the
 * others for bigger parties are UNVERIFIED, spread over the floor. All face south.
 */
export const SHAMAN_TILES: readonly Tile[] = [t(3304, 5265), t(3310, 5270), t(3318, 5264), t(3304, 5258), t(3316, 5258)];
/** The player enters from the south corridor [CACHE floor]: UNVERIFIED tile. */
export const START = t(3311, 5253);

export function shamanSpawn(i: number, tile: Tile, combat: NpcCombat): NpcSpawn {
  return {
    npcId: i % 2 === 0 ? NPC.shamanA : NPC.shamanB, name: 'Lizardman shaman', combatLevel: 0, tile, size: SIZE.shaman,
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 0, combat, boss: true,
  };
}

const SPAWN_COMBAT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1, attackBonus: 0,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackSpeed: 4,
};

/** An exit blocker: not attackable; its stand seq is the spawn's (UNVERIFIED). */
export function blockerSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.blocker, name: 'Spawn', combatLevel: 0, tile, size: SIZE.spawn, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: 0, combat: SPAWN_COMBAT, attackable: false,
  };
}

/** A spawn: no Attack op [CACHE], walks through npcs (UNVERIFIED). */
export function spawnSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.spawn, name: 'Spawn', combatLevel: 0, tile, size: SIZE.spawn, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: 0, combat: SPAWN_COMBAT, attackable: false, blocksNpcs: false,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 7196 SHAY_LIZARD_WARRIOR_DEATH). */
export const STAGE_SEQ = { despawn: 7196 } as const;
