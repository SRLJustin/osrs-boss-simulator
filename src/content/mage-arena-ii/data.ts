// Mage Arena II numbers (docs/bosses/mage-arena-ii.md). Sources: [R] = the recording
// replays/community/vard/OSRS-Vardorvis-3344-rev235-GridMaster (one kill of each: Justiciar Zachariah t5662-5729, Derwen t5827-5889, Porazdir
// t5992-6027, the player under Protect from Magic throughout); [W] = the wiki as fetched 2026-12-11 (Porazdir oldid
// 15398625, Derwen 15317252, Justiciar_Zachariah 15398626, Mage_Arena_II); [CACHE] = the default cache via a SIM_NET
// dump (seq / spotanim names: RuneLite gameval). UNVERIFIED = neither recorded nor on the wiki: a value that plays
// the fight. No melee, Ice Barrage, Tele Block, energy ball (Porazdir) or shock wave is in the recording.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

export type BossKey = 'justiciar' | 'derwen' | 'porazdir';
export const BOSS_KEYS: readonly BossKey[] = ['justiciar', 'derwen', 'porazdir'];

/** Npc ids [CACHE, R]: the rising form, then the fight form (an xform on the same npc [R: one index each]). */
export const NPC = {
  justiciarRising: 5977, justiciar: 7858,
  derwenRising: 7513, derwen: 7859,
  porazdirRising: 7515, porazdir: 7860,
  /** Derwen's energy ball: size 1, 20 hp, no stand seq [CACHE] = [W] 20 hp. */
  ball: 7514,
} as const;
export const SIZE = 3;

/** Seqs [CACHE names; R where noted]. */
export const SEQ = {
  // Justiciar Zachariah (framemap 1756).
  zStand: 7851, zWalk: 7852,
  /** Melee: wild_zealot_slash (UNVERIFIED: unrecorded). */
  zSlash: 7853,
  /** Magic [R, 7 of 7]. */
  zMagic: 7962,
  /** The shock wave swing: wild_zealot_magic2 by name (UNVERIFIED: unrecorded). */
  zWave: 7963,
  /** Rising [R t5662], defend on the player's cast [R], death [R t5724]. */
  zRise: 7964, zDefend: 7965, zDeath: 7854,
  // Derwen (framemap 1759).
  dStand: 7845, dWalk: 7847,
  /** Melee: ent_boss_attack_melee (UNVERIFIED: unrecorded). */
  dMelee: 7848,
  /** Magic and the energy ball special [R, 10 of 10]. */
  dMagic: 7849,
  dRise: 7844, dDefend: 7846, dDeath: 7850,
  // Porazdir (framemap 1758).
  pStand: 7837, pWalk: 7839,
  /** Melee: zamorak_demon_boss_attack_melee (UNVERIFIED: unrecorded). */
  pMelee: 7840,
  /** Magic [R, 3 of 3]; the energy ball special uses it too (UNVERIFIED). */
  pMagic: 7841,
  /** Rising: zamorak_demon_boss_spawn by name (UNVERIFIED: the recording shows him already up). */
  pRise: 7842, pDefend: 7838, pDeath: 7843,
} as const;

/**
 * Spotanims [R, CACHE names]. The bosses' magic sends no projectile: the god spell's gfx lands on the player with
 * delay 30 on a hit, the splash 85 (height 124) on a miss.
 */
export const SPOT = {
  zLightning: 1518, dClaw: 1511, pFlame: 78, splash: 85,
  /** Derwen's ball flight [R] and its heal flight to him [R t5849]; Porazdir's energy ball (UNVERIFIED: unrecorded). */
  dBall: 1512, dHeal: 1513, pBall: 1514,
  /** Zachariah's shock wave (wild_zealot_sword_proj, UNVERIFIED: unrecorded). */
  zWave: 1515,
  /** Ice Barrage flight and impact (the spell's own, UNVERIFIED on these bosses). */
  barrage: 368, barrageHit: 369,
  /** The puff on the drop tile when the boss goes [R, all three]. */
  smoke: 86,
} as const;
export const SPOT_HEIGHT = { zLightning: 128, dClaw: 96, pFlame: 0, splash: 124, smoke: 124 } as const;
/** Impact gfx and synth delay on a magic attack [R]: 30 cycles. */
export const IMPACT_DELAY = 30;

/**
 * Sounds [R]. A magic hit's synth (delay 30) on the player; the splash synth (Zachariah 1656, the others 227); the
 * hurt synth on each hit taken (29 / 824 / 399, the ball 273); the death synth; area sound 1930 (range 10) as the
 * boss rises and at the drop tile when it goes. Ice Barrage 171 / 168 are the spell's (UNVERIFIED on these bosses).
 */
