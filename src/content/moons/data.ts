// Moons of Peril numbers (docs/bosses/moons.md). Recordings: "A" = replays/bosses/OSRS-Moons (rev 239, all three moons,
// several kills each), "B" = replays/community/bosses/OSRS-Moons-1104-rev237-LeaguesVI; "A t<n>" is a tick of A.
// Wiki: Moons_of_Peril/Strategies oldid 15425462, Blood_Moon 15413447, Blue_Moon 15415312, Eclipse_Moon 15399685.
// Offsets are (dx, dy) from the boss's south-west tile; every room is the moon's own map square, not instanced.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export type MoonId = 'blood' | 'blue' | 'eclipse';

/** The variant chooser's option id and values (index.ts). */
export const MOON_OPTION = 'moon';
export const MOON_CHOICES = ['Blood Moon', 'Blue Moon', 'Eclipse Moon'] as const;
export const MOON_BY_CHOICE: Readonly<Record<string, MoonId>> = { 'Blood Moon': 'blood', 'Blue Moon': 'blue', 'Eclipse Moon': 'eclipse' };

export type Offset = readonly [number, number];

/** Npc ids (cache). Each boss arrives as a model-less wire id (13016-13018) that the client turns into its visible form. */
export const NPC = {
  /** Visible forms (models 52530 / 52529 / 52534 + 56306, def size 1): what the sim spawns, at the wire id's size 5. */
  bloodMoon: 13011, eclipseMoon: 13012, blueMoon: 13013,
  /** Wire ids: size 5, stand seqs 10999 / 10999 / 11016, stats 258 / 60 / 100 / 500 / 1 / 100 (cache). */
  bloodWire: 13016, blueWire: 13017, eclipseWire: 13018,
  /** Eyatlalli's glyph, 2x2 (cache size 2, stand 10982); 13407-13414 are its per-sigil variants, all drawn as 13015. */
  glyph: 13015,
  /** Eclipse clone wire id (size 5, no model; the client draws it as 13012, A t969). */
  eclipseClone: 13019,
  /** Moon Shield, 2x2, stand / walk 10974. */
  shield: 13020,
  /** Blood jaguar, 2x2, stand 9091, walk 9090, 100 hitpoints (cache). */
  jaguar: 13021,
  /** Frozen weapons / Cracked ice: the visible forms of the ice blocks 13022-13024 (size 2 on the wire). */
  frozenWeapons: 13025, crackedIce: 13026,
  /** Winter storm, 1x1, stand / walk 10971. */
  storm: 13027,
} as const;

/** Boss seqs per moon (A runclientscript 1846 preload list; every id seen on its boss except melee). */
export const SEQ = {
  blood: { stand: 10999, melee: 10987, magic: 11000, appear: 11002, disappear: 11003, combo: 11004 },
  eclipse: { stand: 11016, magic: 11017, rays: 11018, spawn: 11019, appear: 11020, disappear: 11021, melee: 11022, combo: 11023 },
  blue: { stand: 10999, magic: 11007, appear: 11011, disappear: 11012, combo: 11014 },
  glyphSpawn: 10981, glyphStand: 10982,
  jaguarSpawn: 9094, jaguarIdle: 9091, jaguarWalk: 9090, jaguarMelee: 12491, jaguarDeath: 12492,
  stormSpawn: 10970, stormIdle: 10971, stormDespawn: 10972,
  iceStand: 11030, iceCracking: 11032, iceCrackedStand: 11034, iceExplode: 11035,
  shieldIdle: 10974, shieldSpawn: 10973, shieldDespawn: 10975,
  bloodPool: 10966,
} as const;

