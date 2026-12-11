// TzTok-Jad (Fight Caves wave 63) numbers. Every value cites docs/bosses/jad.md by section.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export const REGION = 9551;
/** World SW tile of region 9551 (jad.md 8). */
export const BASE_X = 2368;
export const BASE_Y = 5056;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Npc ids (jad.md 1). */
export const JAD_ID = 3127;
export const HEALER_ID = 3128;

/** Jad seqs (jad.md 2). */
export const SEQ = {
  stand: 2650,
  walk: 2651,
  magic: 2656,
  ranged: 2652,
  melee: 2655,
  block: 2653,
  death: 2654,
} as const;

/** Yt-HurKot seqs (jad.md 6.3). */
export const HEALER_SEQ = {
  stand: 2636,
  walk: 2634,
  heal: 2639,
  attack: 2637,
  block: 2635,
  death: 2638,
} as const;

/** Spotanims (jad.md 2, 6.3). */
export const SPOT = {
  magicLaunch: 447,
  magicTravel: 448,
  magicFollow: 449,
  magicEnd: 450,
  rockSmash: 451,
  impact: 157,
  heal: 444,
} as const;
/** Spot 444 height on Jad [REC 1468 of 1516 spot 444 at h=256]. */
export const HEAL_SPOT_HEIGHT = 256;
/** Spot 444 height on a Yt-HurKot healed by itself or a neighbour (jad.md 6.3: 7 of 7 in 3276). */
export const HEALER_HEAL_SPOT_HEIGHT = 64;

/** Synth sounds (jad.md 2, 6.3). 163 also plays on magic, delayed to the head projectile's end (2 + 8d; recorded 31/31). 410 = Jad hurt, on every splat
 * from the player (block seq 2653 ticks, and with 409 on the death tick). Yt-HurKot: 608 with each attack (31/31), 610 on each
 * splat from the player (26/26), 167 with each heal on a Yt-HurKot (7/7; none on a heal of Jad). */
export const SOUND = {
  magicCast: 159, magicLaunch: 162, rangedLand: 163, melee: 408, death: 409, hurt: 410,
  healerAttack: 608, healerHurt: 610, healerHeal: 167,
} as const;

/** Magic projectiles: id, start cycle, end cycle = endBase + 8 * d (jad.md 2). Packet units. */
export const MAGIC_PROJECTILES: readonly { readonly id: number; readonly start: number; readonly endBase: number }[] = [
  { id: SPOT.magicTravel, start: 2, endBase: 2 },
  { id: SPOT.magicFollow, start: 6, endBase: 6 },
  { id: SPOT.magicEnd, start: 10, endBase: 12 },
];
export const PROJ = { slope: 16, progress: 32, startHeight: 512, endHeight: 124 } as const;
export const LAUNCH_HEIGHT = 512;
export const SMASH_HEIGHT = 92;
/** Ranged impact spotanim delay on the player, cycles (jad.md 2). */
export const RANGED_IMPACT_DELAY = 60;

/** Timing in ticks (jad.md 3). */
export const ATTACK_SPEED = 8;
export const MELEE_SPEED = 4;
export const FIRST_ATTACK = 4;
/** The prayer read and magic launch, ticks after the anim (jad.md 4). */
export const READ_OFFSET = 3;
/** Ranged splat, ticks after the anim (jad.md 3.1). */
export const RANGED_HIT = 5;
export const DESPAWN_AFTER_DEATH = 6;
export const HEALERS_DESPAWN_AFTER_JAD = 3;
/** Attack range in tiles, edge to edge (jad.md 5, wiki "up to 15 tiles"). */
export const ATTACK_RANGE = 15;

/** Magic hit tick offset from T+3 for launch-to-player distance d (jad.md 3.1). */
export function magicHitDelay(d: number): number {
  return Math.floor((2 + 8 * d) / 30);
}

/** Max hits (jad.md 5, wiki). */
export const MAX_HIT = { melee: 97, ranged: 97, magic: 95 } as const;

/** Wiki TzTok-Jad: stats 250/640/960/480/480/960 (hp/att/str/def/mag/rng), all defence bonuses 0, magic attack
 * +60 (one attackBonus field per npc, so 0 here). */
export const JAD_COMBAT: NpcCombat = {
  hitpoints: 250,
  attack: 640,
  strength: 960,
  defence: 480,
  ranged: 960,
  magic: 480,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 },
  attackBonus: 0,
  attackSpeed: ATTACK_SPEED,
};

/** Spawn points, SW tile of the 5x5 (jad.md 8). */
export const SPAWNS: Readonly<Record<string, Tile>> = {
  Centre: t(2398, 5086),
  South: t(2403, 5071),
  SW: t(2378, 5071),
  NW: t(2378, 5106),
  SE: t(2418, 5081),
};

/** A wave-62 end tile seen in the recordings (jad.md 8). */
export const PLAYER_START = t(2396, 5083);

export function jadSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: JAD_ID,
    name: 'TzTok-Jad',
    combatLevel: 702,
    tile,
    size: 5,
    standSeq: SEQ.stand,
    walkSeq: SEQ.walk,
    orientation: 0, // spawns facing south (jad.md 8)
    combat: JAD_COMBAT,
    boss: true,
  };
}

/** Yt-HurKot (FC): wiki stats 60/140/100/60/120/120, magic and ranged defence +100, crush max 14, 4 ticks. */
export const HEALER_COMBAT: NpcCombat = {
  hitpoints: 60,
  attack: 140,
  strength: 100,
  defence: 60,
  ranged: 120,
  magic: 120,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 100, ranged: 100 },
  attackBonus: 0,
  attackSpeed: 4,
};
export const HEALER_MAX_HIT = 14;
export const HEALER_COUNT = 4;
/** First healer attack after the first hit on it, then every 4 ticks (jad.md 6.3). */
export const HEALER_FIRST_ATTACK = 2;
export const HEAL_EVERY = 4;
/**
 * FC heal: +5 per healer every 4 ticks, only from a tile touching Jad (jad.md 6.3: 3276 14 of 14 Jad heals at edge
 * distance 1, none from 3..9). A healer fighting the player never heals Jad; its heal goes to the most hurt
 * Yt-HurKot touching it or itself, +5 with a heal splat (3276 t18883, t18886; 83 t8775, t8787).
 */
export const HEAL_AMOUNT = 5;
/** A fighting healer out of melee reach of the player this many ticks goes back to Jad (jad.md 6.3: 3276 t18865 -> t18869). */
export const HEALER_GIVE_UP = 4;
export const HEALER_DESPAWN_AFTER_DEATH = 4;
/** Healers spawn on a hit landing while Jad's hp before it is below this (jad.md 6.1). */
export const HEALER_HP = 150;

/** The four FC healer spawn boxes, inclusive (jad.md 6.2). */
export const HEALER_BOXES: readonly { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number }[] = [
  { x0: 2377, x1: 2379, y0: 5071, y1: 5072 },
  { x0: 2378, x1: 2379, y0: 5105, y1: 5106 },
  { x0: 2402, x1: 2404, y0: 5071, y1: 5072 },
  { x0: 2417, x1: 2418, y0: 5080, y1: 5082 },
];

export function healerSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: HEALER_ID,
    name: 'Yt-HurKot',
    combatLevel: 108,
    tile,
    size: 1,
    standSeq: HEALER_SEQ.stand,
    walkSeq: HEALER_SEQ.walk,
    orientation: 0,
    combat: HEALER_COMBAT,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 2654 LORDMAGMUS_DEATH). */
export const STAGE_SEQ = { despawn: 2654 } as const;
