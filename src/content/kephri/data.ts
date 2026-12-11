// Kephri (Tombs of Amascut, Path of Scabaras) numbers. Sources, cited by tag and in docs/bosses/kephri.md:
//   [CACHE]  npc / seq / loc defs and the region's collision (a SIM_NET dump)
//   [W]      OSRS wiki: Kephri (oldid 15200302), Tombs of Amascut/Strategies (Kephri section), Soldier / Spitting /
//            Arcane / Agile Scarab, Egg (Tombs of Amascut)
//   [REC]    replays/bosses/toa/OSRS-TOA-LEFT-JUSTIN (duo, "LJ"), -toa-left-alex, -toa-right-alex, -TOA-RIGHT-JUSTIN,
//            -TOA-Expert-Deaths ("ED"), replays/community/bosses/OSRS-ToA-3429 / -3431 / -844 (solo, "S3429" ...);
//            a tick is the transcript's tick. "rsprox N" = replays/...rsprox-N captures (24 fights in all,
//            docs/bosses/kephri.md lists them); rsprox 14 is an official-world solo kill.
//   UNVERIFIED = neither the wiki nor a recording at hand confirms it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square (55, 84) [REC: Kephri at 3549,5406,0; the raid instance's template coordinates]. */
export const REGION = 14164;
export const PLANE = 0;
/** Plane 1 holds 56 locs over the room (all unnamed); drawn like the other raid rooms (UNVERIFIED by eye). */
export const PLANES: readonly number[] = [0, 1];

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
export const key = (p: { readonly x: number; readonly y: number }): string => `${p.x},${p.y}`;
export const cheb = (a: { readonly x: number; readonly y: number }, b: { readonly x: number; readonly y: number }): number =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** The lecture hall floor: x 3543..3559, y 5400..5416 [CACHE collision dump; REC swarms spawn on its edges]. */
export const ROOM = { x0: 3543, x1: 3559, y0: 5400, y1: 5416 } as const;
/** Where the teleport crystal puts the player [REC LJ 858, S3429 532: (3545, 5408)]. */
export const PLAYER_START = t(3545, 5408);
/** South-west tile of her 5x5 footprint, centre (3551, 5408) [REC]; she faces west on spawn [REC spawnangle]. */
export const BOSS_TILE = t(3549, 5406);
export const BOSS_SIZE = 5;
export const CENTRE = t(3551, 5408);
export const BOSS_ORIENTATION = 512;
/** Invisible 5x5 blocking loc on her tiles [REC LJ 853: 32740 shape 10]. */
export const BLOCK_LOC = 32740;

export const NPC = {
  shielded: 11719,
  stunned: 11720,
  final: 11721,
  dead: 11722,
  swarm: 11723,
  soldier: 11724,
  spitter: 11725,
  arcane: 11726,
  agile: 11727,
  eggExplode: 11728,
  eggHatch: 11729,
} as const;

/** [CACHE] stand / walk seqs, [REC] the rest by name. */
export const SEQ = {
  stand: 9572,
  attack: 9577,
  special: 9578,
  stunned: 9579,
  stunnedIdle: 9580,
  wake: 9581,
  death: 9582,
  deadIdle: 9583,
  scarabWalk: 9584,
  scarabStand: 9586,
  /** Soldier melee: never recorded (the soldier was trapped in every run); 9587 shares the attack anim (UNVERIFIED). */
  soldierAttack: 9587,
  spitAttack: 9588,
  scarabSpawn: 9589,
  scarabDeath: 9590,
  flyWalk: 9592,
  flyAttack: 9594,
  flySpawn: 9596,
  /** Arcane cast: never recorded (UNVERIFIED). */
  arcaneCast: 9597,
  flyLeave: 9598,
  flyDeath: 9599,
  swarmSpawn: 9605,
  swarmStand: 9606,
  swarmMerge: 9607,
  swarmDeath: 9608,
  eggSpawn: 8630,
  playerFlyback: 9799,
  /** The player under falling dung, with "Ouch!" [REC RA 1458, RJ 1193]. */
  ouch: 1114,
} as const;

