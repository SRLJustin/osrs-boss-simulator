// Crazy archaeologist numbers (docs/bosses/crazy-archaeologist.md). Sources: [CACHE] = the default cache via a SIM_NET
// dump; [W] = the wiki as fetched 2026-12-11 (Crazy_archaeologist oldid 15374897, Crazy_archaeologist/Strategies oldid
// 15407956, Transcript:Crazy_archaeologist oldid 15284214); [MAP] = collision built from regions 11833 / 11834.
// No recording of this boss exists: every timing is UNVERIFIED. [DA] = the Deranged archaeologist's recording
// (replays/bosses/OSRS-DerangedArcheo), the same book seq and spotanims, used where this boss has no number at all.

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
 * Seqs: stand 3846 and walk 819 [CACHE def]; book_chuck 3353 on every ranged attack and the special (the def's
 * skeleton; [DA] throws with it). Melee 422 (human unarmed punch, a crush attack [W]), defend 425 and death 836 are the
 * human seqs of his skeleton: UNVERIFIED.
 */
export const SEQ = { stand: 3846, walk: 819, ranged: 3353, melee: 422, defend: 425, death: 836 } as const;

/**
 * Spotanims [CACHE]: 1259 the thrown book, 1260 the special's book (the same model recoloured), 157 the explosion on
 * each landing tile, 305 the book's impact on the player [DA]. Explosion height 124, delay 0: UNVERIFIED.
 */
export const SPOT = { book: 1259, specialBook: 1260, explosion: 157, bookImpact: 305 } as const;
export const EXPLOSION = { height: 124, delay: 0 } as const;

/** Area sounds, borrowed from [DA] (2708 a throw, 360 an impact): UNVERIFIED for this boss. */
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

/** [W] attack speed 3 ticks, every attack. */
export const ATTACK_SPEED = 3;
/** He is aggressive [W]; first attack the tick after the fight starts. UNVERIFIED. */
export const FIRST_ATTACK = 1;
/** [W] max hit 14 standard (ranged and crush), 24 special. */
export const MAX_HIT = { melee: 14, ranged: 14 } as const;
/** Tiles he throws from with line of sight; past it he walks to you. UNVERIFIED. */
export const RANGE = 10;

/**
 * Thrown book flight, UNVERIFIED: launch cycle 40, end 65 + 5 per tile, heights 168 -> 120, slope 7, progress 32. The
 * hit lands ceil(end / 30) ticks after the throw. [DA] flies the same book 41 -> 46 + 5 per tile.
 */
export const BOOK = { start: 40, base: 65, perTile: 5, startHeight: 168, endHeight: 120, slope: 7, progress: 32 } as const;
export const bookEnd = (d: number): number => BOOK.base + BOOK.perTile * d;
export const bookTicks = (d: number): number => Math.max(1, Math.ceil(bookEnd(d) / 30));

/**
 * "Rain of knowledge!" [W]: three books thrown at the player that explode in a 3x3 area; one of them then splits into
 * two more books that explode nearby after a delay. Flight UNVERIFIED: launch 41, land 120 whatever the distance
 * (= [DA]'s first book), heights 168 -> 0, slope 28, progress 32; they explode 4 ticks after the shout. The split
 * (the centre book, two more books 0 -> 120 / 122 exploding 4 ticks later) follows [DA]: UNVERIFIED.
 */
export const SPECIAL = {
  shout: 'Rain of knowledge!', lands: 4, burstLands: 4,
  first: { start: 41, end: 120 },
  burst: [{ start: 0, end: 120 }, { start: 0, end: 122 }],
  heights: { throw: [168, 0], burst: [10, 10] }, slope: 28, progress: 32,
} as const;

/**
 * Where the first wave lands, UNVERIFIED: the player's tile and two of its neighbours, an L picked from these four
 * turns. The split's two books land within 2 tiles of the centre, never on it (as [DA]).
 */
export const L_SHAPES: readonly (readonly [number, number])[][] = [
  [[1, 0], [0, 1]],
  [[0, -1], [1, 0]],
  [[-1, 0], [0, -1]],
  [[-1, 0], [0, 1]],
];
export const BURST_SPREAD = 2;

/** [W] special max hit 24, on any tile of a book's 3x3; ignores prayer. Per book: UNVERIFIED. */
export const EXPLOSION_HIT = 24;
/** Chance of the special on an attack he does not melee: UNVERIFIED (1 in 3, no cooldown; [W] "periodically"). */
export const SPECIAL_CHANCE = 1 / 3;

/** One line on every standard attack, picked at random [W Transcript]; "Ow!" as he dies [W]. */
export const SHOUTS = [
  'You belong in a museum!',
  "I'm Bellock - respect me!",
  'Get off my site!',
  'These ruins are mine!',
  'Taste my knowledge!',
  "No-one messes with Bellock's dig!",
] as const;
export const DEATH_SHOUT = 'Ow!';

/** Death seq at D, gone at D + 2 (as [DA]); respawn 15 ticks after [W] (the sim ends the fight). UNVERIFIED. */
export const DESPAWN = 2;

/**
 * Spawn: the wiki map pin is (2977, 3704); wiki pins sat 2 tiles north of recorded spawns for other bosses, so the sim
 * uses (2977, 3702) [MAP open]. UNVERIFIED. The player comes in from the open ground east of the ruins, toward the
 * Bandit Camp [W Location], 9 tiles off in a straight line of sight. UNVERIFIED.
 */
export const BOSS_START = t(2977, 3702);
export const PLAYER_START = t(2986, 3702);

export function bossSpawn(): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'Crazy archaeologist', combatLevel: 204, tile: BOSS_START, size: SIZE,
    // Facing east, toward the player: UNVERIFIED.
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 1536, combat: COMBAT, boss: true,
  };
}
