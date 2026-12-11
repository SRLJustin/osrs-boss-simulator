// Ba-Ba (Tombs of Amascut, Path of Apmeken) numbers. Sources, cited by tag and in docs/bosses/baba.md:
//   [CACHE]  npc / seq / spotanim / loc defs and the map square (region 15188)
//   [W]      OSRS wiki: Ba-Ba (oldid 15200300), Baboon (oldid 15200320), Tombs of Amascut (oldid 15430027),
//            Tombs of Amascut/Strategies (oldid 15427250)
//   [REC]    replays/bosses/toa/OSRS-TOA-Expert-Deaths, -toa-left-alex, -TOA-LEFT-JUSTIN, -toa-right-alex,
//            -TOA-RIGHT-JUSTIN (duos) and replays/community/bosses/OSRS-ToA-{581,844,3429,3431}-* (844 / 3429 /
//            3431 solo). Ticks are the transcript's.
//   UNVERIFIED = neither the wiki nor a recording at hand confirms it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square (59, 84) [REC: Ba-Ba spawns on 3815,5406,0]. */
export const REGION = 15188;
export const BASE_X = 3776;
export const BASE_Y = 5376;
export const PLANE = 0;

/** A tile of the room by its local coordinates (0..63 in the map square). */
export const local = (x: number, y: number): Tile => ({ x: BASE_X + x, y: BASE_Y + y, plane: PLANE });
export const key = (t: { readonly x: number; readonly y: number }): string => `${t.x},${t.y}`;

/** The floor: columns 22..42, rows 25..39 [CACHE collision dump of region 15188 plane 0]. */
export const ARENA = { x0: 22, x1: 42, y0: 25, y1: 39 } as const;
/** Ba-Ba's south-west tile at the start and on every jump to her throne [REC: 3815,5406 = local 39,30]. */
export const BOSS_TILE = local(39, 30);
export const BOSS_SIZE = 5;
/** First tile the player stands on in the room [REC 844 tick 1319, 3431 tick 954: walk 17,32 -> 24,32]. */
export const PLAYER_START = local(24, 32);
/** Sarcophagi: npc 11788 on each Sarcophagus loc 45752 [REC adds; CACHE locs, rotation 3 on row 24, 1 on row 40]. */
export const COFFIN_COLUMNS: readonly number[] = [27, 32, 37, 42];
export const COFFIN_ROWS = { south: 24, north: 40 } as const;
export const COFFIN_SHAPE = 10;

export const NPC = {
  baba: 11778,
  /** Her form after the second boulder phase: att 200, def 100, str 220 [CACHE]. */
  babaLast: 11779,
  /** Her form while she throws boulders, stand 9750 [CACHE; REC hits on 11780 between the scream and the end]. */
  babaRolling: 11780,
  baboon: 11781,
  boulder: 11782,
  boulderWeak: 11783,
  rubble: 11784,
  coffin: 11788,
} as const;

/** [CACHE] seqs; uses from [REC]. */
export const SEQ = {
  stand: 9741,
  walk: 9737,
  /** Claw swipe: her melee, the rockfall, the landing of a shockwave or stomp. */
  melee: 9743,
  throw: 9744,
  jump: 9748,
  slam: 9749,
  rollingStand: 9750,
  phaseEnd: 9751,
  spawn: 9752,
  death: 9754,
  baboonWalk: 9739,
  baboonMelee: 9742,
  baboonRanged: 9745,
  baboonSpawn: 9753,
  baboonDeath: 9755,
  boulderRoll: 9518,
  /** On the player: thrown back by her scream; knocked down by a boulder (delay 20) [REC every scream / knock]. */
  playerFlyback: 9799,
  playerKnockdown: 7210,
} as const;

