// Zebak (Tombs of Amascut, Path of Crondis) numbers. Sources, cited by tag and in docs/bosses/zebak.md:
//   [CACHE]  npc / seq / spotanim / loc defs        [W] OSRS wiki (Zebak oldid 15398327, Tombs of Amascut oldid 15430027,
//   Tombs of Amascut/Strategies oldid 15427250)     [REC] replays/bosses/toa/OSRS-ZebakLVL2-1, -ZebakLVL4-1, -ZebakLVL2-2
//   UNVERIFIED = neither the wiki nor a recording at hand confirms it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square (61, 84) [REC: boss npc coord 3918,5404,0]. */
export const REGION = 15700;
export const BASE_X = 3904;
export const BASE_Y = 5376;
/** The platform is plane 0 (collision, actors); plane 1 holds the floor decoration and the bridge. */
export const PLANE = 0;
export const PLANES: readonly number[] = [0, 1];

/** A tile of the room by its local coordinates (0..63 in the map square, as the recordings list them). */
export const local = (x: number, y: number): Tile => ({ x: BASE_X + x, y: BASE_Y + y, plane: PLANE });
export const key = (t: { readonly x: number; readonly y: number }): string => `${t.x},${t.y}`;
export const cheb = (a: { readonly x: number; readonly y: number }, b: { readonly x: number; readonly y: number }): number =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Where the player starts [REC LVL2-1: first position on the platform]. */
export const PLAYER_START = local(29, 32);
/** South-west tile of Zebak's 9x9 footprint [REC]. His tail stands 9 tiles west, one south [REC: 3909,5403]. */
export const BOSS_TILE = local(14, 28);
export const TAIL_TILE = local(5, 27);
export const BOSS_SIZE = 9;

/** Platform bounds (local) the floor tiles are taken from: columns 22..38, rows 22..42 [dump of region 15700 plane 0]. */
export const FLOOR = { x0: 22, x1: 38, y0: 22, y1: 42 } as const;
/** Waves and the water lanes use the wider columns 19..39 [REC LVL2-1 waves spawn on x 19..39]. */
export const WAVE_COLUMNS = { x0: 19, x1: 39 } as const;

export const NPC = {
  head: 11730,
  tail: 11731,
  jug: 11735,
  rock: 11737,
  wave: 11738,
  bloodWave: 11739,
  cloud: 11742,
  thinCloud: 11743,
} as const;

/** [CACHE] stand / attack seqs. Melee 9620 / 9622 enraged, ranged-or-magic spit 9624 / 9626 enraged. */
export const SEQ = {
  headIdle: 9618,
  tailIdle: 9619,
  melee: 9620,
  meleeEnraged: 9622,
  spit: 9624,
  spitEnraged: 9626,
  roar: 9628,
  tail: 9630,
  death: 9634,
  tailSpit: 9625,
  tailSpitEnraged: 9627,
  tailMelee: 9621,
  tailMeleeEnraged: 9623,
  tailRoar: 9629,
  tailWave: 9631,
  tailDeath: 9635,
  jugWalk: 6,
  waveStand: 7877,
  waveSpawn: 7878,
  cloudWalk: 8101,
  cloudStand: 8102,
  cloudDeath: 8103,
  swimIdle: 773,
  swim: 772,
} as const;

export const SPOT = {
  magicPot: 2176,
  magicPotFast: 2177,
  rangedPot: 2178,
  rangedPotFast: 2179,
  magicPiece: 2181,
  rangedPiece: 2187,
  rangedBurst: 2185,
  magicBurst: 2186,
  rock: 2172,
  jug: 2173,
  spread: 1555,
  single: 2194,
  dust: 2184,
  rockHit: 2191,
  jugSplash: 2192,
  droplet: 2193,
  boulder: 2195,
  boulderSplash: 68,
  waterTile: 95,
  waterBurst: 2449,
  bloodHand: 377,
} as const;

/** Ranges of the area sounds [REC LVL2-1 sound_area rows: 5908 range 15, 5913 range 5, 5909 range 15 delay 1, 2496 range 10]. */
export const AREA = { throwSound: 15, landed: 5, acid: 15, jugBreak: 10 } as const;

/** Server sounds [REC OSRS-ZebakLVL2-1 sends each of these ids as a synth or area sound]. */
export const SOUND = {
  magicSpit: 5823,
  rangedSpit: 5819,
  magicSplit: 5878,
  rangedSplit: 5896,
  impact: 5884,
  throwSound: 5908,
  landed: 5913,
  acidLanded: 5909,
  waveHit: 5868,
  surge: 5852,
  roarA: 5845,
  roarB: 5904,
  jugBreak: 2496,
  shoreA: 1678,
  shoreB: 5882,
  shoreC: 5843,
  barrage: 102,
  roarPulse: [5829, 5881, 5888],
} as const;

