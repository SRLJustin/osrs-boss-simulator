// Kraken numbers (docs/bosses/kraken.md). Sources: [W page oldid] = the wiki as fetched 2026-12-11 (Kraken 15429704,
// Kraken/Strategies 15414031, Enormous_Tentacle 15368757), [CACHE] = dumps of the current cache (npc defs 494 / 496 /
// 5534 / 5535, seq framemaps, spotanims), [MAP] = collision built from the cache's region 9116 plane 0. No recording of
// the fight exists: every timing below is UNVERIFIED unless a wiki section is named.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The Kraken's boss room in Kraken Cove, map square (35 << 8 | 156) [CACHE]. */
export const REGION = 9116;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/**
 * Npc forms [CACHE]: the big whirlpool 496 (5x5, op 2 "Disturb", stand 6737) becomes the Kraken 494 (4x4, op 2
 * "Attack", stand 3989); a small whirlpool 5534 (2x2, "Disturb", stand 6737) becomes an Enormous Tentacle 5535 (2x2,
 * stand 3617). The wiki infobox sizes agree (Kraken 5x5 / 4x4, tentacle 2x2).
 */
export const NPC = { pool: 496, kraken: 494, tentaclePool: 5534, tentacle: 5535 } as const;
export const SIZE = { pool: 5, kraken: 4, tentacle: 2 } as const;

/**
 * Seqs [CACHE]: 6737 the whirlpool (framemap 1522). The Kraken's model is the sea troll queen's [W Kraken, Trivia]
 * and its seqs are hers (framemap 666): 3989 stand, 7135 arise (100 cycles, named for the Kraken), 3992 spellcast,
 * 3991 attack, 3990 defend, 3993 death. The tentacle's are the tentacle monster's (framemap 416): 3617 stand, 3860
 * spawn, 3618 attack, 3619 block, 3620 death. UNVERIFIED: which of 3992 / 3991 the Kraken plays on its attack (the sim
 * plays 3992, it casts) and that 3993 / 3620 are played on death.
 */
export const POOL_SEQ = { stand: 6737 } as const;
export const KRAKEN_SEQ = { stand: 3989, arise: 7135, cast: 3992, attack: 3991, defend: 3990, death: 3993 } as const;
export const TENTACLE_SEQ = { stand: 3617, spawn: 3860, attack: 3618, block: 3619, death: 3620 } as const;

/**
 * Spotanims: the Kraken's projectile "resembles Fire Wave" [W Kraken] = 156 (FIREWAVE_TRAVEL); the tentacles' "resemble
 * Water Wave" [W Enormous_Tentacle] = 162 (WATERWAVE_TRAVEL, 156's model recoloured blue [CACHE]); 85 the splash on a
 * Kraken attack that misses (UNVERIFIED: sent on the landing tick, height 0; nothing on a hit).
 */
export const SPOT = { kraken: 156, tentacle: 162, splash: 85 } as const;

/** No sounds are known for the fight (no recording); the engine plays the seqs' own frame sounds. */
export const SOUND = {} as const;

const NO_BONUS = { melee: 0, ranged: 0, magic: 0 } as const;

/**
 * The Kraken [W Kraken 15429704 infobox, both versions]: 255 hitpoints, every other level 1, no attack bonuses (+50
 * magic damage on the Kraken version, which a fixed max hit makes moot), defence +0 melee, +130 magic, +300 ranged
 * (light, standard and heavy). The cache def 494 reads Defence 150 and Magic 390 [CACHE]; the sim keeps the wiki's.
 * Attack speed 4 [W infobox].
 */
export const KRAKEN_COMBAT: NpcCombat = {
  hitpoints: 255, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  attackBonus: 0, attackBonuses: NO_BONUS,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 130, ranged: 300 },
  rangedDefence: { light: 300, standard: 300, heavy: 300 },
  attackSpeed: 4,
};

/**
 * Enormous Tentacle [W Enormous_Tentacle 15368757 infobox]: 120 hitpoints, Ranged 150, the rest 1, +40 magic damage,
 * defence +0 melee, -15 magic, +270 ranged. Attack speed 4. The cache def 5535 reads Ranged 60, Magic 30 [CACHE]; the
 * sim keeps the wiki's (whose Ranged matches the whirlpool def 5534).
 */
export const TENTACLE_COMBAT: NpcCombat = {
  hitpoints: 120, attack: 1, strength: 1, defence: 1, ranged: 150, magic: 1,
  attackBonus: 0, attackBonuses: NO_BONUS,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: -15, ranged: 270 },
  rangedDefence: { light: 270, standard: 270, heavy: 270 },
  attackSpeed: 4,
};

/** Combat levels [W]: the Kraken 291, a tentacle 112, the whirlpools none (the cache's 0). */
export const LEVEL = { kraken: 291, tentacle: 112 } as const;

/**
 * Max hits [W Kraken, Enormous_Tentacle, Kraken/Strategies "Attack styles"]: Kraken 28, tentacle 2. Both are typeless
 * "magical ranged": protection prayers do nothing, accuracy is the npc's ranged against the player's magic defence.
 */
export const MAX_HIT = { kraken: 28, tentacle: 2 } as const;

/** Attack speeds [W infoboxes]: both 4 ticks. */
export const ATTACK_SPEED = 4;

