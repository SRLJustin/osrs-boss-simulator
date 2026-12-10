// Sarachnis numbers (docs/bosses/sarachnis.md). Sources: [CACHE] = cache dump (npc defs, seq lengths, region 7322
// collision); [W page oldid] = the wiki as fetched 2026-12-10 (Sarachnis 15398565, Sarachnis/Strategies 15394183,
// Spawn_of_Sarachnis 15200138); [R1] = replays/bosses/OSRS-Sarachnis.bin (2 kills), [R2] =
// replays/community/bosses/OSRS-Sarachnis-3932-rev236.bin (64 kills), ticks counted from each recording's start.
// UNVERIFIED = neither a recording nor the wiki gives the number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The burial crypt lair, map square (28 << 8 | 154) [CACHE]; plane 0. */
export const REGION = 7322;
export const PLANE = 0;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

export const NPC = { sarachnis: 8713, meleeSpawn: 8714, mageSpawn: 8715 } as const;
/** Footprints [CACHE]: Sarachnis 5x5 (scale 190), both spawns 2x2 (scale 80). */
export const SIZE = { sarachnis: 5, spawn: 2 } as const;

/**
 * Seqs [CACHE, R1/R2]: stand 8320 and walk 8319 are shared by all three npcs; 8147 = her melee and the melee spawn's
 * bite, 4410 = her ranged, her web and the magic spawn's cast, 8318 = every death (210 cycles = 7 ticks).
 */
export const SEQ = { stand: 8320, walk: 8319, melee: 8147, ranged: 4410, death: 8318 } as const;

/** Projectiles [R1/R2 map_projanim]: 1686 her barbs, 1687 her web, 1682 the magic spawn's bolt. */
export const SPOT = { barb: 1686, web: 1687, bolt: 1682 } as const;

/**
 * Server sounds [R2, synth_sound / sound_area on the tick of each event in 64 kills]: 541 with every melee of hers
 * (1071 of 1071), 537 with every melee spawn bite (1288 of 1288), 542 on her death (64 of 64); 538 (area, range 10)
 * on a spawn's death tile.
 */
export const SOUND = { melee: 541, spawnMelee: 537, death: 542, spawnDeath: 538 } as const;
export const SPAWN_DEATH_RANGE = 10;

/** Levels [CACHE] = wiki: att 200, def 150, str 240, hp 400, ranged 300, magic 150; bonuses [W Sarachnis]. */
export const SARACHNIS_COMBAT: NpcCombat = {
  hitpoints: 400, attack: 200, strength: 240, defence: 150, ranged: 300, magic: 150,
  // Aggressive stats: +30 attack, +15 ranged attack, +0 magic.
  attackBonus: 30, attackBonuses: { melee: 30, ranged: 15, magic: 0 },
  defenceBonus: { stab: 60, slash: 40, crush: 10, magic: 150, ranged: 300 },
  rangedDefence: { light: 300, standard: 300, heavy: 300 },
  attackSpeed: 4,
};
/** Levels [CACHE]: melee spawn att 150, def 50, str 120, hp 30; magic spawn att 10, def 50, str 10, hp 30, magic 100. */
export const MELEE_SPAWN_COMBAT: NpcCombat = {
  hitpoints: 30, attack: 150, strength: 120, defence: 50, ranged: 1, magic: 1,
  // [W Spawn_of_Sarachnis] level 107 version: +0 attack; defence +50 / +50 / +20, magic -10, ranged +50.
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  defenceBonus: { stab: 50, slash: 50, crush: 20, magic: -10, ranged: 50 },
  attackSpeed: 3,
};
export const MAGE_SPAWN_COMBAT: NpcCombat = {
  hitpoints: 30, attack: 10, strength: 10, defence: 50, ranged: 1, magic: 100,
  // [W Spawn_of_Sarachnis] level 68 version: +0 attack; defence +50 / +50 / +50, magic +150, ranged +0.
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  defenceBonus: { stab: 50, slash: 50, crush: 50, magic: 150, ranged: 0 },
  attackSpeed: 4,
};