export const SPOT = {
  /** Shockwave shadows: the number is how many cycles each grows; the centre one is sent first [REC]. */
  shadow60: 2111,
  shadow90: 1446,
  shadow120: 1447,
  shadow150: 1448,
  /** Debris impact on every tile of a shockwave as it lands [REC 1103 over the 5x5 + 4 tips, delays 0/6/12/18]. */
  impact: 1103,
  rockFall: 2250,
  rockFallFaster: 2251,
  thrownRock: 2244,
  slamBoulder: 2245,
  baboonShot: 2243,
  skull: 2246,
  coffinLaunch: 128,
  skullImpact: 2265,
  stunned: 245,
  /** On a debris pile that takes a thrown rock, height 50; the pile goes the next tick [REC LEFT-JUSTIN 698 / 699]. */
  rubbleBreak: 1463,
} as const;

export const LOC = { coffinClosed: 45752, coffinOpen: 45753, banana: 45755 } as const;

/**
 * Server sounds [REC: each id on the tick of its event in the fights listed above]. A plain melee sends none; 5972
 * is the swipe that lands a shockwave or stomp (all 131 recorded). The rockfall's landing sound plays a tick before
 * the rocks land (delay 150 / 90), the throw's after 10 cycles, the slam's second after 90; 5987 comes as the thrown
 * rock lands, 6033 with a boulder knock.
 */
export const SOUND = {
  spawn: [[5943, 9], [6007, 11], [6027, 31], [5947, 70], [6008, 102], [6025, 109]] as readonly (readonly [number, number])[],
  waveLand: 5972,
  rockfall: 5949,
  rockfallLand: 6014,
  throw: 6023,
  rockLand: 5987,
  shockwave: 3737,
  scream: 3201,
  slamA: 5981,
  slamB: 5960,
  knock: 6033,
  baboonShot: 871,
  coffinOpen: 5977,
  skullLaunch: 155,
  skullLand: 156,
} as const;
/** Sound delays in cycles [REC: 6023 delay 10 on every throw, 5960 delay 90 on every slam]. */
export const SOUND_DELAY = { throw: 10, slamB: 90 } as const;
/** Ranges of the area sounds [REC: 5972 range 7 on the 32 shockwaves, 8 on the 99 stomps]. */
export const AREA = { waveLand: 7, stompLand: 8, shockwave: 10, baboonShot: 5, coffinOpen: 10, skullLaunch: 8, skullLand: 4 } as const;

// ---- stats ----

/** [CACHE] att 150, def 80, str 160, hp 380, rng 0, mag 100 (same as [W] infobox). */
export const STATS = { attack: 150, defence: 80, strength: 160, hp: 380, ranged: 0, magic: 100, defenceFloor: 60 } as const;
/** Last form 11779 [CACHE]: att 200, def 100, str 220. */
export const LAST_STATS = { attack: 200, defence: 100, strength: 220 } as const;
export const COMBAT_LEVEL = 359;

/** Raid scaling [W Tombs of Amascut]: +0.4% hitpoints, defence, accuracy and damage per raid level; damage stops at raid 375. */
export const RAID_DAMAGE_CAP = 375;
export const scaleStat = (v: number, raid: number): number => Math.floor((v * (250 + raid)) / 250);
export const scaleDamage = (v: number, raid: number): number => Math.floor((v * (250 + Math.min(RAID_DAMAGE_CAP, raid))) / 250);
/** Path level percent of hitpoints and damage [W: first level +8%, each further +5%]. */
export const pathPercent = (path: number): number => (path === 0 ? 100 : 103 + 5 * path);

/**
 * Solo hitpoints: 380 x (1 + 0.4% per raid level) x path percent, rounded to 10 [W factors; REC solo: raid 500
 * path 4 = 1400 (3431), raid 500 path 6 = 1520 (3429), raid 750 path 5 = 1950 (844)].
 */
export function bossHitpoints(raid: number, path: number): number {
  const raidHp = Math.floor((STATS.hp * (100 + Math.floor((raid * 4) / 10))) / 100);
  const pathHp = Math.floor((raidHp * pathPercent(path)) / 100);
  return Math.floor((pathHp + 5) / 10) * 10;
}

