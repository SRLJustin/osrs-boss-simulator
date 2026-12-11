// Crystalline Hunllef numbers (docs/bosses/crystalline-hunllef.md). Sources per value:
// [W] OSRS wiki Crystalline_Hunllef (fetched 2026-12-11), [CACHE] cache 2746 npc / seq / spotanim / item dumps,
// [REC] replays/bosses/OSRS-GauntletNormal.bin (two kills: boss start t521 and t1269, deaths t775 and t1428; ticks are
// the transcript's), [REC-C] replays/bosses/OSRS-GauntletCorrupted.bin and
// replays/community/bosses/OSRS-Gauntlet-1158-rev237-LeaguesVI.bin (Corrupted Hunllef kills; the wiki: both Hunllefs
// share their mechanics), UNVERIFIED = no source covers it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square (29,88) = region 7512; the boss room is plane 1 [REC coords are the instance template's]. */
export const REGION = 7512;
export const PLANE = 1;

/** The 12x12 floor: the room's inner tiles [REC floor locs span x 1906..1917, y 5682..5693]. */
export const ARENA = { x0: 1906, x1: 1917, y0: 5682, y1: 5693 } as const;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/**
 * South-west tile of the 5x5 boss: where he is added in both kills [REC t9, t799]. He wanders before the player comes
 * in and stands still once the fight starts (one step in 300 fight ticks, REC t1299); the fight-start tile is UNVERIFIED.
 */
export const BOSS_TILE = t(1910, 5686);
export const SIZE = 5;
/** The player's tile on the fight's first tick: through the south door [REC t521 (1911,5682), t1269 (1912,5682)]. */
export const PLAYER_START = t(1911, 5682);

/** Npc forms by his protection prayer, death form and tornado [CACHE names, REC transformations / headicon 440]. */
export const NPC = { melee: 9021, ranged: 9022, magic: 9023, death: 9024, tornado: 9025 } as const;
export type Protection = 'melee' | 'ranged' | 'magic';
export const PROTECTIONS: readonly Protection[] = ['melee', 'ranged', 'magic'];

/** Seqs [CACHE: stand / walk of 9021-9023, tornado stand 8423]; every standard attack plays 8419 [REC 76 of 76]. */
export const SEQ = {
  stand: 8417, walk: 8416, attack: 8419, special: 8418, stomp: 8420, death: 8421, death2: 8422,
  toMagic: 8754, toRanged: 8755, tornado: 8423,
} as const;

/** Spotanims [REC]: projectiles 1711 / 1707 / 1713, impacts on the player 1709 / 1715 at height 124, tornado hit 1717 [CACHE]. */
export const SPOT = {
  rangedProj: 1711, magicProj: 1707, disableProj: 1713, magicImpact: 1709, disableImpact: 1715, tornadoImpact: 1717,
} as const;

/** Floor locs, shape 22, rotation 0: warning, hit [REC prif_gauntlet_floor_tile_01_warning / _hit; 36149 is the plain tile]. */
export const LOC = { warning: 36150, hit: 36151 } as const;
export const FLOOR_SHAPE = 22;

/**
 * Sounds on his own ticks, [id, delay] [REC, every one on every such tick]: ranged 38 of 38, magic 31 of 31, disable
 * 7 of 7, special 7 of 7, both style switches 19 of 19, death 2 of 2. The impact sound plays with delay = the
 * projectile's end cycle (223 magic 31 of 31, 135 disable 7 of 7).
 */
export const SOUND = {
  ranged: [[4161, 2], [1965, 6]], magic: [[4154, 2], [222, 6]], disable: [[4154, 2], [134, 6]],
  special: [[4180, 0], [3752, 60], [975, 65]], transition: [[6994, 0]], death: [[4167, 0]],
} as const;
export const IMPACT_SOUND = { magic: 223, disable: 135 } as const;
/** Area sounds, range 16: the floor's warning and hit ticks at his south-west tile (25 + 25), a protection change at his centre [REC]. */
export const AREA_SOUND = { floor: 1315, protect: { melee: 2676, ranged: 2677, magic: 2675 } } as const;
export const AREA_RANGE = 16;

/** Stats [W, CACHE 9021-9023]: 600 hp, 240 in every level, +20 every defence, +76 attack in each style, speed 5, level 674. */
export const ATTACK_SPEED = 5;
export const COMBAT_LEVEL = 674;
export const COMBAT: NpcCombat = {
  hitpoints: 600, attack: 240, strength: 240, defence: 240, ranged: 240, magic: 240,
  defenceBonus: { stab: 20, slash: 20, crush: 20, magic: 20, ranged: 20 },
  attackBonus: 76, attackBonuses: { melee: 76, ranged: 76, magic: 76 },
  attackSpeed: ATTACK_SPEED,
};

