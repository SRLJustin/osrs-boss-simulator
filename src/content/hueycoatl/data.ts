// The Hueycoatl, the serpent coiled round the Darkfrost in Varlamore (docs/bosses/hueycoatl.md). Every id, tile, stat
// and timing with its source: S = replays/bosses/OSRS-Huey-Solo.bin (one solo kill, fight ticks 15-1141),
// G = replays/community/bosses/OSRS-Hueycoatl-837-rev234-GridMaster.bin, -3399-rev235-GridMaster.bin and
// -3400-rev235-GridMaster.bin (8 solo kills), -3274-rev234-GridMaster.bin (a shared kill), L =
// replays/community/bosses/OSRS-Hueycoatl-{1105,4052,4054}-rev237-LeaguesVI.bin, M =
// replays/bosses/OSRS-Huey-Mass.bin (7 kills), C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim / loc defs, map
// square 23,51), W = the OSRS wiki ("The Hueycoatl" oldid 15383996, "The Hueycoatl/Strategies" oldid 15423972).
// UNVERIFIED = no recording or wiki number.

import type { NpcCombat, NpcSpawn, NpcTransform, Tile } from '../../shared';

/** The Darkfrost, map square 23,51 (C): the whole arena, plane 0. */
export const REGION = 5939;
const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Where the fight entrance (loc 55401, "Climb-through") sets the player down (S t15 teleport). */
export const PLAYER_START = t(1529, 3284);

export const NPC = {
  /** Size 7 (C). The fighting form, its shielded form (stand 11672, extra shield model) and the knocked-out one. */
  head: 14009, shielded: 14011, defeated: 14012,
  /** Size 5 (C); the broken one has no ops. */
  tail: 14014, tailBroken: 14015,
  /** Size 1, 250 hp (C, W); "Rubble" is what a broken segment turns into (S t62 transformation). */
  body: 14017, rubble: 14018,
} as const;

/** The head's south-west tile, facing south (S t1 add). */
export const HEAD_TILE = t(1509, 3290);
export const HEAD_SIZE = 7;
export const TAIL_SIZE = 5;

/**
 * The five body segments (S t1 adds) and the coil loc drawn over each (C map locs 55243 / 55246 "Cave entrance":
 * the 1x1 npc is only the click box, W "Despite the body's appearance, it has a hitbox of 1x1"). On death the loc
 * plays its death seq (S t62 / t98 / t155 / t207 / t250) and becomes the empty cave 3 ticks later (S t65 ...).
 */
export interface BodySegment {
  readonly npc: Tile;
  readonly loc: Tile;
  readonly rotation: number;
  readonly diagonal: boolean;
}
export const BODIES: readonly BodySegment[] = [
  { npc: t(1530, 3276), loc: t(1530, 3275), rotation: 1, diagonal: false },
  { npc: t(1524, 3277), loc: t(1523, 3276), rotation: 3, diagonal: false },
  { npc: t(1527, 3273), loc: t(1527, 3271), rotation: 1, diagonal: true },
  { npc: t(1524, 3270), loc: t(1523, 3269), rotation: 2, diagonal: false },
  { npc: t(1520, 3273), loc: t(1519, 3273), rotation: 0, diagonal: false },
];

/** Locs (C names; S loc_add_change_v2 / loc_anim). All shape 10. */
export const LOC = {
  coil: 55243, coilDiagonal: 55246, cave: 55242, caveDiagonal: 55245,
  /** The coil blocking the path up (map loc at BARRIER_TILE), and its retracted form with no collision (S t259). */
  barrier: 55206, barrierOpen: 55207,
  /** "Glowing symbol": one per lightning tile, removed when it strikes (S t35 add, t39 del). */
  symbol: 55209,
} as const;
export const LOC_SHAPE = 10;
export const BARRIER_TILE = t(1515, 3268);

/** Npc and loc seqs (C defs; S ids on each event). Head seqs share skeleton 2359 with its stand 11668 (C). */
export const SEQ = {
  idle: 11668, shieldIdle: 11672, defeatedIdle: 11680,
  attackMelee: 11669, attackRanged: 11670, attackMagic: 11671,
  shieldMelee: 11673, shieldRanged: 11674, shieldMagic: 11675,
  shieldUp: 11676, screech: 11677, screechReset: 11678, knockout: 11679,
  tailAppear: 11720, tailDisappear: 11721, tailIdle: 11722, tailBreak: 11723,
  bodyDeath: 11687, bodyDeathDiagonal: 11688,
  barrierHurt: 11706, barrierOpen: 11700,
} as const;

