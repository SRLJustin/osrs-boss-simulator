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

/** Where the challenge puts the player [REC LVL2-1 t200, LVL4-1 t3508, ToA-581 t1238: teleport to 3941,5408]. */
export const PLAYER_START = local(37, 32);
/** His first attack, ticks after the challenge starts [REC: +10 in all 14 recorded kills]. */
export const FIRST_ATTACK = 10;
/** Chance an attack changes style from the last one [REC: 169 switches in 455 back-to-back spit pairs, 37%]. */
export const STYLE_SWITCH = 1 / 3;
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
  /** Boulder crumbling, 9 ticks after the roar [REC LVL2-1 t338, roar t329]. */
  rockCrumble: 7717,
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
  rangedImpact: 1103,
  magicImpact: 131,
  dustfall: 2174,
  rock: 2172,
  jug: 2173,
  spread: 1555,
  single: 2194,
  dust: 2184,
  rockHit: 2191,
  jugSplash: 2192,
  droplet: 2193,
  boulder: 2195,
  /** Also the splash of a jug that leaves the platform [REC LVL2-1 t290]. */
  boulderSplash: 68,
  waterTile: 95,
  bloodHand: 377,
} as const;

/** Ranges of the area sounds [REC LVL2-1 sound_area rows: 5908 range 15, 5913 range 5, 5909 range 15 delay 1, 2496 range 10, 5869 range 2]. */
export const AREA = { throwSound: 15, landed: 5, acid: 15, jugBreak: 10, jugSplash: 2 } as const;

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
  jugBreak: 2496,
  jugSplash: 5869,
  shoreA: 1678,
  shoreB: 5882,
  shoreC: 5843,
  barrage: 102,
  roarPulse: [5829, 5881, 5888],
  roarDust: 4089,
} as const;
/** Synths on the roar animation tick, [id, delay cycles] [REC LVL2-1 t329]. */
export const ROAR_SOUNDS: readonly (readonly [number, number])[] = [[5860, 16], [5836, 20], [5845, 32], [5904, 69], [5838, 70], [5851, 79], [5863, 260]];
/** The three surge synths, all sent on the rockfall tick [REC LVL2-1 t260: 5852 at 200, 530, 920]. */
export const SURGE_DELAYS: readonly number[] = [200, 530, 920];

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
/** A pushed or pulled jug rolls 8 tiles at most, one a tick from the tick after [REC: LVL2-1 t309, LVL4-1 t5535 / t5735, toa-left-alex t2037, toa-right-alex t2362 all stop after 8]. */
export const JUG_SLIDE = 8;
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
  /** Slope of the pot and of the falling piece. */
  readonly slopes: readonly [number, number];
  /** The enraged animation 9626 and pots 2177 / 2179 (an enraged attack speed of 3 or less). */
  readonly enragedAnim: boolean;
}

/**
 * Flight of a spit [REC: 1006 spits in LVL2-1, LVL4-1, TOA-LEFT/RIGHT, ToA-581, ToA-844]: the pot (mouth 200 high ->
 * 700 over the burst tile, slope 30) leaves 60 cycles after the animation, 30 with the enraged animation; it bursts
 * at 120 cycles (90 at an attack speed of 5, path 4 and up) and the piece (700 -> 90, slope 127) lands 90 (60)
 * cycles later. The hitsplat comes the tick after: 8 ticks after the spit (6 at path 4 and up), and the prayer is
 * read the tick before it (65 hits blocked with the prayer off on the hitsplat tick, 1 hit with it off a tick earlier).
 */
export function spitTiming(path: number, enraged = false): SpitTiming {
  const tier = Math.min(2, Math.floor(path / 2));
  const enragedAnim = enraged && 4 - tier <= 3;
  const split = 7 - tier <= 5 ? 90 : 120;
  const arrival = split + split - 30;
  return {
    release: enragedAnim ? 30 : 60, split, arrival, impact: arrival / 30 + 1,
    mouth: { x: 7.5, y: 4.5, height: 200 }, burstHeight: 700, burstGraphicHeight: 750, endHeight: 90, slopes: [30, 127], enragedAnim,
  };
}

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
 * Ticks after the special starts (his attack slot; the game animates it the tick after): the spit is animated 1 tick
 * on, the throws leave 30 cycles into the tick after that and fall from 250 high on slope 35; jugs and acid land 7
 * ticks after the start at every path level [REC: jugs on the 6th tick after the animation in all 34 recorded
 * specials, path 0 TOA-LEFT/RIGHT included]; boulders land 5..7 ticks after it (one each in most first roars), 6 here.
 */
