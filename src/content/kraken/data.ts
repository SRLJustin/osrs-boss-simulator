// Kraken numbers (docs/bosses/kraken.md). Sources: [W page oldid] = the wiki as fetched 2026-12-11 (Kraken 15429704,
// Kraken/Strategies 15414031, Enormous_Tentacle 15368757, Fishing_explosive), [CACHE] = dumps of the current cache (npc
// defs 494 / 496 / 5534 / 5535, seq framemaps, spotanims), [MAP] = collision built from the cache's region 9116 plane 0,
// [R] = the one recorded kill, replays/community/agility/Other/OSRS-Agility-Other-20260420T1207-rev237-Leagues
// (ticks 11206..11304: a fishing explosive start, the player on (2280, 10031); Leagues, so no damage numbers from it).

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The Kraken's boss room in Kraken Cove, map square (35 << 8 | 156) [CACHE]. */
export const REGION = 9116;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/**
 * Npc forms [CACHE, R]: the big whirlpool 496 (5x5, op 2 "Disturb", stand 6737) becomes the Kraken 494 (4x4, op 2
 * "Attack", stand 3989); a small whirlpool 5534 (2x2, "Disturb", stand 6737) becomes an Enormous Tentacle 5535 (2x2,
 * stand 3617), each a transformation of the same npc in place [R]. The wiki infobox sizes agree.
 */
export const NPC = { pool: 496, kraken: 494, tentaclePool: 5534, tentacle: 5535 } as const;
export const SIZE = { pool: 5, kraken: 4, tentacle: 2 } as const;

/**
 * Seqs [CACHE]: 6737 the whirlpool. The Kraken's are the sea troll queen's (framemap 666): 3989 stand, 7135 arise,
 * 3992 spellcast (its attack [R]), 3991 attack (unused), 3990 defend (on the player's hits [R]), 3993 death [R]. The
 * tentacle's (framemap 416): 3617 stand, 3860 spawn [R], 3618 attack [R], 3620 death [R]; it plays no block seq when
 * hit [R: 30 hits, none]. Player 385 throws the fishing explosive [R].
 */
export const POOL_SEQ = { stand: 6737 } as const;
export const KRAKEN_SEQ = { stand: 3989, arise: 7135, cast: 3992, defend: 3990, death: 3993 } as const;
export const TENTACLE_SEQ = { stand: 3617, spawn: 3860, attack: 3618, death: 3620 } as const;
export const THROW_SEQ = 385;

/**
 * Spotanims [R]: 156 the Kraken's projectile (Fire Wave's), 162 the tentacles' (Water Wave's); 85 the splash on the
 * player for a missed attack of either, sent on the attack tick with delay = the flight's end, height 124; the throw:
 * 50 on the player (height 96) and the vial 49 flying to the big whirlpool.
 */
export const SPOT = { kraken: 156, tentacle: 162, splash: 85, launch: 50, vial: 49 } as const;
export const SPLASH_HEIGHT = 124;

/**
 * Sounds [R]: 985 area (range 5) at each tentacle as it surfaces, 857 area (range 5) at the Kraken as it rises, 213 area
 * (range 10) at the Kraken on each attack (the tentacles send none), 214 (hit) or 227 (splash) area (range 3) at the
 * player with delay = the flight's end; synths 859 / 987 when the Kraken / a tentacle is hit, 858 / 982 on their death,
 * 2379 the explosive (delay 396).
 */
export const SOUND = {
  tentacleRise: 985, krakenRise: 857, krakenCast: 213, hit: 214, splash: 227,
  krakenHurt: 859, tentacleHurt: 987, krakenDeath: 858, tentacleDeath: 982, explosive: 2379,
} as const;
export const RANGE = { rise: 5, cast: 10, impact: 3 } as const;

const NO_BONUS = { melee: 0, ranged: 0, magic: 0 } as const;

/**
 * The Kraken [W Kraken 15429704 infobox, both versions]: 255 hitpoints, every other level 1, no attack bonuses (+50
 * magic damage on the Kraken version, which a fixed max hit makes moot), defence +0 melee, +130 magic, +300 ranged
 * (light, standard and heavy). The cache def 494 reads Defence 150 and Magic 390 [CACHE]; the sim keeps the wiki's.
 * Attack speed 4 [W infobox, R].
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
 * defence +0 melee, -15 magic, +270 ranged. Attack speed 4 [W, R]. The cache def 5535 reads Ranged 60, Magic 30
 * [CACHE]; the sim keeps the wiki's (whose Ranged matches the whirlpool def 5534).
 */
export const TENTACLE_COMBAT: NpcCombat = {
  hitpoints: 120, attack: 1, strength: 1, defence: 1, ranged: 150, magic: 1,
  attackBonus: 0, attackBonuses: NO_BONUS,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: -15, ranged: 270 },
  rangedDefence: { light: 270, standard: 270, heavy: 270 },
  attackSpeed: 4,
};

/** Combat levels [W, R level_change 112]: the Kraken 291, a tentacle 112, the whirlpools none. */
export const LEVEL = { kraken: 291, tentacle: 112 } as const;

/**
 * Max hits [W Kraken, Enormous_Tentacle, Kraken/Strategies "Attack styles"]: Kraken 28, tentacle 2. Both are typeless
 * "magical ranged": protection prayers do nothing, accuracy is the npc's ranged against the player's magic defence.
 */
export const MAX_HIT = { kraken: 28, tentacle: 2 } as const;

