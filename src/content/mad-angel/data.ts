// The Mad Angel (post-quest golem boss, Ardeaglais on Wyrmscraig): every id, tile, stat and timing with its source
// (docs/bosses/mad-angel.md). W = the OSRS wiki ("Mad Angel" oldid 15409808, "Mad Angel/Strategies" oldid 15422937),
// C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim defs, region 10018 collision), R = recordings
// (replays/bosses/OSRS-MadAngel.bin, "R t<tick>" = the transcript tick), S = tick readings of 19 further kills
// (not re-checked here). UNVERIFIED = no source above confirms it.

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
 * Area sounds the server sends (S): the ball bouncing, her hit by it, the explosion, each heard to 20 tiles. The
 * pinned cache has 12055 only (12054 and 12056 are listed without data): those two stay silent until a newer cache.
 */
export const SOUND = { bounce: 12056, bounceHit: 12055, explosion: 12054, range: 20 } as const;

/** Her spawn tile (south-west of the 3x3, R t91 npc add at 2532,2215) and the player's (S: where he came in). */
export const BOSS_TILE = t(2532, 2215);
export const PLAYER_START = t(2537, 2215);

/**
 * The floor of the nave (C collision of 10018, region rows y 2211..2221, x 2529..2537; tiles with a blocking loc are
 * skipped at run time): the explosion's and the cleaves' reach.
 */
export const ROOM = { x0: 2529, x1: 2537, y0: 2211, y1: 2221 } as const;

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
/** Standard attack: max 31, 5 through Protect from Melee (W); hitsplat 2 ticks after the swing (S). */
export const MELEE = { max: 31, prayedMax: 5, impact: 2 } as const;
/** Hitpoints she enrages at (W "Upon reaching 350 Hitpoints"), and ticks from her "...!" to the first enraged special (R t179 -> t183). */
export const ENRAGE_HP = 350;
export const ENRAGE_TO_SPECIAL = 4;
/** Ticks from the killing hit to her remains (S: 18 of 18 kills). */
export const DESPAWN_AFTER_DEATH = 8;

export const BLAST = {
  /** The ball leaves the tick after her throw (S). */
  releaseTicks: 1,
  /** Flight to its tile, ticks (S: 150 cycles; enraged 120). */
  flightTicks: 5,
  flightTicksEnraged: 4,
  /** Bounced back this many times (W; S 78 throws in 29 blasts). */
  throws: 3,
  /** The next throw leaves this many ticks after a bounce (S: landed t30, thrown t31). */
  rethrowTicks: 1,
  /** Throw heights and slope (S), and the ball's way back to her (cycles, heights, slope). */
  flight: { startHeight: 220, endHeight: 30, slope: 40 },
  back: { cycles: 30, startHeight: 30, endHeight: 220, slope: 17 },
  /** The ball's tile is any floor tile within this many of the player (S). */
  reach: 2,
  /** Damage to her per bounce (W 18-22) and the tick her hitsplat shows after the ball returns (S). */
  bounceDamage: [18, 22],
  bounceHitTicks: 2,
  /** Explosion over the nave (W "30+"; S 27-33 in 7 of 7), Protect from Magic about half (W "~50%"). */
  explosion: { min: 27, max: 33, prayedMin: 13, prayedMax: 16 },
  /** Ticks from the end of the blast to her next turn once the last bounce / explosion is done (S inferred from t158 -> t160). */
  nextTurnAfter: 3,
} as const;

export const SWEEP = {
  cleaves: 4,
  cleavesEnraged: 6,
  /** Ticks between the draw and each cleave (R t143 draw, 149-167 cleaves; enraged R t189 -> 193-213 every 4). */
  everyTicks: 6,
  everyTicksEnraged: 4,
  /** The sword stays or crosses to her other side between cleaves about evenly (S 51 stayed, 44 crossed). */
  acrossChance: 0.5,
  /** 22-28 unprayed (UNVERIFIED: S read 11-14 through the prayer, the wiki halves it, "~50%"). */
  damage: { min: 22, max: 28, prayedMin: 11, prayedMax: 14 },
} as const;

export const SMITE = {
  /** Ticks from her smite to the strike (S: t114 -> t120); enraged 6, 10 and 12 (S). */
  strikeTicks: 6,
  strikesEnraged: [6, 10, 12],
  /** The impact graphic shows on the player this many ticks before each strike (S). */
  impactLead: 1,
  /** 28-32 unprayed (UNVERIFIED low end: S read 29-32; W max hit 32), a quarter through the prayer (W "~75%"). */
  damage: { min: 28, max: 32, prayedMin: 7, prayedMax: 8 },
  /** A perfect prayer makes the next attack a max hit; ticks it stays armed (UNVERIFIED, W gives no limit). */
  maxHitWindow: 20,
} as const;

/** Her turn after a special ends: sweep and smite give 6 ticks (R t213 end -> t219 smite; S t90 -> t96). */
export const NEXT_TURN_AFTER = { sweep: ATTACK_SPEED - 1, smite: ATTACK_SPEED - 1 } as const;

export const SPECIALS = ['blast', 'sweep', 'smite'] as const;
export type SpecialName = (typeof SPECIALS)[number];