/**
 * Ticks from a form waking (the player's disturbing attack) to its first attack. UNVERIFIED (no recording): the woken
 * form starts its attack on the player 4 ticks later.
 */
export const FIRST_ATTACK = 4;

/**
 * Flights. UNVERIFIED (no recording): launch cycle 35, end = 35 + 18 + 5 per tile of edge distance from the npc's
 * footprint, heights 320 -> 112, slope 14, progress 96 for the Kraken (size 4) and 64 for a tentacle (size 2). The hit
 * lands on attack + ceil(end / 30) ticks (at least 1), its damage rolled on the attack tick. The wiki says the damage
 * comes "before the projectile reaches the player" [W Kraken/Strategies, Attack styles]: not modelled.
 */
export const FLIGHT = { start: 35, base: 18, perTile: 5, startHeight: 320, endHeight: 112, slope: 14 } as const;
export const PROGRESS = { kraken: 96, tentacle: 64 } as const;
export const flightEnd = (d: number): number => FLIGHT.start + FLIGHT.base + FLIGHT.perTile * d;
export const landTicks = (end: number): number => Math.max(1, Math.ceil(end / 30));

/**
 * The woken forms attack the player anywhere on the platform: within 20 tiles (edge distance) with line of sight.
 * UNVERIFIED range (the room is smaller than it; the wiki gives none).
 */
export const ATTACK_RANGE = 20;

/**
 * Ranged on the Kraken [W Kraken/Strategies, Mod Ash 2023-09-06]: a roll of 0 stays 0, else divided by 7, floor 1;
 * accuracy is not affected. Melee: "You can't attack it properly like that." and no damage [W Kraken].
 */
export const rangedOnKraken = (damage: number): number => (damage <= 0 ? 0 : Math.max(1, Math.floor(damage / 7)));
export const MSG = {
  noResponse: 'There was no response.',
  melee: "You can't attack it properly like that.",
} as const;

/**
 * Death: removed this many ticks after the death seq. UNVERIFIED (no recording). Killing the Kraken wins the run;
 * live tentacles keep attacking meanwhile [W Kraken/Strategies, Tips].
 */
export const DESPAWN = { kraken: 3, tentacle: 2 } as const;

/**
 * Spawns (SW tiles), facing south. UNVERIFIED tiles: the big whirlpool at (2278, 10034) - the wiki's map pin is
 * (2278, 10036) [W Kraken, Location] - and the four small ones at (-3, +4), (+6, +4), (-3, 0), (+6, 0) from it, all on
 * the pool's water [MAP: x 2273..2289, y 10032..10042 unwalkable, ringed by a walkway]. Player: the south end of the
 * bridge into the room (2280, 10022) [MAP: two walkways, x 2277..2278 and 2282..2283, run north over y 10023..10029,
 * joined at y 10022 and by the row x 2276..2284 at y 10030].
 */
export const POOL_TILE = t(2278, 10034);
export const TENTACLE_OFFSETS: readonly (readonly [number, number])[] = [[-3, 4], [6, 4], [-3, 0], [6, 0]];
export const tentacleTile = (i: number): Tile => ({ x: POOL_TILE.x + TENTACLE_OFFSETS[i]![0], y: POOL_TILE.y + TENTACLE_OFFSETS[i]![1], plane: 0 });
export const PLAYER_START = t(2280, 10022);
/** The north end of the bridge, in reach of every whirlpool for a 7+ range weapon [W Kraken/Strategies]. */
export const BRIDGE_TOP = t(2280, 10030);

export type StartMode = 'Whirlpools' | 'Fishing explosive';
export const START_MODES: readonly StartMode[] = ['Whirlpools', 'Fishing explosive'];

/** Dormant forms: whirlpools take the "Disturb" op; freeze immune like the woken forms (UNVERIFIED for the pools). */
export function poolSpawn(): NpcSpawn {
  return {
    npcId: NPC.pool, name: 'Whirlpool', combatLevel: 0, tile: POOL_TILE, size: SIZE.pool, standSeq: POOL_SEQ.stand,
    walkSeq: POOL_SEQ.stand, orientation: 0, combat: KRAKEN_COMBAT, freezable: false,
  };
}
export function tentaclePoolSpawn(i: number): NpcSpawn {
  return {
    npcId: NPC.tentaclePool, name: 'Whirlpool', combatLevel: 0, tile: tentacleTile(i), size: SIZE.tentacle,
    standSeq: POOL_SEQ.stand, walkSeq: POOL_SEQ.stand, orientation: 0, combat: TENTACLE_COMBAT, freezable: false,
  };
}
/** Woken forms (transformNpc fields). */
export const KRAKEN_FORM = {
  npcId: NPC.kraken, name: 'Kraken', combatLevel: LEVEL.kraken, size: SIZE.kraken, standSeq: KRAKEN_SEQ.stand,
  walkSeq: KRAKEN_SEQ.stand, combat: KRAKEN_COMBAT, boss: true,
} as const;
export const TENTACLE_FORM = {
  npcId: NPC.tentacle, name: 'Enormous Tentacle', combatLevel: LEVEL.tentacle, size: SIZE.tentacle,
  standSeq: TENTACLE_SEQ.stand, walkSeq: TENTACLE_SEQ.stand, combat: TENTACLE_COMBAT,
} as const;
