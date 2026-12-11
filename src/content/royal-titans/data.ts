// Royal Titans numbers (docs/bosses/royal-titans.md). Sources: [REC t] = replays/community/bosses/OSRS-RoyalTitans-2283-rev228.bin
// (one solo kill, ticks 1269..1806); REC 3402 / 3398 = replays/community/slayer/OSRS-RtFireQueen-3402-rev235-GridMaster.bin
// and OSRS-RtIceKing-3398-rev235-GridMaster.bin (Grid Master, 19 and 22 kills: timings only, damage is boosted), [CACHE] = cache dumps (npc, loc and seq defs, collision of region 11669),
// [W] = the wiki as fetched 2026-12-11 (Royal Titans, Royal Titans/Strategies, Branda the Fire Queen, Eldric the Ice
// King). UNVERIFIED = neither the recording nor the wiki gives the number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The titans' strip under the Asgarnian Ice Dungeon, map square (45 << 8 | 149) [CACHE]. */
export const REGION = 11669;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** The walkable strip [CACHE collision]: x 2909..2913, y 9561..9573; every tile round it is blocked. */
export const STRIP = { x0: 2909, x1: 2913, y0: 9561, y1: 9573 } as const;
/** The player crawls in onto (2911, 9573) [REC 1269]. */
export const PLAYER_START = t(2911, 9573);

export const NPC = {
  branda: 12596, eldric: 14147, brandaDown: 14148, eldricDown: 14149, fireElemental: 14150, iceElemental: 14151,
  fireWall: 14152, iceWall: 14153,
} as const;

/** Both titans are 3x3 [CACHE]. */
export const TITAN_SIZE = 3;

/** Spawn SW tiles: Branda faces east, Eldric west; Eldric is added 2 ticks after her [REC 1269, 1271]. */
export const BRANDA_SPAWN = t(2906, 9566);
export const ELDRIC_SPAWN = t(2914, 9566);
export const ELDRIC_SPAWN_DELAY = 2;

/** Seqs [CACHE: npc defs, framemap 2400 Branda / 2395 Eldric; REC]. inactive = subdued body (stand), down = its fall. */
export const BRANDA_SEQ = {
  stand: 11970, walk: 11972, spawn: 11966, stomp: 11974, wall: 11976, summon: 11978, charge: 11981, blast: 11982,
  teleport: 11984, down: 11990, inactive: 11991,
} as const;
export const ELDRIC_SEQ = {
  stand: 11969, walk: 11971, spawn: 11963, stomp: 11973, wall: 11975, summon: 11977, charge: 11979, blast: 11980,
  teleport: 11983, down: 11985, inactive: 11986,
} as const;
/** Elemental seqs [CACHE defs; REC]. */
export const FIRE_ELEMENTAL_SEQ = { stand: 11945, walk: 11946, attack: 11947, spawn: 11956, death: 11957, explode: 11961 } as const;
export const ICE_ELEMENTAL_SEQ = { stand: 11948, walk: 11949, attack: 11950, spawn: 11954, death: 11951, explode: 11959 } as const;

/**
 * Spotanims [REC]: Branda alone carries a spotanim with her wall (3212), summon (3213), charge (3214), blast (3215),
 * teleport (3216) and arrival (3217) seqs. 3211 = the stomp on each tile; 3209 / 3210 = a fire / ice blast tile;
 * 3218 / 3221 = a fire / ice wall cast on a tile, 3219 / 3222 = the enrage strip, 3220 / 3223 = a wall going.
 * Elementals: spawn 3204 fire / 3202 ice, death 3205 / 3203, explode (map anim) 3207 / 3206.
 */
export const SPOT = {
  brandaWall: 3212, brandaSummon: 3213, brandaCharge: 3214, brandaBlast: 3215, brandaTeleport: 3216, brandaArrive: 3217,
  stomp: 3211, fireTile: 3209, iceTile: 3210,
  fireCast: 3218, fireStrip: 3219, fireGone: 3220, iceCast: 3221, iceStrip: 3222, iceGone: 3223,
  fireSpawn: 3204, iceSpawn: 3202, fireDeath: 3205, iceDeath: 3203, fireExplode: 3207, iceExplode: 3206,
} as const;

