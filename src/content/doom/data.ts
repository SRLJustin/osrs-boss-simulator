// Doom of Mokhaiotl numbers (docs/bosses/doom.md). Source tags: [W] wiki (Doom_of_Mokhaiotl and its Strategies,
// oldid 15414508), [R] recordings replays/community/bosses/OSRS-Doom-1164-rev237-LeaguesVI and
// OSRS-Doom-1168-rev237-LeaguesVI plus replays/bosses/OSRS-Doom, OSRS-Doom-2 and OSRS-Doom-3 (82 floors, delves 1-11,
// read tick by tick), [C] cache. A value none of them confirms is marked UNVERIFIED.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export const NPC = {
  doom: 14707, shielded: 14708, burrowed: 14709,
  larva: 14710, rangedLarva: 14711, magicLarva: 14712, meleeLarva: 14713,
  earth: 14714, earthenShield: 14715, giantRangedLarva: 14788, giantMagicLarva: 14789,
} as const;

export const LOC = { acid: 57283, rock: 57286 } as const;
/** Both locs are added with shape 10 and a random rotation [R]. */
export const LOC_SHAPE = 10;

/** Npc seqs [R names]: the boss, the earth, the shield, the larvae. */
export const SEQ = {
  idle: 12405, orb: 12406, rockThrow: 12407, beamCharge: 12408, beamLoop: 12409, beamCancel: 12410, beamFire: 12411,
  areaCharge: 12412, areaLoop: 12413, areaSlam: 12414, areaReturn: 12415, tongue: 12416, emerge: 12418, despawn: 12422,
  shieldBreak: 12420, burrowIdle: 12421, burrowMove: 12417, burrowAttack: 12419,
  earthIdle: 12431, earthSpawn: 12432, earthDeath: 12433,
  shieldIdle: 12435, shieldSpawn: 12436, shieldDeath: 12437,
  larvaCrawl: 12456, larvaSpawn: 12458, larvaDeath: 12459,
} as const;

export const SPOT = {
  orb: { melee: 3378, magic: 3379, ranged: 3380 },
  /** The burst of an orb that lands unprayed, at height 100 [R: 2490-2492 on the player]. */
  orbImpact: { melee: 2491, magic: 2492, ranged: 2490 },
  emerge: 3372,
  rockLaunch: { ranged: 3384, magic: 3385 },
  rockSplit: { ranged: 3386, magic: 3387 },
  debris: [3388, 3389, 3390, 3391, 3392, 3393, 3394, 3395],
  debrisShadow: 2380,
  debrisImpact: 3404,
  areaSlam: 3370,
  floorSlam: [3405, 3406, 3407],
  beamHead: 3409, beamMiddle: 3410, beamEnd: 3411, beamCharge: 3412, beamImpact: 3413,
  larvaSpawn: 3417, larvaBlast: 3374, larvaImpact: 3426,
  acidBlob: 3445, acidSplat: [3429, 3430, 3431, 3432],
  despawn: 3377,
  holyWater: 192, holyWaterShadow: 1446, holyWaterSplash: 68,
  shieldBreak: 3375, fallingRock: 2529, rockCrumble: 2699,
  eye: 3416, eyeLinger: 3415, burrowGlow: 3414, burrowMove: 3371, burrowAttack: 3373,
} as const;

/** The player's seq as a rock shoves them off its tile [R: 1114 with the exact move, every recorded shove]. */
export const PLAYER_SHOVE_SEQ = 1114;

/** Server sounds [R: counted in OSRS-Doom-1168; the rest of his sounds ride on his seqs]. */
export const SOUND = {
  rockBurst: 10331, rockPiece: 10297, hurt: 10345,
  orb: { magic: 10375, ranged: 10341, melee: 10367 },
  orbImpact: { magic: 7023, ranged: 7026, melee: 7025 },
  shieldBreak: [{ id: 10303, delay: 0 }, { id: 10301, delay: 45 }, { id: 10372, delay: 160 }],
} as const;

