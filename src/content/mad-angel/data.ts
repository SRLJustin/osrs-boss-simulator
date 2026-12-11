// The Mad Angel (post-quest golem boss, Ardeaglais on Wyrmscraig): every id, tile, stat and timing with its source
// (docs/bosses/mad-angel.md). W = the OSRS wiki ("Mad Angel" oldid 15409808, "Mad Angel/Strategies" oldid 15422937),
// C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim defs, region 10018 collision), R = recordings
// (replays/bosses/OSRS-MadAngel.bin, "R t<tick>" = the transcript tick), R2..R5 = OSRS-MadAngel2..5.bin (21 kills
// in all five), S = tick readings of 19 further kills (not re-checked here). UNVERIFIED = no source above confirms it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square 39,34 (C): the nave of Ardeaglais; plane 0. */
export const REGION = 10018;
const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Awake form she fights in (C, W monster id 16305); 16307 is her waking form (R t91-94), 16306 asleep. */
export const NPC = { boss: 16305 } as const;
export const SIZE = 3;

export const SEQ = {
  stand: 4588,
  wake: 3321,
  melee: 4589,
  smite: 4590,
  smiteEnraged: 8543,
  blast: 14443,
  death: 14448,
  /** Sweep seqs by the side the sword is drawn to: draw, cleave, across (the sword goes to her other side), reset. */
  sweep: {
    right: { draw: 14429, cleave: 14430, across: 14431, reset: 14432 },
    left: { draw: 14433, cleave: 14434, across: 14435, reset: 14436 },
    rightEnraged: { draw: 14437, cleave: 14438, across: 14439 },
    leftEnraged: { draw: 14440, cleave: 14441, across: 14442 },
  },
} as const;

export const SPOT = {
  wake: 4010,
  smite: 4011,
  smiteEnraged: 4012,
  /** On the player the tick before each strike (S). */
  smiteImpact: 4013,
  blastThrow: 4014,
  ball: 4015,
  explosion: 4016,
  /** On her when the ball comes back. */
  bounce: 4017,
  /** The shadow on the ball's tile (S). */
  shadow: 1448,
  /** On each tile a cleave sweeps (S). */
  cleave: 2184,
} as const;

/**
 * Area sounds the server sends, heard to 20 tiles: the ball caught on its tile (R t242, 78 in R..R5), the explosion
 * (R t188, 6 in R..R5). The pinned cache lists both without data: they stay silent until a newer cache.
 */
export const SOUND = { bounce: 12056, explosion: 12054, range: 20 } as const;

/** Her spawn tile (south-west of the 3x3, R t91 npc add at 2532,2215) and the player's (S: where he came in). */
export const BOSS_TILE = t(2532, 2215);
export const PLAYER_START = t(2537, 2215);

/**
 * The floor the explosion and the cleaves paint: x 2529..2537, y 2210..2221 minus six corner tiles, 102 tiles (every
 * explosion in R..R5 paints exactly these: R t188, R2 t407 / 581 / 808 / 1103, R3 t687).
 */
export const ROOM = { x0: 2529, x1: 2537, y0: 2210, y1: 2221 } as const;
export const ROOM_HOLES: readonly (readonly [number, number])[] = [[2536, 2210], [2537, 2210], [2537, 2211], [2537, 2220], [2536, 2221], [2537, 2221]];
/** Graphic delay per tile of distance (cycles): manhattan from the ball's tile for the explosion, chebyshev from her centre for a cleave (R..R5: 6 of 6 explosions, 142 of 142 cleaves). */
export const RIPPLE_CYCLES = 2;

/** Wiki stats (W infobox post-quest column; the cache levels agree: att 150, def 175, str 230, hp 755, rng 250, mag 150). */
export const COMBAT: NpcCombat = {
  hitpoints: 755,
  attack: 150,
  strength: 230,
  defence: 175,
  ranged: 250,
  magic: 150,
  defenceBonus: { stab: 60, slash: 80, crush: 40, magic: 185, ranged: 185 },
  rangedDefence: { light: 205, standard: 185, heavy: 165 },
  attackBonus: 200,
  attackBonuses: { melee: 200, ranged: 64, magic: 280 },
  attackSpeed: 6,
};

export function npcSpawn(tile: Tile = BOSS_TILE): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'Mad Angel', combatLevel: 588, tile, size: SIZE, standSeq: SEQ.stand, walkSeq: SEQ.stand,
    orientation: 0, combat: COMBAT, boss: true, freezable: false,
  };
}

/** Ticks from the fight's start to her wake (inferred: R t91 wake is the recording's first tick of her). */
export const WAKE_TICK = 1;
/** Her first swing comes this many ticks after the wake (R t91 -> t95, 3 recordings). */
export const FIRST_ATTACK_AFTER_WAKE = 4;
/** Untouchable (no damage on her) for this many ticks after the wake: the 16307 form (R t91-94). */
export const AWAKE_AFTER = 3;
/** Standard attack cadence (W 6 ticks; R t95, 101, 107). */
export const ATTACK_SPEED = 6;
/** Standard attacks between two specials (W "after three standard attacks"; R t95/101/107 then the smite t113). */
export const STANDARDS_BETWEEN_SPECIALS = 3;
/**
 * Standard attack: max 31, 5 through Protect from Melee (W; R..R5 prayed splats 0-5 in 205 of 205); hitsplat 2 ticks
 * after the swing (S). The prayer is read on the swing tick: swung unprayed and prayed by the splat, it hit 24, 11, 24
 * and 6 (R2 t778, R3 t178 / t589 / t878).
 */