/** Spotanims and projectiles (A / B, ids with the cache's names in moons.md). */
export const SPOT = {
  /** Player shoved by a special (A t727 slot 2 height 124). */
  stunned: 245,
  blueMagic: 2783, eclipseMagic: 2784,
  /** Weapon freeze: projectile from the boss, impact on the player (B t24218). */
  freezeProj: 2756, freezeImpact: 2754,
  /** Frost storm: two projectiles toward the braziers (A t727: start 80, end 150, 830 -> 50, slope 140, progress 60). */
  stormProj: 2780,
  /** Searing ray that hits (B t25517: start 20, end 60, 610 -> 70, slope 127, progress 200). */
  rayProj: 2781,
  /** Ice floor: spawn, idle (delay 30), shatter (delay 90) (B t24222). */
  iceSpawn: 2769, iceIdle: 2770, iceShatter: 2771,
} as const;

export const LOC = {
  bloodPool: 51046,
  /** Moonfire around the room during Blood Rain and the Frost Storm. */
  bloodFire: 51054, blueFire: 51053,
  /** Braziers, 3x3 map locs (cache size 3, A oploc at 1425,9679 and 1453,9679). */
  brazierLeft: 52992, brazierRight: 52993,
} as const;

/** Sigils round the Blood Moon, 2x2 locs shape 11 added on entry (A t10): [id, offset]. */
export const BLOOD_SIGILS: readonly (readonly [number, Offset])[] = [
  [52987, [0, 7]], [52988, [3, 7]], [52989, [7, 3]], [52990, [7, 0]], [52980, [3, -4]], [52982, [0, -4]], [52984, [-4, 0]], [52986, [-4, 3]],
];

/**
 * The glyph's eight places (A / B threat-circle adds, every kill): full, three-quarter waning, half waning, quarter
 * waning, new, quarter waxing, half waxing, three-quarter waxing; clockwise from the north. Full and new are never
 * lit in the normal phase: reaching them starts a special.
 */
export const GLYPH: Readonly<Record<'full' | 'q3Waning' | 'halfWaning' | 'q1Waning' | 'new' | 'q1Waxing' | 'halfWaxing' | 'q3Waxing', Offset>> = {
  full: [0, 5], q3Waning: [3, 5], halfWaning: [5, 3], q1Waning: [5, 0], new: [3, -2], q1Waxing: [0, -2], halfWaxing: [-2, 0], q3Waxing: [-2, 3],
};
/** The six glyphs of the normal phase, in order: three before the new-moon special, three before the full-moon one. */
export const GLYPHS_BEFORE_NEW: readonly Offset[] = [GLYPH.q3Waning, GLYPH.halfWaning, GLYPH.q1Waning];
export const GLYPHS_BEFORE_FULL: readonly Offset[] = [GLYPH.q1Waxing, GLYPH.halfWaxing, GLYPH.q3Waxing];

/**
 * The attack cycle (A / B, every cycle recorded): C0 = the first glyph of a block appears; attacks at C0 + 9 + 6k,
 * k = 0..5; the glyph moves 3 ticks after every second attack's seq (C0 + 18, C0 + 30). After the sixth attack
 * comes a special; the next block's glyph appears `toBlock` ticks after it starts.
 */
export const ATTACK_FIRST = 9;
export const ATTACK_SPEED = 6;
export const ATTACKS_PER_BLOCK = 6;
export const GLYPH_MOVES = [18, 30] as const;
/** Last attack's seq -> special start, special start -> next block's glyph (ticks). */
export interface SpecialTiming { readonly start: number; readonly toBlock: number }
export const CYCLE: Readonly<Record<MoonId, { readonly newMoon: SpecialTiming; readonly fullMoon: SpecialTiming }>> = {
  // Blood: jaguars and their glyph on J - 1, J = last + 6 (A t1227 -> 1233, B t24506 -> 24512), glyph J + 44 (A t1277,
  // B t24556); rain: S11000 and the shove at last + 6 = R - 5 (A t1166, B t24445, t24601, t26005), moonfire R - 4
  // (A t1167), R = S11003 (A t1171, B t24606), glyph R + 17 (A t1188). Cycle 156 (wiki). The anchors are J - 1 and R - 5.
  blood: { newMoon: { start: 5, toBlock: 45 }, fullMoon: { start: 6, toBlock: 22 } },
  // Blue: moonfire on S - 2, storm S = last + 6 (B t24305 -> 24311, A t725 / 727), glyph S + 53 (A t780); freeze: blocks
  // at last + 5 (B t24216), F = S11012 = blocks + 4 (B t24220, A t252, t828), glyph F + 46 (B t24266). Cycle 192
  // (A t252 -> t828 = 3 cycles). The anchors are S - 2 and the blocks' tick.
  blue: { newMoon: { start: 4, toBlock: 55 }, fullMoon: { start: 5, toBlock: 50 } },
  // Eclipse: rays Y = S11017 = last + 3 (B t25500 -> 25503), glyph Y + 49 (B t25552 attackable, attack t25561);
  // clones: S11017 at last + 3 (B t25407), X = S11021 = + 4 (t25411), glyph X + 50 (t25461). Cycle 187 (t25411 -> 25598).
  eclipse: { newMoon: { start: 3, toBlock: 49 }, fullMoon: { start: 3, toBlock: 54 } },
};