/** Ticks from the fight's first tick (boss hp bar, player through the door) to his first attack [REC t521 -> 524, t1269 -> 1272]. */
export const FIRST_ATTACK = 3;
/** Attack gaps are always 5 [REC 81 of 81]; he opens with ranged [REC both kills: four ranged projectiles first]. */

/** Attacks per style before he switches (specials count, stomps do not) [W; REC switch seqs every 20 ticks, 19 of 19]. */
export const ATTACKS_PER_STYLE = 4;
/** Ticks from the last attack of a style to the switch seq [REC 19 of 19]. */
export const SWITCH_AFTER = 2;

/** Armour tier of a full matching set (0 = none): crystal helm / body / legs, tier 1 basic, 2 attuned, 3 perfected [CACHE names]. */
export const ARMOUR: readonly { readonly head: number; readonly body: number; readonly legs: number }[] = [1, 2, 3].map((tier) => ({ head: 23885 + tier, body: 23888 + tier, legs: 23891 + tier }));

/**
 * By armour tier 0..3: max hit with the right protection prayer [W: 12 / 10 / 8 / 6; REC 75 prayed hits 0..9 on tier
 * 0]; unprayed [W: "50+" for no armour; the tier 1..3 values UNVERIFIED (the prayed table's steps)]. One unprayed hit
 * recorded (10).
 */
export const MAX_HIT = [50, 40, 33, 26] as const;
export const PRAYED_MAX_HIT = [12, 10, 8, 6] as const;

/** Stomp on a player under him: splat 2 ticks after seq 8420 [REC-C 22 of 22, 0..40]; the Crystalline max is UNVERIFIED (none recorded). */
export const STOMP_LAND = 2;
export const STOMP_MAX = 40;

/**
 * Projectile flight [REC 76 of 76]: end cycle = 39 + 5 x tiles from his centre tile to the target tile; the hit lands
 * ceil((end - 29) / 30) ticks after the attack (1 at 54..59, 2 at 64..79) [REC 76 of 76].
 */
export const FLIGHT = { start: 19, base: 39, perTile: 5, startHeight: 214, endHeight: 124, slope: 18, progress: 0, impactHeight: 124 } as const;
export function flightEnd(distance: number): number {
  return FLIGHT.base + FLIGHT.perTile * distance;
}
export function landTicks(endCycle: number): number {
  return Math.max(1, Math.ceil((endCycle - 29) / 30));
}

/** Share of his magic-run attacks that disable prayers: 7 of 38 [REC t559, 599, 639, 714, 1307, 1377, 1412]. */
export const DISABLE_CHANCE = 7 / 38;
export const DISABLE_MESSAGE = 'Your prayers have been disabled!';

// ---- tornadoes ----

/** The first special is attack 10 (counting specials) [REC 2 of 2]; then 9..15 attacks apart [REC gaps 12, 9, 10, 9, 15]; the pick inside UNVERIFIED. */
export const FIRST_SPECIAL = 10;
export const SPECIAL_GAP = { min: 9, max: 15 } as const;
/** Ticks from the special seq to the tornadoes appearing [REC 7 of 7]. */
export const TORNADO_SPAWN_DELAY = 3;
/** Tornadoes by hp stage (> 2/3, > 1/3, below) [REC 1, 2, 2, 3, 3 and 2, 3 at their stages]. */
export const TORNADO_COUNT = [1, 2, 3] as const;
/** Step one tile a tick toward the player from the tick after the spawn; deleted 20 ticks after it [REC 14 of 14; W]. */
export const TORNADO_LIFE = 20;
/** Spawn tile: within 3 tiles of a corner on each axis [REC all 16 spawn tiles]; UNVERIFIED as the rule. */
export const TORNADO_CORNER = 3;
/** A tornado reaching the player's tile hits on the next tick [REC t639 -> 640, 728 -> 729, 744 -> 745]. */
export const TORNADO_HIT_DELAY = 1;
/** Damage per contact by armour tier [W]; REC 9..15 on tier 0, the roll inside UNVERIFIED. */
export const TORNADO_DAMAGE: readonly (readonly [number, number])[] = [[10, 20], [10, 16], [7, 13], [5, 10]];

// ---- floor ----

