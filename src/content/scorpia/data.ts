// Scorpia numbers (docs/bosses/scorpia.md). Sources: [CACHE] = DEFAULT_CACHE_ID dumps (npc defs, seq lengths, map
// collision of region 12961), [W page oldid] = the wiki as fetched 2026-12-11 (Scorpia 15422273, Scorpia/Strategies
// 15420176, Scorpia's_guardian 15265728, Scorpia's_offspring_(monster) 15301421), [W pins] = the wiki map spawn pins of
// those pages. UNVERIFIED = no recording covers her (no transcript has her npcs) and the wiki gives no number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Scorpia's cave under the Scorpion Pit, map square (50 << 8 | 161) [CACHE]; plane 0. */
export const REGION = 12961;
export const PLANE = 0;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** The cave floor [CACHE collision]: x 3219..3247, y 10331..10352 (the edge rows have pillars); the tests' box is the open middle. */
export const ROOM = { x0: 3219, x1: 3247, y0: 10332, y1: 10351 } as const;

export const NPC = { scorpia: 6615, offspring: 6616, guardian: 6617 } as const;

/**
 * Seqs [CACHE]: Scorpia's def stand 6252 / walk 6262; 6254 tail attack, 6255 defend, 6256 death (124 cycles), all on
 * framemap 1426. The offspring and guardians share stand 6258 / walk 6257; 6261 attack, 6259 defend, 6260 death (124
 * cycles). UNVERIFIED: which seq the game plays for each action (named by the cache's own seq names, no recording).
 */
export const SEQ = {
  stand: 6252, walk: 6262, attack: 6254, defend: 6255, death: 6256,
  smallStand: 6258, smallWalk: 6257, smallAttack: 6261, smallDefend: 6259, smallDeath: 6260,
} as const;

/**
 * Guardian heal projectile: spotanim 118 [CACHE: model 3084, seq 661]. UNVERIFIED: the wiki calls it "a curse
 * projectile animation" and gives no id; the launch and travel below are assumed, not measured.
 */
export const SPOT = { heal: 118 } as const;

export const SIZE = { scorpia: 5, small: 1 } as const;

/** Levels [CACHE stats att 250, def 180, str 150, hp 200, rng 1, mag 1] = [W Scorpia]; bonuses [W Scorpia]. */
export const SCORPIA_COMBAT: NpcCombat = {
  hitpoints: 200, attack: 250, strength: 150, defence: 180, ranged: 1, magic: 1,
  // Aggressive stats: +60 melee attack, +0 strength, magic and ranged.
  attackBonus: 60, attackBonuses: { melee: 60, ranged: 0, magic: 0 },
  // Melee defence +246 stab, +284 slash, +284 crush; magic +44; ranged +284 for all three classes.
  defenceBonus: { stab: 246, slash: 284, crush: 284, magic: 44, ranged: 284 },
  rangedDefence: { light: 284, standard: 284, heavy: 284 },
  attackSpeed: 4,
};

/** [CACHE stats 1, 60, 1, 70, 30, 30] = [W Scorpia's guardian]: no bonuses; it does not attack. */
export const GUARDIAN_COMBAT: NpcCombat = {
  hitpoints: 70, attack: 1, strength: 1, defence: 60, ranged: 30, magic: 30,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackSpeed: 4,
};

/** [CACHE stats 1, 1, 1, 2, 30, 1] = [W Scorpia's offspring (monster)]: +900 ranged attack, magic defence -40. */
export const OFFSPRING_COMBAT: NpcCombat = {
  hitpoints: 2, attack: 1, strength: 1, defence: 1, ranged: 30, magic: 1,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 900, magic: 0 },
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: -40, ranged: 0 }, attackSpeed: 4,
};

/** Max hits [W]: Scorpia 16 stab, offspring 2 ranged. */
export const MAX_HIT = { scorpia: 16, offspring: 2 } as const;
/** Attack speeds [W]: both 4 ticks. */
export const ATTACK_SPEED = { scorpia: 4, offspring: 4 } as const;

/** [W Scorpia "Fight overview"]: each of her attacks drains 2 Prayer points while Protect from Melee is on, hit or miss. */
export const PRAYER_DRAIN = 2;

/**
 * Poison starting damage [W Scorpia infobox "Poisonous Yes (20)", offspring "Yes (6)"], run by the engine's poison
 * (severity 5 x damage, a hit every 30 ticks [W Poison]). The 1 in 4 chance per attack is UNVERIFIED (the wiki gives
 * none); Scorpia's roll is made hit or miss (W Poison: monsters poison whether or not they deal damage), the
 * offspring's only on a damaging hit (UNVERIFIED).
 */