/** Ticks of one whole cycle (two blocks, two specials). */
export function cycleLength(m: MoonId): number {
  const c = CYCLE[m];
  const block = ATTACK_FIRST + ATTACK_SPEED * (ATTACKS_PER_BLOCK - 1);
  return 2 * block + c.newMoon.start + c.newMoon.toBlock + c.fullMoon.start + c.fullMoon.toBlock;
}

/**
 * Standard attack: seq on tick T, three typeless hits on T + 1, T + 2, T + 3 (A t1197 -> 1198-1200, t789 -> 790-792),
 * maxes 4 / 8 / 20 rolled against slash defence (wiki); a miss makes the rest show 0 (A t1198-1200: 4, 6, 0).
 */
export const CHAIN_MAX = [4, 8, 20] as const;
/** Curse stacks per landed chain hit; cap; decay 2 every 5 ticks (wiki Standard attacks). */
export const CHAIN_STACKS = [1, 2, 5] as const;
export const STACK_MAX = 127;
export const STACK_DECAY = { amount: 2, every: 5 } as const;
/** Off the lit glyph: 1 damage, doubling each tick to 16, then a stack a tick (wiki Eyatlalli's glyph). */
export const OFF_GLYPH_MAX = 16;

/** Blood Moon heals 1x / 2x the first two hits, 2 ticks after each lands (A t1198 4 -> t1200 heal 4, t1199 6 -> t1201 12). */
export const BLOOD_HEAL_DELAY = 2;
/**
 * The third hit heals 30 + 0..its damage (B, 22 of 24 landed thirds: 20 -> 30 / 39 / 49 (t24427, t26348, t26131),
 * 13 -> 43 (t24632), 1 -> 30 / 31 / 31, 6 -> 30-33); not the wiki's 3x clamped to 30-50 (17 -> 31, 20 -> 30). The two
 * outliers (17 -> 29 at t24439, 3 -> 5 at t24476) are unexplained.
 */
export const BLOOD_THIRD_HEAL_BASE = 30;
/** Blood Moon heals from her mechanics' damage on the player (wiki): pools 2x, jaguars 3x (delay as the chain, UNVERIFIED). */
export const BLOOD_MECH_HEAL: Readonly<Record<string, number>> = { 'Blood pool': 2, 'Blood rain': 2, 'Blood jaguar': 3 };

/** Flat armour added to each damaging hit on the boss (wiki infobox): blood -2, blue -5 add, eclipse 6 subtracts. */
export const FLAT_ARMOUR: Readonly<Record<MoonId, number>> = { blood: -2, blue: -5, eclipse: 6 };

/** Blue Moon curse: messages at 3 and 9 stacks, an attack cancelled at 18 (18 removed) (wiki Blue Moon). */
export const BLUE_CURSE = { cold: 3, joints: 9, lock: 18 } as const;
/** Eclipse Moon curse: a glance takes 12 off the hit, chance stacks / 100 (wiki Eclipse Moon). */
export const ECLIPSE_GLANCE = { cut: 12, fullAt: 100 } as const;

