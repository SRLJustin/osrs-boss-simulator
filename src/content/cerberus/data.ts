// Cerberus, the hellhound Slayer boss of Cerberus' Lair under Taverley (docs/bosses/cerberus.md). Every id, tile, stat
// and timing with its source: R = recordings (replays/bosses/OSRS-Cerberus.bin, nine kills in the north room, ticks
// below are from it unless another file is named; OSRS-Cerberus-2.bin and -3.bin are the east room), C = the cache
// (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim / loc defs, map square 20,20 collision), W = the OSRS wiki
// ("Cerberus" oldid 15419104, "Cerberus/Strategies" oldid 15404645). UNVERIFIED = no recording or wiki number.

import type { NpcCombat, NpcSpawn, NpcTransform, Tile } from '../../shared';

/** The north room of the lair, map square 20,20 (C; R rebuild at zone 163,162). */
export const REGION = 5140;
const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Walkable floor of the north room (C collision: x 1295..1313, y 1307..1320, all open). */
export const ROOM = { x0: 1295, x1: 1313, y0: 1307, y1: 1320 } as const;
export const inRoom = (p: Tile): boolean => p.x >= ROOM.x0 && p.x <= ROOM.x1 && p.y >= ROOM.y0 && p.y <= ROOM.y1;

/** Her resting south-west tile (R add of 5863 at (1302,1314) on every kill) and the first tile inside the flames. */
export const BOSS_TILE = t(1302, 1314);
export const BOSS_SIZE = 5;
/** R t19-20: she stands up as the player runs in over (1303,1307); the sim starts the player there, centred. */
export const PLAYER_START = t(1304, 1308);

/** Npc forms (C names; R ids). */
export const NPC = { boss: 5862, sitting: 5863, soulRanged: 5867, soulMagic: 5868, soulMelee: 5869 } as const;

/** Cerberus seqs (C defs, framemap 367; R ids on the matching events). 4492 (fire breath) is in no recording: the magic attack sends no seq. */
export const SEQ = {
  stand: 4484, sit: 4485, rise: 4486, walk: 4488, defend: 4489, ranged: 4490, bite: 4491, lava: 4493, howl: 4494, death: 4495,
} as const;
/** Summoned soul seqs (C defs, framemap 230): stand 8526, glide 8527; R magic soul 8529, ranged soul 8530, the melee soul flies in as projectile 1248 with no seq. */
export const SOUL_SEQ = { stand: 8526, walk: 8527, magic: 8529, ranged: 8530 } as const;

export const SPOT = {
  magicShot: 1242, magicHit: 1243, rangedHit: 1244, rangedShot: 1245, pool: 1246, flame: 1247,
  soulMelee: 1248, soulMagic: 100, soulMagicHit: 101, soulRanged: 34,
} as const;

/** The flames across the entrance (R loc_add 23105 "Flames" at (1303..1305,1306) shape 10 rotation 3 when she stands; loc_del 3 ticks after her death seq). */
export const FIREWALL_LOC = 23105;
export const FIREWALL_TILES: readonly Tile[] = [t(1303, 1306), t(1304, 1306), t(1305, 1306)];
export const FIREWALL_SHAPE = 10;
export const FIREWALL_ROTATION = 3;

/** Synths (R synth_sound): magic launch 162, magic impact 163 delayed to the flight end; souls 10028 / 10029 / 10027 (the last two 10 cycles in). */
export const SOUND = { magicLaunch: 162, magicImpact: 163, soulMelee: 10028, soulMagic: 10029, soulRanged: 10027 } as const;
export const SOUL_SOUND_DELAY = 10;
/** Area sounds at her centre tile: [id, range] (R sound_area on the howl and spray ticks). */
export const AREA_SOUND = { howl: [1736, 12], lava: [3714, 8] } as const;

/** Overhead text (R say on the howl and spray ticks). */
export const SAY = { howl: 'Aaarrrooooooo', lava: 'Grrrrrrrrr' } as const;

// ---- stats (C npc def levels 220 / 100 / 220 / 600 / 220 / 220; W infobox) ----