/** Max hits [W]: Sarachnis 31 (melee and ranged), melee spawn 13 (crush), magic spawn 11. */
export const MAX_HIT = { melee: 31, ranged: 31, meleeSpawn: 13, mageSpawn: 11 } as const;
/** Her melee's defence type. UNVERIFIED: the wiki names no melee type. */
export const MELEE_TYPE = 'stab' as const;

/**
 * Attack clock [R2]: melee to melee 4 ticks (786 of 787 gaps); melee when the player is beside her (1071 of 1071 on a
 * side tile), ranged when not. She does not walk after the player (26 steps in 64 kills outside the web runs).
 */
export const ATTACK_SPEED = 4;
/** First attack 1 tick after she appears (55 of 65 appearances [R2]). */
export const FIRST_ATTACK = 1;
/** Spawns [R2]: the melee spawn bites every 3 ticks (1139 of 1226 gaps), the magic spawn casts every 4 (1254 of 1271). */
export const SPAWN_SPEED = { melee: 3, mage: 4 } as const;
/** The magic spawn's first cast is 1 tick after it appears (120 of 128 [R2]). */
export const MAGE_FIRST_CAST = 1;
/** Tiles a magic spawn casts from; it steps toward the player beyond this. UNVERIFIED (casts recorded up to 9). */
export const MAGE_RANGE = 10;

/**
 * Flight [R1/R2, every recorded projectile]: start cycle 39, end = 46 + 10 per tile for the barbs and the bolt, 46 + 5
 * per tile for the web; the tile count is the Chebyshev distance from the caster's south-west tile to the player. The
 * hit (and the web) lands floor((end + 14) / 30) ticks after the cast: barbs 2 + floor(d / 3) (every unmasked
 * ranged landing, d 2..14), bolt the same (d 1..8), web 2 up to 5 tiles, 3 from 6 (all but 3 of 312 boots messages).
 */
export const FLIGHT = { start: 39, base: 46, perTile: { barb: 10, bolt: 10, web: 5 }, slope: 16 } as const;
/** Progress and heights [R1/R2]: barbs 48, 32 -> 64; web 16, 32 -> 64; bolt 48, 120 -> 120. */
export const PROJ = {
  barb: { progress: 48, startHeight: 32, endHeight: 64 },
  web: { progress: 16, startHeight: 32, endHeight: 64 },
  bolt: { progress: 48, startHeight: 120, endHeight: 120 },
} as const;
export const flightEnd = (kind: keyof typeof FLIGHT.perTile, d: number): number => FLIGHT.base + FLIGHT.perTile[kind] * d;
export const landTicks = (end: number): number => Math.floor((end + 14) / 30);

/**
 * Sticky web [R2, 265 webs]: off her attack clock. It comes at least 20 ticks after her last one (web to web 20: 58,
 * 21: 55, 22: 31, 23: 20, 24: 15, 25: 9, 26: 4, 27: 5, 28: 1, 29: 4), i.e. about one chance in four each tick once 20
 * ticks have passed - the per-tick chance is fitted, UNVERIFIED as a rule. The wiki's "every four attacks" does not
 * match (4 to 5 standard attacks between webs in 205 of 265). She says "Hsss!" as she casts it [R1/R2].
 */
export const WEB_MIN_GAP = 20;
export const WEB_CHANCE = { num: 1, den: 4 } as const;
export const WEB_SAY = 'Hsss!';
/** The web binds for 6 ticks [W Sarachnis/Strategies]; Aranea boots negate it, with this message [R1/R2]. */
export const WEB_BIND_TICKS = 6;
export const ARANEA_BOOTS = 29806;
export const ARANEA_MESSAGE = 'Your Aranea boots let you avoid the spider-based attack.';