export const MESSAGES = {
  blood: 'The Blood Moon pierces your defence and saps your vitality!',
  blue: 'The Blue Moon pierces your defence and chills your joints!',
  eclipse: "The Eclipse Moon's light pierces your defence and blinds you!",
  blueCold: 'The Blue Moon pierces your defence. The cold is starting to get in...',
  blueJoints: 'The Blue Moon pierces your defence. Your joints are starting to lock up...',
  blueLock: 'Your joints lock up as you go to attack. The cold is too much to bear!',
  glance: "Blinded by the Eclipse Moon's light, your attack glances off its shield!",
  jaguar: 'You suddenly feel drained. A blood jaguar is shaping from your blood!',
  noBlood: "This jaguar doesn't possess any of your blood!",
  freeze: "Your weapon freezes over. You're forced to let go!",
  retrieve: 'You retrieve your weapon from within the cracked ice.',
  brazier: "You dispel the blue moon's shroud over the brazier causing it to re-ignite!",
  braziers: 'Lighting the final brazier fills you with warmth, removing all of your cold buildup.',
  unprepared: "The Eclipse Moon attacks you from a direction you weren't prepared for!",
} as const;

// ---- Blood Moon specials (anchor J = the jaguar special's first tick, R = the rain's S11003 tick) ----

/** Jaguars, 2x2, each behind a glyph facing the boss (A t21 / B t24511 adds): [offset, facing step toward the boss]. */
export const JAGUARS: readonly (readonly [Offset, Offset])[] = [
  [[0, 7], [0, -1]], [[3, 7], [0, -1]], [[7, 3], [-1, 0]], [[7, 0], [-1, 0]], [[3, -4], [0, 1]], [[0, -4], [0, 1]], [[-4, 0], [1, 0]], [[-4, 3], [1, 0]],
];
export const JAGUAR = {
  /** Jaguars and their glyph appear on J - 1 (B t24511), the boss drains 15 on J (A t609, t1233, B t24512: 15 each). */
  spawnBefore: 1, drain: 15,
  /** Boss magic seq every 6 ticks from J, seven times (B t24512-24548). */
  bossSeqEvery: 6, bossSeqs: 7,
  /** Pools on the 7x7 ring round the boss at J + 4 + 6k, seven sets, each 5 ticks (B t24516-24552). */
  poolFirst: 4, poolEvery: 6, poolSets: 7, poolLife: 5,
  /** A pool hurts the player standing on it 2 ticks after it appears (B t24524-24548: age 2, 3-5 damage); max 6 (wiki). */
  poolHitAge: 2, poolMax: 6, poolHeal: 2,
  /** Jaguar attacks at J + 7 + 6k, six times, hitting the 2x2 two tiles deep in front a tick later (B t24519 -> t24520). */
  attackFirst: 7, attackEvery: 6, attacks: 6, attackDelay: 1, attackMax: 9, attackHeal: 3,
  /** Death seq at J + 42, gone at J + 46 (B t24554, t24558); the jaguar glyph goes at J + 40 (B t24552). */
  death: 42, despawn: 46, glyphEnd: 40,
  /** Hitting a jaguar heals the player max(1, floor(damage / 5)) (B t24515-24550, 10 of 10 hits); 25 per special (wiki). */
  healDiv: 5, healCap: 25,
} as const;
/** Blood Rain: pools a tick from R - 1 to R + 18 (A t1170-1189), counts as recorded in A; 15x15 square round the boss. */
export const RAIN = {
  firstPool: -1,
  counts: [25, 25, 0, 25, 16, 14, 6, 22, 19, 18, 1, 22, 16, 14, 8, 20, 16, 19, 4, 20],
  area: { min: -5, max: 9 },
  life: 5, hitAge: 2, max: 9, heal: 2,
  /**
   * R - 5: magic seq 11000 and the player shoved (spotanim 245) to a tile of the square, a different one each time:
   * (0, 3), (2, 4), (-5, 8), (-3, -3) (A t1166, B t24445, t24601, t26005); R is 10 or 11 ticks after her last attack
   * (2 / 5 of 7 rains in A and B), the sim always 11.
   */
  startBefore: 5,
  /** Moonfire ring R - 4 for 27 ticks, x and y -6..10 (A t1167). */
  fireBefore: 4, fireLife: 27, fireMin: -6, fireMax: 10,
  /** Boss gone 2 ticks after its disappear seq, back on R + 18 with the appear seq (A t1171 -> 1173 hidden, t1189). */
  hideAfter: 2, appear: 18,
} as const;

