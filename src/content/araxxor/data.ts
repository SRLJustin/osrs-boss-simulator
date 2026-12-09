// Araxxor, the Morytania Spider Cave slayer boss (docs/bosses/araxxor.md). Every id, tile, stat and timing with its
// source: R = recordings (replays/community/bosses/OSRS-Araxxor-1093-rev237.bin: spawn, eggs, attack clock, enrage seqs,
// hatch clock, sounds), C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim / loc defs, regions 14489
// and 14745), W = the OSRS wiki (Araxxor oldid 15423340, Araxxor/Strategies oldid 15422628, Mirrorback / Acidic /
// Ruptura Araxyte oldids 15371180 / 15398274 / 15371182). UNVERIFIED = no recording or wiki number: a figure taken
// from a third-party summary of logged fights that none of our recordings or the wiki confirms.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export const PLANE = 0;
/** The lair is map square 56,153 (region 14489) and the west edge of 57,153 (14745), where the tunnel comes in (C). */
export const REGIONS = [14489, 14745] as const;
const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** He comes up here (R 1093 npc add) and the tunnel puts the player east of him (UNVERIFIED: the tunnel tile). */
export const BOSS_TILE = t(3631, 9814);
export const PLAYER_START = t(3647, 9815);
/** Acid lies only up to this x: the lair's own map square (UNVERIFIED, from logged pools). */
export const ACID_MAX_X = 3647;
/** The nine eggs' south-west tiles in hatching order: south-easternmost first, then clockwise (W; R 1093 npc add). */
export const EGG_TILES: readonly Tile[] = [
  t(3643, 9805), t(3637, 9802), t(3630, 9803), t(3625, 9806), t(3620, 9813), t(3621, 9822), t(3629, 9827), t(3637, 9827), t(3644, 9823),
];
/** Eggs and what hatches from them face this tile (UNVERIFIED: fitted to the recorded facings). */
export const EGGS_FACE = t(3634, 9815);

export const SIZE = { boss: 7, egg: 2, araxyte: 2, ball: 3, corpse: 3 } as const;
export type Araxyte = 'mirrorback' | 'ruptura' | 'acidic';

export const NPC = {
  boss: 13668,
  corpse: 13669,
  /** Egg by the araxyte it hatches (C). */
  egg: { mirrorback: 13670, ruptura: 13672, acidic: 13674 },
  araxyte: { mirrorback: 13671, ruptura: 13673, acidic: 13675 },
  ball: 13676,
} as const;
/** Acid pool loc (C "Acid pool", shape 10, no collision). */
export const POOL_LOC = 54148;
export const POOL_SHAPE = 10;

export const SEQ = {
  /** Stand and walk are the cache defs' (C). */
  idle: 11473, walk: 11474, spawn: 11482, melee: 11480, magic: 11479, ranged: 11493, ball: 11476, spray: 11478, drip: 11477,
  cleave: 11487, enrage: 11488, enraged: 11489, death: 11481, corpseIdle: 11485,
  eggSpawn: 11506, eggIdle: 11507, eggCrumble: 11508, hatch: 11503, araxyteIdle: 9137, araxyteWalk: 9138,
  acidicAttack: 11498, mirrorbackAttack: 11500, mirrorbackDeath: 11510, explode: 11504, ballRoll: 11491, ballBurst: 11492,
} as const;
/** R 1093 recorded 11482, 11480, 11478, 11488, 11489 and the egg spawn; the rest are C ids named in the gameval. */

export const SPOT = {
  hatch: { mirrorback: 2929, ruptura: 2928, acidic: 2927 } as Record<Araxyte, number>,
  rupturaExplosion: 2925, acidicDeath: 2926, drip: 1626, splat: 2923, blob: 2924, magic: 1622, magicImpact: 1625, ranged: 2360, acidic: 1560,
} as const;

/** Synths and area sounds (R 1093: 9413, 9479, 5196, 9378, 4135; UNVERIFIED: 9470, 9488, 9401). Delays in cycles. */
export const SOUND = {
  melee: { id: 9413, delay: 40 }, magic: { id: 9479, delay: 120 }, ranged: { id: 9470, delay: 120 }, ball: { id: 9488, delay: 0 },
  burst: { id: 9470, delay: 30 }, drip: { id: 9401, delay: 0 }, recoil: { id: 5196, delay: 0 },
  spit: { id: 9378, delay: 25, range: 5 }, splat: { id: 4135, range: 2 },
} as const;

// ---- stats ----