export const POISON = { scorpia: 20, offspring: 6, interval: 30, oneIn: 4 } as const;

/**
 * Guardians [W Scorpia's guardian, Scorpia/Strategies]: two come on the player's next attack once she is at 99 hp or
 * lower (splashes count), once per kill; each heals her 8 every 1.8 s (3 ticks) from up to 3 tiles away, never from
 * under her, and despawns after 15 s (25 ticks) without a heal. Killed ones do not come back.
 */
export const GUARDIAN = { count: 2, threshold: 99, heal: 8, interval: 3, range: 3, despawn: 25 } as const;
/** Spawn tiles: up to 2 tiles off her SW tile each way. UNVERIFIED (no recording, the wiki gives none). */
export const GUARDIAN_SPAWN_OFFSET = 2;
/** Overhead text when they come. UNVERIFIED. */
export const GUARDIAN_SHOUT = 'Scssss!';

/**
 * Heal projectile flight, cycles from the heal tick. UNVERIFIED: launch 57, end 75 + 5 per tile, heights 43 -> 25,
 * slope 15, the heal on the tick its end cycle falls in (3 ticks at 1-3 tiles).
 */
export const HEAL_FLIGHT = { start: 57, base: 75, perTile: 5, heights: [43, 25], slope: 15, progress: 64 } as const;
export const healEnd = (d: number): number => HEAL_FLIGHT.base + HEAL_FLIGHT.perTile * d;
export const healTicks = (d: number): number => Math.max(1, Math.ceil(healEnd(d) / 30));

/**
 * Offspring: aggressive, hunting within 5 tiles and attacking from up to 7 with line of sight, the hit landing a tick
 * after the attack, no projectile. All four UNVERIFIED (the wiki says only "ranged"). Respawn 5 ticks [W].
 */
export const OFFSPRING = { aggro: 5, range: 7, hitDelay: 1, respawn: 5 } as const;

/** Death seqs are 124 cycles: removed 5 ticks after death [CACHE, 30 cycles a tick]. UNVERIFIED against a recording. */
export const DEATH_TICKS = 5;

/** Player start: the south entrance's landing tile, on the cave's south floor row [CACHE collision]. UNVERIFIED. */
export const PLAYER_START = t(3233, 10332);
/** Scorpia's SW tile: the wiki spawn pin (3231, 10339) [W pins]; UNVERIFIED whether the pin is her SW tile or centre. */
export const SCORPIA_START = t(3231, 10339);
/** The 27 offspring spawn pins [W pins]. */
export const OFFSPRING_TILES: readonly Tile[] = [
  [3221, 10336], [3221, 10340], [3221, 10344], [3221, 10349], [3223, 10333], [3223, 10347], [3224, 10336], [3225, 10350],
  [3229, 10333], [3229, 10350], [3231, 10344], [3233, 10333], [3233, 10350], [3234, 10339], [3237, 10333], [3237, 10350],
  [3238, 10344], [3241, 10333], [3241, 10350], [3242, 10336], [3242, 10347], [3244, 10350], [3245, 10333], [3245, 10337],
  [3245, 10340], [3245, 10344], [3245, 10347],
].map(([x, y]) => t(x!, y!));

export function scorpiaSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.scorpia, name: 'Scorpia', combatLevel: 225, tile, size: SIZE.scorpia, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: 0, combat: SCORPIA_COMBAT, boss: true,
    // [W Scorpia/Strategies]: the usual kill freezes her with ice spells.
    freezable: true,
  };
}

export function guardianSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.guardian, name: "Scorpia's guardian", combatLevel: 47, tile, size: SIZE.small, standSeq: SEQ.smallStand,
    walkSeq: SEQ.smallWalk, orientation: 0, combat: GUARDIAN_COMBAT,
    // [W Scorpia/Strategies]: "They will not heal her if they are underneath her" - they can stand under her.
    blocksNpcs: false,
  };
}

export function offspringSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.offspring, name: "Scorpia's offspring", combatLevel: 15, tile, size: SIZE.small, standSeq: SEQ.smallStand,
    walkSeq: SEQ.smallWalk, orientation: 0, combat: OFFSPRING_COMBAT,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 6256 SCORPION_UPDATE_DEATH). */
export const STAGE_SEQ = { despawn: 6256 } as const;