/** Spotanims (C; S npc / player spotanims, projanims and map anims). */
export const SPOT = {
  /** On the head as it attacks (slot 0), the falling feather, the splash on the player (slot 2). */
  meleeCast: 2968, meleeShot: 2969, meleeImpact: 2970,
  rangedCast: 2971, rangedShot: 2972, rangedImpact: 2973,
  magicCast: 2974, magicShot: 2975, magicImpact: 2976,
  /** The lightning strike on each symbol tile, mapanim'd with the symbol and a 120-cycle delay (S t35). */
  lightning: 3001,
} as const;

/**
 * Shockwave tile map anims by direction from the slam's origin (S t469 / t507: 2977 south, 2978 west, 2979 north,
 * 2980 east, 2981 south-east, 2982 south-west, 2983 north-west, 2984 north-east; the origin tile takes the tail's
 * own direction), and the impact under a player it hits = the same direction + 16 (S t511 2998 south-west, t798
 * 2994 west; 2993-3000 C names).
 */
export const WAVE_SPOT = { south: 2977, west: 2978, north: 2979, east: 2980, southEast: 2981, southWest: 2982, northWest: 2983, northEast: 2984 } as const;
export const IMPACT_OFFSET = 16;

/** Server synths (S synth_sound): a segment dies (t62), the path opens (t250), shield up (t466), tail breaks (t917), shield down (t920). */
export const SOUND = { bodyDeath: 9664, pathOpen: 9602, shieldUp: 9609, tailBreak: 9678, shieldDown: 9655 } as const;
/**
 * Rain fire synths (S, G, L, M): one on the launch tick per style (366 of 366 launches), and one on the landing
 * tick when the hit does damage (136 of 140 landing ticks with a damage splat, the 4 others with a splat over 2,
 * likely another attack's; never on a 0). The melee landing synth is the same id as the shield-down synth.
 */
export const RAIN_SOUND = {
  launch: { melee: 9652, ranged: 9671, magic: 9607 },
  land: { melee: 9655, ranged: 9608, magic: 9642 },
} as const;
/**
 * Area sounds once per tick an npc takes hits, 0s included (S sound_area): the body and the tail 9594 range 8 at
 * the npc's centre tile (45 of 45 body hit ticks, 68 of 68 tail), the head 9596 range 10 at (1512, 3293) (81 of 81).
 */
export const HURT_SOUND = { part: 9594, partRange: 8, head: 9596, headRange: 10 } as const;
export const HEAD_CENTRE = t(1512, 3293);
/**
 * Area sounds (S sound_area, range 31): the lightning cast as [id, delay] pairs at the cast and the strike on its
 * tick (t35, t39); the slam at the tail's tile and the wave's rumble at (1504, 3290), every 15 cycles from 45 to 255
 * (t469).
 */
export const AREA_SOUND = {
  lightningCast: [[9755, 4], [9688, 56], [9691, 60], [9685, 64], [9650, 116]] as const,
  lightningStrike: 9612,
  slam: 9573,
  rumble: 9568,
} as const;
export const SOUND_RANGE = 31;
export const RUMBLE_TILE = t(1504, 3290);
/** Where the lightning sounds play: the body area in phase 1 (S t35), the summit after (S t916). */
export const LIGHTNING_SOUND_TILE = { body: t(1525, 3274), summit: t(1512, 3283) } as const;

export const MESSAGES = {
  pathOpen: '<col=6800bf>The Hueycoatl shifts, opening a path up the mountain.</col>',
  shieldUp: '<col=6800bf>The Hueycoatl shields itself!</col>',
  immune: 'The Hueycoatl has protected itself and is immune to damage.',
  shieldDown: "<col=6800bf>The Hueycoatl's shield falls!</col>",
} as const;

// ---- stats (W infobox; C npc def levels att 150, def 125, str 50, hp 2500 / 300 / 250, rng 50, mag 50) ----

export const HEAD_HP = 2500;
export const TAIL_HP = 300;
export const BODY_HP = 250;
/** W "Upon reaching 50% or less health, the Hueycoatl will shield herself". */
export const SHIELD_AT = HEAD_HP / 2;

/** W: every part has the same levels and bonuses; ranged +350 against all three ammo classes. */
const combat = (hitpoints: number, attackSpeed: number): NpcCombat => ({
  hitpoints, attack: 150, strength: 50, defence: 125, ranged: 50, magic: 50,
  defenceBonus: { stab: 100, slash: 100, crush: 0, magic: 200, ranged: 350 },
  rangedDefence: { light: 350, standard: 350, heavy: 350 },
  attackBonus: 100, attackBonuses: { melee: 100, ranged: 250, magic: 200 }, attackSpeed,
});

