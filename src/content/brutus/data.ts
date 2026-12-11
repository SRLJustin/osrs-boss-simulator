// Brutus, the bull of the Lumbridge cow field (docs/bosses/brutus.md). Every id, tile, stat and timing with its
// source: C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq defs, regions 12850 / 12851 collision), W = the OSRS wiki
// ("Brutus" oldid 15406730, "Brutus/Strategies" oldid 15403476), R = replays/bosses/OSRS-Brutus.bin (10 kills, rev 239,
// 99 Hitpoints), RS = replays/bosses/OSRS-BrutusSafespot.bin (3 kills, rev 241, fought round the troughs, 99 Hitpoints).
// Ticks are the transcripts' tick numbers. UNVERIFIED = no source settles it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/**
 * The instance is a copy of the cow field: the transcripts' coordinates are the field's own (R t12 rebuild, every
 * npc and tile line after it). 12850 / 12851 hold the pen, 13106 / 13107 the east fence at x 3265 (C collision).
 */
export const REGIONS = [12850, 12851, 13106, 13107] as const;

export const NPC = {
  /** The fight form (C 15626 "Brutus", level 30, size 3, op Attack; W Monster ID; R every kill). */
  brutus: 15626,
  /** The form he takes for the few ticks after *huff* (C 15627 "Brutus"; RS t274 -> t277, t386 -> t389, t562 -> t565). */
  routefind: 15627,
} as const;
export const SIZE = 3;

/** Seqs (C ids, one skeleton: framemap 1338; R / RS show each in play). */
export const SEQ = {
  stand: 13781, walk: 13782,
  /** On the tick he appears (R t195, t267, t339, t416: 30 cycles). */
  spawn: 13790,
  attack: 13783,
  /** *growls*: the charge wind-up (R t283, RS t245, t303, t504, t533, t644). */
  charge: 13778,
  /** *snorts*: one stomp (R t211, t219, t227, ...). */
  stomp: 13785,
  /** *huff* when safespotted (RS t274, t386, t562). */
  huff: 13780,
  death: 13784,
} as const;

export const SPOT = {
  /** On each stomped tile as it lands (R t215 map_anim 3588 on three tiles). */
  stompTile: 3588,
  /** On him as a stomp lands (R t215 spotanim 3589). */
  stompBody: 3589,
} as const;

/** Server synths on the tick of each event (R synth_sound): appear (t195), charge (t283), stomp (t211). */
export const SOUND = { spawn: 11212, charge: 11210, stomp: 11213 } as const;

/** Overhead text (R / RS say lines). */
export const SAY = { moo: 'Moo', charge: '*growls*', stomp: '*snorts*', huff: '*huff*', death: 'm-moo...' } as const;
/** "Moo" this many ticks after he appears (R 9 of 9 spawns that lived that long: t12 -> 17, t195 -> 200; RS t215 -> 220). */
export const MOO_AT = 5;
/** Seq delays in client cycles the server sends with the specials (R: stomp delay=30 9 of 9, charge delay=60 2 of 2). */
export const STOMP_SEQ_DELAY = 30;
export const CHARGE_SEQ_DELAY = 60;

// ---- the field ----

/** He appears here facing north, south-west tile of his 3x3 (R: coord 3261,3287 spawnangle north, 10 of 10 kills). */
export const BOSS_START = t(3261, 3287);
/** Inside the start gate (R t12: the player is put on 3262,3294 as he appears). */
export const PLAYER_START = t(3262, 3294);
/**
 * The wiki's ranged / magic safespot between the two food troughs at the south fence (W Strategies "Safespot"; C
 * troughs 301 at 3257,3256 and 3260,3256, 2x1 each): he cannot reach the tile between them.
 */
export const SAFESPOT = t(3259, 3256);

// ---- combat ----

/** W infobox and C stats (att 12, def 10, str 25, hp 58, ranged 1, magic 8); W defences, no attack bonuses. */
export const COMBAT: NpcCombat = {
  hitpoints: 58,
  attack: 12,
  strength: 25,
  defence: 10,
  ranged: 1,
  magic: 8,
  defenceBonus: { stab: -7, slash: -7, crush: -7, magic: -3, ranged: -7 },
  attackBonus: 0,
  attackSpeed: 5,
};

/** Ticks between his attack slots (W 5; R t235 / 240 / 245, t273 / 278, RS t235 / 240). */
export const ATTACK_SPEED = 5;
/**
 * First attack slot after he appears (R: spawn t195 -> 201, t267 -> 273, t339 -> 345, t416 -> 422). He stands still
 * until then: his first step is on this tick (R t12 -> 18, RS t215 -> 221, t429 -> 435, t623 -> 629).
 */