/** Acid pool locs (ground, no collision) and the water splash tile [CACHE: interact type 0 / shape 22]. */
export const ACID_LOCS: readonly number[] = [45570, 45571, 45574, 45575, 45570, 45574, 45572, 45573, 45576, 45571, 45575, 45570];
export const ACID_SHAPE = 10;
export const ALL_LOCS: readonly number[] = [45570, 45571, 45572, 45573, 45574, 45575, 45576];

/** One loc id per acid tile, stable for the pool's life. */
export function acidLoc(x: number, y: number): number {
  const h = Math.imul(x + 17, 73856093) ^ Math.imul(y + 31, 19349663);
  return ACID_LOCS[(h >>> 0) % ACID_LOCS.length]!;
}

// ---- stats ----

export const STATS = {
  /** [CACHE] att 250, def 70, str 140, hp 580, rng 120, mag 100; [W] bonuses. */
  attack: 250, defence: 70, strength: 140, ranged: 120, magic: 100,
  hp: 580,
  /** [W] Zebak's Defence can be lowered from 70 to 50. */
  defenceFloor: 50,
} as const;

export const COMBAT_LEVEL = 371;

/** Raid scaling [W]: every 5 raid levels +2% hitpoints, defence and accuracy; damage +2% likewise, capped at +150% (raid 375). */
export const RAID_DAMAGE_CAP = 375;
export const scaleStat = (v: number, raid: number): number => Math.floor((v * (250 + raid)) / 250);
export const scaleDamage = (v: number, raid: number): number => Math.floor((v * (250 + Math.min(RAID_DAMAGE_CAP, raid))) / 250);

/** Path level multiplier of hitpoints and damage, percent [W: first level +8%, each further +5%]. */
export const pathPercent = (path: number): number => (path === 0 ? 100 : 103 + 5 * path);

/** Invocation points of each Zebak invocation [W Tombs of Amascut Invocations]. Spray and Thinners need Not Just a Head. */
export const INVOCATION_POINTS = { quiet: 20, blood: 15, spray: 10, clouds: 5, upset: 15 } as const;

export interface Settings {
  readonly raid: number;
  readonly path: number;
  readonly quiet: boolean;
  readonly blood: boolean;
  readonly spray: boolean;
  readonly clouds: boolean;
  readonly upset: boolean;
  /** Ticks between his attacks: 7, minus one per two path levels, at most two [W]. */
  readonly period: number;
  /** Attack speed once enraged: 4, minus one per two path levels [W]. */
  readonly enragePeriod: number;
  /** Open columns in each wave: 3, minus one per two path levels [W]. */
  readonly gap: number;
  /** Acid spread 3x3, 5x5 with Upset Stomach; jug water 5x5, 3x3 with it [W]. */
  readonly acidWidth: number;
  readonly jugWidth: number;
  readonly cloudCount: number;
}

export function readSettings(o: Readonly<Record<string, boolean | string>>): Settings {
  const path = Math.max(0, Math.min(6, Number(o.path ?? 0) || 0));
  const other = Math.max(0, Number(o.other ?? 0) || 0);
  const quiet = o.quiet === true;
  const blood = o.blood === true;
  const spray = blood && o.spray === true;
  const clouds = blood && o.clouds === true;
  const upset = o.upset === true;
  const raid = other + (quiet ? INVOCATION_POINTS.quiet : 0) + (blood ? INVOCATION_POINTS.blood : 0) + (spray ? INVOCATION_POINTS.spray : 0)
    + (clouds ? INVOCATION_POINTS.clouds : 0) + (upset ? INVOCATION_POINTS.upset : 0);
  const tier = Math.min(2, Math.floor(path / 2));
  return {
    raid, path, quiet, blood, spray, clouds, upset,
    period: 7 - tier, enragePeriod: 4 - tier, gap: 3 - tier,
    acidWidth: upset ? 5 : 3, jugWidth: upset ? 3 : 5,
    cloudCount: blood ? (clouds ? 3 : 1) : 0,
  };
}

/**
 * Solo hitpoints: 580 x (1 + 0.4% per raid level) x path percent, rounded to 10 [W for the factors; the rounding to
 * a multiple of 10 is the game's scaling of one player's room: UNVERIFIED against a recording, 580 at raid 0 matches the wiki].
 */