export const SPOT = {
  shieldAlive: 2141,
  shieldDead: 2142,
  shieldBreak: 2143,
  shieldReform: 2144,
  dungDrop: 2145,
  dungFlies: 2146,
  bomber: 2147,
  bomberExplode: 2148,
  arcaneCharge: 2149,
  soldierHeal: 2150,
  spit: 2152,
  explosions: [2156, 2157, 2158, 2159],
  dungballHatch: 2164,
  dungballExplode: 2165,
  hatchBurst: 2166,
  rise: 1481,
  fall: 2266,
  stun: 245,
} as const;

/** Shadow map anim per fall time: 120 / 90 / 60 cycles [REC: 1447 with 120, 1446 with 90, 2111 with 60]. */
export const SHADOW: Readonly<Record<number, number>> = { 120: 1447, 90: 1446, 60: 2111 };

/** Server sounds [REC LJ / S3429 sound_area and synth rows]. */
export const SOUND = {
  cast: 6435,
  fall: 5896,
  explode: 6475,
  shieldHit: 6592,
  throwArea: 6442,
  throwSynth: 3201,
  dungDrop: 6480,
  dungShake: 154,
  eggLand: 6446,
  eggBurst: 6436,
  spitHit: 6596,
  /** Arcane Scarab release [REC rsprox 14 t1267]. */
  arcaneRelease: 6473,
} as const;
export const SOUND_RANGE = { fall: 12, explode: 6, shieldHit: 9, throwArea: 9, dungDrop: 10, eggLand: 7, eggBurst: 5, spitHit: 9 } as const;

export const DUNG_LOC = 45504;

// ---- her attack ----

/** First fireball 6 ticks after the challenge starts [REC LJ 858 -> 864, S3429 532 -> 538, S3431 350 -> 356]. */
export const FIRST_ATTACK = 6;
/** Fireball every 6 ticks at every path level [REC all files: 9577 gaps of 6]. */
export const ATTACK_SPEED = 6;
/** The fall starts 3 ticks after the cast (target read then) [REC S3429 538 -> 541, LJ 864 -> 867, ED 981 -> 984]. */
export const FALL_DELAY = 3;
/**
 * Fall time in cycles by path level: 120 below 2, 90 at 2-3, 60 at 4+ (the wiki's faster auto-attacks every two
 * levels) [REC: 120 at path 0 (LJ / RJ), 90 at path 3 (S3429 / S844), 60 at path 4 (S3431 / ED); path varbit 14377].
 */
export const fallCycles = (path: number): number => (path >= 4 ? 60 : path >= 2 ? 90 : 120);
/** Rise projectile 1481 [REC: start 39, end 90, angle 50, heights 700 -> 1000] and fall 2266 [REC: angle 115, 1000 -> 38]. */
export const RISE = { start: 39, end: 90, slope: 50, from: 700, to: 1000 } as const;
export const FALL = { slope: 115, from: 1000, to: 38 } as const;
/**
 * Max hit 24 [W infobox], scaled; magic. The roll is half to full max [REC: 9 of 11 unprayed centre hits in official
 * fights at 0.75-0.96 of the max (ED 61 / 70 / 64 / 70, RA 47, LA 49 ...); ED 19 and 34 lie below half].
 */
export const FIREBALL_MAX = 24;
/** Protect from Magic keeps two thirds [REC rsprox 1844 t1359 34 and 1753 t8729 26 at max 73: above a third's 24]. */
export const PRAYED_KEEP = { num: 2, den: 3 } as const;
/**
 * Fireballs before her first special: 3 at the start [REC every file]; after a wake 4 or 5 whichever special is next
 * [REC 33 wakes in 24 fights: Dung Strike after 4 (5) or 5 (9), Mass Incubation after 4 (8) or 5 (11)]; 2-3 also seen
 * (9 wakes, UNVERIFIED why).
 */