// ---- Blue Moon specials (S = storm start, F = the freeze's S11012 tick, blocks on F - 4) ----

/** Ice blocks at three sigils (B t24216 / A t248): 13022 at (-4, 0), 13023 at (5, -2), 13024 at (3, 7). */
export const ICE_BLOCKS: readonly Offset[] = [[-4, 0], [5, -2], [3, 7]];
export const FREEZE = {
  /** Message, projectile and impact 2 ticks after the blocks (B t24218); F 2 ticks later (t24220), boss hidden F + 2. */
  message: 2, disappear: 4, hideAfter: 2,
  /** The target block's 72 hp (varbit pmoon_boss_ad_hp 72 -> 0 in 8s, B t24214-24235); a punch deals 8 (9 of 9). */
  blockHp: 72, punch: 8,
  /** Ice floor waves F + 2 + 8k = blocks + 6 + 8k, six (A t254-294, B t24222-24262), shattering 3 ticks on (spot delay 90). */
  waveFirst: 6, waveEvery: 8, waves: 6, shatterAfter: 3,
  /** Ticks after the blocks: they explode on F + 45 (B t24265) and go a tick later; an unbroken target deals up to 28 (wiki). */
  explode: 49, failMax: 28,
  /** Appear seq on F + 49 = the glyph + 3 (B t24269). */
  appearAfterGlyph: 3,
} as const;
/** Two recorded ice floor waves (B t24222, t24230), offsets from the boss; the waves alternate between them. */
export const ICE_WAVES: readonly (readonly Offset[])[] = [
  [[5, 2], [6, 2], [3, 9], [4, 9], [3, 6], [4, 6], [3, 5], [4, 5], [3, 4], [4, 4], [2, 8], [2, 7], [5, 8], [6, 8], [7, 8], [5, 7], [6, 7], [7, 7], [2, 9], [2, 6], [5, 6], [5, 9], [3, 11], [4, 11], [3, 10], [4, 10], [-6, 4], [-5, 4], [-6, 3], [-5, 3], [-6, 2], [-5, 2], [-2, 4], [-1, 4], [0, 4], [-2, 3], [-1, 3], [0, 3], [-2, 2], [-1, 2], [0, 2], [-4, 2], [-3, 2], [0, 8], [1, 8], [0, 7], [1, 7], [-6, -1], [-5, -1], [-6, -2], [-5, -2], [-6, -3], [-5, -3], [-2, -1], [-1, -1], [0, -1], [-2, -2], [-1, -2], [0, -2], [-2, -3], [-1, -3], [0, -3], [-5, 0], [-5, 1], [-2, 0], [-2, 1], [-4, -1], [-3, -1], [5, 1], [6, 1], [5, 0], [6, 0], [5, -3], [6, -3], [5, -4], [6, -4], [5, -5], [6, -5], [2, -1], [3, -1], [4, -1], [2, -2], [3, -2], [4, -2], [7, -1], [8, -1], [9, -1], [7, -2], [8, -2], [9, -2], [4, 0], [4, -3], [7, -3], [7, 0], [-7, 4], [-7, 3], [-7, 2], [-7, -1], [-7, -2], [-7, -3]],
  [[5, 2], [6, 2], [3, 9], [4, 9], [3, 6], [4, 6], [3, 5], [4, 5], [3, 4], [4, 4], [2, 8], [2, 7], [5, 8], [6, 8], [7, 8], [5, 7], [6, 7], [7, 7], [2, 9], [2, 6], [5, 6], [5, 9], [3, 11], [4, 11], [3, 10], [4, 10], [-4, 4], [-3, 4], [-4, 3], [-3, 3], [-4, 2], [-3, 2], [-5, 2], [-2, 2], [0, 8], [1, 8], [0, 7], [1, 7], [-4, -1], [-3, -1], [-4, -2], [-3, -2], [-4, -3], [-3, -3], [-6, 1], [-5, 1], [-6, 0], [-5, 0], [-2, 1], [-1, 1], [0, 1], [-2, 0], [-1, 0], [0, 0], [-5, -1], [-2, -1], [5, 1], [6, 1], [5, 0], [6, 0], [5, -3], [6, -3], [5, -4], [6, -4], [5, -5], [6, -5], [2, -1], [3, -1], [4, -1], [2, -2], [3, -2], [4, -2], [7, -1], [8, -1], [9, -1], [7, -2], [8, -2], [9, -2], [4, 0], [4, -3], [7, -3], [7, 0], [-7, 1], [-7, 0]],
];
/** Shatter damage, UNVERIFIED (wiki: "light damage"; no recorded hit). */
export const ICE_SHATTER_MAX = 10;