/** Floor stage by hp: 0 above 2/3, 1 above 1/3, 2 below [REC: the warning and orange lengths step at these]. */
export function floorPhase(hp: number, maxHp: number): 0 | 1 | 2 {
  return hp * 3 > maxHp * 2 ? 0 : hp * 3 > maxHp ? 1 : 2;
}
/** Warning ticks by the stage when it starts; the fight's first one is 9 [REC 25 of 25]. */
export const WARN_TICKS = [8, 6, 4] as const;
export const FIRST_WARN_TICKS = 9;
/**
 * The orange tiles clear (and the next warning starts) on the first tick that is 2 x the warning length of the stage
 * on that tick after the orange started: a stage change mid-way shortens it [REC 25 of 25, hp with that tick's hits].
 */
export const ORANGE_PER_WARN = 2;
/** First pattern: ticks after the fight's first tick [REC t521 -> 528, t1269 -> 1276]. */
export const FIRST_PATTERN = 7;
/** Per-tick damage on an orange tile [REC 15 and 9]; the range and the first damaging tick (the one after it turns orange) UNVERIFIED. */
export const FLOOR_DAMAGE: readonly [number, number] = [9, 20];

type Rect = readonly [x: number, y: number, w: number, h: number];
const tilesOf = (rects: readonly Rect[]): readonly (readonly [number, number])[] =>
  rects.flatMap(([x, y, w, h]) => Array.from({ length: w * h }, (_, i): [number, number] => [x + (i % w), y + Math.floor(i / w)]));

/**
 * Patterns by stage, room coordinates (0,0 = south-west floor tile) [REC: 15 distinct shapes over 25 patterns; the
 * Corrupted Gauntlet recording shows the same families per stage and adds the (4,4) square in stage 0, the west strip
 * and both band pairs in stage 1]. Stage 0: 6x6 squares; stage 1: 4-wide strips, 3-wide bands, two squares; stage 2:
 * corners, inset corners, the 2-wide ring, the centre square and corners + centre. Whether the game has more is
 * UNVERIFIED.
 */
const SQUARES: readonly Rect[][] = [[[0, 0, 6, 6]], [[4, 2, 6, 6]], [[2, 4, 6, 6]], [[2, 2, 6, 6]], [[0, 6, 6, 6]], [[6, 0, 6, 6]], [[4, 4, 6, 6]]];
export const PATTERNS: readonly (readonly (readonly (readonly [number, number])[])[])[] = [
  SQUARES.map(tilesOf),
  [
    ...[[[0, 0, 12, 3], [0, 9, 12, 3]], [[8, 0, 4, 12]], [[0, 8, 12, 4]], [[0, 0, 3, 12], [9, 0, 3, 12]], [[0, 0, 4, 12]], [[0, 0, 12, 4]]] as Rect[][],
    SQUARES[6]!, SQUARES[2]!,
  ].map(tilesOf),
  ([
    [[0, 0, 4, 4], [8, 0, 4, 4], [0, 8, 4, 4], [8, 8, 4, 4]],
    [[1, 1, 4, 4], [7, 1, 4, 4], [1, 7, 4, 4], [7, 7, 4, 4]],
    [[0, 0, 12, 2], [0, 10, 12, 2], [0, 2, 2, 8], [10, 2, 2, 8]],
    [[3, 3, 6, 6]],
    [[0, 0, 3, 3], [9, 0, 3, 3], [0, 9, 3, 3], [9, 9, 3, 3], [4, 4, 4, 4]],
  ] satisfies Rect[][]).map(tilesOf),
];

export function npcSpawn(protection: Protection): NpcSpawn {
  return {
    npcId: NPC[protection], name: 'Crystalline Hunllef', combatLevel: COMBAT_LEVEL, tile: BOSS_TILE, size: SIZE,
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 0, combat: COMBAT, boss: true,
  };
}

export function tornadoSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.tornado, name: 'Tornado', combatLevel: 1, tile, size: 1, standSeq: SEQ.tornado, walkSeq: SEQ.tornado, orientation: 0,
    combat: { hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1, defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 0 },
    attackable: false, blocksNpcs: false,
  };
}

/** Armour tier of a worn set (0 none); mixed pieces count as none [W: the reduction is by full set]. */
export function armourTier(worn: { readonly head?: number; readonly body?: number; readonly legs?: number }): number {
  for (let i = 2; i >= 0; i--) {
    const a = ARMOUR[i]!;
    if (worn.head === a.head && worn.body === a.body && worn.legs === a.legs) return i + 1;
  }
  return 0;
}

/** Death: seq 8421, then 8422 three ticks later, the run won after four (completion messages) [REC t775 -> 778 -> 779, t1428 -> 1431 -> 1432]. */
export const DEATH = { second: 3, won: 4 } as const;

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 8753 HUNLLEF_SPAWN, 8421 HUNLLEF_DEATH_PART_A). */
export const STAGE_SEQ = { spawn: 8753, despawn: 8421 } as const;