export function bossHitpoints(raid: number, path: number): number {
  const raidHp = Math.floor((STATS.hp * (100 + Math.floor((raid * 4) / 10))) / 100);
  const pathHp = Math.floor((raidHp * pathPercent(path)) / 100);
  return Math.floor((pathHp + 5) / 10) * 10;
}

/** Highest hit of his attacks: melee 38, ranged and magic 16 [W], scaled by the raid and the path. */
export function autoMaxHit(melee: boolean, raid: number, path: number): number {
  const base = melee ? 38 : 16;
  return Math.floor((scaleDamage(base, raid) * pathPercent(path)) / 100);
}

export function bossCombat(s: Settings): NpcCombat {
  return {
    hitpoints: bossHitpoints(s.raid, s.path),
    attack: scaleStat(STATS.attack, s.raid),
    strength: STATS.strength,
    defence: scaleStat(STATS.defence, s.raid),
    ranged: scaleStat(STATS.ranged, s.raid),
    magic: scaleStat(STATS.magic, s.raid),
    // [W] melee defence 160 / 160 / 260, magic 200, ranged 110 each.
    defenceBonus: { stab: 160, slash: 160, crush: 260, magic: 200, ranged: 110 },
    attackBonus: 160,
    attackBonuses: { melee: 160, ranged: 220, magic: 215 },
    rangedDefence: { light: 110, standard: 110, heavy: 110 },
    attackSpeed: s.period,
    defenceFloor: STATS.defenceFloor,
  };
}

export function bossSpawn(s: Settings): NpcSpawn {
  return {
    npcId: NPC.head, name: 'Zebak', combatLevel: COMBAT_LEVEL, tile: BOSS_TILE, size: BOSS_SIZE,
    standSeq: SEQ.headIdle, walkSeq: -1, orientation: 1536, combat: bossCombat(s), boss: true, blocksNpcs: false,
  };
}

const UNIT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 1,
};

export function tailSpawn(s: Settings): NpcSpawn {
  return {
    npcId: NPC.tail, name: "Zebak's Tail", combatLevel: 0, tile: TAIL_TILE, size: BOSS_SIZE,
    standSeq: SEQ.tailIdle, walkSeq: -1, orientation: 1536, combat: { ...UNIT, hitpoints: bossHitpoints(s.raid, s.path) },
    attackable: false, blocksNpcs: false,
  };
}

/** Jug: 5 hitpoints, ops Push / Pull / Hit [CACHE]. */
export const JUG_HP = 5;
/** Op numbers of the jug's menu (1-based: Push, -, Pull, Hit) [CACHE]. */
export const JUG_OP = { push: 1, pull: 3, hit: 4 } as const;
/** A pushed or pulled jug slides this many tiles at most, one a tick [UNVERIFIED: their guide says it slides until it stops; 6 matches the room]. */
export const JUG_SLIDE = 6;
/** Rock: 150 hitpoints, takes 50 from each roar pulse [CACHE hp, W "each rock has 150 health", "causing the rock to take 50 damage"]. */
export const ROCK_HP = 150;

export const jugSpawn = (tile: Tile): NpcSpawn => ({
  npcId: NPC.jug, name: 'Jug', combatLevel: 0, tile, size: 1, standSeq: -1, walkSeq: SEQ.jugWalk, orientation: 0,
  combat: { ...UNIT, hitpoints: JUG_HP }, blocksNpcs: false,
});
export const rockSpawn = (tile: Tile): NpcSpawn => ({
  npcId: NPC.rock, name: 'Boulder', combatLevel: 0, tile, size: 1, standSeq: -1, walkSeq: -1, orientation: 0,
  combat: { ...UNIT, hitpoints: ROCK_HP }, attackable: false, blocksNpcs: false,
});
export const waveSpawn = (tile: Tile, dir: 1 | -1): NpcSpawn => ({
  npcId: NPC.wave, name: 'Wave', combatLevel: 0, tile, size: 1, standSeq: SEQ.waveStand, walkSeq: SEQ.waveStand,
  orientation: dir > 0 ? 1024 : 0, combat: UNIT, attackable: false, blocksNpcs: false,
});
/** Blood cloud: 25 hitpoints (2x2), 30 with Blood Thinners (1x1) [CACHE]. */
export const cloudSpawn = (tile: Tile, thin: boolean): NpcSpawn => ({
  npcId: thin ? NPC.thinCloud : NPC.cloud, name: 'Blood Cloud', combatLevel: 0, tile, size: thin ? 1 : 2,
  standSeq: SEQ.cloudStand, walkSeq: SEQ.cloudWalk, orientation: 0,
  combat: { ...UNIT, hitpoints: thin ? 30 : 25 }, attackable: false, blocksNpcs: false,
});