export const SOUND = {
  zHit: 1659, zSplash: 1656, dHit: 1653, pHit: 1655, splash: 227,
  zHurt: 29, dHurt: 824, pHurt: 399, ballHurt: 273,
  zDeath: 3880, dDeath: 823, pDeath: 398,
  rise: 1930, barrageCast: 171, barrageHit: 168,
} as const;
export const RISE_SOUND_RANGE = 10;

/** God spells that harm each boss [W]: Saradomin Strike, Claws of Guthix, Flames of Zamorak (spell obj ids). */
export const GOD_SPELL: { readonly [K in BossKey]: number } = { justiciar: 3311, derwen: 3309, porazdir: 3310 };

/**
 * Levels [CACHE] (att, def, str, hp, rng, mag): Zachariah 500 / 100 / 250 / 320 / 1 / 180, Derwen and Porazdir
 * 250 / 100 / 150 / 320 / 1 / 180 (the wiki gives Derwen Magic 80; the cache 180 is used). Bonuses [W infobox]:
 * attack +0 (Zachariah melee +200), magic attack +80 (Derwen +180), magic damage +80; defence +200 stab / slash /
 * crush / ranged, magic -60.
 */
function combat(attack: number, strength: number, melee: number, magicAcc: number): NpcCombat {
  return {
    hitpoints: 320, attack, strength, defence: 100, ranged: 1, magic: 180,
    attackBonus: melee, attackBonuses: { melee, ranged: 0, magic: magicAcc },
    defenceBonus: { stab: 200, slash: 200, crush: 200, magic: -60, ranged: 200 },
    rangedDefence: { light: 200, standard: 200, heavy: 200 },
    attackSpeed: 6,
  };
}

/** [W] 6 ticks; [R] casts 6 apart (Zachariah 7 casts t5687-5723, Derwen 10 t5830-5884, Porazdir 3 t6009-6021). */
export const ATTACK_SPEED = 6;
/** [W] Zachariah's sword hits every 3 ticks while the shock wave binds the player. */
export const BOUND_MELEE_SPEED = 3;
/** Bind after a shock wave drag (UNVERIFIED: the wiki gives no length). */
export const BIND_TICKS = 5;

/**
 * Max hits [W]: magic 43 (Zachariah 26), melee 16 (Zachariah 43). Protection prayers cut the hit, not block it [W]:
 * the prayed range is half (UNVERIFIED rounding); [R] Zachariah under Protect from Magic hit 4, 12, 1, 3, 7 (max 26).
 */
export const MAX_HIT: { readonly [K in BossKey]: { readonly magic: number; readonly melee: number } } = {
  justiciar: { magic: 26, melee: 43 },
  derwen: { magic: 43, melee: 16 },
  porazdir: { magic: 43, melee: 16 },
};
export const prayedMax = (max: number): number => Math.floor(max / 2);

/** A magic attack lands the tick after the cast at any range [R: 5 tiles (Zachariah), 5 (Derwen), 10 (Porazdir)]. */
export const MAGIC_LAND = 1;
/** Melee lands the tick after the swing (UNVERIFIED: unrecorded). */
export const MELEE_LAND = 1;

/**
 * Cast range edge to edge [R]: Porazdir walked while 12+ out and cast from 10 (t6007-6009); Derwen stopped walking at
 * 9 (t5832). Beyond it, or without line of sight (UNVERIFIED), they step toward the player.
 */
export const RANGE = 10;

/**
 * Special attacks [W]: all three Ice Barrage and Tele Block; Porazdir's energy ball, Derwen's healing balls,
 * Zachariah's shock wave (his only out of melee). The chance is UNVERIFIED: 1 in 5 attacks, then Ice Barrage or the
 * boss's own 1 in 2 [R: Derwen 2 balls in 10 attacks, no special in Zachariah's 7 or Porazdir's 3].
 */
export const SPECIAL_CHANCE = { of: 5, barrage: 1 } as const;
/** Porazdir and Derwen melee half the time they stand beside the player (UNVERIFIED); Zachariah always [W]. */
export const MELEE_CHANCE = 2;

/**
 * Ice Barrage: dodged by stepping off the tile the spell was cast on [W]. Drawn falling onto that tile; lands 2 ticks
 * later, max 20 (UNVERIFIED) and a 32-tick freeze on a hit (the spell's [W Freeze]).
 */
export const BARRAGE = { landTicks: 2, maxHit: 20, freeze: 32, startCycle: 30, endCycle: 60, startHeight: 172, endHeight: 0 } as const;