/**
 * Regions [R: boss spawn tiles (1309,9571) at delve 1, (3421,6435) at 2-5, (3549,6435) from 6, 82 of 82 recorded
 * floors]. Local tile = world tile - region origin.
 */
export const REGIONS = { first: 5269, mid: 13668, deep: 14180 } as const;
export const regionFor = (delve: number): number => (delve <= 1 ? REGIONS.first : delve <= 5 ? REGIONS.mid : REGIONS.deep);
export const regionBase = (region: number): { x: number; y: number } => ({ x: (region >> 8) * 64, y: (region & 255) * 64 });

/** Local tiles of the room [R: the recorded player and boss tiles; floor rows from the cache collision]. */
export const FLOOR = { minX: 19, maxX: 43, minY: 23, maxY: 49 } as const;
export const BOSS_START = { x: 29, y: 35 } as const;
export const BOSS_SIZE = 5;
/** Delve 1 starts in the corridor south of the room, the deeper delves inside it [R: first recorded player tile of each delve]. */
export const PLAYER_START = { first: { x: 31, y: 23 }, deeper: { x: 31, y: 30 } } as const;

/**
 * Volatile earth tiles. While he stands where he surfaced only the first 32 are used; once a burrow has moved him
 * all come in, never within 3 tiles of his centre [R: every earth of 119 casts, local tiles: the 32 in 35 casts with
 * him at his start, all 47 in the 84 after a burrow, no other tile].
 */
export const EARTH_POOL: readonly (readonly [number, number])[] = [
  [21, 47], [22, 29], [22, 34], [22, 45], [23, 40], [24, 37], [25, 32], [25, 43], [25, 47], [26, 28],
  [27, 35], [27, 39], [28, 45], [29, 31], [29, 42], [30, 27], [31, 47], [32, 32], [32, 44], [33, 29],
  [35, 27], [35, 41], [36, 33], [36, 38], [36, 44], [38, 29], [38, 36], [39, 32], [39, 42], [40, 35],
  [40, 38], [40, 45],
  [29, 38], [29, 49], [31, 40], [33, 37], [34, 35], [39, 48], [40, 49],
  [19, 27], [19, 42], [20, 38], [30, 35], [33, 25], [35, 48], [37, 25], [40, 26],
];
export const EARTH_POOL_AT_START = 32;

/** What each delve changes. Arrays are indexed by delve - 1. */
const HITPOINTS = [525, 550, 575, 600, 625, 650, 650, 675]; // [W] [R boss bar]
const ATTACK_SPEED = [6, 6, 5, 5, 5, 5, 4, 4]; // [W] [R: gaps between attack seqs, 1164 and 1168]
const COMBAT_LEVEL = [558, 608, 658, 708, 758, 808, 858, 908]; // [W]
const ORB_MAX = [47, 50, 50, 50, 53, 53, 57, 65]; // [W]
const BEAM_MAX = [60, 60, 60, 80, 80, 99, 99, 99]; // [R: hits 1 tick after the fire seq: 60 / 80 / 99 by delve]
/** Cycles from the orb's start (cycle 55) to its landing, whatever the distance [R, every delve]. */
const ORB_END = [205, 205, 175, 175, 145, 145, 145, 145];
/** Debris picks per rock; fewer pieces land when picks repeat [R: 7-8, 10-12, 12-15, 15-18, 17-20, 18-21, 20-24, 16-26 pieces]. */
const ROCK_PIECES = [8, 12, 15, 18, 20, 22, 25, 27];
const SHOCKWAVES = [1, 1, 2, 2, 3, 3, 4, 5]; // [W]
const TRAMPLE = [10, 10, 10, 10, 10, 20, 30, 40]; // [W]
const ZOOM_SPEED = [4, 4, 4, 4, 4, 4, 6, 8]; // [R: the burrowed zoom's longest step a tick, 4 / 4 / 6 / 8 at delves 5-8 over 504 steps]

