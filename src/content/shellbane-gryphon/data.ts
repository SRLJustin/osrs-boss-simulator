// Shellbane Gryphon numbers (docs/bosses/shellbane-gryphon.md). Sources: [REC t] = replays/bosses/OSRS-ShellbaneGryphon
// transcript (rev 239, 10 kills, tick numbers of that transcript), [CACHE] = cache dump of the default cache,
// [W] = the wiki as fetched 2026-12-10 (Shellbane_gryphon oldid 15387213, Shellbane_gryphon/Strategies 15429021).
// UNVERIFIED = no recording covers it and the wiki gives no number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The cave, map square (49 << 8 | 138) [REC t37 build_area: every chunk from (3136, 8832), rotation 0]. */
export const REGION = 12682;
export const PLANE = 0;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** Open floor of the cave [CACHE collision of 12682 plane 0]: about x 3168..3188, y 8868..8880. */
export const ROOM = { x0: 3168, x1: 3188, y0: 8868, y1: 8880 } as const;

/** Where the player enters (teleport) and the boss spawns, facing west [REC t37, t126, t204 ...]. */
export const PLAYER_START = t(3168, 8874);
export const BOSS_START = t(3178, 8874);
/** JAU11 west [REC spawnangle=west]. */
export const BOSS_FACING = 512;

export const NPC_ID = 14860;
export const SIZE = 4;

/** Npc seqs [CACHE names; REC]: the def's stand 12548 / walk 12550, all on skeleton 2533. */
export const SEQ = {
  stand: 12548, walk: 12550, spawn: 12546, melee: 12552, spit: 12553, ranged: 12554, whirlwind: 12555, death: 12557,
} as const;

/** Spotanims [CACHE names; REC t60, t56, t59]. Spit splashes point from the tile toward the boss. */
export const SPOT = {
  rangedProjectile: 3459, rangedImpact: 3460, spitProjectile: 3461,
  spitN: 3462, spitE: 3463, spitS: 3464, spitW: 3465, spitNW: 3466, spitNE: 3467, spitSE: 3468, spitSW: 3469,
} as const;

/** Whirlwind locs [CACHE names; REC t92, t332]: inactive strength n = 57915 + 2n, active = 57916 + 2n; 1x1, interact type 0. */
export const whirlLoc = (strength: number, active: boolean): number => 57915 + 2 * strength + (active ? 1 : 0);
export const WHIRL_LOCS: readonly number[] = Array.from({ length: 10 }, (_, i) => 57917 + i);
export const WHIRL_SHAPE = 10;

/** Whirlwind loc seqs [CACHE names; REC t92 spawn, t95 grow, t97 idle, t332 activate, t334 active idle]. */
export const WHIRL_SEQ = {
  spawn: 12560,
  /** Strength n -> n + 1, n = 1..4. */
  grow: (n: number): number => 12561 + n,
  inactiveIdle: (n: number): number => 12565 + n,
  toActive: (n: number): number => 12570 + n,
  activeIdle: (n: number): number => 12575 + n,
  /** UNVERIFIED as the burst's seq (no burst in the recording; cache name gryphon_whirlwind_explosion_lvlN). */
  explode: (n: number): number => 12580 + n,
} as const;
export const WHIRL_SEQS: readonly number[] = Array.from({ length: 26 }, (_, i) => 12560 + i);

/**
 * Server sounds [REC]: 10762 on each hit he takes, 10765 the ranged impact (delay 60), 10775 a whirlwind forming, 3870
 * activation, 10770 the spit landing (area sound on the spit's tile, range 9, on T + 5, 6 of 6 incl. the two dodged:
 * t59, t257, t504, t568, t642, t823).
 */
export const SOUND = { hurt: 10762, rangedImpact: 10765, whirlForm: 10775, whirlActive: 3870, spitLand: 10770 } as const;
export const SPIT_SOUND_RANGE = 9;

/** Levels [CACHE stats 160,120,210,400,150,100 = W]; bonuses [W infobox]. */
export const COMBAT: NpcCombat = {
  hitpoints: 400, attack: 160, strength: 210, defence: 120, ranged: 150, magic: 100,
  // Aggressive stats: +0 melee, +20 ranged, +0 magic.
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 20, magic: 0 },
  // Melee +10 stab / +20 slash / +40 crush, magic +100, ranged +60 light / standard / heavy.
  defenceBonus: { stab: 10, slash: 20, crush: 40, magic: 100, ranged: 60 },
  rangedDefence: { light: 60, standard: 60, heavy: 60 },
  attackSpeed: 5,
};