/**
 * Ball flights [R 1512, 2 of 2]: start 30, end 46 + 10 per tile (Chebyshev from Derwen's centre), heights 100 -> 20,
 * angle 0; the ball appears floor(end / 30) ticks after the cast (end 106 -> +3 t5839, 86 -> +2 t5874). Porazdir's
 * 1514 (the same ball model) flies the same (UNVERIFIED).
 */
export const BALL_FLIGHT = { start: 30, base: 46, perTile: 10, startHeight: 100, endHeight: 20, slope: 0, progress: 0 } as const;
export const ballEnd = (d: number): number => BALL_FLIGHT.base + BALL_FLIGHT.perTile * d;
export const landTicks = (end: number): number => Math.max(1, Math.floor(end / 30));

/**
 * Derwen's balls [R]: one ball per special on the flight's target tile, 2 and 4 tiles from the player (t5836, t5872);
 * the tile rule is UNVERIFIED: a random free tile up to 4 from the player. [W] each heals him 5 every few seconds;
 * [R] the first heal flight 10 ticks after the ball appeared (t5839 -> t5849): start 0, end 46 + 10 per tile, heights
 * 10 -> 220, angle 20. The heal lands with the flight and repeats every 10 ticks (both UNVERIFIED).
 */
export const BALL = { radius: 4, heal: 5, every: 10, healStart: 0, healStartHeight: 10, healEndHeight: 220, healSlope: 20, despawn: 1 } as const;

/**
 * Porazdir's energy ball [W]: hits through prayer, up to 30 near him and 0 from 12 tiles when it lands. The formula is
 * UNVERIFIED: floor(25 / distance) + 0..5, distance edge to edge at the landing (1 beside him).
 */
export const PORAZDIR_BALL = { numerator: 25, bonus: 5, maxRange: 12 } as const;
export const porazdirBallDamage = (distance: number, bonus: number): number =>
  distance >= PORAZDIR_BALL.maxRange ? 0 : Math.floor(PORAZDIR_BALL.numerator / Math.max(1, distance)) + bonus;

/** Shock wave flight (UNVERIFIED): start 30, end 30 + 10 per tile to the target tile, lands floor(end / 30) later. */
export const WAVE_FLIGHT = { start: 30, base: 30, perTile: 10, startHeight: 40, endHeight: 0, slope: 0, progress: 0 } as const;

/**
 * Chat lines [R]: Flames of Zamorak and Claws of Guthix hits drain a stat [W: Magic / Defence by 1 + 5%]. [W] the
 * energy ball line.
 */
export const DRAIN_SKILL = { porazdir: 'magic', derwen: 'defence' } as const;
/** [W] 1 + 5% of the current level (rounded down: UNVERIFIED), floor 0. */
export const drainAmount = (current: number): number => 1 + Math.floor(current * 0.05);

/**
 * First attack [R, W]: Derwen is aggressive [W] and cast on the turn (t5830). Zachariah and Porazdir are not
 * aggressive [W]: Zachariah cast first 25 ticks after his rise with no attack from the player (t5662 -> t5687),
 * Porazdir the tick after the player's first attack on him (opnpc t6008, cast t6009, 17 ticks after his rise). The sim:
 * the tick after the player's first attack, at the latest 25 ticks after the rise (one recorded sample each).
 */
export const PASSIVE_FIRST_ATTACK = 25;
export const AGGRESSIVE: { readonly [K in BossKey]: boolean } = { justiciar: false, derwen: true, porazdir: false };
export const MESSAGE = {
  pDrain: 'You feel your magical powers weaken.',
  dDrain: 'You feel weakened.',
  pBall: 'Porazdir fires a ball of energy directly linked to his power!',
} as const;

/**
 * The rise [R]: Zachariah's rising form 5977 plays 7964 and turns into 7858 2 ticks later (t5662 -> t5664), Derwen's
 * 7513 plays 7844 and turns 3 ticks later (t5827 -> t5830) and casts on that tick. Porazdir's 7515 plays 7842 (150
 * cycles = 5 ticks, UNVERIFIED: the recording shows him already up). First attack: AGGRESSIVE below.
 */
export const RISE_TICKS: { readonly [K in BossKey]: number } = { justiciar: 2, derwen: 3, porazdir: 5 };

/** Death [R]: the seq on the fatal hit, gone 5 (Zachariah) / 3 ticks later with the puff and 1930 on his centre tile. */
export const DESPAWN: { readonly [K in BossKey]: number } = { justiciar: 5, derwen: 3, porazdir: 3 };