// ---- the spit (ranged or magic attack) ----

export interface SpitTiming {
  /** Cycles (30 a tick) from the attack tick to the pot leaving his mouth, bursting, and the piece landing. */
  readonly release: number;
  readonly split: number;
  readonly arrival: number;
  /** Ticks from the attack tick to the hitsplat. */
  readonly impact: number;
  /** Mouth offset from his south-west tile, tiles; height in cache units (128 a tile). */
  readonly mouth: { readonly x: number; readonly y: number; readonly height: number };
  readonly burstHeight: number;
  readonly burstGraphicHeight: number;
  readonly endHeight: number;
  /** Slope of the pot and of the falling piece; null = computed from the geometry. */
  readonly slopes: readonly [number | null, number];
  /** The fast spit of path level 4 and up uses the enraged pot graphics when he is enraged. */
  readonly enragedPots: boolean;
}

/**
 * Flight of a path 0..3 spit: the pot leaves 60 cycles after the animation starts, bursts at 120 and the piece lands at
 * 210 (8 ticks). UNVERIFIED: the cycle, height and slope values are not in the recordings checked (only the spit
 * cadence and the sound delays 120 / 210 match LVL2-1; the hitsplat 8 ticks on is not read off a hitsplat row).
 */
export const STANDARD_SPIT: SpitTiming = {
  release: 60, split: 120, arrival: 210, impact: 8,
  mouth: { x: 7.5, y: 4.5, height: 200 }, burstHeight: 700, burstGraphicHeight: 750, endHeight: 90, slopes: [30, 127], enragedPots: false,
};
/** Path level 4 and up [W: auto-attacks are faster, "only the projectile launch"]. Heights and cycles UNVERIFIED (ZebakLVL4-1 pins the 5-tick spit cadence, not the flight). */
export const FAST_SPIT: SpitTiming = {
  release: 56, split: 85, arrival: 142, impact: 5,
  mouth: { x: 8.58, y: 4.54, height: 309 }, burstHeight: 560, burstGraphicHeight: 560, endHeight: 64, slopes: [null, 0], enragedPots: true,
};
export const spitTiming = (path: number): SpitTiming => (path >= 4 ? FAST_SPIT : STANDARD_SPIT);

/** The tile the pot bursts over: 15 east and 4 north of his south-west tile [REC, standard spit]. */
export const SPLIT_OFFSET = { x: 15, y: 4 } as const;
/** His melee row: the column just east of his footprint, rows of his body [wiki Zebak: "can be avoided by standing away from melee range"; rows from the footprint]. */
export const BITE = { x: 23, y0: 28, y1: 36 } as const;
/** The melee hit lands one tick on, on the two columns next to his body [UNVERIFIED: depth 2 estimated]. */
export const BITE_IMPACT_DEPTH = 2;
export const MELEE_DELAY = 1;
/** Protect from Melee takes his melee to a quarter and fails half the time [W: "reduced accuracy and damage"; the 25% and 50% are UNVERIFIED]. */
export const MELEE_PRAYER = { damage: 0.25, failChance: 0.5 } as const;
/** Quiet Prayers: a protection prayer is 10% less effective, so 10% of the hit gets through [W Quiet Prayers: "10% less effective"; read as 10% leaks: UNVERIFIED]. */
export const QUIET_LEAK = 0.1;

/** Bleed after a melee hit: 50% chance, 14 ticks, 2-10 a tick while moving [UNVERIFIED: the wiki gives no numbers; chance, length and damage estimated]. */
export const BLEED = { chance: 0.5, duration: 14, min: 2, max: 10 } as const;

// ---- specials ----

/** He starts a special at these hitpoint percentages and alternates the two [W]. First is random: UNVERIFIED (recordings start on roar and on waves). */
export const THRESHOLDS: readonly number[] = [85, 70, 55, 40];
/** Enraged below 25% [W]. */
export const ENRAGE_PERCENT = 25;

/**
 * Ticks after the special starts: the spit is animated 1 tick on and 30 cycles in [REC LVL2-1 tick 253 after start 252];
 * rocks land at 6, jugs and acid at 6 on path 0..1 and 7 on path 2 and up [REC LVL2-1 jugs 259 / start 252; LVL4-1 jugs
 * 3657 / 3650; path 0..1 is UNVERIFIED]; the thrown pieces fall from 250 high on slope 35.
 */