/**
 * Locs [REC]: 56001 fire / 56002 icicles (shape 10), 29733 left where a wall is put out early, 56003 the blast safe
 * tile (shape 22), 26209 the invisible blocker on an arrived titan's 3x3, 55993 / 55994 Branda's lava and 55997 /
 * 55998 Eldric's ice floors either side of it (1x3 [CACHE]).
 */
export const LOC = {
  fire: 56001, ice: 56002, putOut: 29733, safe: 56003, blocker: 26209,
  brandaFloorWest: 55993, brandaFloorEast: 55994, eldricFloorWest: 55998, eldricFloorEast: 55997,
} as const;

/**
 * Area sounds [REC 1277, 1279, 1283, 1334]: per wall tile on the cast, two sounds (delay in client cycles), and one when
 * it goes.
 */
export const SOUND = { fireCast: 10147, fireCast2: 10148, fireGone: 10146, iceCast: 10116, iceCast2: 10118, iceGone: 10119 } as const;
export const SOUND_DELAY = { fireCast: 5, fireCast2: 120, fireGone: 0, iceCast: 5, iceCast2: 122, iceGone: 4 } as const;

/** Titan stats [CACHE npc def; W infobox]: crush 7-tick stomp, weak to the opposite element. */
export const TITAN_COMBAT: NpcCombat = {
  hitpoints: 600, attack: 300, strength: 250, defence: 100, ranged: 150, magic: 100,
  defenceBonus: { stab: 12, slash: 12, crush: 0, magic: 700, ranged: 700 },
  attackBonus: 150, attackSpeed: 7,
};
/** Elemental stats [CACHE npc defs]: fire att 35 def 20 str 35, ice 30 / 30 / 30, both 40 hp. Bonuses UNVERIFIED (0). */
export const FIRE_ELEMENTAL_COMBAT: NpcCombat = {
  hitpoints: 40, attack: 35, strength: 35, defence: 20, ranged: 20, magic: 20,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
};
export const ICE_ELEMENTAL_COMBAT: NpcCombat = {
  hitpoints: 40, attack: 30, strength: 30, defence: 30, ranged: 30, magic: 30,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
};
/** A wall tile's Douse / Melt npc [CACHE]: size 1, no model; spells clear it, nothing damages it. */
const WALL_COMBAT: NpcCombat = {
  hitpoints: 1000, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
};

// ---- timings ----

/** A titan acts every 7 ticks when it does not walk [REC: 11973 / 11974 gaps of 7, 23 of 23 in a row]. */
export const ATTACK_SPEED = 7;
/** First walk (the retreat to the back column) 5 ticks after the add [REC 1269 -> 1274, 1271 -> 1276]. */
export const FIRST_RETREAT = 5;
/** Any walk starts 9 ticks after the action before it [REC 1277 -> 1286, 1279 -> 1288, 1291 -> 1300]. */
export const WALK_DELAY = 9;
/** The action comes 2 ticks after the last step [REC: last step 1275 -> 1277, 1289 -> 1291, 1301 -> 1303]. */
export const ACT_AFTER_STEP = 2;
/** The approach shout comes the tick before the approach walk [REC 1299 -> 1300]. */
export const SHOUT_BEFORE_WALK = 1;
/** Back columns (SW x) and front columns; SW rows 9561..9571 [REC titan tiles]. */
export const COLUMN = { brandaBack: 2904, brandaFront: 2906, eldricBack: 2916, eldricFront: 2914 } as const;
export const ROW_MIN = 9561;
export const ROW_MAX = 9571;
/** Back phase: 2 actions (the second after a walk to another row) [REC]. */
export const BACK_ACTIONS = 2;
/** Front phase stomps: 4 or 5 [REC: Branda 1453..1481 five, Eldric 1465..1486 four; the others were cut short]. */
export const STOMPS = [4, 5] as const;

/** Stomp: the 5 columns in front x the titan's 3 rows; map anim delay +2 cycles per tile out; splat +1 tick [REC 1303 -> 1304]. */
export const STOMP_DEPTH = 5;
export const STOMP_DELAY_PER_TILE = 2;
export const STOMP_HIT_DELAY = 1;
/** Stomp max hit [W infobox 26 (melee); REC unprayed 12, 20, 16, 5]. Protect from Melee blocks it while the other titan fights. */
export const STOMP_MAX_HIT = 26;
/** Once the other titan is subdued, Protect from Melee no longer blocks it [W]: recorded 2, 5, 12, 9 through it [REC 1686..1794]. */
export const STOMP_PIERCE_MAX = 12;