export const BOSS_HP = 600;
/** W: 6 ticks; R 6 between plain attacks on every kill. */
export const ATTACK_SPEED = 6;
/** W: aggressive +50 melee / ranged / magic; melee defence stab 50 slash 100 crush 25, magic 65, ranged 100. */
export const BOSS_COMBAT: NpcCombat = {
  hitpoints: BOSS_HP, attack: 220, strength: 220, defence: 100, ranged: 220, magic: 220,
  defenceBonus: { stab: 50, slash: 100, crush: 25, magic: 65, ranged: 100 },
  attackBonus: 50, attackBonuses: { melee: 50, ranged: 50, magic: 50 }, attackSpeed: ATTACK_SPEED,
};
/** Souls (C levels; never attackable, W "They cannot be harmed"). */
export const SOUL_COMBAT: NpcCombat = {
  hitpoints: 90, attack: 105, strength: 1, defence: 90, ranged: 105, magic: 105,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
};

/** W: every style hits up to 23 (R unprotected splats 9..23). */
export const MAX_HIT = 23;
/** W: an unprotected soul hits 30, 22 with an elysian spirit shield worn. */
export const SOUL_DAMAGE = 30;
export const SOUL_DAMAGE_ELYSIAN = 22;
/** W: a protected soul drains 30 prayer, 15 with a spectral spirit shield, 20 with Ward of Arceuus, 10 with both (R 15-16 a soul with the spectral worn; OSRS-Cerberus-2 t217 / t219 / t221 20 each after Ward of Arceuus). */
export const SOUL_DRAIN = { base: 30, spectral: 15, ward: 20, both: 10 } as const;
export const ELYSIAN = 12817;
export const SPECTRAL = 12821;
/** W: a pool hits 10 on the tile it lands on (R exactly 10 on 4 of 4), then 15 every 2 ticks to a player standing in it (W "Standing on a pool after it spawns deals 15 damage every two ticks"). */
export const POOL_LAND_DAMAGE = 10;
export const POOL_MAX = 15;

// ---- timings (R) ----

/** Rise seq at T0, the attackable form (and the flames) at T0+3 as a transformation of the same npc, the triple's magic shot at T0+5 (R 7 of 9 kills; t20 / 23 / 26 is the +6 one). */
export const RISE_TO_STAND = 3;
export const RISE_TO_FIRST_TURN = 4;
/** Ticks from her appearing (the fight start) to her rise with the player already in the room (R: 8 of 8 respawns, add t128 -> rise t131 ... t883 -> t886). */
export const WAKE_DELAY = 3;

/** Her turn count: the triple on turn 1 and every 10th after, souls every 7th below 400 hp, lava every 5th below 200 (W Attack pattern; R 9 kills agree). */
export const TRIPLE_EVERY = 10;
export const SOULS_EVERY = 7;
export const LAVA_EVERY = 5;
export const SOULS_BELOW = 400;
export const LAVA_BELOW = 200;
/** W: a 10% chance she skips a due soul or lava turn for a plain attack (R t178 a due souls turn at 210 hp and t410 a due lava turn at about 16 hp were plain shots). */
export const SPECIAL_SKIP = 0.1;

/** Triple: magic 1 tick after the turn, ranged 3 later, the bite 3 after that, her next turn 6 after the bite (R every triple: t26 / 29 / 32, next t38; after a plain attack the magic comes 7 ticks on, t410 -> t417). W says 2 ticks apart; R shows 3. */
export const TRIPLE = { magic: 1, ranged: 4, melee: 7, next: 13 } as const;
/** Her next turn after a howl or a spray (R +8 on every one: t68 -> t76, t738 -> t746). */
export const SPECIAL_NEXT = 8;

/** Shot flights (R map_projanim_v2): magic start 60 end 60 + 30 a tile, ranged start 30 end 30 + 30 a tile; both 256 -> 124 high, slope 16, progress 32. */
export const SHOT = { startHeight: 256, endHeight: 124, slope: 16, progress: 32 } as const;
export const magicEnd = (d: number): number => 60 + 30 * d;
export const rangedEnd = (d: number): number => 30 + 30 * d;
/** The splat lands end / 30 ticks after the launch (R 122 of 122 shots); the prayer counts at the launch (R 38 shots prayed at launch and dropped before landing: all 0). */
export const flightTicks = (end: number): number => Math.floor(end / 30);
/** Hit spotanim heights (R spotanim on the player: 1243 at 0, 1244 at 5). */
export const HIT_HEIGHT = { magic: 0, ranged: 5 } as const;