/** Ticks between attacks [W; REC 94 of 97 gaps; the three 6s are t43 / t49 walking in and t60 after the player stood under him]. */
export const ATTACK_SPEED = 5;
/** First attack this many ticks after the spawn [REC 9 of 10 kills; t207 - t204]. */
export const FIRST_ATTACK = 3;
/** Death seq to despawn [REC t101 -> t106, every kill]. */
export const DESPAWN_AFTER_DEATH = 5;

/** Max hits [W infobox]: 22 melee and ranged, 30 knockback. */
export const MAX_HIT = { melee: 22, ranged: 22, knockback: 30 } as const;

/** Ranged: projectile [REC t60 map_projanim_v2 start 34, end 60, 390 -> 124 high, angle 10, progress 128]; hit 2 ticks on [REC 7 of 7]. */
export const RANGED = { start: 34, end: 60, startHeight: 390, endHeight: 124, slope: 10, progress: 128, impactHeight: 124, impactDelay: 60, hitDelay: 2 } as const;

/**
 * Corrosive spit [REC t54, t499, t563, t637, t818]: seq on T, the projectile on T + 2 at the player's tile (start 0,
 * end 90, 220 -> 15 high, angle 6, progress 320), the splash and the check on T + 5, read before the player moves
 * that tick (t823). On the tile: "Your armour has started to corrode!" and six hits at +0, +7, +13, +19, +25, +31,
 * then "Your armour stops corroding." at +32 [REC t568..t600, t504..t535].
 */
export const SPIT = { launch: 2, land: 5, start: 0, end: 90, startHeight: 220, endHeight: 15, slope: 6, progress: 320 } as const;
export const CORRODE_TICKS: readonly number[] = [0, 7, 13, 19, 25, 31];
export const CORRODE_END = 32;
/** 3..12 a hit by ranged defence [W: ~125 ranged defence = 3]; every recorded one (24 of 24) was 3 in oathplate. */
export const CORRODE_HIT = { min: 3, max: 12, floorAtDefence: 125 } as const;

/**
 * Corrosion hit for a worn ranged defence bonus: 12 at 0 or less, 3 from 125 up [W endpoints]. The straight line
 * between them is UNVERIFIED (no recording below ~125).
 */
export function corrodeDamage(rangedDefence: number): number {
  const d = Math.min(CORRODE_HIT.floorAtDefence, Math.max(0, rangedDefence));
  return CORRODE_HIT.max - Math.floor(((CORRODE_HIT.max - CORRODE_HIT.min) * d) / CORRODE_HIT.floorAtDefence);
}

/**
 * Whirlwind [REC t90, t159, t312, t415, t714, t788; W Strategies]: seq + message on T, a whirlwind at the player's
 * tile on T + 2 and every 3 ticks after, five in all (one already there grows a strength instead); 6 ticks after
 * the last they all turn active [REC t326 -> t332]. Active ones hurt every tick the player stands on one [W]; 25
 * ticks (15 s) later they burst [W; no burst in the recording, every kill ended first]. The wiki video
 * (File:Shellbane gryphon - strength 5 whirlwind.mp4) agrees: the burst about 15 s after the tornado stands up,
 * 51 on a player one tile off a strength 5 one, the loc flattens and is gone within about a second.
 */
export const WHIRL = { first: 2, every: 3, count: 5, activateAfter: 6, burstAfter: 25, maxStrength: 5 } as const;
/** Loc idles re-sent after spawn (+3) and grow / activate (+2) [REC t92 -> t95 none, t98 -> t101, t317 -> t319, t332 -> t334]. */
export const WHIRL_IDLE_AFTER = { spawn: 3, grow: 2, activate: 2 } as const;
/** Damage per tick on an active whirlwind, by strength 1..5 [W Strategies table]. */
export const WHIRL_TICK: readonly (readonly [number, number])[] = [[2, 3], [5, 6], [8, 9], [10, 12], [11, 15]];
/** Burst damage and radius (Chebyshev tiles; 5 = the whole cave) by strength [W Strategies table]. */
export const WHIRL_BURST: readonly (readonly [number, number])[] = [[20, 24], [25, 29], [30, 39], [40, 49], [50, 70]];
export const WHIRL_RADIUS: readonly number[] = [0, 1, 2, 3, 99];