export interface DelveRules {
  readonly delve: number;
  readonly hitpoints: number;
  readonly attackSpeed: number;
  readonly combatLevel: number;
  readonly orbMax: number;
  readonly orbStyles: readonly ('ranged' | 'magic' | 'melee')[];
  readonly orbEnd: number;
  readonly rocks: number;
  readonly rockPieces: number;
  readonly rockOrbs: number;
  readonly rockBurstTicks: number;
  readonly rockFlight: number;
  readonly secondRockFlight: number;
  readonly rockOrbFirst: number;
  readonly afterRock: number;
  readonly beamMax: number;
  readonly punishDelay: number;
  readonly shockwaves: number;
  readonly earthStepTicks: number;
  readonly larvaChance: number;
  readonly larvaePair: boolean;
  readonly giantLarvae: boolean;
  readonly shieldLarvaGap: readonly [number, number];
  readonly acid: boolean;
  readonly acidExtraBlobs: number;
  readonly shield: boolean;
  readonly burrows: boolean;
  readonly zooms: number;
  readonly zoomSpeed: number;
  readonly carSlams: boolean;
  readonly fallingRocks: number;
  readonly trample: number;
}

export function delveRules(delve: number): DelveRules {
  const i = Math.min(8, Math.max(1, delve)) - 1;
  const d = i + 1;
  return {
    delve: d,
    hitpoints: HITPOINTS[i]!,
    attackSpeed: ATTACK_SPEED[i]!,
    combatLevel: COMBAT_LEVEL[i]!,
    orbMax: ORB_MAX[i]!,
    // Melee orbs from delve 2 [W].
    orbStyles: d >= 2 ? ['ranged', 'magic', 'melee'] : ['ranged', 'magic'],
    orbEnd: ORB_END[i]!,
    // Two throws at delve 8 [W].
    rocks: d >= 8 ? 2 : 1,
    rockPieces: ROCK_PIECES[i]!,
    // 1 / 2 / 3 extra orbs: delve 1 / 2-3 / 4+ [W] [R: rock orbs (0,90),(0,120),(0,150) cycles].
    rockOrbs: d >= 4 ? 3 : d >= 2 ? 2 : 1,
    // Ticks from the throw to the burst [R: 7 then 6 from delve 5, 2389 -> 2395].
    rockBurstTicks: d >= 5 ? 6 : 7,
    rockFlight: d >= 5 ? 180 : 210,
    // Delve 8: both rocks leave together, the second lands 3 ticks later [R: cycles 60-180 and 60-270].
    secondRockFlight: 270,
    // Cycle the rock's first orb lands after the debris [R: 90, 150 at delve 2, 30 from delve 7]; 30 cycles between the rest.
    rockOrbFirst: d >= 7 ? 30 : d === 2 ? 150 : 90,
    // Twice the attack speed after a throw, three times at delve 8 [R: 12 / 12 / 10 / 10 / 10 / 10 / 8 / 12].
    afterRock: (d >= 8 ? 3 : 2) * ATTACK_SPEED[i]!,
    beamMax: BEAM_MAX[i]!,
    // 8 ticks at delves 1-2, 7 at 3-6, 6 from 7 [W].
    punishDelay: d >= 7 ? 6 : d >= 3 ? 7 : 8,
    shockwaves: SHOCKWAVES[i]!,
    // The earthen shield steps every 2 ticks at delves 1-2 ("half speed"), then every tick [W].
    earthStepTicks: d >= 3 ? 1 : 2,
    // Outside the shield larvae drop only on an attack's tick [R: 282 of 282 drops]: 55 of 182 attacks at delve 1, 40 of
    // 200 at 2, 45 of 276 at 3, 41 of 262 at 4, 29 of 166 at 5, 25 of 130 at 6, 18 of 133 at 7, 14 of 102 at 8.
    larvaChance: d === 1 ? 0.3 : d === 2 ? 0.2 : 0.15,
    // Two of one colour at delves 5-7, one giant (2x2, 4 hp) from 8 outside the shield [W] [R: drop sizes].
    larvaePair: d >= 5 && d <= 7,
    giantLarvae: d >= 8,
    // Ticks between the shield's larvae: 7-9 at delves 3-4, 5-7 at 5-6, 4-6 from 7 [R: 138 / 207 / 216 gaps].
    shieldLarvaGap: d <= 4 ? [7, 9] : d <= 6 ? [5, 7] : [4, 6],
    acid: d >= 3,
    acidExtraBlobs: d >= 8 ? 3 : d >= 4 ? 2 : 1,
    shield: d >= 3,
    // From delve 5 each shield ends in a burrow [W].
    burrows: d >= 5,
    zooms: d >= 6 ? 3 : 2,
    zoomSpeed: ZOOM_SPEED[i]!,
    // A car slam 9 ticks after each eye from delve 6 [W].
    carSlams: d >= 6,
    // Rocks falling as he burrows [R: 26-29 at delve 5, 22-23 at 6-7, 15-16 at 8 shadows].
    fallingRocks: d >= 8 ? 16 : d >= 6 ? 23 : 28,
    trample: TRAMPLE[i]!,
  };
}