export const THROW = { animationCycles: 30, releaseCycles: 60, startHeight: 250, slope: 35, bloodDelay: 1 } as const;
export const landingTicks = (path: number): { readonly rock: number; readonly jug: number; readonly acid: number } =>
  path >= 2 ? { rock: 6, jug: 7, acid: 7 } : { rock: 6, jug: 6, acid: 6 };
/** Mouth the throws leave from: 8.5 east, 4.5 north of his south-west tile [REC]. */
export const THROW_MOUTH = { x: 8, y: 4 } as const;

/** Ticks from a first roar's start to its roar animation by his attack period; a second roar is 5 earlier [REC LVL2-1 roar anim 329 / spit 298 (period 6: 31); LVL4-1 3738 / 3709 (period 5: 29); period 7 = 34 UNVERIFIED]. */
const ROAR_WINDUP: Readonly<Record<number, number>> = { 7: 34, 6: 31, 5: 29 };
export const roarWindup = (period: number, second: boolean): number => (ROAR_WINDUP[period] ?? 34) - (second ? 5 : 0);
/** Roar pulses after its animation: dust on 3, 5, 7; damage on 4, 6, 8; over on 11 [UNVERIFIED: ZebakLVL2-1 pins only the roar animation tick]. */
export const ROAR = { dust: [3, 5, 7], damage: [4, 6, 8], over: 11, hit: 50, rockDamage: 50, recovery: 11, dustOrigin: { x: 22, y: 32 } } as const;
/** A tile is sheltered from the roar if it is the 3 tiles east of a boulder on its row [W: "within 3 tiles behind"]. */
export const SHELTER_REACH = 3;

/** Waves: boulders on tick 8, crests rise on 15, 22, 29 [REC LVL2-1: crests 267 / 274 / 281 from start 252], over after 54. */
export const WAVES = { boulders: 8, crests: [15, 22, 29] as readonly number[], over: 54, lifetime: 24, tail: 6, next: 39 } as const;
/** The first wave runs north from the south shore, then the next from the north [W "first iteration ... south"]. */
export const crestShore = (dir: 1 | -1): number => (dir > 0 ? 21 : 43);
/** The gap starts on a random column 23..33 [REC: observed 23, 24, 25, 28, 30; the upper bound is UNVERIFIED]. */
export const GAP_START = { first: 23, count: 11 } as const;
export const SHORE_ROCK_COLUMNS: readonly number[] = [19, 22, 25, 28, 31, 34, 37];
/** The wave deals 6-10 scaled by the raid and throws the player 3 rows [W: "6 - 10 damage, pushed"; 3 rows REC-less estimate: UNVERIFIED]. */
export const WAVE_HIT = { min: 6, max: 10, push: 3 } as const;
/** Acid: 6-9 a tick scaled [UNVERIFIED: two recorded ticks of 14-22 at raid 370 imply 6-9 before scaling, nothing else]. */
export const ACID_HIT = { min: 6, max: 9 } as const;
/** Water: bite every 4 ticks for 8-20 melee, the player walks and cannot attack [W]. Numbers UNVERIFIED. */
export const WATER = { biteEvery: 4, min: 8, max: 20, biteTakes: 0.4 } as const;
export const water = (dir: 1 | -1): { readonly lane: number; readonly columns: readonly number[]; readonly edge: number } =>
  dir > 0 ? { lane: 45, columns: [29, 30], edge: 42 } : { lane: 20, columns: [30, 31], edge: 22 };
/** Acid washed by a crest after 1-3 crest rows [UNVERIFIED]. */
export const ACID_CRESTS = 3;

// ---- blood magic (Not Just a Head) ----

/** Every 6th auto he casts a blood spell, every 8th once enraged; clouds, barrage, barrage in turn [UNVERIFIED cadence: no blood invocation in LVL2-1, one cloud spawn seen in LVL4-1]. */
export const BLOOD = { every: 6, everyEnraged: 8, delay: 3, hitMin: 8, hitMax: 11, healx: 2, healxSpray: 3, cloudSpray: 4 } as const;
export const BLOOD_HANDS: readonly [number, number][] = [[7, 6], [6, 2]];
/** A cloud loses 2 hitpoints a tick from its 4th tick, starts to follow on its 3rd [UNVERIFIED: spawn rows seen in LVL4-1, decay and rest ticks estimated]. */
export const CLOUD = { moveFrom: 3, decayFrom: 4, decay: 2, restTicks: 2, hitMin: 1, hitMax: 3, aggroRange: 15, deathTicks: 3 } as const;
/** Clouds spawn on columns 28-30, rows 24-26 (south) or 38-40 (north) [REC]. */
export const CLOUD_SPAWN = { x: 28, south: 24, north: 38 } as const;