/**
 * Map squares and tiles [R]: Zachariah stood at (3335, 3896) with the player at (3336, 3891) (region 13372); Derwen
 * rose at (3277, 3823), the player fought from (3270, 3831) (13115); Porazdir was first seen at (3146, 3859), the
 * player fought from (3159, 3847) (12604). These are 3 of the wiki's 17 rotating spawns.
 */
export interface BossDef {
  readonly name: string;
  readonly level: number;
  readonly rising: number;
  readonly npc: number;
  readonly region: number;
  readonly bossTile: Tile;
  readonly playerTile: Tile;
  readonly combat: NpcCombat;
  readonly stand: number;
  readonly walk: number;
  readonly rise: number;
  readonly magic: number;
  readonly melee: number;
  readonly meleeType: 'slash' | 'crush';
  readonly defend: number;
  readonly death: number;
  readonly impact: { readonly id: number; readonly height: number };
  readonly hitSound: number;
  readonly splashSound: number;
  readonly hurt: number;
  readonly deathSound: number;
}

export const BOSS: { readonly [K in BossKey]: BossDef } = {
  justiciar: {
    name: 'Justiciar Zachariah', level: 348, rising: NPC.justiciarRising, npc: NPC.justiciar, region: 13372,
    bossTile: t(3335, 3896), playerTile: t(3336, 3891), combat: combat(500, 250, 200, 80),
    stand: SEQ.zStand, walk: SEQ.zWalk, rise: SEQ.zRise, magic: SEQ.zMagic, melee: SEQ.zSlash, meleeType: 'slash',
    defend: SEQ.zDefend, death: SEQ.zDeath, impact: { id: SPOT.zLightning, height: SPOT_HEIGHT.zLightning },
    hitSound: SOUND.zHit, splashSound: SOUND.zSplash, hurt: SOUND.zHurt, deathSound: SOUND.zDeath,
  },
  derwen: {
    name: 'Derwen', level: 235, rising: NPC.derwenRising, npc: NPC.derwen, region: 13115,
    bossTile: t(3277, 3823), playerTile: t(3270, 3831), combat: combat(250, 150, 0, 180),
    stand: SEQ.dStand, walk: SEQ.dWalk, rise: SEQ.dRise, magic: SEQ.dMagic, melee: SEQ.dMelee, meleeType: 'crush',
    defend: SEQ.dDefend, death: SEQ.dDeath, impact: { id: SPOT.dClaw, height: SPOT_HEIGHT.dClaw },
    hitSound: SOUND.dHit, splashSound: SOUND.splash, hurt: SOUND.dHurt, deathSound: SOUND.dDeath,
  },
  porazdir: {
    name: 'Porazdir', level: 235, rising: NPC.porazdirRising, npc: NPC.porazdir, region: 12604,
    bossTile: t(3146, 3859), playerTile: t(3159, 3847), combat: combat(250, 150, 0, 80),
    stand: SEQ.pStand, walk: SEQ.pWalk, rise: SEQ.pRise, magic: SEQ.pMagic, melee: SEQ.pMelee, meleeType: 'slash',
    defend: SEQ.pDefend, death: SEQ.pDeath, impact: { id: SPOT.pFlame, height: SPOT_HEIGHT.pFlame },
    hitSound: SOUND.pHit, splashSound: SOUND.splash, hurt: SOUND.pHurt, deathSound: SOUND.pDeath,
  },
};

export const REGIONS: readonly number[] = BOSS_KEYS.map((k) => BOSS[k].region);

/** The rising form at the boss tile, facing south (UNVERIFIED facing). */
export function risingSpawn(k: BossKey): NpcSpawn {
  const b = BOSS[k];
  return {
    npcId: b.rising, name: b.name, combatLevel: b.level, tile: b.bossTile, size: SIZE,
    standSeq: b.stand, walkSeq: b.walk, orientation: 0, combat: b.combat, boss: true,
  };
}

/** Energy ball stats [CACHE]: 20 hp, every other level 1, no bonuses. */
export const BALL_COMBAT: NpcCombat = {
  hitpoints: 20, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  attackBonus: 0, defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackSpeed: 6,
};
export function ballSpawn(tile: Tile): NpcSpawn {
  return { npcId: NPC.ball, name: 'Energy ball', combatLevel: 0, tile, size: 1, standSeq: -1, walkSeq: -1, orientation: 0, combat: BALL_COMBAT };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 7964 WILD_ZEALOT_SPAWN, 7854 WILD_ZEALOT_DEATH). */
export const STAGE_SEQ = { spawn: 7964, despawn: 7854 } as const;