export const THROW = { animationCycles: 30, releaseCycles: 90, startHeight: 250, slope: 35, bloodDelay: 1 } as const;
export const landingTicks = (_path: number): { readonly rock: number; readonly jug: number; readonly acid: number } => ({ rock: 6, jug: 7, acid: 7 });
/** Mouth the throws leave from: 8.5 east, 4.5 north of his south-west tile [REC]. */
export const THROW_MOUTH = { x: 8, y: 4 } as const;

/**
 * Ticks from a first roar's start to its roar animation by his attack period; a second roar is 5 earlier [REC, from
 * the animation tick, one less than here: period 7 TOA-LEFT/RIGHT 33 / 28, period 6 LVL2-1 and ToA-581 31 / 26,
 * period 5 LVL4-1 29 / 24].
 */
const ROAR_WINDUP: Readonly<Record<number, number>> = { 7: 34, 6: 32, 5: 30 };
export const roarWindup = (period: number, second: boolean): number => (ROAR_WINDUP[period] ?? 34) - (second ? 5 : 0);
/**
 * After the roar animation: dust on 3, 5, 7; damage on 4, 6, 8 (boulders take 50 each); the boulders crumble on 9
 * and are gone on 12 [REC: 21 recorded roars]. He keeps attacking through the windup from 11 ticks after the start
 * (the 4 attacks the wiki names), holds from the tick before the roar and attacks again 11 ticks after it [REC: 21 roars].
 * The roar's damage on a player is UNVERIFIED (no recorded player stood outside a shelter).
 */
export const ROAR = { dust: [3, 5, 7], damage: [4, 6, 8], crumble: 9, over: 12, hit: 50, rockDamage: 50, firstAttack: 11, holdFrom: -1, resume: 11, dustOrigin: { x: 22, y: 32 } } as const;
/** A tile is sheltered from the roar if it is the 3 tiles east of a boulder on its row [W: "within 3 tiles behind"]. */
export const SHELTER_REACH = 3;

/**
 * Waves: boulders on tick 8, crests rise on 15, 22, 29 [REC LVL2-1: crests 267 / 274 / 281 from start 252], over after
 * 54. He attacks from tick 16 on; the third crest sets his next attack to tick 33, whatever his speed [REC: 13 recorded
 * Tidal Waves at periods 5, 6 and 7 all attack 32 ticks after the animation].
 */
export const WAVES = { boulders: 8, crests: [15, 22, 29] as readonly number[], over: 54, lifetime: 24, tail: 6, next: 39, firstAttack: 16, resetAt: 29, resume: 33 } as const;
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

/**
 * Every 6th auto he casts a blood spell, every 8th once enraged (cadence UNVERIFIED: the first cast is on the 6th
 * attack slot in LVL2-1 and TOA-LEFT/RIGHT, later ones do not fit a plain count); barrage, barrage, clouds in turn
 * [REC: 4 of 6 recorded kills follow it, none start on clouds but ToA-581's first]. The hands (377, no height) show on
 * the cast tick, the barrage graphic and sound 3 ticks later and its hitsplat on the tick after [REC: 12 of 12 barrages].
 */
export const BLOOD = { every: 6, everyEnraged: 8, delay: 3, splatDelay: 1, hitMin: 8, hitMax: 11, healx: 2, healxSpray: 3, cloudSpray: 4 } as const;
export const BLOOD_HANDS: readonly [number, number][] = [[7, 6], [6, 2]];
/**
 * A cloud loses 2 hitpoints a tick from its 4th tick [REC LVL2-1: three 30-hp clouds spawned t397, 2 a tick t401..415];
 * plays its death 3 ticks after the last and is gone 3 later [REC t418 / t421]; follows from its 3rd tick, contact
 * damage and rest ticks UNVERIFIED.
 */
export const CLOUD = { moveFrom: 3, decayFrom: 4, decay: 2, restTicks: 2, hitMin: 1, hitMax: 3, aggroRange: 15, deathSeq: 3, deathTicks: 3 } as const;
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
export const ALL_SOUNDS: readonly number[] = [
  ...Object.values(SOUND).flatMap((v) => (typeof v === 'number' ? [v] : [...v])),
  ...ROAR_SOUNDS.map(([id]) => id),
];
export const ALL_SEQS: readonly number[] = Object.values(SEQ);
export const ALL_NPCS: readonly number[] = [NPC.head, NPC.tail, NPC.jug, NPC.rock, NPC.wave, NPC.cloud, NPC.thinCloud];

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 9634 NPC_ZEBAK01_DEATH). */
export const STAGE_SEQ = { despawn: 9634 } as const;