/** A base max hit scaled by the raid and the path. */
export const scaled = (base: number, raid: number, path: number): number => Math.floor((scaleDamage(base, raid) * pathPercent(path)) / 100);

/**
 * Base max hits before scaling. Melee 24 [W]. Thrown rock 25: the duo's 59 at raid 340 path 0 = floor(25 x 2.36)
 * [REC LEFT-JUSTIN 698; the wiki says a team takes less than a solo player, so solo may be higher]. Boulder 17: every
 * recorded knock fits under it (official worlds 33 / 35 / 35 at raid 340 path 0 = max 40, 34 at raid 380 path 3;
 * Grid Master 52 at raid 750 path 5 = max 54). Stomp 15 covers the official 10 and 28 (raid 340 path 0, max 35).
 * Baboon 12 covers the one official baboon hit, 12 at raid 380 path 3 [REC Expert-Deaths 583]. UNVERIFIED: falling
 * rock 20, shockwave 15, sarcophagus skull 10, banana peel 3 (no official recording shows a player hit by them).
 */
export const MAX = { melee: 24, throw: 25, rock: 20, shockwave: 15, boulder: 17, baboon: 12, skull: 10, peel: 3 } as const;

/** Invocation points [W Tombs of Amascut/Strategies, Ba-Ba's Invocations]. */
export const INVOCATION_POINTS = { gap: 10, faith: 10, japes: 5, shaking: 10, dash: 10 } as const;

export interface Settings {
  readonly raid: number;
  readonly path: number;
  /** Mind the Gap!: the pit kills [W]. */
  readonly gap: boolean;
  /** Gotta Have Faith: blasts hit harder the lower the prayer [W]. */
  readonly faith: boolean;
  /** Jungle Japes: baboons drop two banana peels [W]. */
  readonly japes: boolean;
  /** Shaking Things Up: shockwave 5x5 + tips 3 out instead of 3x3 + tips 2 out [W]. */
  readonly shaking: boolean;
  /** Boulderdash: slams every 6 ticks instead of 8 [W "doubles the speed"; REC Expert-Deaths 6-tick slams]. */
  readonly dash: boolean;
}

export function readSettings(o: Readonly<Record<string, boolean | string>>): Settings {
  const path = Math.max(0, Math.min(6, Number(o.path ?? 0) || 0));
  const other = Math.max(0, Number(o.other ?? 0) || 0);
  const gap = o.gap === true;
  const faith = o.faith === true;
  const japes = o.japes === true;
  const shaking = o.shaking === true;
  const dash = o.dash === true;
  const raid = other + (gap ? INVOCATION_POINTS.gap : 0) + (faith ? INVOCATION_POINTS.faith : 0) + (japes ? INVOCATION_POINTS.japes : 0)
    + (shaking ? INVOCATION_POINTS.shaking : 0) + (dash ? INVOCATION_POINTS.dash : 0);
  return { raid, path, gap, faith, japes, shaking, dash };
}

export function bossCombat(s: Settings, last = false): NpcCombat {
  const st = last ? { ...STATS, ...LAST_STATS } : STATS;
  return {
    hitpoints: bossHitpoints(s.raid, s.path),
    attack: scaleStat(st.attack, s.raid),
    strength: st.strength,
    defence: scaleStat(st.defence, s.raid),
    ranged: st.ranged,
    magic: scaleStat(st.magic, s.raid),
    // [W] melee defence 80 / 160 / 240, magic 280, ranged 200 / 200 / 120.
    defenceBonus: { stab: 80, slash: 160, crush: 240, magic: 280, ranged: 200 },
    rangedDefence: { light: 200, standard: 200, heavy: 120 },
    attackBonus: 0,
    attackBonuses: { melee: 0, ranged: 0, magic: 0 },
    attackSpeed: last ? ATTACK.lastPeriod : ATTACK.period,
    defenceFloor: STATS.defenceFloor,
  };
}