export const OPENING_FIREBALLS = { start: 3, wake: [4, 5], wakeFive: 0.6 } as const;
/** Fireballs between specials [REC: every 5th slot in LJ, ED, RA]. */
export const FIREBALLS_PER_SPECIAL = 5;
/**
 * Slot timing around a special: Dung Strike 11 ticks after the last fireball, the next fireball 8 after it; Mass
 * Incubation 6 and 6 [REC LJ 876 -> 887 -> 895, 919 -> 925 -> 931; ED 993 -> 1004 -> 1012, 1036 -> 1042 -> 1048].
 */
export const SPECIAL_GAP = { dung: { before: 11, after: 8 }, eggs: { before: 6, after: 6 } } as const;
/** First fireball after a wake: 7 ticks [REC LJ 1060 -> 1067, S844 720 -> 727; 45 of 92 wakes, 8-13 in the rest: UNVERIFIED]. */
export const WAKE_FIRST_ATTACK = 7;
/** With this many agile scarabs alive Mass Incubation becomes Dung Strike [W "if too many scarabs"; count UNVERIFIED]. */
export const AGILE_LIMIT = 4;

// ---- Dung Strike ----

/** Flies on the target 5 ticks before [REC LJ 882 -> 887, 1091 -> 1096, 1206 -> 1211]; none at the final-phase opener [REC LJ 1168]. */
export const DUNG_WARN = 5;
/** Thrown up to 5 tiles on along the 8-way direction from her centre, stopped by walls and dung [REC: 11 throws]. */
export const KNOCK_TILES = 5;
/**
 * Throw direction from the player's offset to her centre, measured from a quarter tile north of it: the major axis
 * when the minor offset is at most half the major one, else the diagonal [REC 21 of 21 throws: (6, 3) goes east,
 * RJ 1013 / 1147, where the plain 8-way angle says north-east].
 */
export function throwDirection(dx: number, dy: number): { dx: number; dy: number } {
  const qx = 4 * dx, qy = 4 * dy - 1;
  const ax = Math.abs(qx), ay = Math.abs(qy);
  if (2 * Math.min(ax, ay) <= Math.max(ax, ay)) return ax >= ay ? { dx: Math.sign(qx), dy: 0 } : { dx: 0, dy: Math.sign(qy) };
  return { dx: Math.sign(qx), dy: Math.sign(qy) };
}
/** Stunned for the throw tick and two more [REC LJ 887 thrown, first step 890; W "stunning them for 2 seconds"]. */
export const KNOCK_STUN = 3;
/** The throw slide: from 5 cycles, ending at 60 for a 5-tile throw, else 30 [REC LJ / ED exactmove delay1 5, delay2 60 / 30]. */
export const KNOCK_SLIDE = { delay: 5, long: 60, short: 30, longTiles: 5 } as const;
/** Drop map anims 2 ticks after the throw, 10 cycles apart; drop sound 17 + 10 i cycles [REC LJ 889]. */
export const DUNG_DROP_TICK = 2;
export const DUNG_DROP_STEP = 10;
/** Dung locs: the first three 4 ticks after the throw, the rest 5 [REC LJ 891 / 892, 1100 / 1101]. Never removed in the room [REC]. */
export const DUNG_LOC_TICK = 4;
/** Dung landing on the player: 8, not scaled [REC RA 1458, RJ 1193 (raid 340, path 0), S3431 484 (raid 500, path 4)]. */
export const DUNG_HIT = 8;
/** "Ouch!" shove: the first free tile of SW, W, NW, S, N, SE, E, NE [REC RA 1458 / RJ 1193 SW, S3431 484 W]. */
export const SHOVE_ORDER: readonly (readonly [number, number])[] = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

// ---- Mass Incubation ----