/** Wiki stats of the Doom, every delve the same [W] [C: levels 300 / 90 / 190 / 110 / 275]. */
export function combat(rules: DelveRules): NpcCombat {
  return {
    hitpoints: rules.hitpoints,
    attack: 300,
    strength: 190,
    defence: 90,
    ranged: 110,
    magic: 275,
    defenceBonus: { stab: 300, slash: 300, crush: 60, magic: 160, ranged: 160 },
    rangedDefence: { light: 160, standard: 160, heavy: 160 },
    attackBonus: 210,
    attackBonuses: { melee: 210, ranged: 120, magic: 125 },
    attackSpeed: rules.attackSpeed,
    // Defence drain cap 30 [W].
    defenceFloor: 60,
  };
}

const SIMPLE: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
};

export type Form = 'doom' | 'shielded' | 'burrowed';
const FORM_NPC: Record<Form, number> = { doom: NPC.doom, shielded: NPC.shielded, burrowed: NPC.burrowed };
const FORM_NAME: Record<Form, string> = { doom: 'Doom of Mokhaiotl', shielded: 'Doom of Mokhaiotl (Shielded)', burrowed: 'Doom of Mokhaiotl (Burrowed)' };

/** The boss in one of its forms; the burrowed one stands on its own pose and walks with the zoom seq [C]. */
export function bossSpawn(rules: DelveRules, form: Form, tile: Tile, hp: number): NpcSpawn {
  return {
    npcId: FORM_NPC[form],
    name: FORM_NAME[form],
    combatLevel: form === 'burrowed' ? rules.combatLevel + 200 : rules.combatLevel,
    tile,
    size: BOSS_SIZE,
    standSeq: form === 'burrowed' ? SEQ.burrowIdle : SEQ.idle,
    walkSeq: form === 'burrowed' ? SEQ.burrowMove : -1,
    orientation: 0,
    combat: combat(rules),
    hp,
    boss: true,
    freezable: false,
  };
}

export interface LarvaKind {
  readonly npcId: number;
  readonly name: string;
  readonly size: number;
  readonly hp: number;
}

export const LARVAE = {
  plain: { npcId: NPC.larva, name: 'Demonic larva', size: 1, hp: 2 },
  ranged: { npcId: NPC.rangedLarva, name: 'Demonic range larva', size: 1, hp: 2 },
  magic: { npcId: NPC.magicLarva, name: 'Demonic magic larva', size: 1, hp: 2 },
  melee: { npcId: NPC.meleeLarva, name: 'Demonic melee larva', size: 1, hp: 2 },
  giantRanged: { npcId: NPC.giantRangedLarva, name: 'Giant demonic range larva', size: 2, hp: 4 },
  giantMagic: { npcId: NPC.giantMagicLarva, name: 'Giant demonic magic larva', size: 2, hp: 4 },
} as const satisfies Record<string, LarvaKind>;

