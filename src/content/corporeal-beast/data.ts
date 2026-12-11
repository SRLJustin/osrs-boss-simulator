// Corporeal Beast numbers (docs/bosses/corporeal-beast.md). Sources: [CACHE] = cache dumps (npc, seq, spotanim defs,
// region 11842 collision), [W page oldid] = the wiki fetched 2026-12-11 (Corporeal_Beast 15422659,
// Corporeal_Beast/Strategies 15399011, Dark_energy_core 15319904, Corpbane_weapons 15360288), [R] = the five
// recordings `replays/community/bosses/OSRS-CorporealBeast-{3349,3358,3359,3365}-rev235-GridMaster` and
// `replays/community/combat/OSRS-CorpBeast-3356-rev235-GridMaster` (227 kills, counts in the doc), [R3365 tN] = one tick
// of the 3365 file. UNVERIFIED = no recording or wiki number covers it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Corporeal Beast's Lair, map square (46 << 8 | 66) [CACHE]; the cave floor is plane 2 [R]. */
export const REGION = 11842;
export const PLANE = 2;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/**
 * The beast's room [CACHE collision]: x 2973..2998, y 4243..4268; the passage west of x 2972 is the entrance lobby.
 * FLOOR rows are the walkable tiles, top row y 4268, first column x 2960.
 */
export const ROOM = { x0: 2973, x1: 2998, y0: 4243, y1: 4268 } as const;
export const FLOOR_BASE = { x: 2960, y: 4243 } as const;
export const FLOOR: readonly string[] = [
  '#########################...####################',
  '#######################.......##################',
  '#######################........#################',
  '######################..........################',
  '####################.............###############',
  '##################..................############',
  '################.....................###########',
  '##############........................##########',
  '##############.........................#########',
  '#######....###.........................#########',
  '######......#..........................#########',
  '######......#..........................#########',
  '#####.......#..........................#########',
  '####........#..........................#########',
  '####........#..........................#########',
  '####.......###.........................#########',
  '#####.....####.........................#########',
  '#####....######........................#########',
  '#################......................#########',
  '###################....................#########',
  '####################..................##########',
  '####################.................###########',
  '####################................############',
  '#####################..............#############',
  '#####################............###############',
  '#######################..##....#################',
];
export const inRoom = (p: Tile): boolean => p.x >= ROOM.x0 && p.x <= ROOM.x1 && p.y >= ROOM.y0 && p.y <= ROOM.y1;

export const NPC = { corp: 319, core: 320 } as const;

/** Seqs [CACHE]: all of the beast's share framemap 304; the core's 1688 / 1689 framemap 354. */
export const SEQ = {
  stand: 1678, walk: 1684, defend: 1677, death: 1676,
  /** Cast seq per spell on the same tick [R: 1679 -> 315 x816, 1680 -> 316 x815, 1681 -> 314 x778, 0 mismatches]. */
  aoe: 1679, high: 1680, drain: 1681,
  /** The two claw swipes [R: 1682 x2, 1683 x3]. */
  claw1: 1682, claw2: 1683,
  /** The stomp, 30 cycles [CACHE; R3365 t9704]. */
  stomp: 1686,
  coreStand: 1688,
  /** The core's jump [R: on the launch tick of 84 of 84 jumps checked]. */
  coreJump: 1689,
} as const;

/** Spotanims [CACHE names, R]. */
export const SPOT = {
  drain: 314, aoe: 315, high: 316,
  /** On the beast with the stomp, height 0 [R3365 t9704]. */
  stomp: 318,
  /** The core in flight (throw and jump). */
  core: 319,
  /** Splash on the AoE and split tiles [R]. */
  splash: 1836,
} as const;

/** The core's jump sound: area sound at the core's tile, range 4, on the launch tick [R: 84 of 84 jumps checked]. */
export const SOUND = { coreJump: 3901 } as const;
export const CORE_JUMP_SOUND_RANGE = 4;

export const SIZE = { corp: 5, core: 1 } as const;