/** Attack speeds [W infoboxes, R: every 4 ticks]. */
export const ATTACK_SPEED = 4;

/**
 * Ticks from a form surfacing to its first attack [R]: tentacles 1 (spawn seq on 11225, attack 11226), the Kraken 3
 * (arise 11227, cast 11230). Recorded for an explosive start; a disturbed whirlpool is taken to be the same.
 */
export const FIRST_ATTACK = { tentacle: 1, kraken: 3 } as const;

/**
 * Flights [R, 42 projectiles]: launch cycle 41, end = 41 + 5 + 5 per tile of edge distance from the npc's footprint to
 * the player (Kraken at 3: 61, tentacles at 4: 66, at 7: 81), heights 163 -> 146, slope 15, progress 11, the same for
 * both. Damage comes "before the projectile reaches the player, rather than on impact" [W Kraken/Strategies]: an
 * accurate roll lands on the attack tick itself [R: 7 of 7 hit sounds 214 have their splat on the attack tick], a
 * miss shows its 0 on attack + floor(end / 30) [R: every 227 splash, ends 61..81 -> +2; longer flights UNVERIFIED].
 */
export const FLIGHT = { start: 41, base: 5, perTile: 5, startHeight: 163, endHeight: 146, slope: 15, progress: 11 } as const;
export const flightEnd = (d: number): number => FLIGHT.start + FLIGHT.base + FLIGHT.perTile * d;
export const missTicks = (end: number): number => Math.max(1, Math.floor(end / 30));

/**
 * The woken forms attack the player anywhere on the platform: within 20 tiles (edge distance) with line of sight.
 * UNVERIFIED range (the room is smaller than it; the wiki gives none).
 */
export const ATTACK_RANGE = 20;

/**
 * Ranged on the Kraken [W Kraken/Strategies, Mod Ash 2023-09-06]: a roll of 0 stays 0, else divided by 7, floor 1;
 * accuracy is not affected. Melee: "You can't attack it properly like that." and no damage [W Kraken, R].
 */
export const rangedOnKraken = (damage: number): number => (damage <= 0 ? 0 : Math.max(1, Math.floor(damage / 7)));
export const MSG = {
  noResponse: 'There was no response.',
  melee: "You can't attack it properly like that.",
  thrown: 'You throw the fishing explosive into the whirlpool...',
  nothing: 'Nothing interesting happens.',
  noReach: "I can't reach that!",
} as const;

/**
 * Fishing explosive 6664 [W Fishing_explosive: stackable]: used on the big whirlpool, the Kraken and all four
 * tentacles surface [W Kraken, 14 July 2021 update]. [R]: used from (2278, 10024), 10 tiles (edge distance) from the
 * whirlpool; the throw on the next tick (seq 385, spot 50, the message, the vial 49 from cycle 28 to 396, angle 50,
 * progress 32, heights 163 -> 0, synth 2379 delay 396), the tentacles 16 ticks after the throw, the Kraken 18.
 * UNVERIFIED: the longest reach (the sim refuses past 10 tiles; the game would walk closer first).
 */
export const EXPLOSIVE = 6664;
export const EXPLOSIVE_RANGE = 10;
export const VIAL = { start: 28, end: 396, startHeight: 163, endHeight: 0, slope: 50, progress: 32 } as const;
export const SURFACE = { tentacles: 16, kraken: 18 } as const;

/**
 * Death: removed this many ticks after the death seq [R: Kraken 3993 on 11300, gone 11304; tentacles 3620 on 11252 /
 * 11258, gone 11254 / 11260]. Killing the Kraken wins the run; live tentacles keep attacking meanwhile [W Kraken/
 * Strategies, Tips].
 */
export const DESPAWN = { kraken: 4, tentacle: 2 } as const;

/**
 * Spawns (SW tiles), facing south [R add lines, two instances]: the big whirlpool at (2278, 10034) - the wiki's map pin
 * is two tiles north - and the four small ones at (2275, 10038), (2284, 10038), (2275, 10034), (2284, 10034), all on
 * the pool's water [MAP: x 2273..2289, y 10032..10042 unwalkable, ringed by a walkway]. Player: the south end of the
 * bridge into the room (2280, 10022) [R: the recorder's first tile; MAP: two walkways, x 2277..2278 and 2282..2283,
 * run north over y 10023..10029, joined at y 10022 and by the row x 2276..2284 at y 10030].
 */
export const POOL_TILE = t(2278, 10034);
export const TENTACLE_OFFSETS: readonly (readonly [number, number])[] = [[-3, 4], [6, 4], [-3, 0], [6, 0]];
export const tentacleTile = (i: number): Tile => ({ x: POOL_TILE.x + TENTACLE_OFFSETS[i]![0], y: POOL_TILE.y + TENTACLE_OFFSETS[i]![1], plane: 0 });
export const PLAYER_START = t(2280, 10022);
/** The north end of the bridge, in reach of every whirlpool for a 7+ range weapon [W Kraken/Strategies]. */
export const BRIDGE_TOP = t(2280, 10030);

/** Fishing explosive: one in the inventory at the start; Whirlpools: none. */
export type StartMode = 'Fishing explosive' | 'Whirlpools';
export const START_MODES: readonly StartMode[] = ['Fishing explosive', 'Whirlpools'];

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

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 3993 SWAN_QUEEN_DEATH). */
export const STAGE_SEQ = { despawn: 3993 } as const;