export const FIRST_ATTACK = 6;
/** Basic melee max hit, crush (W 3; R: 27 of 27 basics were 0s on a high-defence player with no protect prayer). */
export const MELEE_MAX = 3;
/** Basics before the first special (R: 2 in 4 of 4 kills that lasted, RS t448 / 454 -> t472, t652 / 661 -> t666). */
export const FIRST_SPECIAL_AFTER = 2;
/** Basics between specials: W "four to five"; R t456-471 is 4 then the charge at t476. */
export const SPECIAL_AFTER = [4, 5] as const;
/** His next attack slot after a charge or the last stomp (R t283 -> 291, t448 -> 456; RS t245 -> 253, t303 -> 311, t504 -> 512, t533 -> 541, t644 -> 652). */
export const AFTER_SPECIAL = 8;

/**
 * Special damage, prayer ignored: max 19 (W), and at 99 Hitpoints every recorded special hit 17-19 (R / RS: stomps 17,
 * 18, 19, 17, 19, 17 and charges 17, 18, 17, 17; W's 15-19 would give a 15 or 16 in 10 rolls 99.4% of the time), so the
 * roll is max - 2 .. max. Max scaled by Hitpoints level / 99 below 99: UNVERIFIED (W "scale with the player's
 * Hitpoints level").
 */
export const SPECIAL_MAX = 19;
export const SPECIAL_SPREAD = 2;
export function specialHit(hitpointsLevel: number): { min: number; max: number } {
  const max = Math.max(1, Math.floor((SPECIAL_MAX * Math.min(99, Math.max(1, hitpointsLevel))) / 99));
  return { min: Math.max(1, max - SPECIAL_SPREAD), max };
}

/** Wind-up to landing, both specials (R stomp t211 -> 215, charge t283 -> 287 exact move; RS t303 -> 307 hit). */
export const WINDUP = 4;
/** Stomps in a set and ticks between them (R t211 / 219 / 227, t355 / 363 / 371, t432 / 440 / 448; W "three times"). */
export const STOMPS = 3;
export const STOMP_GAP = 8;
/**
 * A later stomp of a set waits for the player within this distance edge to edge, under him or a diagonal corner
 * included (RS: held t338-345 with the player 2 out, cast t346 at a corner, t483 with the player under him); the
 * set is never dropped, a safespot charge can come between (RS t472, t483, charge t504, t512).
 */
export const STOMP_REACH = 1;

/** Charge slide (R t287 exact move delay1 0, delay2 60 cycles). */
export const CHARGE_SLIDE_CYCLES = 60;
/**
 * Charge length: centre ends 2 tiles past the player's tile along the line, at least 5 tiles (RS t504 5, t533 7,
 * t644 11 exact; R t476 5 exact; R t283 6, RS t303 7 are one longer: UNVERIFIED rule), at most CHARGE_MAX.
 */
export const CHARGE_PAST = 2;
export const CHARGE_MIN = 5;
/** Longest recorded charge (RS t644, 11 tiles); he does not charge a player further out along the line: UNVERIFIED. */
export const CHARGE_MAX = 11;
/**
 * Every charge runs through scenery and stops at a wall, ending off any blocked tile (RS t245: 5 tiles toward the
 * trough at 3243,3290, ended 3 in, before it; R t283 / t476 ran past the loc at 3257,3289 of the current map; RS t303 /
 * t504 / t644 through troughs and a boulder). He does not charge when that would run him into a wall (W); the shortest
 * recorded charge is 3 tiles (RS t245), so a special charge needs this many steps: UNVERIFIED threshold.
 */
export const CHARGE_MIN_STEPS = 3;

/**
 * Out of reach this many ticks after his last attack (or his spawn), walking or not, he answers the safespot (RS 7 of 7:
 * t253 -> 274, 282 -> 303, 365 -> 386, 483 -> 504, 512 -> 533, 541 -> 562, spawn 623 -> 644; W "15 ticks").
 */
export const ANTI_SAFESPOT = 21;
/**
 * The answer: a charge when the player is in the strip his footprint sweeps and no wall stops the whole charge (RS t303,
 * t504, t533, t644), else *huff* (RS t274, t386, t562: a fence 2 tiles along each line; cache collision); a player on a
 * diagonal corner gets a stomp (W Changes 4 March 2026: "safespotted while the player is only one tile away"; which
 * distance counts: UNVERIFIED).
 */
export const ANTI_STOMP_DISTANCE = 1;
/** *huff*: the routefind form walks a real path for these ticks (RS t274 -> 277: four steps, attack on the last). */
export const ROUTEFIND_TICKS = 3;

/** Death seq to despawn (R t24 -> 28, t80 -> 84, t248 -> 252). */
export const DESPAWN_AFTER_DEATH = 4;

export function brutusSpawn(tile: Tile = BOSS_START): NpcSpawn {
  return {
    npcId: NPC.brutus,
    name: 'Brutus',
    combatLevel: 30,
    tile,
    size: SIZE,
    standSeq: SEQ.stand,
    walkSeq: SEQ.walk,
    orientation: 1024,
    combat: COMBAT,
    boss: true,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 13790 COW_BOSS_SPAWN, 13788 COW_BOSS_DESPAWN_LOWPRIO). */
export const STAGE_SEQ = { spawn: 13790, despawn: 13788 } as const;