/** Araxxor, in combat (W infobox; C levels 320 / 135 / 320 / 1020 / 210 / 190). Enraged: Defence +35, Magic +28, Ranged +31. */
export const BOSS_HP = 1020;
export const ENRAGE_SHARE = 0.25;
const BOSS_COMBAT = {
  hitpoints: BOSS_HP, attack: 320, strength: 320, defence: 135, ranged: 210, magic: 190,
  defenceBonus: { stab: 160, slash: 75, crush: 15, magic: 237, ranged: 218 },
  attackBonus: 218, attackBonuses: { melee: 218, ranged: 283, magic: 260 }, attackSpeed: 6,
} as const satisfies NpcCombat;
/** His Defence can be drained by at most 45 levels (W). */
export const DEFENCE_FLOOR = BOSS_COMBAT.defence - 45;
const ARAXYTE_COMBAT: NpcCombat = {
  hitpoints: 58, attack: 150, strength: 120, defence: 50, ranged: 60, magic: 1,
  defenceBonus: { stab: 25, slash: 25, crush: 25, magic: -10, ranged: 25 },
  attackBonus: 180, attackBonuses: { melee: 180, ranged: 450, magic: 0 }, attackSpeed: 6,
};
/** Egg: Defence 75, 65 hitpoints (C); its defence bonuses are not known (UNVERIFIED: none). */
export const EGG_HP = 65;
const EGG_COMBAT: NpcCombat = {
  hitpoints: EGG_HP, attack: 1, strength: 1, defence: 75, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 6,
};
export const ARAXYTE_HP = 58;

/** Max hits (W: 38 / 21 / 34; araxytes 15). The Acidic's logged spits were 1-7 (UNVERIFIED), W says 15. */
export const MAX_HIT = { melee: 38, ranged: 34, magic: 21, acidic: 7, bite: 15 } as const;
/** What a protection prayer leaves of each (W: ranged -45%, magic -50%, cleave -66%; melee max 3 UNVERIFIED, W says 5). */
export const PRAYED = {
  melee: { minHit: 0, maxHit: 3 },
  ranged: { minHit: 0, maxHit: Math.floor(MAX_HIT.ranged * 0.55) },
  magic: { minHit: 0, maxHit: Math.floor(MAX_HIT.magic * 0.5) },
  cleave: { minHit: Math.floor(25 * 0.34), maxHit: Math.floor(38 * 0.34) },
} as const;
/** The cleave (W: up to 38; the 25 floor is UNVERIFIED), never a miss (UNVERIFIED). */
export const CLEAVE_DAMAGE = [25, 38] as const;
/** Acid pool and blob damage (W: "starting from 4"; 4-5 UNVERIFIED), the acid ball (W: about 18; 14-18 UNVERIFIED). */
export const POOL_DAMAGE = [4, 5] as const;
export const BALL_DAMAGE = [14, 18] as const;
/** Ruptura blast by gap from it, at full hitpoints, in proportion to its hitpoints left (W). */
export const RUPTURA_ON_PLAYER = [70, 49, 28, 7] as const;
export const RUPTURA_ON_NPC = [80, 64, 48, 33] as const;
/** The cut he gives himself when he cleaves a player under him (W: 8-12). */
export const SELF_CUT = [8, 12] as const;
/** The Mirrorback takes a fifth of what Araxxor takes and throws half of that back (W). */
export const MIRROR_SHARE = 5;
export const MIRROR_RECOIL = 2;
/** Prayer drain on a landed magic hit: 9% of the points left, rounded down (UNVERIFIED rounding; W: drains). */
export const PRAYER_DRAIN = 0.09;
/** Aranea boots negate his ranged once every 8 ticks and his cleave once every 20 (W). */
export const ARANEA = { boots: 29806, range: 8, cleave: 20, message: 'Your Aranea boots let you avoid the spider-based attack.' } as const;

// ---- timing ----

/** R 1093: first attack 6 ticks after he comes up, then every 6; 20 of 20 in logged fights. */
export const ATTACK_TICKS = 6;
export const ENRAGED_ATTACK_TICKS = 4;
export const FIRST_ATTACK = 6;
/** The seventh attack is the special (R 1093: 6 melees, special at +42, +84, +126). */
export const SPECIAL_EVERY = 7;
/** R 1093: eggs leave at +21, +63, +105, +147, +189: the first 21 ticks after spawn, then every 42 (38 once enraged, UNVERIFIED). */
export const FIRST_HATCH = 21;
export const HATCH_TICKS = 42;
export const ENRAGED_HATCH_TICKS = 38;
/** He does not step for 3 ticks after coming up (UNVERIFIED). */
export const STILL_TICKS = 3;
/** The araxyte turns to the player 3 ticks after it hatches and walks from 5 (UNVERIFIED). */
export const ARAXYTE_TURN = 3;
export const ARAXYTE_WAKE = 5;
export const ACIDIC_FIRST = 6;
export const ACIDIC_HOLD = 8;
/** First cleave 5 ticks after the enrage animation (R 1093: 11488 at +167, cleave after). */
export const ENRAGE_FIRST_ATTACK = 5;
export const ENRAGE_BODY_TICKS = 2;
export const CLEAVE_REACH = 2;
export const CLEAVE_HIT = 1;
export const CLEAVE_POOL = 2;
export const CLEAVE_CUT = 3;
export const CLEAVE_TARGET_TICKS = 3;
export const BALL_TARGET_TICKS = 4;
/** Ranged and magic reach (UNVERIFIED) and the 3 ticks to land (UNVERIFIED: recorded +4 on the player). */
export const DISTANT_REACH = 10;
export const DISTANT_HIT = 3;
export const BALL_LAND = 2;
export const BALL_LAND_DISTANCE = 3;
export const DRIP_LAND = 4;
export const DRIP_TICKS = 7;
export const DRIP_POOLS = 6;
export const RUPTURA_FUSE = 2;
export const RUPTURA_PLAYER_BLAST = 1;
export const RUPTURA_NPC_BLAST = 2;
export const RUPTURA_GONE = 4;
export const MIRROR_SHARE_TICKS = ARAXYTE_TURN;
export const MIRROR_GONE = 2;
/** His death animation to the corpse: 5 ticks (UNVERIFIED); araxytes go 2 after it, eggs crumble 1 and go 3 after. */
export const DEATH_TICKS = 5;
export const EGG_CRUMBLE_TICKS = 1;
export const ARAXYTES_GONE = 2;
export const EGGS_GONE = 3;
export const CYCLES_PER_TICK = 30;

