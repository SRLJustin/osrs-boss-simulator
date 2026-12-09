// Corrupted Hunllef numbers (docs/bosses/hunllef.md). Sources per value:
// [W] OSRS wiki Corrupted_Hunllef oldid 15404193 (fetched 2026-12-10), [CACHE] cache 2746 npc / seq / spotanim / loc
// dumps, [REC] replays/bosses/OSRS-GauntletCorrupted.bin (one kill, ticks 733..1042 of the transcript; first number of
// each cite is the transcript tick), UNVERIFIED = no source covers it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square (30,88) = region 7768; the boss room is plane 1 [CACHE collision dump, REC coords]. */
export const REGION = 7768;
export const PLANE = 1;

/** The 12x12 floor of the room [CACHE collision: open tiles x 1970..1981, y 5682..5693; REC floor tiles span the same]. */
export const ARENA = { x0: 1970, x1: 1981, y0: 5682, y1: 5693 } as const;
export const ARENA_SIZE = 12;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** South-west tile of the 5x5 boss; he never walks once the fight starts [REC 733..1042: no walk step]. */
export const BOSS_TILE = t(1972, 5684);
export const SIZE = 5;
/** Where the player stands when the fight starts: inside the room's south edge, in front of him. UNVERIFIED (REC: 731). */
export const PLAYER_START = t(1976, 5682);

/** Npc forms by his protection prayer [REC 46: 9035 melee, 9036 ranged / 9037 magic with headicon sprite 1 / 2]. */
export const NPC = { melee: 9035, ranged: 9036, magic: 9037, tornado: 9039 } as const;
export type Protection = 'melee' | 'ranged' | 'magic';
export const PROTECTIONS: readonly Protection[] = ['melee', 'ranged', 'magic'];

export const SEQ = {
  stand: 8417, walk: 8416, attack: 8419, special: 8418, stomp: 8420, death: 8421, death2: 8422,
  toMagic: 8754, toRanged: 8755, tornado: 8423,
} as const;
/** Seq 8420 as the stomp: no recording has one, the cache seq is a 90-cycle attack-length clip. UNVERIFIED. */

export const SPOT = {
  rangedProj: 1712, magicProj: 1708, disableProj: 1714, magicImpact: 1710, disableImpact: 1716, tornadoImpact: 1718,
} as const;

/** Floor tile locs, shape 22: warning (crimson), hit (orange), clear [REC 737 / 745 / 759; CACHE names prif_gauntlet_floor_tile_01_*_hm]. */
export const LOC = { warning: 36047, hit: 36048 } as const;
export const FLOOR_SHAPE = 22;

/** Synth sounds on the boss's own ticks: [id, delay in cycles] [REC 733, 753, 758, 783, 750]. The unlabelled ones UNVERIFIED as his (the player's own sounds share the tick). */
export const SOUND = {
  ranged: [[4161, 2]], magic: [[4166, 0], [4154, 2]], disable: [[2670, 0], [4154, 2], [134, 6]],
  special: [[4180, 0], [3752, 60]], transition: [[6994, 0]],
} as const;

/** Wiki stats [W]: 1000 hp, 240 in every level, +20 in every defence, +90 attack in every style, speed 5; levels [CACHE]. */
export const ATTACK_SPEED = 5;
export const COMBAT: NpcCombat = {
  hitpoints: 1000, attack: 240, strength: 240, defence: 240, ranged: 240, magic: 240,
  defenceBonus: { stab: 20, slash: 20, crush: 20, magic: 20, ranged: 20 },
  attackBonus: 90, attackBonuses: { melee: 90, ranged: 90, magic: 90 },
  attackSpeed: ATTACK_SPEED,
};

/** Ticks from the fight's first tick to his first attack. UNVERIFIED (REC: the first attack 2 ticks after the player is in). */
export const FIRST_ATTACK = 2;

/** Attacks per style before he switches (specials count, never the last one; stomps do not) [W]. */
export const ATTACKS_PER_STYLE = 4;
/** Ticks from the last attack of a style to the switch seq, and the first attack of the next style after that attack [REC 748 -> 750 -> 753]. */
export const SWITCH_AFTER = 2;

/** Armour tier of a full matching set (0 = none): helm / body / legs ids, tier 1 basic, 2 attuned, 3 perfected [CACHE names]. */
export const ARMOUR: readonly { readonly head: number; readonly body: number; readonly legs: number }[] = [1, 2, 3].map((tier) => ({ head: 23839 + tier, body: 23842 + tier, legs: 23845 + tier }));
/** Crystal armour (the same stats, other ids) counts the same. */
export const CRYSTAL_ARMOUR: readonly { readonly head: number; readonly body: number; readonly legs: number }[] = [1, 2, 3].map((tier) => ({ head: 23885 + tier, body: 23888 + tier, legs: 23891 + tier }));

/** By armour tier 0..3 [W]: max hit unprayed, and with the right protection prayer. */
export const MAX_HIT = [68, 55, 45, 35] as const;
export const PRAYED_MAX_HIT = [16, 13, 10, 8] as const;
/** Stomp: up to 68 typeless on a player under him, no counter [W]. The seq is UNVERIFIED. */
export const STOMP_MAX = 68;

/**
 * Projectile flight [REC]: end cycle = 39 + 5 x tiles from the boss's centre tile to the player (69 at 6, 59 at 4, 64
 * at 5, 74 at 7); the hit lands ceil((end - 29) / 30) ticks after the attack (1 at 59, 2 at 64..74; 3 from 90 is
 * extrapolated, UNVERIFIED).
 */