/**
 * Special attacks: one every SPECIAL_EVERY attacks [REC fitted: first special on attack 6..9 in 9 of 10 kills, then
 * 6 and 7 attacks apart]; whirlwind and spit evenly when heavy [REC 6 and 6 of 12]. UNVERIFIED fits, not game rules.
 */
export const SPECIAL_EVERY = { min: 6, max: 9 } as const;
/** Knockback share of specials: heavy (40 kg+) 1 in 20 (none in 12 recorded), light 1 in 3. UNVERIFIED. */
export const KNOCKBACK_ONE_IN = { heavy: 20, light: 3 } as const;
/** A normal attack is ranged 1 in 8 [REC fitted: 12 of 94 normal attacks]. */
export const RANGED_ONE_IN = 8;

/**
 * Knockback [W]: light players are thrown back and take up to 30 and are not stunned; heavy ones stun him for 2
 * ticks, and an attack in that window pushes him back a tile and readies their next attack, else he strikes anyway.
 * No knockback in any recording; the wiki video (File:Shellbane gryphon - reverse knockback.mp4) shows the heavy
 * case: a rear and lunge like the melee seq, circling stun birds over his head from the start, the one-tile shove
 * about a tick after the player's click. UNVERIFIED: the throw distance (2 tiles) and slide length (1 tick), the
 * throw landing on the attack tick.
 */
export const KNOCKBACK = { stunTicks: 2, throwTiles: 2, pushTiles: 1, throwCycles: 30, pushCycles: 30 } as const;

/**
 * Stun birds over his head [W video]: spotanim 80 (cache "stunned", the circling birds model 3070, 384-cycle seq;
 * the video's birds last about 5 s). Id among the 3070 family and the height are UNVERIFIED (the head is ~390 up,
 * the ranged projectile's start height).
 */
export const STUN_SPOT = { id: 80, height: 330 } as const;

export const MESSAGES = {
  whirlwind: 'The gryphon aggressively flaps its wings...',
  corrode: 'Your armour has started to corrode!',
  corrodeEnd: 'Your armour stops corroding.',
  burst: 'The whirlwinds explode outwards in a large gust of wind!',
  regains: 'The gryphon regains its focus and strikes!',
  noShield: "The gryphon's attacks are devastating! You need some sort of protection!",
} as const;

/** Tortugan shield obj [CACHE name tortugan_shield]; worn in the cape slot [REC appearance wearpos=back]. No item row yet. */
export const TORTUGAN_SHIELD = 31398;

export function bossSpawn(tile: Tile = BOSS_START): NpcSpawn {
  return {
    npcId: NPC_ID, name: 'Shellbane gryphon', combatLevel: 235, tile, size: SIZE, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: BOSS_FACING, combat: COMBAT, boss: true,
  };
}

/** Splashes clockwise from north. */
const SPLASH = [SPOT.spitN, SPOT.spitNE, SPOT.spitE, SPOT.spitSE, SPOT.spitS, SPOT.spitSW, SPOT.spitW, SPOT.spitNW] as const;

/**
 * Spit splash: the eighth of a turn nearest the direction from the tile to the boss's centre [REC 5 of 5: t59 sw,
 * t257 ne, t504 n, t568 e, t823 n].
 */
export function spitSplash(tile: Tile, bossSw: Tile, size = SIZE): number {
  const dx = bossSw.x + size / 2 - 0.5 - tile.x, dy = bossSw.y + size / 2 - 0.5 - tile.y;
  if (dx === 0 && dy === 0) return SPOT.spitN;
  const turn = (Math.atan2(dx, dy) / (2 * Math.PI) + 1) % 1;
  return SPLASH[Math.round(turn * 8) % 8]!;
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 12546 GRYPHON_BOSS_SPAWN01, 12557 GRYPHON_BOSS_DEATH01). */
export const STAGE_SEQ = { spawn: 12546, despawn: 12557 } as const;