/** Dungballs leave at 70 and land at 120 cycles [REC LJ 925: 2164 / 2165, angle 14, progress 96, height 346 -> 0]. */
export const DUNGBALL = { start: 70, end: 120, slope: 14, progress: 96, from: 346 } as const;
/** Eggs appear 4 ticks after the cast and burst 15 ticks later [REC LJ 925 -> 929 -> 944, 1134 -> 1138 -> 1153]. */
export const EGG_LAND = 4;
export const EGG_LIFE = 15;
/** Egg tiles, offsets from her centre: two layouts of twelve [REC: 13 incubations in LJ, LA, RA, RJ, ED use subsets of these]. */
export const EGG_LAYOUTS: readonly (readonly (readonly [number, number])[])[] = [
  [[-6, -2], [-6, 2], [-4, 0], [-2, -6], [-2, 6], [0, -4], [0, 4], [2, -6], [2, 6], [4, 0], [6, -2], [6, 2]],
  [[-6, 0], [-4, -4], [-4, 4], [-2, -6], [-2, 6], [0, -4], [0, 4], [2, -6], [2, 6], [4, -4], [4, 4], [6, 0]],
];
/**
 * Every layout tile not under dung gets an egg [REC solo rsprox 14 / 1779 / 1751 / 1762 / 101: 11-12 eggs, the
 * missing ones on dung tiles]. Dark (hatching) eggs: 2 [REC rsprox 14: 2, 2, 2; W], 4-6 with Lively Larvae [REC solo
 * Leagues fights: 4, 5, 5, 5, 5, 5, 6, 6; the wiki says 3-5].
 */
export const HATCH_EGGS = { normal: 2, larvae: [4, 6] } as const;
/** Egg: 35 hitpoints [CACHE]; the player always deals their max hit to it [W Egg]. */
export const EGG_HP = 35;
/**
 * A bursting egg hits the 3x3 round it: 10 scaled like her fireball, half to full [REC 9 hits of 13-27 next to a
 * bursting egg at raid 380-530, path 4 (max 30): ZebakLVL4-1 t1205 21, rsprox 1779 t13759 19 ...]; base UNVERIFIED.
 */
export const EGG_BURST_MAX = 10;

// ---- the intermissions ----

/**
 * Gaps between spawns: 0, 4, 8, 12, then 3, 3, 3, 3, then 2, 2, 2, 2, then every tick (12 spawns in 32 ticks) [REC all
 * 16 intermissions of the 8 transcripts, and 50 more fights: no other cadence].
 */
export const SWARM_GAPS: readonly number[] = [4, 4, 4, 3, 3, 3, 3, 2, 2, 2, 2];
/**
 * Spawns per intermission, how many of the first heal, and the first spawn's tick after the stun. Without More
 * Overlords 28 then 24 [W; REC S3429, S3431, S844, ED: +5 / +6]; with it 24 then 20 [REC LJ, RJ: +6 / +7] (the second
 * was 32 in a third of such recorded fights, UNVERIFIED why). The heal counts are the wiki's 18 / 14; with More
 * Overlords the last 10 do not heal either (UNVERIFIED).
 */
export const SWARMS = {
  normal: [{ total: 28, heal: 18, first: 5 }, { total: 24, heal: 14, first: 6 }],
  overlords: [{ total: 24, heal: 14, first: 6 }, { total: 20, heal: 10, first: 7 }],
} as const;
/** She wakes the tick after the last spawn [REC S3429 599 -> 600, 658 -> 659; LJ 984 -> 985]. */
export const WAKE_AFTER_LAST = 1;
/** A trio every 8th spawn at path 2-3, every 6th at 4+ [REC S3429 (90-cycle falls): 8th / 16th / 24th; S3431 (60): 6th ... 24th]. */
export const trioEvery = (path: number): number => (path >= 4 ? 6 : path >= 2 ? 8 : 0);
/** Spawn points clockwise from NE: NE, SE, S, SW, NW, N [W; REC tiles]; the first is random [W]. */
export const SWARM_POINTS: readonly Tile[] = [t(3559, 5412), t(3559, 5404), t(3552, 5400), t(3543, 5404), t(3543, 5412), t(3552, 5416)];
// A trio stands on the point and its two neighbours along the wall [REC: (3543, 5403..5405), (3553..3555, 5400)].
/** Swarms start walking 3 ticks after they spawn, a tile a tick [REC S3429: 551 -> 554]. */
export const SWARM_WALK_AFTER = 3;
/** A swarm merges 10 ticks after it spawned (3 ticks after reaching her) [REC S3429: 575 -> 585, 585 -> 595]. */
export const SWARM_MERGE = 10;
/** Swarm despawn: 3 ticks after merging, 2 after dying [REC S3429 585 -> 588, 561 -> 563]. */
export const SWARM_GONE = { merge: 3, death: 2 } as const;
/**
 * A swarm heals floor(max x pct / 100) - 2 .. + 2 of the pool she is on, pct by path level: 9 at path 0-1, 10 at 3, 11
 * at 4, whatever the party [REC 24 fights, 1-7 players: 13 at 150 (rsprox 14), 29 at 330, 60 at 670 (LJ duo); 53 at
 * 530 (S3429), 149 at 1490 (trio); 60 at 550 (S3431), 177 at 1610, 287 at 2610; 86 at 960 (path 1)]. Path 2 and
 * 5-6 follow +1 a level from 3 (UNVERIFIED).
 */
