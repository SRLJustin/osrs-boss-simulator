// Deranged archaeologist numbers (docs/bosses/deranged-archaeologist.md). Sources: [R t<tick>] =
// replays/bosses/OSRS-DerangedArcheo (transcript ticks, 6 kills, rev 239); [CACHE] = the default cache via a SIM_NET
// dump; [W] = the wiki as fetched 2026-12-10 (Deranged_archaeologist oldid 15392075, Deranged_archaeologist/Strategies
// oldid 15394474); [MAP] = collision built from regions 14649 / 14650; [L] = the rev 227 recordings
// replays/community/bosses/OSRS-DerangedArchaeologist-80-rev227-LeaguesV, .../OSRS-DagannothKings-89-rev227-LeaguesV,
// .../toa/OSRS-ToA-1751-rev227-LeaguesV and replays/community/minigames/OSRS-FightCaves-83-rev227-LeaguesV (120 specials,
// 942 throws, 50 deaths; L<id> t<tick> names one by its number). UNVERIFIED = no recording or wiki number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map squares [CACHE]: the lair is in 14649, the decaying trunk you climb in by is in 14650 [R t6]. */
export const REGION = 14649;
export const REGION_NORTH = 14650;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Box round the lair's floor [MAP]; a book lands only inside it, on a tile with no full block (55 of 55 impacts [R]). */
export const ROOM = { x0: 3672, x1: 3696, y0: 3697, y1: 3712 } as const;
export const inRoom = (q: { x: number; y: number }): boolean => q.x >= ROOM.x0 && q.x <= ROOM.x1 && q.y >= ROOM.y0 && q.y <= ROOM.y1;

export const NPC = { boss: 7806 } as const;
/** Size 1, def scale 140 [CACHE]. */
export const SIZE = 1;

/**
 * Seqs: stand 3846 and walk 819 [CACHE def]; book_chuck 3353 on every ranged attack and the special [R t18, t293];
 * human_unarmed_def 425 when hit [R t15]; human_death 836 [R t51]; 423 on every melee attack [L 5 of 5].
 */
export const SEQ = { stand: 3846, walk: 819, ranged: 3353, melee: 423, defend: 425, death: 836 } as const;

/**
 * Spotanims: 1259 the thrown book, 1260 the special's book, 157 the special's explosion (a map anim on each landing
 * tile, height 75, delay 2) [R t19], 305 the normal book's impact on the player, delayed to the book's end cycle [R t18].
 */
export const SPOT = { book: 1259, specialBook: 1260, explosion: 157, bookImpact: 305 } as const;
export const EXPLOSION = { height: 75, delay: 2 } as const;

/**
 * Area sounds [R]: 2708 at him on each throw (range 8; range 10 on a special, and at the centre tile when it bursts),
 * 360 the impact (range 1 at the player at the book's end cycle; range 5, delay 2 at each explosion).
 */
export const SOUND = { throw: 2708, impact: 360 } as const;
export const SOUND_RANGE = { throw: 8, special: 10, impact: 1, explosion: 5 } as const;

/** Levels [CACHE] = [W] infobox: 200 hp, 280 attack, 160 strength, 280 defence, 320 ranged, 1 magic. */
export const COMBAT: NpcCombat = {
  hitpoints: 200, attack: 280, strength: 160, defence: 280, ranged: 320, magic: 1,
  // [W] Aggressive stats: +280 attack, +0 magic, +90 ranged.
  attackBonus: 280, attackBonuses: { melee: 280, ranged: 90, magic: 0 },
  // [W] Melee defence +20 / +20 / +50, magic +300, ranged +300 against light, standard and heavy.
  defenceBonus: { stab: 20, slash: 20, crush: 50, magic: 300, ranged: 300 },
  rangedDefence: { light: 300, standard: 300, heavy: 300 },
  attackSpeed: 3,
};

/** [R] a throw every 3 ticks in all 6 kills; [W] attack speed 3. */
export const ATTACK_SPEED = 3;
/** [R t102 -> 103, 190 -> 191, 292 -> 293, 381 -> 382, 476 -> 477]: he attacks the tick after he appears. */
export const FIRST_ATTACK = 1;
/** [W] max hits 25 melee and 25 ranged. */
export const MAX_HIT = { melee: 25, ranged: 25 } as const;
/**
 * Next to him (diagonals too) every attack that is not the special is melee: 5 of 5, 3 of them diagonal, and none of
 * 942 throws came with the player next to him [L]; [W Strategies] "only using Melee if the player is next to him".
 */
export const MELEE_CHANCE = 1;
/** Tiles he throws from, edge to edge with line of sight; past it he walks to you. UNVERIFIED (recorded 1..6). */
export const RANGE = 10;