// ---- throw layouts (local tiles) ----

export interface Layout {
  readonly rocks: readonly [number, number][];
  readonly jugs: readonly [number, number][];
  /** Pools that spread to neighbours (graphic 1555). */
  readonly spread: readonly [number, number][];
  readonly singles: readonly [number, number][];
}

/**
 * Great Roar layouts: three variants of the first roar, two of the second [UNVERIFIED per tile: a roar of
 * LVL2-1 uses other jugs and boulders than any of these; the wave jugs below are verified].
 */
export const FIRST_ROARS: readonly Layout[] = [
  {
    rocks: [[24, 29], [25, 30]],
    jugs: [[25, 27], [27, 26], [35, 26], [35, 31], [36, 33], [34, 37], [33, 38]],
    spread: [[25, 28], [25, 33], [25, 36], [27, 29], [27, 32], [27, 35]],
    singles: [[25, 26], [26, 38], [30, 36], [33, 25], [32, 34], [34, 29], [34, 32]],
  },
  {
    rocks: [[24, 29], [24, 34], [25, 35]],
    jugs: [[25, 27], [27, 26], [32, 30], [35, 26], [35, 31], [36, 33], [34, 38]],
    spread: [[25, 29], [25, 33], [26, 36], [27, 29], [27, 35], [28, 36]],
    singles: [[30, 25], [32, 26], [32, 33], [31, 38], [34, 30], [33, 38], [35, 34]],
  },
  {
    rocks: [[24, 32], [24, 33]],
    jugs: [[25, 27], [27, 26], [32, 30], [35, 26], [35, 31], [36, 33], [34, 38]],
    spread: [[25, 32], [25, 33], [26, 31], [26, 34], [27, 33]],
    singles: [[29, 26], [32, 33], [33, 36], [35, 39], [36, 32], [33, 24]],
  },
];
export const SECOND_ROARS: readonly Layout[] = [
  {
    rocks: [[30, 32], [30, 34], [29, 35]],
    jugs: [[27, 31], [27, 36], [28, 38], [31, 25], [33, 26], [32, 38], [36, 33]],
    spread: [[30, 28], [29, 29], [30, 31], [32, 33], [31, 36], [32, 28], [32, 35]],
    singles: [[25, 27], [24, 37], [25, 38], [27, 27], [31, 39], [34, 31], [35, 31]],
  },
  {
    rocks: [[29, 35], [29, 33], [30, 31]],
    jugs: [[27, 31], [27, 36], [28, 38], [31, 25], [33, 26], [32, 38], [36, 33]],
    spread: [[30, 34], [30, 32], [31, 30], [31, 36], [32, 33], [32, 29]],
    singles: [[25, 27], [24, 37], [25, 38], [27, 27], [34, 31], [31, 39], [35, 31]],
  },
];
/** Tidal Waves throw these five jugs every time [REC LVL2-1 ticks 259 / 359: the five jug tiles match exactly]. */
export const WAVE_JUGS: readonly [number, number][] = [[26, 32], [27, 32], [30, 25], [31, 26], [33, 38]];
export const WAVE_SPREADS: readonly (readonly [number, number][])[] = [
  [[25, 28], [28, 30], [27, 38], [29, 35], [31, 32], [33, 29], [34, 35]],
  [[25, 28], [28, 29], [28, 37], [31, 32], [33, 28], [34, 35], [35, 26]],
];
export const WAVE_SINGLES: readonly [number, number][] = [[25, 41], [30, 37], [32, 26], [33, 24], [35, 29], [36, 37]];

/** All sounds and spots, flat, for the asset manifest. */
export const ALL_SPOTS: readonly number[] = Object.values(SPOT);
export const ALL_SOUNDS: readonly number[] = Object.values(SOUND).flatMap((v) => (typeof v === 'number' ? [v] : [...v]));
export const ALL_SEQS: readonly number[] = Object.values(SEQ);
export const ALL_NPCS: readonly number[] = [NPC.head, NPC.tail, NPC.jug, NPC.rock, NPC.wave, NPC.cloud, NPC.thinCloud];