/**
 * Levels [CACHE stats 320 att / 310 def / 320 str / 2000 hp / 150 rng / 350 mag = W]; bonuses [W Corporeal_Beast]:
 * +50 melee attack, +0 magic; defence stab +25, slash +200, crush +100, magic +150, ranged +230 / +230 / +100.
 */
export const CORP_COMBAT: NpcCombat = {
  hitpoints: 2000, attack: 320, strength: 320, defence: 310, ranged: 150, magic: 350,
  attackBonus: 50, attackBonuses: { melee: 50, ranged: 0, magic: 0 },
  defenceBonus: { stab: 25, slash: 200, crush: 100, magic: 150, ranged: 230 },
  rangedDefence: { light: 230, standard: 230, heavy: 100 },
  attackSpeed: 4,
};

/** Dark energy core [CACHE 1 att / 20 def / 1 str / 25 hp / 1 rng / 1 mag = W]; defence +10 melee and ranged, -5 magic [W]. */
export const CORE_COMBAT: NpcCombat = {
  hitpoints: 25, attack: 1, strength: 1, defence: 20, ranged: 1, magic: 1,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  defenceBonus: { stab: 10, slash: 10, crush: 10, magic: -5, ranged: 10 },
  attackSpeed: 2,
};

/** Max hits [W Corporeal_Beast/Strategies "Attack styles"]. */
export const MAX_HIT = { melee: 33, high: 65, drain: 55, aoe: 40, aoeAdjacent: 30, split: 30, splitAdjacent: 20 } as const;
/** Protect from Magic takes a third off every magic attack; Protect from Melee blocks the claw [W Strategies]. */
export const prayedMax = (max: number): number => Math.floor((max * 2) / 3);

/**
 * Attack speed 4 [W; R: 2063 of the 2103 gaps of 3 or 4 ticks between attacks]. The wiki adds "it can occasionally attack
 * 3 ticks after its last": 40 of 2103 gaps [R] = 1 in 53. What decides the short gap is UNVERIFIED; the sim rolls it.
 */
export const ATTACK_SPEED = 4;
export const QUICK_ATTACK_ONE_IN = 53;
/** First attack 1 tick after the beast appears with players in the room [R: 225 of 236 respawns]. */
export const FIRST_ATTACK = 1;

/**
 * Attack choice [W Strategies]: in melee reach melee 40%, each magic 20%; out of reach each magic 1/3. Melee reach = a
 * tile straight beside the 5x5, the splat on the claw's tick [R3365 t4411; the other four claws in [R] were at other
 * players, so diagonal reach is UNVERIFIED]. A player under the beast gets no attack, only the stomp: UNVERIFIED, the one
 * sample [R3365 t9699-9705] is a respawn on top of the recorder (no attack t9699-9703 while he stepped a tile a tick
 * round under him, stomp t9704, a cast t9705 once the player was out); the sim's beast does not step.
 */
export type Attack = 'melee' | 'high' | 'drain' | 'aoe';
export function pickAttack(inReach: boolean, roll: number): Attack {
  if (inReach) return roll <= 1 ? 'melee' : roll === 2 ? 'high' : roll === 3 ? 'drain' : 'aoe';
  return roll === 0 ? 'high' : roll === 1 ? 'drain' : 'aoe';
}

/**
 * Magic projectiles [R: 2409 launches, 0 exceptions]: source = the target tile clamped into the inner 3x3 of the 5x5 (no
 * actor), launch cycle 21, end cycle 21 + 10 x max(1, chebyshev(source, target)), heights 190 -> 124 (the AoE's
 * 190 -> 0), angle 10, progress 127. The splat (314 / 316) lands on cast + floor(end / 30) [R: the first splat after
 * 1160 of 1582 casts at the recorder; the other 422 had an earlier splat from another source, none a later one].
 */
export const MAGIC_FLIGHT = { start: 21, base: 21, perTile: 10, startHeight: 190, endHeight: 124, aoeEndHeight: 0, slope: 10, progress: 127 } as const;
export const magicEnd = (d: number): number => MAGIC_FLIGHT.base + MAGIC_FLIGHT.perTile * Math.max(1, d);
export const landTicks = (end: number): number => Math.max(1, Math.floor(end / 30));
export function sourceTile(sw: Tile, target: Tile): Tile {
  return { x: Math.min(Math.max(target.x, sw.x + 1), sw.x + 3), y: Math.min(Math.max(target.y, sw.y + 1), sw.y + 3), plane: sw.plane };
}