export const swarmHealPercent = (path: number): number => 9 + Math.max(0, path - 2);
export const SWARM_HEAL_SPREAD = 2;
/** Heals stop at floor(115%) of the shield [REC 18 fights reach it, none pass: 1012 / 880, 632 / 550, 172 / 150 ...; W "~15%"]. */
export const OVERCHARGE_PERCENT = 115;
/** Swarm: 10 hitpoints [CACHE]; the player always deals their max hit [W] (any hit kills it). */
export const SWARM_HP = 10;
/**
 * Bomber scarabs: first 4-10 ticks after the stun (each value seen), then every 12, from a random corner [REC 48
 * intermissions in 24 fights; one bomber per player]; land 4 ticks on [REC 120 cycles].
 */
export const BOMBER = { first: [4, 10], every: 12, flight: 120, slope: 115, from: 450, to: 38 } as const;
/**
 * Medic!: a swarm outside the intermissions every 12 ticks in her first shield phase, 10 in the second, 8 in the third
 * and the final phase [REC rsprox 1757 t26983 / 26995, 27073-27103, 27169-27251; rsprox 553 / 554 final phases], the
 * first 7 ticks after one interval from a wake [REC 1757 t27056 -> 27073, 27154 -> 27169]; from the start UNVERIFIED.
 * They walk at once and merge 6 ticks after spawning [REC 1757 t27215 -> 27221, 554 t9485 -> 9491], healing as above.
 */
export const MEDIC = { every: [12, 10, 8], lead: 7, merge: 6 } as const;
export const CORNERS: readonly Tile[] = [t(3543, 5416), t(3559, 5416), t(3559, 5400), t(3543, 5400)];

/** Guardian tiles (SW of 3x3) [REC]: spitting NE, soldier E, arcane SE. */
export const GUARD_TILE = { spitter: t(3556, 5413), soldier: t(3556, 5407), arcane: t(3556, 5401) } as const;
/**
 * Guardians per intermission, one a tick from the stun tick: first a spitter (then a soldier with More Overlords);
 * second a soldier then an arcane [REC S3429 608 / 609], with More Overlords arcane, spitter, soldier [REC LJ 1012-1014].
 */
export const GUARDS: Readonly<Record<'normal' | 'overlords', readonly (readonly GuardKind[])[]>> = {
  normal: [['spitter'], ['soldier', 'arcane']],
  overlords: [['spitter', 'soldier'], ['arcane', 'spitter', 'soldier']],
};
/** Arcane relocation order: SE, NW, mid-south, NE [W; REC tiles of the first three, the NE tile UNVERIFIED]. */
export const ARCANE_SPOTS: readonly Tile[] = [t(3556, 5401), t(3544, 5413), t(3550, 5401), t(3556, 5413)];
/** It leaves after 2 + players hits, or one of 39+ [W]; the new spot 2 ticks later [REC LJ 1021 -> 1023, 1035 -> 1037]. */
export const ARCANE_HITS = 3;
export const ARCANE_HEAVY = 39;
export const ARCANE_MOVE = 2;
/**
 * Charge: map anim 2149 5 ticks after it lands, then every 3 ticks one more tile of the ring round its 3x3 (8 in all),
 * the release 3 ticks after the eighth (29 after landing): seq 9597, synth 6473, projectile 2149 (0 -> 115 cycles) to
 * the player, the hit 3 ticks later, and it moves on 2 ticks after the release [REC rsprox 14 t1238 lands, 1243 ...
 * 1264 charges, 1267 release, 1269 moved, 1270 hit 40; LJ 1012 -> 1017].
 */