export const STORM = {
  /** Player shoved to (2, -1) on S (A t727 exactmove 1443,9679 -> 1440,9677). */
  shove: [2, -1] as Offset,
  /** Moonfire rows at y -6 and 10, x -5..9, from S - 2 for 64 ticks (A t725). */
  fireBefore: 2, fireLife: 64, fireRows: [-6, 10], fireMin: -5, fireMax: 9,
  /** Braziers go out on S + 4 (A t731); heals at S + 7 + 10k, five, 10 per unlit brazier (A t734 20, t744 10, t754 10). */
  unlit: 4, healFirst: 7, healEvery: 10, heals: 5, healPer: 10,
  /** Lit after 2 ticks beside one (A t736 -> 738, t753 -> 755). UNVERIFIED: the game's is a click on the brazier. */
  lightTicks: 2,
  /** Storms walk 1 tile a tick north / south across the room (A t727-785); they stop at y -7 / 11. */
  southEnd: -7, northEnd: 11,
} as const;
/** Braziers' south-west tiles (3x3 map locs, A oploc 1425,9679 / 1453,9679). */
export const BRAZIERS: readonly Offset[] = [[-13, 1], [15, 1]];
/** Storm spawns of A t727-768 (S = 727): [ticks after S, dx, dy, step dy]. */
export const STORMS: readonly (readonly [number, number, number, number])[] = [
  [0, 7, -6, 1], [0, 12, 9, -1], [0, -10, 6, -1], [1, -5, 10, -1], [4, -7, -5, 1], [7, -2, -6, 1], [7, 9, 10, -1], [8, -10, 6, -1], [8, 5, 10, -1],
  [10, -6, 10, -1], [12, 6, 8, -1], [13, -7, -5, 1], [15, 5, 10, -1], [16, 11, 1, -1], [16, -6, 10, -1], [17, -10, 6, -1], [17, 12, 7, -1],
  [17, 6, 10, -1], [17, -5, 10, -1], [18, -2, -6, 1], [18, 9, 10, -1], [21, -10, 6, -1], [22, 7, -6, 1], [23, 11, 10, -1], [29, -2, -6, 1],
  [31, -6, 9, -1], [31, 6, 10, -1], [31, 9, 10, -1], [33, 12, 9, -1], [34, 7, -6, 1], [36, -10, 6, -1], [36, -5, 10, -1], [41, 11, 10, -1], [41, 5, 10, -1],
];

// ---- Eclipse Moon specials (Y = the rays' S11017 tick, X = the clones' S11021 tick) ----