/**
 * The AoE (315 at the target's tile) [R: 816 casts]: on the landing tick (cast + floor(end / 30)) a splash on the tile and
 * six splits (815 of 816), each to its own tile of the 7x7 round it (distances 1 / 2 / 3 seen 843 / 1636 / 2411 times =
 * the 8 / 16 / 24 tiles of each ring), launch 10, end 31 + 10 x d, heights 0 -> 0, angle 30, progress 0, with a splash
 * there delayed to the split's end. Its own 3x3 hits on the landing tick + 1 [R: 806 of 807 with the recorder standing on
 * the tile]; a split whose 3x3 holds the player hits on landing + 2 + floor(end / 30) [R: 547 of 547 casts with d = 1
 * splits beside the recorder, one splat each on landing + 3]; d = 2 / 3 splits follow the same rule, UNVERIFIED (no
 * sample).
 */
export const AOE = { splits: 6, radius: 3 } as const;
export const SPLIT_FLIGHT = { start: 10, base: 31, perTile: 10, height: 0, slope: 30, progress: 0 } as const;
export const splitEnd = (d: number): number => SPLIT_FLIGHT.base + SPLIT_FLIGHT.perTile * d;
export const AOE_HIT_AFTER_LAND = 1;
export const splitHitAfterLand = (end: number): number => 2 + Math.floor(end / 30);

/**
 * Drain [W Strategies]: a hit that lands drains Magic or Prayer by 1 or 2 and heals the beast by half the damage, rounded
 * down. The message comes on the splat tick [R: Prayer 54, Magic 42].
 */
export const DRAIN = { min: 1, max: 2 } as const;
export const DRAIN_MESSAGE = { prayer: 'Your Prayer has been slightly drained!', magic: 'Your Magic has been slightly drained!' } as const;

/**
 * Stomp [W Strategies]: a 7-tick timer; a player under the beast takes 30-51, not prayable. Seq 1686, spotanim 318 and
 * the splat and message on one tick, read from the tile the player stood on at the tick's start [R3365 t9704, the only
 * sample: 5 ticks after the beast's spawn, the recorder under him from t9697 to t9703]. The first check 5 ticks after the
 * spawn comes from that one sample; an attack due on the stomp tick waiting a tick is UNVERIFIED (one seq per tick).
 */
export const STOMP = { every: 7, first: 5, min: 30, max: 51 } as const;
export const STOMP_MESSAGE = "You get trampled under the Beast's massive legs.";

/**
 * Dark energy core [W Dark_energy_core, Strategies]: a 1 in 8 roll when the beast takes a hit of 32 or more and when it
 * attacks below 1,000 hp. It comes out on an attack tick in place of the attack and the next attack is 4 ticks later
 * [R: 90 of 93 throws 4 ticks after an attack, 0 on the same tick as one; W "the attack timer is reset to 4 ticks"].
 */
export const CORE_SPAWN = { oneIn: 8, minHit: 32, hpBelow: 1000 } as const;
/**
 * The throw [R: 93 throws]: projectile 319 from the beast's SW tile, launch 0, end 105 (68) or 55 (25, no distance rule),
 * heights 190 -> 0, angle 5, progress 127; the core appears 2 ticks later on end 105, 1 on end 55 (93 of 93). Its tile:
 * offsets from the beast's SW x -4..5, y -4..8 [R range], open floor in the room.
 */
export const THROW = { start: 0, ends: [105, 55] as const, shortOneIn: 4, startHeight: 190, endHeight: 0, slope: 5, progress: 127 } as const;
export const throwTicks = (end: number): number => (end === 55 ? 1 : 2);
export const THROW_BOX = { dx0: -4, dx1: 5, dy0: -4, dy1: 8 } as const;
/**
 * The core's 2-tick clock [W "every 2 ticks"; R: first siphon 1 or 2 ticks after it lands (84 of 106), the next jump 1
 * or 2 ticks after (84 of 84)]: on each beat a player in its 3x3 is siphoned, else it jumps to the player.
 * Siphon [R: 314 siphons on the recorder]: 5..10 damage (the wiki says 5-13; nothing above 10 in 314), the beast healed
 * by half rounded down on the same tick, the message on that tick.
 */