/** Wall: cast on one row x 2909..2913 (rows 9562..9572), forms 4 ticks later, goes 39 ticks after forming [REC 1277 -> 1281, 1295 -> 1334]. */
export const WALL_ROW_MIN = 9562;
export const WALL_ROW_MAX = 9572;
export const WALL_FORM = 4;
export const WALL_LIFE = 39;
/** UNVERIFIED: 1 cast in 6 lands on the target's row, else any row. */
export const WALL_AIMED_ONE_IN = 6;
/** Standing on a forming wall tile [W infobox "12 (Wall)"; REC 1356: 7]; the tile stays open. Min UNVERIFIED. */
export const WALL_STAND_MIN = 6;
export const WALL_STAND_MAX = 12;
/** A clearing spell takes the hit tile and its row neighbours when it lands: cast + 2 + (1 + distance) / 3 [REC 1345 d3 -> 1348]. */
export const wallClearDelay = (distance: number): number => 2 + Math.floor((1 + distance) / 3);

/** Spells that put out fire / melt ice [W Royal Titans/Strategies: Water Blast and up or any ice spell / Fire Blast and up]. */
export const DOUSES: ReadonlySet<number> = new Set([3297, 3315, 21877, 4633, 4639, 4645, 4651]);
export const MELTS: ReadonlySet<number> = new Set([3307, 3321, 21879]);
/** Every fire / water spell (the elementals' weakness, any tier) [W]. */
export const FIRE_SPELLS: ReadonlySet<number> = new Set([3279, 3291, 3307, 3321, 21879]);
export const WATER_SPELLS: ReadonlySet<number> = new Set([3275, 3285, 3297, 3315, 21877, 4633, 4639, 4645, 4651]);
/**
 * Standard fire and water spells on an elemental also hit every elemental in the 3x3 round it [W Royal Titans/Strategies;
 * REC 1503: one Fire Wave cast, three 40s on the fire trio's tile].
 */
export const ELEMENTAL_AREA_SPELLS: ReadonlySet<number> = new Set([3275, 3285, 3297, 3315, 21877, 3279, 3291, 3307, 3321, 21879]);
/** With +70 magic attack (+39 in full void mage) those spells always hit an elemental for their max [W; REC 1415, 1430, 1505, 1509: 40 x 12]. */
export const ELEMENTAL_SURE_MAGIC = 70;
export const ELEMENTAL_SURE_MAGIC_VOID = 39;
/** Void mage set [CACHE item names]: helm, top / elite top, robe / elite robe, gloves. */
export const VOID_MAGE = { head: [11663], body: [8839, 13072], legs: [8840, 13073], hands: [8842] } as const;
/** Each elemental the player kills takes 1 tick off their attack delay [W; REC 1503 cast, 3 kills on 1505, next Wave 1506]. */
export const ELEMENTAL_KILL_SPEEDUP = 1;
/**
 * Ranged accuracy x6 on a titan out of melee distance (until it turns to walk back in) and through an Elemental Blast
 * [W Royal Titans/Strategies, a game news post quoted there]. The blast window here is charge T to the safe tile going
 * (T+13); the wiki's "a few ticks after" end is UNVERIFIED.
 */
export const RANGED_ACCURACY = 6;
/**
 * Refusals on a wall npc [REC 1441, 1460: Water Wave on icicles -> the wrong-element line]; the "strong enough" lines
 * come on a Douse / Melt with no clearing spell, "You can't attack this npc." on a non-elemental spell (Grid Master
 * recordings replays/community/slayer/OSRS-RtFireQueen-3402-rev235-GridMaster.bin). The fire wrong-element line is the
 * icicle one mirrored (UNVERIFIED).
 */
export const WALL_LINE = {
  fireWeak: "You'll need to use a water or ice spell that is strong enough to put out the fire.",
  iceWeak: "You'll need to use a fire spell that is strong enough to melt the ice.",
  fireWrong: "You'll need to use a water or ice spell to put out the fire.",
  iceWrong: "You'll need to use a fire spell to melt the ice.",
  notElemental: "You can't attack this npc.",
} as const;