export const RAYS = {
  /** Shield spawns on Y at (5, -2) (B t25503); the player is shoved to (5, -3) on Y + 2 (t25505). */
  shieldStart: [5, -2] as Offset, shove: [5, -3] as Offset, shoveAt: 2,
  /** Shield legs: moves Y + 10..16 west, + 20..26 north, + 30..36 east, + 40..46 south, a tile a tick (B t25513-25545). */
  legs: [[10, [-1, 0]], [20, [0, 1]], [30, [1, 0]], [40, [0, -1]]] as readonly (readonly [number, Offset])[],
  legSteps: 7,
  /** A ray every 3 ticks from Y + 10, 13 of them (B t25513-25549); one hits 3 ticks on (t25516 -> 25519). */
  first: 10, every: 3, count: 13, hitAfter: 3,
  /** Ray damage, UNVERIFIED max (recorded 1, 3, 7, 10, 11). */
  max: 11,
  /** Curse stacks a ray adds, UNVERIFIED (wiki: "a large increase"). */
  stacks: 20,
  /** Shield despawn seq Y + 46, gone Y + 48. */
  shieldEnd: 46,
} as const;
export const CLONES = {
  /** Player shoved to the centre (2, 2) 2 ticks after S11017 (B t25409), rooted until the glyph. */
  shove: [2, 2] as Offset, shoveAt: 2, disappear: 4,
  /** Clones at X + 6 + 9c + 2i, five cycles of three (B t25417-25457). */
  first: 6, cycleEvery: 9, perCycle: 3, between: 2, cycles: 5,
  /** Melee seq 3 ticks after the spawn (parry read), hit or parry 4 after, disappear seq 5, gone 7 (B t25417 -> 20 / 21 / 22 / 24). */
  melee: 3, land: 4, vanish: 5, despawn: 7,
  /** Unparried hit, UNVERIFIED max (recorded 9, 13); parry hit on the boss, UNVERIFIED 0..16 (recorded 0-16). */
  max: 15, parryMax: 16,
} as const;
/** Clone places: centre offsets from the player (B / A clone south-west tiles + 2 relative to the player). */
export const CLONE_DIRS: readonly Offset[] = [[0, 3], [3, 3], [3, 0], [3, -3], [0, -3], [-3, -3], [-3, 0], [-3, 3]];

// ---- per moon ----

const ROOM_PLANE = 0;
const t = (x: number, y: number): Tile => ({ x, y, plane: ROOM_PLANE });

export interface MoonDef {
  readonly id: MoonId;
  readonly name: string;
  readonly npcId: number;
  readonly region: number;
  /** Boss south-west tile (A adds: 1390,9630 / 1438,9678 / 1486,9630). */
  readonly sw: Tile;
  readonly standSeq: number;
  readonly combo: number;
  readonly appear: number;
  readonly disappear: number;
  readonly combat: NpcCombat;
}

/** Wiki infobox: 500 hp, attack 258, strength 100, defence 60, magic 100, ranged 1; +100 melee attack. */
const combat = (stab: number, slash: number, crush: number): NpcCombat => ({
  hitpoints: 500, attack: 258, strength: 100, defence: 60, ranged: 1, magic: 100,
  defenceBonus: { stab, slash, crush, magic: 500, ranged: 500 },
  attackBonus: 100, attackBonuses: { melee: 100, ranged: 0, magic: 0 }, attackSpeed: ATTACK_SPEED,
});

