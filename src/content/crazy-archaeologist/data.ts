// Crazy archaeologist numbers (docs/bosses/crazy-archaeologist.md). Sources: [R] = the one recording that shows him,
// replays/community/slayer/OSRS-SpiritualMage-1463-rev224 (official world, rev 224): another player kills him at
// t1763, he respawns and throws twice at t1783 / t1786; [CACHE] = the default cache via a SIM_NET dump; [W] = the wiki
// as fetched 2026-12-11 (Crazy_archaeologist oldid 15374897, Crazy_archaeologist/Strategies oldid 15407956,
// Transcript:Crazy_archaeologist oldid 15284214); [MAP] = collision built from regions 11833 / 11834. [DA] = the
// Deranged archaeologist's recordings (docs/bosses/deranged-archaeologist.md): the same book seq, the same book
// spotanims and, per [W] ("His special attack mechanic is similar to that of the Deranged archaeologist"), the same
// special; used where [R] shows nothing. UNVERIFIED = neither.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map squares [CACHE]: the Ruins (west) south of the Forgotten Cemetery, level 22-25 Wilderness [W]. */
export const REGION = 11833;
export const REGION_NORTH = 11834;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Box round the ruins the fight keeps to; a book lands only inside it on a tile with no full block [MAP]. UNVERIFIED. */
export const ROOM = { x0: 2950, x1: 3005, y0: 3680, y1: 3725 } as const;
export const inRoom = (q: { x: number; y: number }): boolean => q.x >= ROOM.x0 && q.x <= ROOM.x1 && q.y >= ROOM.y0 && q.y <= ROOM.y1;

export const NPC = { boss: 6618 } as const;
/** Size 1, def scale 140, combat level 204 [CACHE] = [W]. */
export const SIZE = 1;

/**
 * Seqs: stand 3846 and walk 819 [CACHE def]; book_chuck 3353 on every throw and the special (the def's skeleton; [DA]
 * throws with it); human_death 836 [R t1766]. Melee 423 and defend 425 are [DA]'s recorded seqs on the same skeleton.
 */
export const SEQ = { stand: 3846, walk: 819, ranged: 3353, melee: 423, defend: 425, death: 836 } as const;

/**
 * Spotanims: 1259 the thrown book [R t1783], 1260 the special's book (named crazy_archaeologist_book_special in the
 * cache), 157 the explosion on each landing tile, height 75, delay 2 [R t1766], 305 the book's impact on the player [DA].
 */
export const SPOT = { book: 1259, specialBook: 1260, explosion: 157, bookImpact: 305 } as const;
export const EXPLOSION = { height: 75, delay: 2 } as const;

/**
 * Area sounds [R t1783, t1786, t1766]: 2708 at him on each throw (range 8), 360 the impact (range 1 at the player at the
 * book's end cycle; range 5, delay 2 at each explosion). Range 10 on a special and at the bursting centre: [DA].
 */
export const SOUND = { throw: 2708, impact: 360 } as const;
export const SOUND_RANGE = { throw: 8, special: 10, impact: 1, explosion: 5 } as const;

/** Levels [CACHE] = [W] infobox: 225 hp, 160 attack, 90 strength, 240 defence, 180 ranged, 1 magic. */
export const COMBAT: NpcCombat = {
  hitpoints: 225, attack: 160, strength: 90, defence: 240, ranged: 180, magic: 1,
  // [W] Aggressive stats: +250 attack, +0 magic, +75 ranged.
  attackBonus: 250, attackBonuses: { melee: 250, ranged: 75, magic: 0 },
  // [W] Melee defence +5 / +5 / +30, magic +250, ranged +250 against light, standard and heavy.
  defenceBonus: { stab: 5, slash: 5, crush: 30, magic: 250, ranged: 250 },
  rangedDefence: { light: 250, standard: 250, heavy: 250 },
  attackSpeed: 3,
};

/** [W] attack speed 3 ticks, every attack; [R] throws at t1783 and t1786. */
export const ATTACK_SPEED = 3;
/** He is aggressive [W] and threw on the tick he respawned [R t1783, 15 ticks after t1768]: first attack on tick 1. */
export const FIRST_ATTACK = 1;
/** [W] max hit 14 standard (ranged and crush), 24 special. */
export const MAX_HIT = { melee: 14, ranged: 14 } as const;
/**
 * Next to him (diagonals too) every attack that is not the special is melee, as [DA] (5 of 5, 3 diagonal); [W] "only
 * using Melee if the player is next to him".
 */