// ---- the head's attacks ----

/**
 * Rain fire (W): the head plays its attack seq with a spotanim, 4 ticks later a feather falls from a tile beside the
 * player (S: 4 ticks in 366 of 366 attacks over every recording). The flight is 210 cycles (7 ticks) in phase 1 and
 * 150 (5 ticks) after (S t40 / t278); the hit lands with the splash and reads the prayer that tick (S t147, t305:
 * prayer clicked on the landing tick blocks it).
 */
export const RAIN = {
  launchAfter: 4,
  flight: { body: 210, summit: 150 },
  startHeight: 900, endHeight: 200, slope: 80, progress: 0,
  /** W: up to 14, or 0-2 with the matching protection prayer (S, G, M: prayed splats 0-2 on 289 of 290 hits). */
  maxHit: 14, prayed: { minHit: 0, maxHit: 2 },
  /**
   * The feather's start tile, as an offset from the tile the player ended the last tick on (every recording, 366
   * shots): in the body phase always (-1, +1) (65 of 65); on the summit (0, +1) 128, (-1, +1) 122, (+1, -1) 49,
   * (0, -1) 2 of 301. UNVERIFIED how the summit pick is made (it is not the tile alone); the sim draws 2:2:1.
   */
  bodyOffset: [-1, 1] as const,
  summitOffsets: [[-1, 1], [-1, 1], [0, 1], [0, 1], [1, -1]] as const,
} as const;

/**
 * Ticks between rain fire attacks (anim to anim, every recording). The body phase: 20 (S 10 of 10). The summit
 * before the shield: 22 after the first, then 18, 18, 24 over and over (every gap of 19 kills, 26 in a row in
 * L 4054). Shielded: 15 (S 29 of 29, every kill). Final: 11, until a rain would come 1 tick before a tail jump; it
 * waits for the jump and is 12 from then on (S 18 of 18 gaps, 9 of 9 in the other short kills; the shared G 3274
 * kill differs).
 */
export const RAIN_EVERY = {
  body: 20,
  summitFirst: 22, summitCycle: [18, 18, 24] as const,
  shielded: 15,
  final: 11, finalLocked: 12,
} as const;

/**
 * Glowing symbols (W): lightning strikes 4 ticks after they appear. The game checks the tile the player ended the
 * third tick on (S, G, M: the player was on a symbol then in 68 casts, struck on the fourth tick in 67; S: no strike
 * in any cast the player had stepped off by then).
 */
export const LIGHTNING = {
  strikeAfter: 4,
  delayCycles: 120,
  /**
   * W "up to 16"; recorded 13-19 (M 14, 17, 19; replays/community/bosses/OSRS-Hueycoatl-3274-rev234-GridMaster.bin
   * 13-19 on 12 strikes). The recorded range is used.
   */
  minHit: 13, maxHit: 19,
} as const;

/** Ticks between symbol casts per phase (S; every kill of G, L, M where the phase is long enough). */
export const LIGHTNING_EVERY = {
  /** S t35-243: 26 in 8 of 8. */
  body: 26,
  /** S t273-455: 26 in 7 of 7; L 4054 20 of 20. */
  summit: 26,
  /** S t484-916: 36 in 12 of 12; G the same. */
  shielded: 36,
  /** S t934-1126: 24 in 8 of 8; G 3274 11 of 11. */
  final: 24,
} as const;

/**
 * Where the symbols fall: a fixed set, the player's own tile and a few random floor tiles. Body phase: these six on
 * 95% of 22 casts (S, G). Summit phases: the 3-tile lattice x 1507-1516, y 3281-3287 on 100% of 82 casts.
 */
export const SYMBOLS_FIXED = {
  body: [t(1519, 3271), t(1522, 3272), t(1524, 3274), t(1526, 3275), t(1527, 3277), t(1529, 3274)],
  summit: [1507, 1510, 1513, 1516].flatMap((x) => [3281, 3284, 3287].map((y) => t(x, y))),
} as const;
/**
 * The random extras: how many (cast sizes minus the fixed tiles and the player's: body 14-17 -> 7-10, summit 17-25
 * -> 4-12, S / G) and the box they fall in (recorded tile bounds). UNVERIFIED: the sim draws them uniformly.
 */
