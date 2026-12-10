// Bryophyta numbers (docs/bosses/bryophyta.md). Sources: [REC t] = replays/bosses/OSRS-Bryophitabin (8 kills, rev 239,
// ticks of its transcript), [W page oldid] = the wiki as fetched 2026-12-10 (Bryophyta 15406491, Growthling
// 15365125), [CACHE] = cache dumps (npc defs, seq lengths, region 12955 map). UNVERIFIED = neither gives it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The lair is an instance of map square (50 << 8 | 155); the transcript's tiles are already template tiles [REC t25 build_area]. */
export const REGION = 12955;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/**
 * The lair floor [CACHE region 12955 collision], rows north (y 9942) to south (y 9926) from x 3212; '#' blocked.
 * The Rock Pile exit is the 2x2 loc at (3212, 9937), the Logs ("Take-axe") at (3228, 9932), the chest at (3229, 9934).
 */
export const LAIR_ROWS: readonly string[] = [
  '###################',
  '######.#..#..######',
  '####..........#####',
  '##.............####',
  '##..............###',
  '##..............###',
  '##...............##',
  '##...............##',
  '##...............##',
  '##...............##',
  '##..............###',
  '##...............##',
  '###.............###',
  '####...........####',
  '#####.........#####',
  '######..##...######',
  '###################',
];
export const LAIR_BASE = { x: 3212, y: 9926 } as const;
/** Box the growthlings may spawn in (walkable tiles only), the lair's inner extent [CACHE]. */
export const LAIR_BOX = { x0: 3214, x1: 3228, y0: 9927, y1: 9941 } as const;

export const NPC = { bryophyta: 8195, growthling: 8194 } as const;
export const SIZE = { bryophyta: 3, growthling: 1 } as const;

/** Seqs [CACHE def stand / walk, REC]: magic 7173 (giant_basic_spell), melee 4658, defend 4657, death 4659. */
export const BRYO_SEQ = { stand: 4656, walk: 4654, magic: 7173, melee: 4658, defend: 4657, death: 4659 } as const;
/** Growthling seqs [CACHE def stand / walk, REC]: attack 3262, block 3260, death 3263 (72 cycles). */
export const GROWTHLING_SEQ = { stand: 3259, walk: 3261, attack: 3262, block: 3260, death: 3263 } as const;

/**
 * Spotanims [REC]: 139 earth blast in flight, 140 its impact on an accurate cast, 85 the splash on a miss (both sent
 * at the cast with the flight's end as delay, height 124), 188 the smoke puff on each growthling's tile.
 */
export const SPOT = { blast: 139, impact: 140, splash: 85, smoke: 188 } as const;
export const IMPACT_HEIGHT = 124;
export const SMOKE_HEIGHT = 0;
/** Area sound 1930, range 5, at her tile, once per growthling [REC t97, t272, t358]. */
export const SPAWN_SOUND = { id: 1930, range: 5 } as const;

/**
 * Synth sounds to the player [REC, every one]: cast 128 (22 of 22), impact 129 (accurate, 8) or splash 227 (miss) with
 * the flight's end as delay, melee 449 (13 of 13), her death 450 (8 of 8), her hurt 451 once per splat on her, 0s
 * included (t88, t103); growthling attack 825 (9 of 9) and death 826 on the death seq tick (9 of 9).
 */
export const SOUND = {
  cast: 128, impact: 129, splash: 227, melee: 449, death: 450, hurt: 451, growthlingAttack: 825, growthlingDeath: 826,
} as const;

/**
 * Cutting a growthling [REC t107, 108, 110, 282, 284, 286, 366, 367, 369]: the player plays 405, the game says
 * "You prune the Growthling.", synths 2497 and 2567; prunes came on consecutive ticks (t107, t108; t366, t367), so
 * a prune does not wait out the weapon's attack speed.
 */
export const PRUNE = { seq: 405, sounds: [2497, 2567], message: 'You prune the Growthling.' } as const;

/**
 * Earth blast flight [REC, 22 casts]: launch cycle 51, end 46 + 10 per tile (edge distance; 56 at 1, 96 at 5, 106 at 6,
 * 116 at 7), heights 172 -> 124, angle 16, progress 64. The hit lands floor(end / 30) ticks after the cast (t26 -> 29,
 * t32 -> 33, t183 -> 186, t259 -> 262).
 */
export const FLIGHT = { start: 51, base: 46, perTile: 10, startHeight: 172, endHeight: 124, slope: 16, progress: 64 } as const;
export const flightEnd = (d: number): number => FLIGHT.base + FLIGHT.perTile * d;
export const flightTicks = (d: number): number => Math.floor(flightEnd(d) / 30);

