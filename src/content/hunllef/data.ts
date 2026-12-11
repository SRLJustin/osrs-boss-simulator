// Corrupted Hunllef numbers (docs/bosses/hunllef.md). Sources per value:
// [W] OSRS wiki Corrupted_Hunllef oldid 15404193 (fetched 2026-12-10), [CACHE] cache 2746 npc / seq / spotanim / loc
// dumps, [REC] replays/bosses/OSRS-GauntletCorrupted.bin (two kills, ticks 730..1042 and 1782..2152 of the transcript;
// a bare tick cite is the first kill), [REC3] the corrupted kill at 3200..3413 of
// replays/community/bosses/OSRS-Yama-3285-rev234-GridMaster.bin, UNVERIFIED = no source covers it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square (30,88) = region 7768; the boss room is plane 1 [CACHE collision dump, REC coords]. */
export const REGION = 7768;
export const PLANE = 1;

/** The 12x12 floor of the room [CACHE collision: open tiles x 1970..1981, y 5682..5693; REC floor tiles span the same]. */
export const ARENA = { x0: 1970, x1: 1981, y0: 5682, y1: 5693 } as const;
export const ARENA_SIZE = 12;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/**
 * South-west tile of the 5x5 boss. He wanders the room until the player enters, so the tile differs per kill (REC
 * (1972,5684) and (1975,5683), REC3 (1977,5684)); in the fight he stays put (REC 733..1042 no step; one step in each
 * of the other two kills, the rule behind it UNVERIFIED and not simulated).
 */
export const BOSS_TILE = t(1972, 5684);
export const SIZE = 5;
/** Where the player stands when the fight starts: inside the room's south edge, in front of him. UNVERIFIED (REC: 731). */
export const PLAYER_START = t(1976, 5682);

/** Npc forms by his protection prayer [REC 46: 9035 melee, 9036 ranged / 9037 magic with headicon sprite 1 / 2]. */
export const NPC = { melee: 9035, ranged: 9036, magic: 9037, death: 9038, tornado: 9039 } as const;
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

/**
 * Synth sounds on his own ticks: [id, delay in cycles], counted over REC + REC3: ranged 87 of 87, magic 69 of 69,
 * disable 20 of 20, special 15 of 15, transition 47 of 47, the stomp 26 of 26 (REC3 and
 * replays/community/bosses/OSRS-Gauntlet-1158-rev237-LeaguesVI.bin), death 4167 [REC 1042].
 */
export const SOUND = {
  ranged: [[4161, 2], [1965, 6]], magic: [[4154, 2], [222, 6]], disable: [[4154, 2], [134, 6]],
  special: [[4180, 0], [3752, 60], [975, 65]], stomp: [[4180, 0], [3752, 60]], transition: [[6994, 0]], death: [[4167, 0]],
} as const;
/** Sent with the magic / disable cast, delayed to the projectile's end: 223 magic (69 of 69), 135 disable (20 of 20) [REC, REC3]. */
export const LAND_SOUND = { magic: 223, disable: 135 } as const;
/** Area sound when a floor pattern appears and when it turns orange, at the room's centre tile, range 16 [REC: 104 of 104 at (1976,5688)]. */
export const FLOOR_SOUND = { id: 1315, range: 16 } as const;

/** Wiki stats [W]: 1000 hp, 240 in every level, +20 in every defence, +90 attack in every style, speed 5; levels [CACHE]. */
export const ATTACK_SPEED = 5;
export const COMBAT: NpcCombat = {
  hitpoints: 1000, attack: 240, strength: 240, defence: 240, ranged: 240, magic: 240,
  defenceBonus: { stab: 20, slash: 20, crush: 20, magic: 20, ranged: 20 },
  attackBonus: 90, attackBonuses: { melee: 90, ranged: 90, magic: 90 },
  attackSpeed: ATTACK_SPEED,
};

/** Ticks from the player stepping in to his first attack [REC 730 -> 733, REC3 3200 -> 3203; REC 1782 -> 1790 once, a late one]. */
export const FIRST_ATTACK = 3;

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
/**
 * Stomp: up to 68 typeless on a player under him, no counter [W]. Seq 8420, the message on the attack tick and the
 * splat 2 ticks later [REC3 3203 / 3264 and 23 in OSRS-Gauntlet-1158: 25 of 26 at +2]; the recorded splats top out at
 * 40 (25 hits, event worlds), so 68 is the wiki's.
 */
export const STOMP_MAX = 68;
export const STOMP_LAND = 2;
export const STOMP_MESSAGE = "You're trampled beneath the Hunllef.";

/**
 * Projectile flight [REC, REC3, replays/bosses/OSRS-GauntletNormal.bin]: end cycle = 39 + 5 x tiles from the boss's
 * centre tile to the player, 252 of 252 (the same count from his south-west tile misses 145 of them); the hit lands
 * ceil((end - 29) / 30) ticks after the attack (1 at 59, 2 at 64..74; 3 from 90 is extrapolated, UNVERIFIED).
 */
export const FLIGHT = { start: 19, base: 39, perTile: 5, startHeight: 214, endHeight: 124, slope: 18, progress: 0, impactHeight: 124 } as const;
export function flightEnd(distance: number): number {
  return FLIGHT.base + FLIGHT.perTile * distance;
}
export function landTicks(endCycle: number): number {
  return Math.max(1, Math.ceil((endCycle - 29) / 30));
}

/** Share of his magic-run attacks that are the prayer-disabling one: 27 of 127 over REC and REC3 (none in a ranged run); a flat chance per attack is UNVERIFIED as the rule. */
export const DISABLE_CHANCE = 0.21;
export const DISABLE_MESSAGE = 'Your prayers have been disabled!';