/**
 * Thrown book flight [R]: launch cycle 41, end 46 + 5 per tile (56 at 2, 61 at 3, 66 at 4, 76 at 6 tiles), heights 163
 * -> 146, slope 15, progress 11. The hit lands 1 + floor((3 + d) / 6) ticks after the throw (t296 -> 297 at 2 tiles,
 * t18 -> 20 at 4, t12 -> 14 at 6). Protect from Missiles counts at the throw: switched on in flight it still hit
 * [R t296 -> 297 for 8, L89 t25 -> 27 for 4]. A missed roll sends no impact: the impact sound 360 came with 850 of 942
 * throws [L] (305 with it when the player's own cast left the spot free), prayed throws included.
 */
export const BOOK = { start: 41, base: 46, perTile: 5, startHeight: 163, endHeight: 146, slope: 15, progress: 11 } as const;
export const bookEnd = (d: number): number => BOOK.base + BOOK.perTile * d;
export const bookTicks = (d: number): number => 1 + Math.floor((3 + d) / 6);

/**
 * "Learn to Read!" [R 11 of 11 casts]: three books at once, launched at cycles 41 / 43 / 45 and landing at 120 / 122 /
 * 124 whatever the distance (slope 40, progress 11, heights 163 -> 10); the first always on the player's tile at the
 * throw. They explode 4 ticks after the shout; the centre book then bursts into two more (cycles 0 -> 120 / 122,
 * heights 10 -> 10) that explode 4 ticks after that.
 */
export const SPECIAL = {
  shout: 'Learn to Read!', lands: 4, burstLands: 4,
  first: [{ start: 41, end: 120 }, { start: 43, end: 122 }, { start: 45, end: 124 }],
  burst: [{ start: 0, end: 120 }, { start: 0, end: 122 }],
  heights: { throw: [163, 10], burst: [10, 10] }, slope: 40, progress: 11,
} as const;

/**
 * Where the other books land, as offsets from the centre [L, 474 books]: 1 tile out 143, 2 out 232, 3 out 69, 4 out 30,
 * never further; [W Strategies] "typically a 5x5 area, rarely 9x9". Fitted as a square of 2, 3 or 4 tiles each way
 * picked with weights 306 / 93 / 75 (UNVERIFIED rule, the rings fit). Two books of one wave never share a tile (0 of 240
 * waves [L]); a burst book may land on a first-wave tile (15 of 240 [L]), never on the centre (0 of 240 [L]).
 */
export const SPREAD = { radii: [2, 3, 4], weights: [306, 93, 75] } as const;

/**
 * [W Strategies, Mod Ash] up to 56 on the landing tile, up to 18 next to it (diagonals too), through Protect from
 * Missiles. [L 47 of 47 impacts]: one splat per book in reach, on the explosion tick, counted from the tile the player
 * ended the previous tick on (the tile after that tick's step breaks 12 of 47); top splats 56 direct [L1751 t2917],
 * 18 next to it.
 */
export const EXPLOSION_HIT = { direct: 56, splash: 18 } as const;

/**
 * Special cadence: never within 9 attacks of the last [L: 68 gaps, 28 of them 9, none shorter], the 25-tick cooldown of
 * [W]; past it, and on his first attack, 1/3 per attack [W "a 1/3 chance on each attack"; L 68 specials in 184 such
 * attacks, 12 of 38 first attacks].
 */
export const SPECIAL_COOLDOWN = 25;
export const SPECIAL_CHANCE = 1 / 3;

/** Shouts on every throw, picked at random (counts over 73 throws: 17, 13, 13, 11, 11, 8) [R]; "Oh!" as he dies [R t51]. */
export const SHOUTS = [
  'They came from the ground! They came from the ground!!!',
  'Time is running out! She will rise again!!!',
  "They're cheering! Why are they cheering?",
  "The plants! They're alive!",
  'Round and round and round and round!',
  "The doors won't stay closed forever!",
] as const;
export const DEATH_SHOUT = 'Oh!';

/** Death seq at D, gone at D + 2 [R t51 -> 53, 139 -> 141, ...]; respawn 49 ticks after (the sim ends the fight). */
export const DESPAWN = 2;

/** He reappears here after every death [R 5 of 5]; the player climbs in over the trunk to the north [R t6]. */
export const BOSS_START = t(3683, 3706);
export const PLAYER_START = t(3683, 3710);

export function bossSpawn(): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'Deranged archaeologist', combatLevel: 276, tile: BOSS_START, size: SIZE,
    // [R t1]: "spawnangle=north".
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 1024, combat: COMBAT, boss: true,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 803 HUMAN_SMOKEPUFF_TELE_APPEAR, 804 HUMAN_SMOKEPUFF_TELE_DISAPPEAR). */
export const STAGE_SEQ = { spawn: 803, despawn: 804 } as const;