export const ARCANE_CHARGE = 5;
export const ARCANE_CHARGE_EVERY = 3;
export const ARCANE_CHARGES = 8;
export const ARCANE_HIT_DELAY = 3;
/** The release projectile 2149: start 0, end 115, angle 20, heights 0 [REC rsprox 14 t1267]. */
export const ARCANE_SHOT = { end: 115, slope: 20 } as const;
/** Ring round the 3x3 from its south-west tile, in the recorded order [REC rsprox 14 t1243-1264]. */
export const ARCANE_RING: readonly (readonly [number, number])[] = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [1, 0]];
/**
 * Max hits [W]: soldier 17 slash (speed 7), spitter 10 ranged (speed 3 [REC S3429 551, 554]), agile 5 ranged (speed 4
 * [REC]). The arcane release: 65 scaled, half to full [W Strategies "well over 65"; REC rsprox 14 40 unprayed at raid 0,
 * above the infobox 22]; shape and prayer share UNVERIFIED (two thirds kept, as the fireball).
 */
export const GUARD_MAX = { soldier: 17, spitter: 10, arcane: 65, agile: 5 } as const;
/** Spitting Scarab poison: 6 on the first damaging spit [W; REC rsprox 1779 t13583 hit 23, poison 6 from t13612]. */
export const SPIT_POISON = 6;
export const GUARD_SPEED = { soldier: 7, spitter: 3, agile: 4 } as const;
/** Spit: 36 cycles + 6 a tile [REC 2152: 90 at 9 tiles]; agile 60 + 5 a tile (UNVERIFIED fit of 65-80). */
export const SPIT = { start: 36, perTile: 6, slope: 16, progress: 64, from: 96, to: 124 } as const;
export const AGILE_SHOT = { start: 60, perTile: 5, slope: 16, progress: 64, from: 40, to: 124 } as const;
/**
 * Soldier heal swarm every 6 ticks from 8 after it spawns [REC LJ 935 -> 943 ...]; 2150 0 -> 30 cycles. Heals 1.8% of
 * her shield, rounded down, times the soldier's hitpoint share [REC: 12 at 670 (LJ), 18 at 1050, 46 at 2610; falling
 * with its hp in RJ 11 -> 9].
 */
export const SOLDIER_HEAL = { first: 8, every: 6, permille: 18 } as const;
/**
 * Agile scarabs run two tiles on about 3 ticks in 10, at any distance from the player, back and forth with no flee
 * from a close player [REC 2468 runs and 31 walks in 7910 agile ticks over 9 transcripts: 26% at 0-2 tiles, 31% in
 * all]; the direction here is random (UNVERIFIED). They shoot from up to 8 tiles.
 */
export const AGILE_RUN_CHANCE = 0.31;
export const SHOT_RANGE = 8;

// ---- stats and scaling ----

/** Raid scaling [W]: every 5 raid levels +2% hitpoints, defence, accuracy and damage; damage capped at +150%. */
export const RAID_DAMAGE_CAP = 375;
export const scaleStat = (v: number, raid: number): number => Math.floor((v * (250 + raid)) / 250);
export const scaleDamage = (v: number, raid: number): number => Math.floor((v * (250 + Math.min(RAID_DAMAGE_CAP, raid))) / 250);
/** Path level percent of hitpoints and damage [W: first level +8%, each further +5%]. */
export const pathPercent = (path: number): number => (path === 0 ? 100 : 103 + 5 * path);

/** Invocation points [W]. */
export const INVOCATION_POINTS = { aerial: 10, larvae: 5, overlords: 15, medic: 15 } as const;

/**
 * Hitpoints scaled by raid and path: below 300 to the nearest 5, else the nearest 10 [REC 6100 in 24 fights: 283.2 ->
 * 285, 176 -> 175, 296.4 -> 295, but 336 -> 340, 553.5 -> 550, 555.8 -> 560, 672.6 -> 670; the cut between 296 and 336
 * is UNVERIFIED].
 */