/** Elementals: 3 in a north-south line on one box column, 2 ticks after the summon seq [REC 1404 -> 1406, 1414 -> 1416, 1584 -> 1586]. */
export const ELEMENTALS = 3;
export const SUMMON_SPAWN = 2;
/** Before the enrage: ice from SW row 9561..9563, fire from 9569..9571 [REC 1406, 1416, 1495, 1500]. */
export const SUMMON_ROW = { ice: 9561, fire: 9569 } as const;
/** Elemental melee max [W], every 4 ticks [REC: gaps of 4]; first swing no sooner than spawn + 1 [REC]. */
export const ELEMENTAL_MAX_HIT = 4;
export const ELEMENTAL_SPEED = 4;
/** Self-destruct 16..40 ticks after spawning [REC 12 explosions: 16..40]; hits 3..10 in its 3x3 a tick later [REC 1603: 10, 1617: 6, 1742: 10]. */
export const EXPLODE_MIN = 16;
export const EXPLODE_MAX = 40;
export const EXPLODE_MIN_HIT = 3;
export const EXPLODE_MAX_HIT = 10;
/** Gone after the explode seq: fire +2, ice +1 [REC 1602 -> 1604, 1667 -> 1668]; after the death seq +3 [REC 1416 -> 1419]. */
export const EXPLODE_GONE = { fire: 2, ice: 1 } as const;
export const DEATH_GONE = 3;
/**
 * Pre-enrage summons: each 100 hp either titan loses, both owe one summon (owing is yes / no), taken at the next action
 * that is not a stomp, at least SUMMON_MIN_GAP ticks after the titan's own last summon [REC 2283: Branda crossing 500
 * at 1402 -> Eldric 1404, Branda 1414; 400 at 1474 and 300 at 1490 -> 1493, 1498, nothing more before the enrage at
 * 1553; REC 3402 t1484: Eldric crossing 500..300 by 1506 -> 1506, 1508; Branda crossing 500 at 1545 -> Branda 1558 (52
 * after her last), Eldric's 1549 wall 41 after his]. The gap fits 42..52 across both; 45 is the pick (UNVERIFIED value).
 */
export const SUMMON_DAMAGE_STEP = 100;
export const SUMMON_MIN_GAP = 45;
/** Enraged: a round is a summon when none of its own elementals live and its last summon was 50+ ticks ago. UNVERIFIED rule; fits 1584, 1649, 1714, not 1757 (43). */
export const ENRAGED_SUMMON_GAP = 50;

/** Enrage at 35% (210) of either titan [W; REC Branda 219 -> 194 at 1553, teleport 1555]. */
export const ENRAGE_PERCENT = 35;
/** Teleport: seq on T, arrival +3 [REC 1555 -> 1558, 1559 -> 1562]; each on its own next turn, UNVERIFIED at most 7 after the enrage. */
export const TELEPORT_ARRIVE = 3;
export const TELEPORT_MAX_WAIT = 7;
export const BRANDA_ENRAGED = t(2910, 9571);
export const ELDRIC_ENRAGED = t(2910, 9561);
/** A player on an arrival 3x3 lands here [UNVERIFIED tile] and takes 15..30 [W "roughly 15-30"]. */
export const PUSHED_TO = t(2911, 9567);
export const PUSH_MIN_HIT = 15;
export const PUSH_MAX_HIT = 30;

/** Elemental Blast box: x 2909..2913, y 9564..9570 (5 x 7) [REC map anims]. */
export const BOX = { x0: 2909, y0: 9564, w: 5, h: 7 } as const;
export const BOX_CENTRE = t(2911, 9567);
/** First blast 8 ticks after the last arrival [REC 1562 -> 1570]. */
export const FIRST_BLAST = 8;
/** T charge seq + safe loc, T+1 shout, T+6 release seq, T+7/9/11 waves, T+13 safe loc gone, T+14 next round [REC 1570..1584]. */
export const BLAST = { shout: 1, release: 6, waves: [7, 9, 11], safeGone: 13, recover: 14 } as const;
/** The round 8 ticks before a blast is the last [REC 1598 -> 1606]: blast to blast = 14 + 7 (rounds - 1) + 8 [REC gaps 29, 36]. */
export const PRE_BLAST = 8;
/**
 * Rounds between blasts 1 / 2 / 3, weighted 1:2:1: blast-to-blast gaps of 22 / 29 / 36 came 5 / 11 / 6 times [REC 2283
 * 1570..1801; REC 3402 t510, t938, t1069, t1484, t2452 and 3398 t662 (replays/community/slayer/OSRS-RtIceKing-3398-rev235-GridMaster.bin)].
 */