// ---- tornadoes ----

/**
 * Attack index (1-based, counting specials) of the first special and the gap to each next one, over REC, REC3 and
 * the crystalline kills of OSRS-GauntletNormal and OSRS-Yama-3285: first at 10 in 5 of 6 kills (11 once), gaps 9..15
 * (16 gaps); 22 of 22 specials were not the fourth attack of a run. The pick inside the range is UNVERIFIED.
 */
export const FIRST_SPECIAL = 10;
export const SPECIAL_GAP = { min: 9, max: 15 } as const;
/** Ticks from the special seq to the tornadoes appearing [REC 783 -> 786, 853 -> 856, 903 -> 906]. */
export const TORNADO_SPAWN_DELAY = 3;
/** Tornadoes by hp third (> 2/3, > 1/3, below) [REC + REC3: 13 of 13 specials; W]. */
export const TORNADO_COUNT = [2, 3, 4] as const;
/**
 * Moves one tile a tick toward the player, diagonals allowed, from the tick after it spawns; last step 20 ticks after
 * it appears and gone the tick after [W: 20 ticks; REC + REC3: 20 of 36, the other 16 one tick shorter, UNVERIFIED why].
 */
export const TORNADO_LIFE = 20;
/**
 * Spawn: each tornado in its own quarter of the room, on a tile within 3 of that quarter's room corner on each axis
 * (REC + REC3 + OSRS-Gauntlet-1158: 36 of 36 specials one per quarter, 97 of 105 tiles in the corner box, the rest up
 * to 5 in). The pick inside the box is UNVERIFIED.
 */
export const TORNADO_CORNER = 3;
/** Damage on the player's tile by armour tier [W]; the roll inside is UNVERIFIED. */
export const TORNADO_DAMAGE: readonly (readonly [number, number])[] = [[15, 30], [15, 25], [10, 20], [7, 15]];
/** The splat comes the tick after a tornado reaches the player's tile [REC 2019 -> 2020, REC3 3270 / 3318 / 3372: 4 of 5 contacts, the fifth splatted on neither tick]. */
export const TORNADO_LAND = 1;

// ---- floor ----

/** Floor stage by hp: 0 above 2/3, 1 above 1/3, 2 below [REC phase flips between 864 and 881 and at ~956 on a 1000 hp pool; W]. */
export function floorPhase(hp: number, maxHp: number): 0 | 1 | 2 {
  return hp * 3 > maxHp * 2 ? 0 : hp * 3 > maxHp ? 1 : 2;
}
/** Crimson warning ticks by stage, and the first pattern's [REC + REC3: 7 / 5 / 3 on 65 patterns, 8 for the first of each kill, 3 of 3]. */
export const WARN_TICKS = [7, 5, 3] as const;
export const FIRST_WARN_TICKS = 8;
/**
 * Orange ticks by the stage of every tick: it ends once it has lasted the current stage's length, so a stage change
 * mid-way shortens it [REC + REC3 14 / 10 / 6; the three changes 864, 956, 3250 ended at +10, +6, +10].
 */
export const HIT_TICKS = [14, 10, 6] as const;
/** First pattern: ticks after his first attack, 7 after the player steps in [REC 730 -> 737, 1782 -> 1789, REC3 3200 -> 3207]. */
export const FIRST_PATTERN_AFTER = 4;
/**
 * Per-tick damage on an orange tile [W: 10-20, "confirmation needed"]; UNVERIFIED. It reads the tile the player
 * starts the tick on and never hurts on the first orange tick (REC + REC3: 0 of 3 players on it then, 5 of 5 later).
 */
export const FLOOR_DAMAGE: readonly [number, number] = [10, 20];

type Rect = readonly [x: number, y: number, w: number, h: number];
const tilesOf = (rects: readonly Rect[]): readonly (readonly [number, number])[] =>
  rects.flatMap(([x, y, w, h]) => Array.from({ length: w * h }, (_, i): [number, number] => [x + (i % w), y + Math.floor(i / w)]));

/**
 * Patterns by stage, room coordinates (0,0 = south-west floor tile) [REC + REC3 + OSRS-GauntletNormal: 93 of 93
 * warnings in their stage's pool]. Each stage's pool is the shapes seen in it; whether the game has more is
 * UNVERIFIED. Stage 0 is only 6x6 squares; stage 2's square is the centred one.
 */
const SQUARES: readonly Rect[][] = [
  [[4, 4, 6, 6]], [[0, 6, 6, 6]], [[4, 2, 6, 6]], [[2, 4, 6, 6]], [[6, 0, 6, 6]], [[2, 2, 6, 6]], [[6, 6, 6, 6]], [[0, 0, 6, 6]],
];
export const PATTERNS: readonly (readonly (readonly (readonly [number, number])[])[])[] = [
  SQUARES.map(tilesOf),
  [
    ...[[[0, 0, 12, 3], [0, 9, 12, 3]], [[8, 0, 4, 12]], [[0, 8, 12, 4]], [[0, 0, 3, 12], [9, 0, 3, 12]], [[0, 0, 4, 12]], [[0, 0, 12, 4]]] as Rect[][],
    SQUARES[0]!, SQUARES[2]!, SQUARES[3]!,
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

/** Death: seq 8421, then the death form 9038 with seq 8422 three ticks later, the run won after four [REC 1042, 1045, 1046]. */
export const DEATH = { second: 3, won: 4 } as const;

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 8753 HUNLLEF_SPAWN, 8421 HUNLLEF_DEATH_PART_A). */
export const STAGE_SEQ = { spawn: 8753, despawn: 8421 } as const;