export const scaledHp = (base: number, raid: number, path: number): number => {
  const v = (base * (250 + raid) * pathPercent(path)) / 250 / 100;
  const step = v < 300 ? 5 : 10;
  return Math.round(v / step) * step;
};

/** Shield 150, final phase 80 hitpoints [CACHE 11719 / 11721 stats]. */
export const SHIELD_HP = 150;
export const FINAL_HP = 80;
/** Guardians 40 hitpoints [CACHE], scaled like hers [REC S3429: 89 + 12 + 39 = 140 at 3.54]; agile 30, not scaled [W]. */
export const GUARD_HP = 40;
export const AGILE_HP = 30;

export interface Settings {
  readonly raid: number;
  readonly path: number;
  readonly aerial: boolean;
  readonly larvae: boolean;
  readonly overlords: boolean;
  readonly medic: boolean;
  readonly fall: number;
  readonly shieldHp: number;
  readonly finalHp: number;
  readonly guardHp: number;
  readonly fireballMax: number;
}

export function readSettings(o: Readonly<Record<string, boolean | string>>): Settings {
  const path = Math.max(0, Math.min(6, Number(o.path ?? 0) || 0));
  const other = Math.max(0, Number(o.other ?? 0) || 0);
  const aerial = o.aerial === true;
  const larvae = o.larvae === true;
  const overlords = o.overlords === true;
  const medic = o.medic === true;
  const raid = other + (aerial ? INVOCATION_POINTS.aerial : 0) + (larvae ? INVOCATION_POINTS.larvae : 0) + (overlords ? INVOCATION_POINTS.overlords : 0)
    + (medic ? INVOCATION_POINTS.medic : 0);
  return {
    raid, path, aerial, larvae, overlords, medic,
    fall: fallCycles(path),
    shieldHp: scaledHp(SHIELD_HP, raid, path),
    finalHp: scaledHp(FINAL_HP, raid, path),
    guardHp: scaledHp(GUARD_HP, raid, path),
    // 24 x the capped raid factor x the path factor [REC ED (raid 380, path 4, max 73): 70, 70; RA (raid 340): 47 of 56].
    // Every official recording ran Aerial Assault, so this is its max; without it UNVERIFIED (one Leagues hit of 42).
    fireballMax: Math.floor((scaleDamage(FIREBALL_MAX, raid) * pathPercent(path)) / 100),
  };
}

export const scaledMax = (base: number, s: Settings): number => Math.floor((scaleDamage(base, s.raid) * pathPercent(s.path)) / 100);

export const COMBAT_LEVEL = 341;

/** [CACHE] def 80, mag 125; [W] defence stab 60 / slash 300 / crush 100 / magic 200 / ranged 300, magic attack +125, Defence drains to 60. */
export function bossCombat(s: Settings): NpcCombat {
  return {
    hitpoints: s.shieldHp,
    attack: 1,
    strength: 1,
    defence: scaleStat(80, s.raid),
    ranged: 1,
    magic: scaleStat(125, s.raid),
    defenceBonus: { stab: 60, slash: 300, crush: 100, magic: 200, ranged: 300 },
    attackBonus: 0,
    attackBonuses: { melee: 0, ranged: 0, magic: 125 },
    rangedDefence: { light: 300, standard: 300, heavy: 300 },
    attackSpeed: ATTACK_SPEED,
    defenceFloor: 60,
  };
}

export function bossSpawn(s: Settings): NpcSpawn {
  return {
    npcId: NPC.shielded, name: 'Kephri', combatLevel: COMBAT_LEVEL, tile: BOSS_TILE, size: BOSS_SIZE,
    standSeq: SEQ.stand, walkSeq: SEQ.stand, orientation: BOSS_ORIENTATION, combat: bossCombat(s), boss: true,
  };
}

const UNIT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 1,
};