export function bossSpawn(s: Settings): NpcSpawn {
  return {
    npcId: NPC.baba, name: 'Ba-Ba', combatLevel: COMBAT_LEVEL, tile: BOSS_TILE, size: BOSS_SIZE,
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 512, combat: bossCombat(s), boss: true, blocksNpcs: false,
  };
}

const UNIT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 1,
};

// ---- her attacks ----

/**
 * Attack clock: every 6 ticks, 4 in her last form [W 6; REC every fight]; her first attack 8 ticks after she
 * spawns, later if she still walks to the player [REC Expert 362 / 354, 3431 962 / 954, 581 2602 / 2594].
 * She runs 2 tiles a tick [REC run steps].
 */
export const ATTACK = { period: 6, lastPeriod: 4, first: 8, stepsPerTick: 2 } as const;

/**
 * Her attack order, fitted over the 11 recordings (docs/bosses/baba.md 3.1). Stomps are outside it.
 * - Every third attack that is not a thrown rock is a shockwave, the count running on through the boulder phases
 *   [REC 581: 8 of 9 gaps in the trio kills; 3-4 in the duos].
 * - The first rockfall of a solo fight: 2 ticks after her first attack [REC 4 of 4 solo kills after 1 attack, +2 / +3 /
 *   +5 / +2: 3431 962, 844 1328, 3429 1095, Araxxor-3280 6178]. Of each stretch after a boulder phase: 3 ticks after
 *   her second attack of it [REC median of the team stretches; range 1-5 attacks, 1-7 ticks].
 * - A rockfall puts a thrown rock on her attack slots: the 2nd attack after a first rockfall [REC 11 of 13], the 4th
 *   after any other (5th in her last form) [REC 4 of 4 and 4 of 5]; a shockwave due on that slot goes first and the
 *   throw takes the next.
 * - After each throw lands: a rockfall 2 ticks after the landing if the rock broke a debris pile, else 2 ticks after
 *   her next swing [REC 11 of 12 breaks, 4 of 4 others: Expert-Deaths 428 / 430, 514 / 516, 660 / 662, ZebakLVL4-1
 *   728 / 730].
 * The rockfall swing is off her clock (the next attack keeps its tick) [REC].
 */
export const SHOCKWAVE_EVERY = 3;
export const FIRST_ROCKFALL = { start: { attack: 1, ticks: 2 }, afterPhase: { attack: 2, ticks: 3 } } as const;
export const THROW_SLOT = { first: 2, chain: 4, chainLast: 5 } as const;

/**
 * Thrown rock: flight 90..210 cycles in every form, lands 7 ticks after [REC projectile 2244 on all 18 throws of the
 * official-world fights, her last form included (LEFT-JUSTIN 691 -> 698, Expert-Deaths 647, 691); rubble hit T+7].
 * Only the Leagues V raid (581) flew 180 in her last form.
 */
export const THROW = { startCycle: 90, endCycle: 210, startHeight: 400, endHeight: 124, slope: 40, progress: 64 } as const;
export const THROW_TICKS = Math.ceil(THROW.endCycle / 30);
/** What a shelter takes from a thrown rock [W]: debris 10 (destroyed), an unopened sarcophagus 30, a baboon 12. */
export const SHELTER_DAMAGE = { rubble: 10, coffin: 30, baboon: 12 } as const;
export const THROW_MESSAGE = 'Ba-Ba throws a large boulder at you.';

/**
 * Rockfall: a rock on the player's tile and two debris piles, each graphic 20 cycles in; they land after 6 ticks
 * (graphic 2250) below path level 2, after 4 (2251) from it [REC: 2250 + 6 in the path 0 duos, 2251 + 4 at path
 * 3..6]. A debris pile is a 3x3 Rubble npc around its tile [REC rubble SW = rock tile - 1]. After a thrown rock
 * breaks a pile she drops another rockfall 2 ticks after the landing [REC Expert 393 -> 395, 581 2633 -> 2635].
 */