export function minionSpawn(npcId: number, name: string, size: number, hp: number, tile: Tile, standSeq: number, attackable = true): NpcSpawn {
  return {
    npcId, name, combatLevel: 0, tile, size, standSeq, walkSeq: standSeq, orientation: 0,
    combat: { ...SIMPLE, hitpoints: hp }, attackable, blocksNpcs: false, freezable: false,
  };
}

// ---- attack numbers ----

/** Ticks of his first attack after he surfaces [R: emerge 111, first attack 117]. */
export const FIRST_ATTACK = 6;
/**
 * Tongue beside him: up to 40, halved by Protect from Melee [W]; he acts again attack speed - 2 ticks later
 * [R: 4 / 4 / 3 / 3 / 3 / 3 / 2 / 2 at delves 1-8 in 7 / 8 / 21 / 15 / 5 / 5 / 1 / 22 swings].
 */
export const TONGUE_MAX = 40;
export const tongueTicks = (rules: DelveRules): number => rules.attackSpeed - 2;
/**
 * Chance of a rock throw by the orbs thrown since the last one [R: delves 1-2 throws 5 of 118 / 60 of 132 / 50 of 66 /
 * 16 of 16 after 0 / 1 / 2 / 3 orbs; delves 3+ 8 of 278 / 136 of 348 / 134 of 175 / 33 of 33].
 */
export const rockChance = (delve: number): readonly number[] => (delve <= 2 ? [0.04, 0.45, 0.76, 1] : [0.03, 0.39, 0.77, 1]);
/** Throw chance at a delve's start and after a shield or burrow, before his first orb [R: 11 of 44 at delves 1-2, 106 of 285 deeper]. */
export const freshRockChance = (delve: number): number => (delve <= 2 ? 0.25 : 0.37);
/**
 * Melee charge after a throw: chance, ticks after the throw, ticks to the beam [R: charge 2 ticks after 221 of 504 throws
 * outside the volatile earth, none of 55 inside it; the one plain charge left alone fired 13 ticks after its seq,
 * OSRS-Doom-3 t15954 -> t15967].
 */
export const CHARGE = { chance: 0.44, delay: 2, ticks: 13 } as const;
/** Attacks before the volatile earth turn on delves 1-4 [R: 11 in 30 of 30 casts, delves 1-4]. */
export const TURNS_BEFORE_SHOCKWAVE = 11;
/** A rock or its debris landing on the player [W: up to 21] [R: 12-21 over 20 hits, never lower]. */
export const ROCK_DAMAGE = [12, 21] as const;
export const LARVA_BLAST_MAX = 21;
export const SHOCKWAVE_DAMAGE = [26, 42] as const; // [W] 30-42; [R] 26-40 over 17 hits
/** Car slam on a player no rock shelters, 6 ticks after its seq [R: 25-42 over 16 hits, delves 6-11]. */
export const CAR_SLAM_DAMAGE = [25, 42] as const;
/** Volatile earths a cast [R: 18-29 at delves 1-4 over 30 casts; fewer deeper, where rocks take their tiles]. */
export const EARTH_COUNT = [18, 29] as const;
/**
 * Acid underfoot: a venom hit and it envenoms a player who is not immune [W Strategies: acid blood] [R: 65 venom
 * splats of 3-7 in OSRS-Doom, -2 and -3].
 */
export const ACID_DAMAGE = [3, 7] as const;
/**
 * Holy water after a punish kill: 4 hitpoints and 3 prayer points a drop, 25% special attack at once as the drops
 * leave [R: OSRS-Doom-3 t733, t4622, t12298: heal splats of 4, prayer +3 a tick less the drain, spec +250 that tick].
 */