export const SYMBOLS_EXTRA = {
  body: { min: 7, max: 10, box: { x0: 1518, x1: 1529, y0: 3270, y1: 3278 } },
  summit: { min: 4, max: 12, box: { x0: 1506, x1: 1517, y0: 3280, y1: 3289 } },
} as const;

// ---- the tail ----

/** The tail's two holes (C map locs 55241 at (1502, 3281) and (1520, 3281)): its south-west tile on each side (S telejumps). */
export const TAIL_TILE = { west: t(1502, 3281), east: t(1518, 3281) } as const;
/** The tile it faces on each side, set instantly with each jump (S t467 / t505 facing). */
export const TAIL_FACE = { west: t(1507, 3283), east: t(1513, 3283) } as const;
/** The slam's origin, the tail's tip (S t469 / t507: delay 30 cycles there, then +15 per tile). */
export const SLAM_ORIGIN = { west: t(1505, 3282), east: t(1519, 3284) } as const;

/**
 * The shockwave (S t469 and t507, both sides): every floor tile of the summit box within 16 tiles (Manhattan) of the
 * origin, each mapanim'd at 30 + 15 * distance cycles. The wave hits the player 1 + floor(distance / 2) ticks after
 * the slam, read on the tile they ended the tick before on: 21 of 21 slams in S, 39 of 42 in G (the 3 others fell on
 * the kill tick). W: 20-25 typeless; S splats 21-25 (G 18-22, the Grid Master runs take less).
 */
export const SLAM = {
  reach: 16, box: { x0: 1504, x1: 1521, y0: 3274, y1: 3289 },
  firstCycles: 30, cyclesPerTile: 15,
  minHit: 20, maxHit: 25,
  rumbleFirst: 45, rumbleLast: 255,
} as const;

/** The tail's cycle while shielded (S t466-917; G the same). */
export const TAIL_SHIELDED = {
  /** Added on the east side as the shield goes up, jumps west the next tick with its appear seq (S t466 add, t467). */
  firstJump: 1,
  /** It slams 2 ticks after each jump (S t469, t507, ... 13 of 13). */
  slamAfterJump: 2,
  /** Ticks from a jump to its disappear seq: 36 the first time, 34 after (S t503, t539, ... ). */
  firstUp: 36, up: 34,
  /** The disappear seq to the next jump (S t503 -> t505). W: attacks then do not damage it. */
  hidden: 2,
} as const;

/**
 * W Strategies "Phase three": hits on the tail are capped at 4, or at 9 when the player's crush attack bonus is
 * their highest, "in addition to having all missed hits rounded up to 1". The recordings bear that out for crush
 * only: S (a slash weapon) splats 0-4 with 70 zeros of 204, G 3399 / 3400 (crush) 1-9 with no zero in 449 hits.
 * So a 0 becomes 1 only with the crush cap.
 */
export const TAIL_CAP = { normal: 4, crush: 9, crushMiss: 1 } as const;

/**
 * After the tail breaks (S t917-1141; G, L, M). It plays its disappear seq 4 ticks on (22 of 22 kills), then comes
 * up 13 ticks after each symbol cast (the first jump 18-30 ticks after the break, always cast + 13 in 11 of 11
 * kills, S t934 -> t947), slams 2 ticks after the jump and goes down 6 ticks after it (S t947 -> t953). It also
 * goes down on the knockout tick (S t1141, G 3399 t812).
 */
export const TAIL_FINAL = {
  disappearAfter: 4, jumpAfterSymbols: 13, up: 6, slamAfterJump: 2,
  /** The head screeches as it breaks and drops its shield 3 ticks on (S t917, t920; 22 of 22 kills). */
  shieldDown: 3,
} as const;

// ---- phase changes ----

/** From the fight's start (the player entering, S t15): the first symbols and rain fire (S t35, t36). */
export const FIRST_LIGHTNING = 20;
export const FIRST_RAIN = 21;
/** The last segment dies: the barrier opens 9 ticks later (S t250 -> t259); summit symbols and rain at +23 / +24 (S t273, t274). */
export const PATH_OPEN = { barrier: 9, lightning: 23, rain: 24 } as const;
/** A segment's coil becomes the empty cave 3 ticks after its death (S t62 -> t65). */
export const CAVE_AFTER = 3;
/**
 * The shield goes up: symbols at +18 (19 of 19 kills). Rain at +8, or on the summit timer's own tick when that is
 * 9-13 ticks away (15 of 19 kills: S t466 -> t476 = the summit timer's +10; three kills with the timer at +11 fired
 * at +8 and the shared G 3274 kill at +14, UNVERIFIED why).
 */