/** [CACHE] stats (att, def, str, rng, mag), [W] bonuses; their Defence does not scale with the raid [W 25 June 2025]. */
const GUARD_BASE = {
  soldier: { attack: 75, ranged: 95, magic: 100, bonus: { melee: 100, ranged: 350, magic: 250 }, def: { stab: 15, slash: 250, crush: 30, magic: -15, ranged: 250 } },
  spitter: { attack: 1, ranged: 95, magic: 100, bonus: { melee: 0, ranged: 350, magic: 250 }, def: { stab: 15, slash: 250, crush: 30, magic: 250, ranged: 125 } },
  arcane: { attack: 75, ranged: 95, magic: 100, bonus: { melee: 0, ranged: 350, magic: 250 }, def: { stab: 15, slash: 250, crush: 30, magic: 75, ranged: 50 } },
} as const;

export type GuardKind = keyof typeof GUARD_BASE;

export function guardSpawn(kind: GuardKind, s: Settings, tile: Tile): NpcSpawn {
  const b = GUARD_BASE[kind];
  const ids = { soldier: NPC.soldier, spitter: NPC.spitter, arcane: NPC.arcane };
  const names = { soldier: 'Soldier Scarab', spitter: 'Spitting Scarab', arcane: 'Arcane Scarab' };
  const flying = kind === 'arcane';
  return {
    npcId: ids[kind], name: names[kind], combatLevel: 89, tile, size: 3,
    standSeq: flying ? SEQ.flyAttack : SEQ.scarabStand, walkSeq: flying ? SEQ.flyWalk : SEQ.scarabWalk, orientation: 512,
    combat: {
      hitpoints: s.guardHp, attack: scaleStat(b.attack, s.raid), strength: 80, defence: 80,
      ranged: scaleStat(b.ranged, s.raid), magic: scaleStat(b.magic, s.raid),
      defenceBonus: b.def, attackBonus: b.bonus.melee, attackBonuses: b.bonus,
      attackSpeed: kind === 'soldier' ? GUARD_SPEED.soldier : kind === 'spitter' ? GUARD_SPEED.spitter : 6,
    },
  };
}

/** Agile scarab [CACHE 11727: att 60, def 5, str 20, hp 30, rng 40, mag 30; W bonuses ranged +150]. */
export function agileSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.agile, name: 'Agile Scarab', combatLevel: 53, tile, size: 1, standSeq: SEQ.flyWalk, walkSeq: SEQ.flyWalk, orientation: 0,
    combat: {
      hitpoints: AGILE_HP, attack: 60, strength: 20, defence: 5, ranged: 40, magic: 30,
      defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackBonuses: { melee: 0, ranged: 150, magic: 150 },
      attackSpeed: GUARD_SPEED.agile,
    },
  };
}

/** Scarab swarm [CACHE 11723: 10 hp, size 1]; other npcs pass through it and it through them [REC trios share a tile]. */
export const swarmSpawn = (tile: Tile): NpcSpawn => ({
  npcId: NPC.swarm, name: 'Scarab Swarm', combatLevel: 8, tile, size: 1, standSeq: SEQ.swarmStand, walkSeq: SEQ.swarmStand, orientation: 0,
  combat: { ...UNIT, hitpoints: SWARM_HP }, blocksNpcs: false,
});

export const eggSpawn = (tile: Tile, hatch: boolean): NpcSpawn => ({
  npcId: hatch ? NPC.eggHatch : NPC.eggExplode, name: 'Egg', combatLevel: 0, tile, size: 1, standSeq: -1, walkSeq: -1, orientation: 0,
  combat: { ...UNIT, hitpoints: EGG_HP, defenceBonus: { stab: -100, slash: -100, crush: -100, magic: -100, ranged: -100 } }, blocksNpcs: false,
});

export const ALL_NPCS: readonly number[] = Object.values(NPC);
export const ALL_SEQS: readonly number[] = Object.values(SEQ);
export const ALL_SPOTS: readonly number[] = [
  ...Object.values(SPOT).flatMap((v) => (typeof v === 'number' ? [v] : [...v])),
  ...Object.values(SHADOW),
];
export const ALL_SOUNDS: readonly number[] = Object.values(SOUND);
export const ALL_LOCS: readonly number[] = [BLOCK_LOC, DUNG_LOC];

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 9582 NPC_KEPHRI_DEATH). */
export const STAGE_SEQ = { despawn: 9582 } as const;