/**
 * Her three heads, as [ranged, middle, magic] offsets from her SW tile, for the 8-way direction she faces (angle from
 * her centre to the player, rounded to 45 degrees). R: 149 of 149 shots and flames in the three recordings fit this
 * table (S, SE, E, W and SW measured); on a diagonal the middle head sits one tile in from the corner (R t953 lava from (3,1) facing SE). Facing
 * N the magic head is the east one (R OSRS-Cerberus-2 t163 / t166, the only north shots). NE and NW are UNVERIFIED
 * (no recorded shot): magic at the counter-clockwise end like the other sides.
 */
const HEADS: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  S: [[0, 0], [2, 0], [4, 0]], SE: [[2, 0], [3, 1], [4, 2]], E: [[4, 0], [4, 2], [4, 4]], NE: [[4, 2], [3, 3], [2, 4]],
  N: [[0, 4], [2, 4], [4, 4]], NW: [[2, 4], [1, 3], [0, 2]], W: [[0, 4], [0, 2], [0, 0]], SW: [[0, 2], [1, 1], [2, 0]],
};
const DIRS = ['E', 'NE', 'N', 'NW', 'W', 'SW', 'S', 'SE'] as const;

/** The 8-way direction from her centre to a tile (S when on it). */
export function facing(boss: Tile, p: Tile): string {
  const dx = p.x - (boss.x + (BOSS_SIZE >> 1)), dy = p.y - (boss.y + (BOSS_SIZE >> 1));
  if (dx === 0 && dy === 0) return 'S';
  return DIRS[((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8]!;
}

/**
 * Head tiles [ranged, middle, magic] toward `faced`: the player's tile as she saw it on her previous tick (her face
 * turns a tick behind: R 149 of 149 fit that tile, 145 of 149 the tile at the launch).
 */
export function heads(boss: Tile, faced: Tile): Tile[] {
  return HEADS[facing(boss, faced)]!.map(([dx, dy]) => t(boss.x + dx, boss.y + dy));
}

/** The tile a shot leaves from (magic or ranged head); its flight counts Chebyshev tiles from there (R 122 of 122). */
export function shotSource(boss: Tile, faced: Tile, magic: boolean): Tile {
  return heads(boss, faced)[magic ? 2 : 0]!;
}
export const chebyshev = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Chebyshev tiles from her 5x5 footprint to a tile (0 under her). */
export function fromFootprint(boss: Tile, p: Tile): number {
  const dx = p.x < boss.x ? boss.x - p.x : p.x > boss.x + BOSS_SIZE - 1 ? p.x - boss.x - BOSS_SIZE + 1 : 0;
  const dy = p.y < boss.y ? boss.y - p.y : p.y > boss.y + BOSS_SIZE - 1 ? p.y - boss.y - BOSS_SIZE + 1 : 0;
  return Math.max(dx, dy);
}

// ---- summoned souls (R 9 howls) ----

/** Souls appear on the howl tick 15 tiles north of her resting tile (not her current one), at x +1 / +2 / +3, and move 1 tile a tick to 6 north of it (R: at y 1324 on H+5, 1320 on H+9; OSRS-Cerberus-3 t83 added at (1367..1369, 1265) with her moved off her rest tile). */
export const SOUL_RISE_DY = 15;
export const SOUL_STOP_DY = 6;
export const SOUL_DX = [1, 2, 3] as const;
/** West to east, one attack every 2 ticks from 12 ticks after the howl (R 27 of 27: H+12, H+14, H+16). */
export const SOUL_FIRST = 12;
export const SOUL_GAP = 2;
/** A soul turns back north 3 ticks after its attack (R t80 -> t83 etc.) and is gone when back at its rise row (UNVERIFIED: R loses them out of view). */
export const SOUL_LEAVE = 3;
/** Soul flights (R): melee 1248 start 0, end 15 a tile, 100 -> 100, slope 50, progress 50; magic 100 / ranged 34 start 30, end 30 + 10 a tile, 120 -> 100, slope 40, progress 0. */
export const SOUL_FLIGHT = {
  melee: { start: 0, perTile: 15, base: 0, startHeight: 100, endHeight: 100, slope: 50, progress: 50 },
  missile: { start: 30, perTile: 10, base: 30, startHeight: 120, endHeight: 100, slope: 40, progress: 0 },
} as const;
/** The magic soul's impact on the player (R spotanim 101 height 100, delayed to the flight end). */
export const SOUL_HIT_HEIGHT = 100;

// ---- lava (R 9 sprays) ----

/**
 * Three flames, one from each head: the ranged head's at the player's tile (R 9 of 9 sprays), the other two at random
 * tiles 2 or 3 tiles (Chebyshev) from the player, under her allowed (R 18 of 18 random pools, offsets -3..3 with
 * none at 0 or 1; t507 one landed on her SW tile).
 */
export const POOL_SPREAD = 3;
export const POOL_MIN = 2;
/** Flame flight (R): start 20, end 30 a tile from her footprint (not from its head: R 27 of 27, 21 of 27 from the head), 128 -> 0, slope 100, progress 0; the pool lands end / 30 ticks on. */
export const FLAME = { start: 20, startHeight: 128, endHeight: 0, slope: 100, progress: 0 } as const;
export const flameEnd = (d: number): number => 30 * d;
/** The pool anim 1246 is sent again on the landing tick, 3 ticks after and every 2 ticks to landing + 13; on landing + 14 the flame 1247 plays on the tile as it goes out (R every pool of 9 sprays while she lives, 27 of 27). */
export const POOL_REPLAYS = [0, 3, 5, 7, 9, 11, 13] as const;
export const POOL_OUT = 14;
/** Ticks a pool burns after landing (to its going-out anim, R), and the 2-tick damage phase (UNVERIFIED: no recorded player stood in one). */
export const POOL_LIFE = 14;
export const POOL_TICK = 2;

// ---- the player under her ----

/** A player under her at the start of her tick: she steps one tile out of the way and her turn waits (R OSRS-Cerberus.bin t24, -2 t170, -3 t37 / t68 / t69: W, N, N, W, W; turn t70 held a tick). The direction rule is UNVERIFIED: the sim picks a random side. */
export const UNDER_STEPS: readonly (readonly [number, number])[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

// ---- death (R t110 last hit, t111 death seq, t114 removed with the flames) ----

export const DEATH_SEQ_DELAY = 1;
export const DESPAWN_AFTER_DEATH = 4;

/** Her attackable form: R t23 the sitting npc transforms to 5862 (same index, Attack op on, her seq cleared). */
export const STANDING_FORM: NpcTransform = { npcId: NPC.boss, standSeq: SEQ.stand, attackable: true, boss: true };

/** The sitting form before she rises: no Attack op (C 5863 ops empty). */
export function sittingSpawn(): NpcSpawn {
  return {
    npcId: NPC.sitting, name: 'Cerberus', combatLevel: 318, tile: BOSS_TILE, size: BOSS_SIZE, standSeq: SEQ.sit, walkSeq: SEQ.walk,
    orientation: 0, combat: BOSS_COMBAT, attackable: false,
  };
}

export type SoulStyle = 'melee' | 'magic' | 'ranged';
export const SOUL_NPC: Readonly<Record<SoulStyle, number>> = { melee: NPC.soulMelee, magic: NPC.soulMagic, ranged: NPC.soulRanged };
/** C combat levels: melee soul 79, the other two 96. */
const SOUL_LEVEL: Readonly<Record<SoulStyle, number>> = { melee: 79, magic: 96, ranged: 96 };

export function soulSpawn(style: SoulStyle, tile: Tile): NpcSpawn {
  return {
    npcId: SOUL_NPC[style], name: 'Summoned Soul', combatLevel: SOUL_LEVEL[style], tile, size: 1, standSeq: SOUL_SEQ.stand,
    walkSeq: SOUL_SEQ.walk, orientation: 0, combat: SOUL_COMBAT, attackable: false, blocksNpcs: false,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 4495 CERBERUS_DEATH). */
export const STAGE_SEQ = { despawn: 4495 } as const;