export const MELEE = { max: 31, prayedMax: 5, impact: 2 } as const;
/**
 * She swings at a player up to this many tiles from her footprint, under her included (R..R5: 208 of 215 swings
 * from a side tile, 3 with the player under her, 4 two tiles off, e.g. R t296 / t396).
 */
export const MELEE_REACH = 2;
/**
 * Hitpoints she enrages at, read at her turn (hits landing that tick count: R2 t398 391 -> 346 and "...!"). 348 at a
 * free turn did not enrage (R2 t1053, R4 t671), 346 did (R2 t398, R3 t367): 346 or 347; the wiki's 350 is wrong.
 */
export const ENRAGE_HP = 347;
/** Ticks from her "...!" to her next turn (R t179 -> t183; 21 of 21 in R..R5). */
export const ENRAGE_TO_SPECIAL = 4;
/** Ticks from the death seq to her remains (R t263 -> t270; 21 of 21 kills in R..R5). */
export const DESPAWN_AFTER_DEATH = 7;

export const BLAST = {
  /**
   * Ticks from a throw (her seq, or a bounce) to the ball landing: 6, enraged 5 (R t314 -> t320 -> t326 -> t332,
   * enraged R t237 -> t242 -> t247 -> t252). The projectile is sent on the throw tick, 30 cycles late, ending at
   * cycle 180 (enraged 150).
   */
  flightTicks: 6,
  flightTicksEnraged: 5,
  /** Projectile and shadow delay after the throw, cycles (R t183 `starttime=30`, shadow 1448 `delay=30`). */
  releaseCycles: 30,
  /** Bounced back this many times (W; R..R5 78 bounces, never a fourth). */
  throws: 3,
  /** Throw heights and slope (R t183), and the ball's way back to her (cycles, heights, slope; R t242). */
  flight: { startHeight: 220, endHeight: 30, slope: 40 },
  back: { cycles: 30, startHeight: 30, endHeight: 220, slope: 17 },
  /** The ball's tile is any floor tile within this many of the player's tile on the throw tick, his own included (R..R5 87 of 87; R5 t118 lands on it). */
  reach: 2,
  /** Damage to her per bounce (W 18-22) and the tick her hitsplat shows after the ball returns (R t242 -> t244). */
  bounceDamage: [18, 22],
  bounceHitTicks: 2,
  /** Explosion over the nave (R..R5 27-33 in 6 of 6), Protect from Magic about half (W "~50%"; no recorded sample). */
  explosion: { min: 27, max: 33, prayedMin: 13, prayedMax: 16 },
} as const;
/** She takes no step for this many ticks after a throw (R..R5: no walk inside any of 32 throws' next 5 ticks). */
export const THROW_HOLD = 6;

export const SWEEP = {
  cleaves: 4,
  cleavesEnraged: 6,
  /** Ticks between the draw and each cleave (R t143 draw, 149-167 cleaves; enraged R t189 -> 193-213 every 4). */
  everyTicks: 6,
  everyTicksEnraged: 4,
  /** The sword stays or crosses to her other side between cleaves about evenly (S 51 stayed, 44 crossed). */
  acrossChance: 0.5,
  /** 22-28 unprayed (UNVERIFIED: R..R5 read 11-14 through Protect from Melee in 25 of 25, the wiki halves it, "~50%"). */
  damage: { min: 22, max: 28, prayedMin: 11, prayedMax: 14 },
  /** She turns back to the player this many ticks after the last cleave (R..R5 22 of 23 sweeps, e.g. R t167 -> t170). */
  refaceAfter: 3,
} as const;

export const SMITE = {
  /** Ticks from her smite to the strike (S: t114 -> t120); enraged 6, 10 and 12 (S). */
  strikeTicks: 6,
  strikesEnraged: [6, 10, 12],
  /** The impact graphic shows on the player this many ticks before each strike (S). */
  impactLead: 1,
  /** 28-32 unprayed (UNVERIFIED low end: R t119 31, t225 31, t229 29; W max hit 32). */
  damage: { min: 28, max: 32 },
  /**
   * Protect from Magic switched on the tick before the strike leaves a quarter (W "~75%"; R t230 on, t231 7); on
   * longer leaves half (R t226 on, t261 15; S read 14-16). UNVERIFIED: one recorded sample each.
   */
  prayedLate: { min: 7, max: 8 },
  prayedEarly: { min: 14, max: 16 },
  /** A perfect prayer makes the next attack a max hit; ticks it stays armed (UNVERIFIED, W gives no limit). */
  maxHitWindow: 20,
} as const;

/**
 * Her turn after a special ends: sweep and smite give 6 ticks (R t213 end -> t219 smite; S t90 -> t96). Her turns
 * keep one grid: melee and throw +6, smite +12, enraged smite +18, sweep +30, "...!" +4 (R..R5 312 of 312 gaps).
 */
export const NEXT_TURN_AFTER = { sweep: ATTACK_SPEED - 1, smite: ATTACK_SPEED - 1 } as const;

export const SPECIALS = ['blast', 'sweep', 'smite'] as const;
export type SpecialName = (typeof SPECIALS)[number];

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 3321 NPC_MAD_ANGEL_SPAWN, 14448 NPC_MAD_ANGEL_ATTACK_DEATH). */
export const STAGE_SEQ = { spawn: 3321, despawn: 14448 } as const;