export const SHIELD_UP = { lightning: 18, rain: 8, rainKeepUpTo: 13 } as const;
/**
 * The tail breaks: rain stays on its shielded 15-tick timer, at least 5 ticks on (16 of 18 kills; two at +6 where
 * the rule says +5). Symbols: the shielded timer keeps beating every 18 ticks from the last cast (only every
 * second beat casts while shielded); the next beat after the break casts, at least 5 ticks on (17 of 18 kills,
 * S t916 -> t934, G 3399 t755 -> t796).
 */
export const TAIL_BROKEN = { atLeast: 5, symbolBeat: 18 } as const;
/** The knockout seq to the fight's end (the seq is 90 cycles, C). The sim's choice: the game respawns her later. */
export const KNOCKOUT_TICKS = 3;

export type Side = 'west' | 'east';

export function headSpawn(): NpcSpawn {
  return {
    npcId: NPC.head, name: 'The Hueycoatl', combatLevel: 642, tile: HEAD_TILE, size: HEAD_SIZE,
    standSeq: SEQ.idle, walkSeq: -1, orientation: 0,
    combat: combat(HEAD_HP, RAIN_EVERY.body), boss: true, freezable: false,
  };
}

/**
 * The head's forms (S transformations t466 / t920 / t1141, same npc index): shielded keeps its Attack op (an attack
 * gets the immune message), the knocked-out one has none (ops 0 at t1141).
 */
export const HEAD_FORM: Record<'open' | 'shielded' | 'defeated', NpcTransform> = {
  open: { npcId: NPC.head, standSeq: SEQ.idle },
  shielded: { npcId: NPC.shielded, standSeq: SEQ.shieldIdle },
  defeated: { npcId: NPC.defeated, standSeq: SEQ.defeatedIdle, attackable: false },
};

export function bodySpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.body, name: 'Hueycoatl body', combatLevel: 642, tile, size: 1,
    standSeq: -1, walkSeq: -1, orientation: 0, combat: combat(BODY_HP, RAIN_EVERY.body), freezable: false,
  };
}
/** A dead segment becomes Rubble (S t62 transformation 14018, same npc index). */
export const RUBBLE_FORM: NpcTransform = { npcId: NPC.rubble, name: 'Rubble', combatLevel: 0, attackable: false, blocksNpcs: false };

export function tailSpawn(side: Side): NpcSpawn {
  return {
    npcId: NPC.tail, name: 'Hueycoatl tail', combatLevel: 642,
    tile: TAIL_TILE[side], size: TAIL_SIZE, standSeq: SEQ.tailIdle, walkSeq: -1,
    // S t466 add: spawnangle west on the east side.
    orientation: side === 'east' ? 512 : 1536,
    combat: combat(TAIL_HP, RAIN_EVERY.shielded), freezable: false,
  };
}
/**
 * The broken tail (S t917 transformation 14015, same npc index). The game turns its Attack op back on at each jump
 * (enabled_ops 0b00010, S t947); what an attack on it does is unrecorded, so the sim keeps it unattackable.
 */
export const BROKEN_TAIL_FORM: NpcTransform = { npcId: NPC.tailBroken, name: 'Hueycoatl tail (broken)', combatLevel: 0, attackable: false };

export const manhattan = (a: Tile, b: Tile): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const sameTile = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y && a.plane === b.plane;

/** The wave's map anim on a tile: its direction from the origin, or the tail's own on the origin itself. */
export function waveSpot(side: Side, tile: Tile): number {
  const o = SLAM_ORIGIN[side];
  const dx = Math.sign(tile.x - o.x), dy = Math.sign(tile.y - o.y);
  if (dx === 0 && dy === 0) return side === 'west' ? WAVE_SPOT.east : WAVE_SPOT.west;
  if (dy > 0) return dx > 0 ? WAVE_SPOT.northEast : dx < 0 ? WAVE_SPOT.northWest : WAVE_SPOT.north;
  if (dy < 0) return dx > 0 ? WAVE_SPOT.southEast : dx < 0 ? WAVE_SPOT.southWest : WAVE_SPOT.south;
  return dx > 0 ? WAVE_SPOT.east : WAVE_SPOT.west;
}

/** Ticks after the slam that the wave reaches a tile at Manhattan distance d (SLAM). */
export const waveTick = (d: number): number => 1 + Math.floor(d / 2);