export const HOLY_WATER = { drops: 7, hp: 4, prayer: 3, spec: 250 } as const;
/** Melee punish bonus: a fifth of the worn Strength bonus, floored [W: "two bonus hits of 23" with a crystal halberd] [R: 320 bonus splats of 23 in OSRS-Doom-3, crystal halberd over ranged gear]. */
export const PUNISH_STRENGTH_SHARE = 5;

/**
 * The beam's projectiles as [spot, start cycle, end cycle], flat at height 100 from his centre [R: 29 of 29 fired
 * standing (seq 12411) send the five; both fired burrowed (no seq) the three, OSRS-Doom-1164 t3442, OSRS-Doom-1168 t1332].
 */
export const BEAM_SEGMENTS = {
  standing: [[3409, 0, 25], [3410, 1, 26], [3410, 1, 27], [3410, 1, 28], [3411, 2, 29]],
  burrowed: [[3409, 0, 25], [3410, 1, 28], [3411, 2, 31]],
} as const;

/**
 * The demonic shield. It goes a tick after its beam fires at delves 3-4 (17 of 17) and the burrow's break comes 2
 * ticks after it from delve 5 (32 of 32); at delves 3-4 he attacks on the tick it goes (53 of 53) [R].
 */
export const SHIELD = { points: 500, chargeTicks: 17, storeCap: 50, storePerLarva: 3, larvaBlast: 100, endAfterFire: 1, breakAfterFire: 2 } as const;
/**
 * A larva reaching him: the charge goes up by 1 (a giant's by 3), he heals healBase (a giant's three times it) plus the
 * new charge and the player takes the charge, no cap [R: 255 small absorbs heal 9 + charge, hit = charge, charge up to
 * 15 at delve 5; 10 giants heal 27 + charge, e.g. 45 and 18 at charge 18].
 */
export const LARVA = { healBase: 9, giantCharge: 3, stepTicks: 2, lostTicks: 30, pairSide: 57 / 79 } as const;
export const SHOCKWAVE = { charge: 15, loop: 17, slam: 19, lands: 21, between: 2 } as const;

/**
 * Demonbane weapons and their accuracy and damage factors on a demon [W Demonbane weapons oldid 15404771, Scorching
 * bow, Burning claws]: Silverlight and Darklight 60% damage, Arclight and Emberlight 70% both, Scorching bow 30%,
 * Burning claws 5%.
 */
export const DEMONBANE_WEAPONS: ReadonlyMap<number, { readonly accuracy: number; readonly damage: number }> = new Map([
  [2402, { accuracy: 1, damage: 1.6 }], [6746, { accuracy: 1, damage: 1.6 }],
  [19675, { accuracy: 1.7, damage: 1.7 }], [29589, { accuracy: 1.7, damage: 1.7 }],
  [29591, { accuracy: 1.3, damage: 1.3 }], [29577, { accuracy: 1.05, damage: 1.05 }],
]);
/** The demonbane spells; their own 20% accuracy is the engine's, doubled to 40% with a purging staff [W Purging staff]. */
export const DEMONBANE_SPELLS: ReadonlySet<number> = new Set([20398, 20399, 20400]);
export const PURGING_STAFFS: ReadonlySet<number> = new Set([29594, 33184]);
/** Not demonbane, but it takes a larva in one hit with no attack delay like one [W Strategies: larvae]. */
export const EYE_OF_AYAK = 31113;

/** Ticks from his death to the end of the fight: the despawn seq 12422 lasts 210 cycles [C]. */
export const DESPAWN_TICKS = 7;

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 12418 DOM_BURROWED_EMERGE, 12420 DOM_BURROW). */
export const STAGE_SEQ = { spawn: 12418, despawn: 12420 } as const;