export const MOONS: Readonly<Record<MoonId, MoonDef>> = {
  // Weak to slash (+0), stab / crush +100.
  blood: { id: 'blood', name: 'Blood Moon', npcId: NPC.bloodMoon, region: 5526, sw: t(1390, 9630), standSeq: SEQ.blood.stand, combo: SEQ.blood.combo, appear: SEQ.blood.appear, disappear: SEQ.blood.disappear, combat: combat(100, 0, 100) },
  // Weak to crush.
  blue: { id: 'blue', name: 'Blue Moon', npcId: NPC.blueMoon, region: 5783, sw: t(1438, 9678), standSeq: SEQ.blue.stand, combo: SEQ.blue.combo, appear: SEQ.blue.appear, disappear: SEQ.blue.disappear, combat: combat(100, 100, 0) },
  // Weak to stab.
  eclipse: { id: 'eclipse', name: 'Eclipse Moon', npcId: NPC.eclipseMoon, region: 6038, sw: t(1486, 9630), standSeq: SEQ.eclipse.stand, combo: SEQ.eclipse.combo, appear: SEQ.eclipse.appear, disappear: SEQ.eclipse.disappear, combat: combat(0, 100, 100) },
};

export const at = (m: MoonDef, [dx, dy]: Offset): Tile => ({ x: m.sw.x + dx, y: m.sw.y + dy, plane: m.sw.plane });

/** Player start: the full-moon glyph, as recorded on entry (A t564 teleport to 1390,9635). */
export const PLAYER_START = GLYPH.full;

export function bossSpawn(m: MoonDef): NpcSpawn {
  return { npcId: m.npcId, name: m.name, combatLevel: 329, tile: m.sw, size: 5, standSeq: m.standSeq, walkSeq: -1, orientation: 0, combat: m.combat, boss: true, freezable: false };
}

const NO_COMBAT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 6,
};

export function glyphSpawn(tile: Tile): NpcSpawn {
  return { npcId: NPC.glyph, name: "Eyatlalli's glyph", combatLevel: 0, tile, size: 2, standSeq: SEQ.glyphStand, walkSeq: -1, orientation: 0, combat: NO_COMBAT, attackable: false, blocksNpcs: false };
}

/** Jaguar stats: cache 40 / 28 / 40 / 100 hp. */
export function jaguarSpawn(tile: Tile, orientation: number): NpcSpawn {
  return {
    npcId: NPC.jaguar, name: 'Blood jaguar', combatLevel: 40, tile, size: 2, standSeq: SEQ.jaguarIdle, walkSeq: SEQ.jaguarWalk, orientation,
    combat: { ...NO_COMBAT, hitpoints: 100, attack: 40, strength: 40, defence: 28 }, blocksNpcs: false,
  };
}

export function iceSpawn(tile: Tile): NpcSpawn {
  return { npcId: NPC.frozenWeapons, name: 'Frozen weapons', combatLevel: 0, tile, size: 2, standSeq: SEQ.iceStand, walkSeq: -1, orientation: 0, combat: { ...NO_COMBAT, hitpoints: FREEZE.blockHp }, blocksNpcs: false };
}

export function stormSpawn(tile: Tile): NpcSpawn {
  return { npcId: NPC.storm, name: 'Winter storm', combatLevel: 1, tile, size: 1, standSeq: SEQ.stormIdle, walkSeq: SEQ.stormIdle, orientation: 0, combat: NO_COMBAT, attackable: false, blocksNpcs: false };
}

export function shieldSpawn(tile: Tile): NpcSpawn {
  return { npcId: NPC.shield, name: 'Moon Shield', combatLevel: 0, tile, size: 2, standSeq: SEQ.shieldIdle, walkSeq: SEQ.shieldIdle, orientation: 0, combat: NO_COMBAT, attackable: false, blocksNpcs: false };
}

/** An Eclipse clone, drawn as the boss's visible form. */
export function cloneSpawn(tile: Tile): NpcSpawn {
  return { npcId: NPC.eclipseMoon, name: 'Eclipse Moon', combatLevel: 329, tile, size: 5, standSeq: SEQ.eclipse.stand, walkSeq: -1, orientation: 0, combat: NO_COMBAT, attackable: false, blocksNpcs: false };
}

/** JAU11 angle facing a step (0 south, 512 west, 1024 north, 1536 east). */
export function angleOf([dx, dy]: Offset): number {
  if (dy < 0) return 0;
  if (dx < 0) return 512;
  if (dy > 0) return 1024;
  return 1536;
}