export const ROCKFALL = { graphicDelay: 20, debris: 2, afterBreak: 2, afterSwing: 2 } as const;
/**
 * Debris pile centres [REC 72 piles in 41 rockfalls, the duplicate duo views left out]: rows 26 / 38 against the
 * south / north wall (54) or the middle rows 31..33 (18), never between; on a wall row the column is 23 or 41 (the
 * corners, 22 of 54) or 28..36, in the middle 28..36.
 */
export const DEBRIS = { wallRows: [26, 38], midRows: [31, 33], wallShare: 54 / 72, cornerCols: [23, 41], cornerShare: 22 / 54, midCols: [28, 36] } as const;
export const rockfallTiming = (path: number): { readonly spot: number; readonly ticks: number } =>
  path >= 2 ? { spot: SPOT.rockFallFaster, ticks: 4 } : { spot: SPOT.rockFall, ticks: 6 };
/** Rubble: 10 hitpoints per player [W]; a 3x3 that blocks [CACHE invisible loc 42838 3x3 under it, REC]. */
export const RUBBLE_HP = 10;

/**
 * Shockwave on the player's tile: the centre shadow (150 with Shaking Things Up, else 120) lands as it ends, with
 * her swipe [REC every 1448 centre: swipe 5 ticks on]; each ring out gets the next shorter shadow, 30 cycles later.
 * Area 5x5 + the 4 tiles 3 out with Shaking Things Up, else 3x3 + the 4 tiles 2 out [W]. Her next attack is 7 ticks
 * after the landing [REC Expert 514 -> 521, 563 -> 570, 581 8067 -> 8074].
 */
export const SHOCKWAVE = { afterLanding: 7 } as const;
export const shockwaveShape = (shaking: boolean): { readonly reach: number; readonly ticks: number; readonly shadows: readonly number[] } =>
  shaking
    ? { reach: 2, ticks: 5, shadows: [SPOT.shadow150, SPOT.shadow120, SPOT.shadow90, SPOT.shadow60] }
    : { reach: 1, ticks: 4, shadows: [SPOT.shadow120, SPOT.shadow90, SPOT.shadow60] };
/**
 * Stomp: a player under her when an attack is due is stomped instead, one tick late: shadow 60 on her centre 7 ticks
 * after a melee (6 after a phase she ended early), her swipe 2 ticks later over a 5x5 + the 4 tiles 3 out from her
 * centre; while the player stays under her, the next stomp 6 ticks after the last, in her last form too [REC: melee ->
 * shadow 7 in 3 of 3, phase end -> 6 in 4 of 4, stomp -> stomp 6 in 86 of 86, e.g. LEFT-JUSTIN 650..688 as 11779].
 */
export const STOMP = { ticks: 2, reach: 2, lead: 1, cycle: 6 } as const;

/** In area of a shockwave centred on c: a square of half-width `reach` plus the 4 tiles one further on the axes. */
export const inShockwave = (c: { readonly x: number; readonly y: number }, reach: number, t: { readonly x: number; readonly y: number }): boolean => {
  const dx = Math.abs(t.x - c.x);
  const dy = Math.abs(t.y - c.y);
  return (dx <= reach && dy <= reach) || (dx === reach + 1 && dy === 0) || (dy === reach + 1 && dx === 0);
};

// ---- rolling boulders ----

/**
 * Boulder phases at two thirds and one third of her hitpoints [W 66.6% / 33.3%]: she jumps to her throne 2 ticks
 * after the hit [REC 844 1337 -> 1339], screams 2 ticks after the jump [REC every phase] knocking the player along
 * the row to column 22 [REC: (33,28) -> (22,28), (42,36) -> (22,36)]. Slams start 4 ticks after the jump [REC 23 of
 * 24 jumps; 844's second jump 1402 -> 1407 the one 5], then every 8 ticks (6 with Boulderdash) [REC]; 7 slams and the
 * phase ends at jump + 4 + 7 x gap [REC 844 1339 / 1399, 1402 / 1462; ZebakLVL4-1 644 / 690 with Boulderdash]. A
 * melee hit on her ends it the next tick; she attacks again
 * 5 ticks after such an end and 8 after one that ran out; under a third already, she jumps again 3 ticks after the end
 * [REC 844 1399 -> 1402, 3431 1005 -> 1008].
 */