export const CORE_BEAT = 2;
export const SIPHON = { min: 5, max: 10 } as const;
export const SIPHON_MESSAGE = 'The dark core creature steals some life from you for its master.';
/**
 * A jump [R: 86 jumps; seq and sound checked on 84]: seq 1689 on the core and sound 3901, projectile 319 from its tile, launch 30, end 105 when the
 * target is 6 tiles or nearer, else 155, heights 100 -> 0, angle 15, progress 0; the core is removed the next tick and
 * appears on the target tile 3 ticks after the launch (end 105) or 4 (end 155), 86 of 86.
 */
export const JUMP = { start: 30, near: 105, far: 155, nearMax: 6, startHeight: 100, endHeight: 0, slope: 15, progress: 0 } as const;
export const jumpEnd = (d: number): number => (d <= JUMP.nearMax ? JUMP.near : JUMP.far);
export const jumpTicks = (end: number): number => (end === JUMP.near ? 3 : 4);
/** A killed core is removed 3 ticks after the killing hit, no death seq. UNVERIFIED (no sample in these files). */
export const CORE_DESPAWN = 3;

/** Death seq 1676, removed 6 ticks later [R: 227 of 227 kills]. */
export const CORP_DESPAWN = 6;

/**
 * 50% less damage from everything but magic and a corpbane weapon on a stab style [W Corporeal_Beast "Fight overview",
 * Corpbane_weapons]. Ids [CACHE item names]: every spear and halberd of the wiki list, their poisoned versions, Guthan's
 * warspear and its charges, Osmumten's fang (and ornament), Thunder khopesh, Sunspear, King's barrage.
 */
export const CORPBANE: ReadonlySet<number> = new Set([
  1237, 1239, 1241, 4580, 1243, 1245, 1247, 1249, 5016, 4158, 11824, 22610, 33722,
  1251, 1253, 1255, 4582, 1257, 1259, 1261, 1263, 5704, 5706, 5708, 5734, 5710, 5712, 5714, 5716,
  5718, 5720, 5722, 5736, 5724, 5726, 5728, 5730,
  4726, 4910, 4911, 4912, 4913,
  3190, 3192, 3194, 3196, 6599, 3198, 3200, 3202, 3204, 23987, 29796,
  26219, 27246, 30388, 33251,
]);

/** Starts. Entrance = the tile the cave entrance puts a player on [R3365 t13]; Beside him = a side tile west of him. */
export type StartMode = 'Entrance' | 'Beside him';
export const START_MODES: readonly StartMode[] = ['Entrance', 'Beside him'];
/** The beast's spawn (SW tile), facing west [R: 199 of 238 adds on (2993, 4254), the rest a tile off; spawnangle west]. */
export const CORP_TILE = t(2993, 4254);
export const STARTS: { readonly [M in StartMode]: Tile } = { Entrance: t(2974, 4256), 'Beside him': t(2992, 4256) };

export function corpSpawn(): NpcSpawn {
  return {
    npcId: NPC.corp, name: 'Corporeal Beast', combatLevel: 785, tile: CORP_TILE, size: SIZE.corp,
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 512, combat: CORP_COMBAT, boss: true,
  };
}

/** The core never walks; players may stand on it (siphoned there) [R], so it blocks no one. */
export function coreSpawn(tile: Tile, hp?: number): NpcSpawn {
  return {
    npcId: NPC.core, name: 'Dark energy core', combatLevel: 75, tile, size: SIZE.core, standSeq: SEQ.coreStand, walkSeq: -1,
    orientation: 0, combat: CORE_COMBAT, blocksNpcs: false, ...(hp === undefined ? {} : { hp }),
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 1676 CORPBEAST_DEATH). */
export const STAGE_SEQ = { despawn: 1676 } as const;