/** Cache levels (att, def, str, hp, rng, mag) = wiki; bonuses [W Bryophyta 15406491]: +33 attack, +31 strength, no defence. */
export const BRYO_COMBAT: NpcCombat = {
  hitpoints: 115, attack: 130, strength: 100, defence: 100, ranged: 1, magic: 90,
  attackBonus: 33, attackBonuses: { melee: 33, ranged: 0, magic: 0 },
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 },
  rangedDefence: { light: 0, standard: 0, heavy: 0 },
  attackSpeed: 6,
};
/** Growthling [CACHE levels = W Growthling 15365125]: 10 hp, no bonuses, slash every 4 ticks. */
export const GROWTHLING_COMBAT: NpcCombat = {
  hitpoints: 10, attack: 40, strength: 38, defence: 40, ranged: 1, magic: 1,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 },
  attackSpeed: 4,
};

/** Max hits [W]: 16 crush, 10 magic; growthlings 5 slash. */
export const MAX_HIT = { melee: 16, magic: 10, growthling: 5 } as const;

/** Attack every 6 ticks [W; REC every kill, e.g. t84, 90, 96, 102, 108, 114]; growthlings every 4 [W; REC t276, 280]. */
export const ATTACK_SPEED = { bryophyta: 6, growthling: 4 } as const;
/** Her first cast is the tick after she appears [REC 8 of 8: t25 -> 26, t83 -> 84, ... t348 -> 349]. */
export const FIRST_ATTACK = 1;
/**
 * In melee reach she picks melee or magic about evenly [REC: 13 melee, 15 magic over the 28 attacks after each
 * kill's opening cast; the 1/2 is UNVERIFIED]. Out of reach she casts only and never walks [W Strategy]. Magic reach UNVERIFIED (she cast from 7).
 */
export const MELEE_ONE_IN = 2;
export const MAGIC_RANGE = 10;

/**
 * Growthlings [W Bryophyta Strategy, W Growthling]: three at a time, rolled 1 in 5 once she has lost about 25% of her
 * hp, only while the player attacks her; one batch at a time and a 20-tick lock after the last one dies (Mod Ash,
 * 19 May 2023). The roll is on the player's attack tick [REC: t97, t272, t358 are player attack ticks, 1 to 3 ticks
 * after her own attacks], so the whole attack is nullified [REC t273, t359: three 0 splats]. The 75% line is UNVERIFIED
 * (the wiki says "~25%"; the recorded spawns were at 54, 40 and 70 hp). The recording fits 1/5: 3 batches over
 * about 16 player attacks below the line with none alive and no lock. Spawn tiles may lie under her own footprint
 * [REC t272: (3221, 9936) inside her 3x3 on (3219, 9934); that growthling never moved].
 */
export const GROWTHLINGS = { count: 3, oneIn: 5, hpFraction: 0.75, cooldown: 20, spawnReach: 5 } as const;

/** Woodcutting and felling axes and magic secateurs one-shot a growthling when worn [W Growthling; cache names]. */
export const CUTTERS: ReadonlySet<number> = new Set([
  1351, 1349, 1353, 1361, 1355, 1357, 1359, 6739, 13241, 13242, 20011, 23279, 23673, 23675, 25066, 25378, // axes
  28196, 28199, 28202, 28205, 28208, 28211, 28214, 28217, 28220, 28223, 28226, // felling axes
  7409, 11711, // magic secateurs
]);

/** Death seq to removal [REC 8 of 8: death seq on T, gone on T + 6]; growthlings T + 2 [REC t108 -> 110, t367 -> 369]. */
export const DESPAWN = { bryophyta: 6, growthling: 2 } as const;

/** The player comes in on the Rock Pile's tile (3214, 9937), she stands with her SW tile on (3220, 9933) [REC 6 of 8]. */
export const PLAYER_START = t(3214, 9937);
export const BRYO_START = t(3220, 9933);

export function bryophytaSpawn(tile: Tile = BRYO_START): NpcSpawn {
  return {
    npcId: NPC.bryophyta, name: 'Bryophyta', combatLevel: 128, tile, size: SIZE.bryophyta, standSeq: BRYO_SEQ.stand,
    walkSeq: BRYO_SEQ.walk, orientation: 0, combat: BRYO_COMBAT, boss: true, freezable: false,
  };
}

export function growthlingSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.growthling, name: 'Growthling', combatLevel: 37, tile, size: SIZE.growthling, standSeq: GROWTHLING_SEQ.stand,
    walkSeq: GROWTHLING_SEQ.walk, orientation: 0, combat: GROWTHLING_COMBAT,
  };
}