export const PHASE = {
  jumpDelay: 2, screamAfterJump: 2, firstSlam: 4, slams: 7, gap: 8, dashGap: 6,
  meleeEndAttack: 5, endAttack: 8, rejumpAfterEnd: 3, stunTicks: 4,
} as const;
export const SCREAM_MESSAGE = 'Ba-Ba screams and knocks you back!';
/** Knock-back column [REC], the pit rows of Mind the Gap (the crystal's row 32 +- 2) and its safe east column [W, REC]. */
export const KNOCK = { column: 22, pitRows: [30, 34] as const, safeColumn: 42 } as const;
/** Boulder lanes (south-west rows) and spawn column; the slam projectiles leave (40,33) for (39, lane) [REC]. */
export const LANES: readonly number[] = [25, 28, 31, 34, 37];
export const BOULDER_SPAWN_X = 37;
export const BOULDER_END_X = 22;
export const SLAM = { src: { x: 40, y: 33 }, dstX: 39, startCycle: 30, endCycle: 90, startHeight: 200, endHeight: 20, slope: 35, spawnAfter: 2 } as const;
/** Boulder hitpoints 25, 27 at path 2-3, 31 at path 4+ [W; REC 31 one-shots at path 4 / 5]. */
export const boulderHp = (path: number): number => (path >= 4 ? 31 : path >= 2 ? 27 : 25);
/**
 * A boulder that rolls into the player throws them 6 tiles on, 5 with Boulderdash, and hits a tick later [REC 844
 * 1436 / 1437, 1452 / 1453; Boulderdash: Expert-Deaths 480, ZebakLVL4-1 547, 667]. It knocks from the footprint it
 * stood on last tick, before it rolls (its first roll from the tile it rolls onto): a player standing still on
 * column x is knocked as the boulder leaves x, not as it arrives [REC RIGHT-JUSTIN 536, Expert-Deaths 480].
 */
export const BOULDER_KNOCK = 6;
export const BOULDER_KNOCK_DASH = 5;

export const boulderSpawn = (tile: Tile, weak: boolean, path: number): NpcSpawn => ({
  npcId: weak ? NPC.boulderWeak : NPC.boulder, name: 'Boulder', combatLevel: 0, tile, size: 3, standSeq: SEQ.boulderRoll,
  walkSeq: SEQ.boulderRoll, orientation: 512, blocksNpcs: false,
  // [CACHE] defence 500.
  combat: { ...UNIT, hitpoints: boulderHp(path), defence: 500, defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 } },
});
export const rubbleSpawn = (tile: Tile): NpcSpawn => ({
  npcId: NPC.rubble, name: 'Rubble', combatLevel: 0, tile, size: 3, standSeq: -1, walkSeq: -1, orientation: 0,
  combat: { ...UNIT, hitpoints: RUBBLE_HP }, attackable: false, blocksNpcs: true,
});

// ---- baboons and sarcophagi ----

/**
 * Baboons: summoned the tick after her 6th attack and every 19th after, stomps not counted, the count running on
 * through the boulder phases [REC 10 summons in 7 fights: the 6th in 7 of 7 (Expert-Deaths 393, ZebakLVL4-1 481,
 * LEFT-JUSTIN 701, RIGHT-JUSTIN 564, 581 2708 / 5591 / 8121); then the 25th (Expert-Deaths 577), 24th and 43rd
 * (ZebakLVL4-1 720, 813)]. 2 solo [W Strategies: 2-4 by party size; REC duo 2 in 4 of 5, trio 3 in 3 of 3]. Each
 * stands on a floor tile, a third of them on the two tiles beside her throne, (43, 28) and (43, 36) [REC 7 of 22].
 * 10 hitpoints, ranged every 3 ticks (wiki 4; REC 9745 every 3), the shot 67..80+3/tile cycles [REC 2243]; the
 * first goes for the nearest closed sarcophagus and hits it for 20 every 4 ticks [W 20; REC 9742 every 4]. Player
 * hits on them are max hits [W].
 */