/**
 * After the web she runs (2 tiles a tick, starting the next tick) to one of the three corners other than the one
 * nearest her, picked evenly (from each corner 11-22 of 44-55 to each other one; from the middle (1840, 9900) never to
 * the nearest, north-east corner, 0 of 50 [R2]), and attacks the tick after she arrives (5 run ticks then
 * the attack on web + 6 in 191 of 199; 3 from the middle, attack on web + 4). SW tiles [R2]: 262 of 268 webs ended on
 * one of these. The path shape between them is UNVERIFIED (diagonal first here).
 */
export const CORNERS: readonly Tile[] = [t(1835, 9895), t(1844, 9895), t(1835, 9904), t(1844, 9904)];
export const RUN_TILES = 2;
/** Her spawn: SW tile (1840, 9900), the middle of the room [R2, 52 of 65 appearances, the rest a step off]. */
export const SARACHNIS_TILE = t(1840, 9900);

/**
 * Healing strike [W Sarachnis/Strategies]: 5 hp per successful melee, 10 per successful ranged. Recorded heal splats are
 * 10 and 5 [R2], with this message on the landing tick. The sim heals on a hit that deals damage: it cannot see a
 * rolled zero (UNVERIFIED for zeros, docs "Needs from the engine").
 */
export const HEAL = { melee: 5, ranged: 10 } as const;
export const LEECH_MESSAGE = 'Sarachnis leeches some health as she damages you.';

/**
 * Spawns [W Sarachnis]: one melee and one magic spawn (solo) when she reaches 66% and 33% hp, i.e. at or below 264
 * and 132 of 400 (rounding UNVERIFIED; recorded health bars at the spawn tick read 49-62 and 23-31 of 80 [R2]). Spawn
 * SW tiles [R2, 255 spawns]: melee x 1833..1841, magic x 1841..1849, both y 9896..9906, evenly spread and not tied to
 * the player or her.
 */
export const SPAWN_AT = [264, 132] as const;
export const SPAWN_AREA = {
  melee: { x0: 1833, x1: 1841, y0: 9896, y1: 9906 },
  mage: { x0: 1841, x1: 1849, y0: 9896, y1: 9906 },
} as const;

/** Death [R2, 64 kills]: seq 8318 then removed 7 ticks later, her and each spawn alike; her spawns die with her. */
export const DESPAWN_AFTER_DEATH = 7;

/** The room's floor [CACHE region 7322 collision]: x 1833..1850, y 9894..9910; the lair's web is at (1841, 9912). */
export const ROOM = { x0: 1833, x1: 1850, y0: 9894, y1: 9910 } as const;

export type StartMode = 'Entrance' | 'Beside her';
export const START_MODES: readonly StartMode[] = ['Entrance', 'Beside her'];
/** Entrance: the first tile inside the web [R1 t24, R2 t23]. Beside her: south of her middle. */
export const PLAYER_START: { readonly [M in StartMode]: Tile } = {
  Entrance: t(1842, 9911),
  'Beside her': t(1842, 9899),
};

export function sarachnisSpawn(tile: Tile = SARACHNIS_TILE): NpcSpawn {
  return {
    npcId: NPC.sarachnis, name: 'Sarachnis', combatLevel: 318, tile, size: SIZE.sarachnis, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: 0, combat: SARACHNIS_COMBAT, boss: true,
  };
}

/** Spawns appear on or under her in the recordings, so they neither block nor are blocked by npcs (UNVERIFIED). */
export function spawnOf(kind: 'melee' | 'mage', tile: Tile): NpcSpawn {
  const melee = kind === 'melee';
  return {
    npcId: melee ? NPC.meleeSpawn : NPC.mageSpawn, name: 'Spawn of Sarachnis', combatLevel: melee ? 107 : 68, tile, size: SIZE.spawn,
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 0, combat: melee ? MELEE_SPAWN_COMBAT : MAGE_SPAWN_COMBAT, blocksNpcs: false,
  };
}