export const MELEE_CHANCE = 1;
/** Tiles he throws from with line of sight; past it he walks to you. UNVERIFIED ([R] threw from 5). */
export const RANGE = 10;

/**
 * Thrown book flight: launch cycle 41, end 46 + 5 per tile, slope 15, progress 11 [R t1783 / t1786: 41 -> 71 at 5
 * tiles, the same as [DA]]; heights 163 -> 146 [DA] ([R] writes them in quarter units, 40 -> 36). The hit lands
 * 1 + floor((3 + d) / 6) ticks after the throw and Protect from Missiles counts at the throw [DA, the same book].
 */
export const BOOK = { start: 41, base: 46, perTile: 5, startHeight: 163, endHeight: 146, slope: 15, progress: 11 } as const;
export const bookEnd = (d: number): number => BOOK.base + BOOK.perTile * d;
export const bookTicks = (d: number): number => 1 + Math.floor((3 + d) / 6);

/**
 * "Rain of knowledge!" [W]: three books thrown towards the player that explode in a 3x3 area; one of them then splits
 * into two more that explode nearby after a delay. Flight and timing as [DA] (the same book 1260): launched at 41 / 43
 * / 45, landing at 120 / 122 / 124 whatever the distance (slope 40, progress 11, heights 163 -> 10), the first on the
 * player's tile at the throw; they explode 4 ticks after the shout, the centre book bursts into two more (0 -> 120 /
 * 122, heights 10 -> 10) that explode 4 ticks after that. [R t1766]: two burst explosions 2 tiles apart, 3 ticks after
 * his death - a burst in the air still lands when he dies.
 */
export const SPECIAL = {
  shout: 'Rain of knowledge!', lands: 4, burstLands: 4,
  first: [{ start: 41, end: 120 }, { start: 43, end: 122 }, { start: 45, end: 124 }],
  burst: [{ start: 0, end: 120 }, { start: 0, end: 122 }],
  heights: { throw: [163, 10], burst: [10, 10] }, slope: 40, progress: 11,
} as const;

/**
 * Where the other books land, as offsets from the centre: a square of 2, 3 or 4 tiles each way, weights 306 / 93 / 75,
 * never on the centre, two of one wave never on one tile [DA, 474 books]. [R t1766]'s burst pair (2 apart) fits it.
 */
export const SPREAD = { radii: [2, 3, 4], weights: [306, 93, 75] } as const;

/** [W] special max hit 24; on any tile of a book's 3x3 [W Strategies], through prayer. Per tile: UNVERIFIED. */
export const EXPLOSION_HIT = 24;

/** Special cadence as [DA]: 1 in 3 per attack, never within 25 ticks of the last ([W] "periodically"). UNVERIFIED. */
export const SPECIAL_COOLDOWN = 25;
export const SPECIAL_CHANCE = 1 / 3;

/** One line on every standard attack, picked at random [W Transcript]; "Ow!" as he dies [R t1764]. */
export const SHOUTS = [
  'You belong in a museum!',
  "I'm Bellock - respect me!",
  'Get off my site!',
  'These ruins are mine!',
  'Taste my knowledge!',
  "No-one messes with Bellock's dig!",
] as const;
export const DEATH_SHOUT = 'Ow!';

/**
 * Death [R]: the killing splat at t1763, "Ow!" at t1764, seq 836 at t1766, gone at t1768; back 15 ticks later [R
 * t1783] = [W] respawn 15 (the sim ends the fight). The sim's death tick is the shout's tick, as [DA] (splat, shout
 * one tick on): seq 836 two ticks after it, gone four after it.
 */
export const DEATH = { seq: 2, despawn: 4 } as const;
export const DESPAWN = DEATH.despawn;

/**
 * Spawn (2977, 3702): he threw from it on the tick he respawned [R t1783]. He wanders the ruins between kills [R t763
 * .. t792, W Strategies]; the sim starts him on the spawn. The player comes in from the open ground east of the ruins,
 * toward the Bandit Camp [W Location], 9 tiles off in a straight line of sight. UNVERIFIED (player tile).
 */
export const BOSS_START = t(2977, 3702);
export const PLAYER_START = t(2986, 3702);

export function bossSpawn(): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'Crazy archaeologist', combatLevel: 204, tile: BOSS_START, size: SIZE,
    // Facing east, toward the player: UNVERIFIED (he comes back facing whichever way he walked).
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 1536, combat: COMBAT, boss: true,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 803 HUMAN_SMOKEPUFF_TELE_APPEAR, 804 HUMAN_SMOKEPUFF_TELE_DISAPPEAR). */
export const STAGE_SEQ = { spawn: 803, despawn: 804 } as const;