export const roundsFor = (roll: number): number => (roll === 0 ? 1 : roll === 3 ? 3 : 2);
export const blastGap = (rounds: number): number => BLAST.recover + (rounds - 1) * ATTACK_SPEED + PRE_BLAST;
/** Blast hit 0..30 on a box tile but the safe one [W "up to 30"], unblockable. */
export const BLAST_MAX_HIT = 30;

/** Say lines [REC]; the full pools come from more kills (UNVERIFIED beyond the recorded ones). */
const APPROACH = ['Here I come!', "I'll crush you now!", "I'm coming for you!", 'No more running, face me now!', 'Ready to face my power!', 'Time to feel my strength!', "You can't escape me!"];
export const SAY = {
  brandaApproach: [...APPROACH, 'Time to feel the strength of fire!'],
  eldricApproach: [...APPROACH, 'Time to feel the strength of ice!'],
  enrage: ['Time to finish this!', 'Your time is up!', 'This is no game anymore!', 'No more holding back!', 'The real battle begins now!', "Let's end this fight!", 'Time to meet your end!', "You'll regret provoking me!"],
  brandaBlast: ["Let's see how you handle this!", 'Time to taste my wrath!', 'Face the force of my fury!', 'Time to face your doom!', 'Can you withstand this power?', 'Behold the power of fire!', 'Time to feel my flames!', 'Feel the heat of my wrath!', 'Prepare to be scorched!'],
  eldricBlast: ["Let's see how you handle this!", 'Time to taste my wrath!', 'Face the force of my fury!', 'Time to face your doom!', 'Can you withstand this power?', 'Behold the power of ice!', 'Time to see the power of ice!', 'Feel the wrath of the ice!', 'Tremble before the strength of ice!'],
} as const;

export function titanSpawn(fire: boolean): NpcSpawn {
  const s = fire ? BRANDA_SEQ : ELDRIC_SEQ;
  return {
    npcId: fire ? NPC.branda : NPC.eldric, name: fire ? 'Branda the Fire Queen' : 'Eldric the Ice King', combatLevel: 350,
    tile: fire ? BRANDA_SPAWN : ELDRIC_SPAWN, size: TITAN_SIZE, standSeq: s.stand, walkSeq: s.walk,
    orientation: fire ? 1536 : 512, combat: TITAN_COMBAT, boss: true,
  };
}

export function elementalSpawn(fire: boolean, tile: Tile): NpcSpawn {
  const s = fire ? FIRE_ELEMENTAL_SEQ : ICE_ELEMENTAL_SEQ;
  return {
    npcId: fire ? NPC.fireElemental : NPC.iceElemental, name: fire ? 'Fire elemental' : 'Ice elemental', combatLevel: 37,
    tile, size: 1, standSeq: s.stand, walkSeq: s.walk, orientation: 0, combat: fire ? FIRE_ELEMENTAL_COMBAT : ICE_ELEMENTAL_COMBAT,
    // They stack on one tile [REC: up to 5 elementals on a tile].
    blocksNpcs: false,
  };
}

export function wallSpawn(fire: boolean, tile: Tile): NpcSpawn {
  return {
    npcId: fire ? NPC.fireWall : NPC.iceWall, name: fire ? 'Fire' : 'Icicles', combatLevel: 0, tile, size: 1,
    standSeq: -1, walkSeq: -1, orientation: 0, combat: WALL_COMBAT, blocksNpcs: false, freezable: false,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 11966 FIRE_GIANT_BRANDA_QUEEN_SPAWN01, 11992 FIRE_GIANT_BRANDA_QUEEN_DEATH01). */
export const STAGE_SEQ = { spawn: 11966, despawn: 11992 } as const;