/** Projectile shapes: start and end cycles (`base` + 10 a tile when the end depends on the distance), heights, slope. */
export const PROJ = {
  ranged: { spot: SPOT.ranged, start: 30, end: 120, startHeight: 296, endHeight: 50, slope: 35 },
  magic: { spot: SPOT.magic, start: 30, end: 120, startHeight: 69, endHeight: 50, slope: 35 },
  drip: { spot: SPOT.blob, start: 30, end: 120, startHeight: 170, endHeight: 30, slope: 35 },
  spray: { spot: SPOT.blob, start: 30, base: 90, startHeight: 170, endHeight: 0, slope: 35 },
  burst: { spot: SPOT.blob, start: 30, base: 90, startHeight: 254, endHeight: 0, slope: 35 },
  acidicDeath: { spot: SPOT.blob, start: 30, base: 90, startHeight: 140, endHeight: 0, slope: 35 },
  acidic: { spot: SPOT.acidic, start: 39, base: 39, startHeight: 32, endHeight: 64, slope: 16 },
} as const;
export const MAGIC_IMPACT_HEIGHT = 50;
export const SPRAY = { blobs: 9, spread: 2 } as const;
export const BURST = { blobs: 6, spread: 2, tries: 25 } as const;
export const ACIDIC_DEATH = { blobs: 13, spread: 4 } as const;

/** The three egg orders (W); the first egg's colour chooses the special (W). */
export const PATTERNS: Readonly<Record<'green' | 'white' | 'red', readonly Araxyte[]>> = {
  green: ['acidic', 'mirrorback', 'ruptura'],
  white: ['mirrorback', 'ruptura', 'acidic'],
  red: ['ruptura', 'acidic', 'mirrorback'],
};
export type Special = 'ball' | 'spray' | 'drip';
export const SPECIAL_OF: Readonly<Record<Araxyte, Special>> = { acidic: 'ball', mirrorback: 'spray', ruptura: 'drip' };

export const EGG_OPTION = 'araxxorEggs';
export const STYLE_OPTION = 'araxxorStyle';
export const COLOURS = ['Any', 'Green', 'White', 'Red'] as const;
export const STYLES = ['Auto', 'Ranged', 'Magic'] as const;

// ---- spawns ----

export function bossSpawn(): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'Araxxor', combatLevel: 890, tile: BOSS_TILE, size: SIZE.boss, standSeq: SEQ.idle, walkSeq: SEQ.walk,
    orientation: 1688, combat: { ...BOSS_COMBAT, defenceFloor: DEFENCE_FLOOR }, boss: true,
  };
}
export function eggSpawn(kind: Araxyte, tile: Tile): NpcSpawn {
  return {
    npcId: NPC.egg[kind], name: 'Egg', combatLevel: 0, tile, size: SIZE.egg, standSeq: SEQ.eggIdle, walkSeq: SEQ.eggIdle, orientation: 0, combat: EGG_COMBAT,
  };
}
export function araxyteSpawn(kind: Araxyte, tile: Tile, hp: number, orientation: number): NpcSpawn {
  return {
    npcId: NPC.araxyte[kind], name: `${kind[0]!.toUpperCase()}${kind.slice(1)} Araxyte`, combatLevel: 114, tile, size: SIZE.araxyte,
    standSeq: SEQ.araxyteIdle, walkSeq: SEQ.araxyteWalk, orientation, combat: ARAXYTE_COMBAT, hp, blocksNpcs: false,
  };
}
export const ballSpawn = (tile: Tile, orientation: number): NpcSpawn => ({
  npcId: NPC.ball, name: 'Acid ball', combatLevel: 0, tile, size: SIZE.ball, standSeq: SEQ.ballRoll, walkSeq: SEQ.ballRoll, orientation,
  combat: EGG_COMBAT, attackable: false, blocksNpcs: false,
});
export const corpseSpawn = (tile: Tile, orientation: number): NpcSpawn => ({
  npcId: NPC.corpse, name: 'Araxxor', combatLevel: 890, tile, size: SIZE.corpse, standSeq: SEQ.corpseIdle, walkSeq: SEQ.corpseIdle, orientation,
  combat: EGG_COMBAT, attackable: false, blocksNpcs: false,
});