export const BABOON = {
  count: 2, firstAfter: 6, every: 19, hp: 10, period: 3, range: 7, coffinPeriod: 4, coffinDamage: 20, despawn: 4, firstAttack: 3,
  shot: { startCycle: 67, baseCycle: 80, perTile: 3, height: 146, slope: 8, progress: 128 },
  throneTiles: [[43, 28], [43, 36]] as readonly (readonly [number, number])[], throneShare: 7 / 22,
} as const;
export const baboonSpawn = (tile: Tile): NpcSpawn => ({
  npcId: NPC.baboon, name: 'Baboon', combatLevel: 77, tile, size: 1, standSeq: SEQ.stand, walkSeq: SEQ.baboonWalk, orientation: 0,
  // [W] Baboon: hp 10, def 50, rng 80, mag 50; ranged +80 attack; defence +10 / 50 / 50, magic 50, ranged 50.
  combat: {
    hitpoints: BABOON.hp, attack: 0, strength: 0, defence: 50, ranged: 80, magic: 50,
    defenceBonus: { stab: 10, slash: 50, crush: 50, magic: 50, ranged: 50 }, attackBonus: 80, attackSpeed: BABOON.period,
  },
  blocksNpcs: false,
});

/**
 * Sarcophagus: 60 hitpoints [CACHE npc 11788]; opened, it fires 2-3 skulls every 3 ticks from 5 ticks after it opened
 * [REC 581 open 2755, volleys 2760, 2763, ...], each landing 90 cycles on at a 1x1 tile [W since 1 September 2022]
 * in a cone in front of it (REC targets up to 11 rows out, up to 6 columns aside).
 */
export const COFFIN = { hp: 60, firstVolley: 5, volleyEvery: 3, minShots: 2, maxShots: 3, flight: 90, rowsOut: [2, 11] as const, launchHeight: 150 } as const;
export const SKULL = { startHeight: 37, endHeight: 0, slope: 48, progress: 0 } as const;
export const coffinSpawn = (tile: Tile): NpcSpawn => ({
  npcId: NPC.coffin, name: 'Sarcophagus', combatLevel: 0, tile, size: 1, standSeq: -1, walkSeq: -1, orientation: 0,
  combat: { ...UNIT, hitpoints: COFFIN.hp }, attackable: false, blocksNpcs: true,
});
/** Gotta Have Faith: +1 damage per 5 prayer points missing (UNVERIFIED: the wiki says only "based on remaining prayer points"). */
export const FAITH_PER = 5;
/** Banana peel: stunned 3 seconds [W] = 5 ticks; 1-3 damage (UNVERIFIED, "a small amount"). */
export const PEEL = { stun: 5 } as const;

/** Death: despawn 4 ticks after the death seq [REC 3431 / 844: 9754 then the room clears]. */
export const DESPAWN_AFTER_DEATH = 4;

export const ALL_NPCS: readonly number[] = Object.values(NPC);
export const ALL_SEQS: readonly number[] = Object.values(SEQ);
export const ALL_SPOTS: readonly number[] = Object.values(SPOT);
export const ALL_SOUNDS: readonly number[] = Object.values(SOUND).flatMap((v) => (typeof v === 'number' ? [v] : v.map((p) => p[0])));
export const ALL_LOCS: readonly number[] = Object.values(LOC);

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 9752 NPC_MANDRILL_SPAWN01, 9754 NPC_MANDRILL_DESPAWN01). */
export const STAGE_SEQ = { spawn: 9752, despawn: 9754 } as const;