export const FLIGHT = { start: 19, base: 39, perTile: 5, startHeight: 214, endHeight: 124, slope: 18, progress: 0, impactHeight: 124 } as const;
export function flightEnd(distance: number): number {
  return FLIGHT.base + FLIGHT.perTile * distance;
}
export function landTicks(endCycle: number): number {
  return Math.max(1, Math.ceil((endCycle - 29) / 30));
}

/** Share of his standard magic attacks that are the prayer-disabling one: 7 of 28 recorded [REC 758, 798, 843, 878, 913, 928, 1003]; once or twice per magic run, UNVERIFIED as a rule. */
export const DISABLE_CHANCE = 0.25;
export const DISABLE_MESSAGE = 'Your prayers have been disabled!';

// ---- tornadoes ----

/** Attack index (1-based, counting specials) gap between specials: 10..14 [REC gaps 11 (first), 14, 10, 12, 14]. The pick inside is UNVERIFIED. */
export const SPECIAL_GAP = { min: 10, max: 14 } as const;
/** Ticks from the special seq to the tornadoes appearing [REC 783 -> 786, 853 -> 856, 903 -> 906]. */
export const TORNADO_SPAWN_DELAY = 3;
/** Tornadoes by hp third (> 2/3, > 1/3, below) [REC 2, 3, 4 at ~75%, ~54%, ~32% hp; W]. */
export const TORNADO_COUNT = [2, 3, 4] as const;
/** Moves one tile a tick toward the player, diagonals allowed, from the tick after it spawns; gone after 20 ticks [W, REC 786 -> 806]. */
export const TORNADO_LIFE = 20;
/** Spawn: within 2 tiles of a room corner in each axis [REC 15 spawn tiles all in the four 3x3 corners]. UNVERIFIED as the rule. */
export const TORNADO_CORNER = 2;
/** Damage per tick on the player's tile by armour tier [W]; the roll inside is UNVERIFIED. */
export const TORNADO_DAMAGE: readonly (readonly [number, number])[] = [[15, 30], [15, 25], [10, 20], [7, 15]];

// ---- floor ----

/** Floor stage by hp: 0 above 2/3, 1 above 1/3, 2 below [REC phase flips between 864 and 881 and at ~956 on a 1000 hp pool; W]. */
export function floorPhase(hp: number, maxHp: number): 0 | 1 | 2 {
  return hp * 3 > maxHp * 2 ? 0 : hp * 3 > maxHp ? 1 : 2;
}
/** Crimson warning ticks by stage, and the first pattern's [REC 7 / 5 / 3 on 40 patterns, 8 for the first of each kill]. */
export const WARN_TICKS = [7, 5, 3] as const;
export const FIRST_WARN_TICKS = 8;
/** Orange ticks by stage, read when the warning ends (a pattern whose stage changed mid-way takes the new one) [REC 14 / 10 / 6, 7:10 and 5:6 on the changes]. */
export const HIT_TICKS = [14, 10, 6] as const;
/** First pattern: ticks after his first attack [REC 733 -> 737]. */
export const FIRST_PATTERN_AFTER = 4;
/** Per-tick damage on an orange tile [W: 10-20, "confirmation needed"]; UNVERIFIED. */
export const FLOOR_DAMAGE: readonly [number, number] = [10, 20];

type Rect = readonly [x: number, y: number, w: number, h: number];
const tilesOf = (rects: readonly Rect[]): readonly (readonly [number, number])[] =>
  rects.flatMap(([x, y, w, h]) => Array.from({ length: w * h }, (_, i): [number, number] => [x + (i % w), y + Math.floor(i / w)]));

/**
 * Patterns by stage, room coordinates (0,0 = south-west floor tile) [REC: all 17 distinct shapes of one kill, 40
 * patterns]. Each stage's pool is the shapes seen in it; whether the game has more is UNVERIFIED. The 6x6 squares
 * also appeared in stage 2 (REC 911, 1945, 1960) and are in its pool.
 */
const SQUARES: readonly Rect[][] = [[[4, 4, 6, 6]], [[0, 6, 6, 6]], [[4, 2, 6, 6]], [[2, 4, 6, 6]], [[6, 0, 6, 6]], [[2, 2, 6, 6]]];
export const PATTERNS: readonly (readonly (readonly (readonly [number, number])[])[])[] = [
  SQUARES.map(tilesOf),
  [
    ...[[[0, 0, 12, 3], [0, 9, 12, 3]], [[8, 0, 4, 12]], [[0, 8, 12, 4]], [[0, 0, 3, 12], [9, 0, 3, 12]], [[0, 0, 4, 12]], [[0, 0, 12, 4]]] as Rect[][],
    SQUARES[0]!, SQUARES[2]!,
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
    npcId: NPC[protection], name: 'Corrupted Hunllef', combatLevel: 894, tile: BOSS_TILE, size: SIZE,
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

/** Armour tier of a worn set (0 none) from the three armour ids; mixed pieces count as none [W: the set bonus is by full tier]. */
export function armourTier(worn: { readonly head?: number; readonly body?: number; readonly legs?: number }): number {
  for (const set of [ARMOUR, CRYSTAL_ARMOUR]) {
    for (let i = 2; i >= 0; i--) {
      const a = set[i]!;
      if (worn.head === a.head && worn.body === a.body && worn.legs === a.legs) return i + 1;
    }
  }
  return 0;
}

/** Death: seq 8421, then 8422 three ticks later, the run won after four [REC 1042, 1045, 1046]. */
export const DEATH = { second: 3, won: 4 } as const;
