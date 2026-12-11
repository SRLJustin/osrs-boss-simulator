// Zalcano, the demon in the prison under Prifddinas (docs/bosses/zalcano.md). Every id, tile, stat and timing with its
// source: R = replays/bosses/OSRS-ZalcanoSolo25min.bin (one solo session, 9 standing / downed cycles and a kill,
// transcript ticks 0..2830); L = replays/community/bosses/OSRS-Barrows-4057-rev237-LeaguesVI (a kill and her respawn,
// t0..944) and the rev 227 Leagues session replays/community/agility/Other/OSRS-Agility-Other-20241201T2325-rev227-Leagues (t3586..4326,
// 5 falls), timings only; C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim / loc defs, map square
// 47,94), W = the OSRS wiki (Zalcano, fetched 2026-12-11). UNVERIFIED = no recording or wiki number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Zalcano's prison, map square 47,94 (C), plane 0. */
export const REGION = 12126;
const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

export const NPC = {
  /** Size 5, 1000 hp, level 336, op Attack, stand 8429 walk 8430 (C). The armoured form. */
  zalcano: 9049,
  /** Size 5, op Mine, stand 8438 (C). The fallen form (R t235 transformation). */
  weak: 9050,
  /** Size 1, 14 hp, level 64, stand 7922 walk 7926 (C). */
  golem: 9051,
} as const;
export const SIZE = 5;

export const SEQ = {
  stand: 8429, walk: 8430, weakStand: 8438,
  /** Fires at the glowing rock (R, 47 of 47 with projectile 1728). */
  formation: 8432,
  /** Calls the demonic symbols (R). */
  symbols: 8433,
  /** Sends the golem projectile (R, 10 of 10 with projectile 1729). */
  golem: 8434,
  /** Stomp: the boulders, and the pebbles when no 1727 follows (R). */
  rockfall: 8435,
  fall: 8437, standUp: 8439, death: 8440,
  /** The player thrown by the stand-up shockwave (R t1230, t1491). */
  flyback: 8441,
  /** Rock formation shatter, a loc anim (R 47 of 47). */
  shatter: 8449,
  /** The golem merging into Zalcano (R 6 of 6, sent with a 25 cycle delay). */
  golemMerge: 8410,
  golemStand: 7922, golemWalk: 7926,
  /** Player: mining the rock or Zalcano with a dragon pickaxe (R 83 seqs), smelting, imbuing, throwing (R). */
  mine: 8359, furnace: 8443, imbue: 8444, throw: 7618,
} as const;

export const SPOT = {
  /** On the player each tick an orange symbol burns them, and with the blue symbol's message (R). */
  burn: 1725, empower: 1726,
  /** Boulder shadow on the tile, map anim with a 60 cycle delay (R 698 of 698). */
  boulder: 1727,
  /** Projectiles to the glowing rock and to the golem's tile (R). */
  formationBall: 1728, golemBall: 1729,
  /** Golem spawn: floor map anim (delay 25, height 28) and on the golem at the merge (height 38) (R). */
  golemSpawn: 1730,
  /** Imbued tephra in flight (R 194 throws). */
  tephra: 1731,
  /** Pebbles: on the player and on 10 random tiles, height 92 (R 13 of 13). */
  pebbles: 60,
  /** On a player the shockwave throws, height 124 (R t1230). */
  stunned: 245,
} as const;

export const LOC = {
  rockActive: 36192, rockPartial: 36193, rockInactive: 36194,
  /** 4x4 locs of the map (C), op Refine / Imbue. */
  furnace: 36195, altar: 36196,
  /** 3x3, no collision (C interact type 0). */
  symbolOrange: 36199, symbolBlue: 36200,
} as const;
export const LOC_SHAPE = 10;

export const SOUND = {
  /** Area sound on each boulder tile, delay 240, range 10 (R 698 of 698). */
  boulder: 4175,
  /** Pebbles synth, delay 15 (R 13 of 13). */
  pebbles: 1384,
  /** Rock formation explosion, area sound range 16 at the rock's centre (R 47 of 47). */
  formation: 156,
  /** Golem spawn, area sound delay 25 range 10 at the spawn tile (R 10 of 10). */
  golemSpawn: 4031,
  /** Tephra throw: 2706 on the throw, 4177 and 360 at the projectile's end cycle; 4172 with the blue symbol (R). */
  throw: 2706, throwLand: 4177, throwLand2: 360, empower: 4172,
  /** Each tephra mined and each damaging mine on Zalcano (R 198). */
  mine: 3600,
  /** Shockwave on a thrown player (R t1230 3201, then 509 delay 20). */
  shockwave: 3201, shockwave2: 509,
} as const;

/** Zalcano's SW tile at spawn and the box her SW tile wanders in (R 488 steps: x 3028..3034, y 6045..6051). */
export const SPAWN = t(3031, 6048);
export const WANDER = { x0: 3028, x1: 3034, y0: 6045, y1: 6051 } as const;
/**
 * Wandering (R 162 walks): a walk starts 2..9 ticks after an attack (never on the attack tick or the next), goes 1..8
 * tiles, at most one per attack cycle in 0.65 of them. Fitted: each tick in that window a walk starts with this chance.
 */
export const WANDER_CHANCE = 0.15;
export const WANDER_FROM = 2;
export const WANDER_TO = 9;

/** The player's first tile inside the barrier (R t12, after entering at (3033, 6063)). */
export const PLAYER_START = t(3033, 6061);
/** The lair's floor box (the room's walls, C map). */
export const LAIR = { x0: 3022, x1: 3046, y0: 6036, y1: 6062 } as const;

/** The four rock formations, 3x3 SW tiles with their loc rotation: NE, NW, SW, SE (R t0 loc adds). */
export const ROCKS: readonly { readonly tile: Tile; readonly rotation: number }[] = [
  { tile: t(3040, 6057), rotation: 3 }, { tile: t(3025, 6057), rotation: 2 },
  { tile: t(3025, 6040), rotation: 1 }, { tile: t(3040, 6040), rotation: 0 },
];
export const ROCK_SIZE = 3;
/** The NW rock glows at the start of the recording (R t0). */
export const FIRST_ROCK = 1;
/** Furnace and altar, 4x4 SW tiles (R oploc coords 3046,6048 and 3018,6048; C size). */
export const FURNACE = t(3046, 6048);
export const ALTAR = t(3018, 6048);
export const STATION_SIZE = 4;

/** Armour (shield) and the real hp pool (R: hpbar 300 standing, 1000 downed, unbroken 1000 -> 0; C 1000 hp). */
export const SHIELD_HP = 300;
export const MAX_HP = 1000;

export const ZALCANO_COMBAT: NpcCombat = {
  hitpoints: MAX_HP, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 10,
};
export const GOLEM_HP = 14;
export const GOLEM_COMBAT: NpcCombat = { ...ZALCANO_COMBAT, hitpoints: GOLEM_HP, attackSpeed: 4 };

export function zalcanoSpawn(): NpcSpawn {
  return {
    npcId: NPC.zalcano, name: 'Zalcano', combatLevel: 336, tile: SPAWN, size: SIZE, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    // Immune to combat (W): the Attack op throws tephra, which the fight handles itself.
    orientation: 0, combat: ZALCANO_COMBAT, boss: true, attackable: false, hp: SHIELD_HP, freezable: false,
  };
}
export const WEAK_FORM = { npcId: NPC.weak, standSeq: SEQ.weakStand, walkSeq: SEQ.weakStand } as const;
export const ARMOURED_FORM = { npcId: NPC.zalcano, standSeq: SEQ.stand, walkSeq: SEQ.walk } as const;

export function golemSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.golem, name: 'Golem', combatLevel: 64, tile, size: 1, standSeq: SEQ.golemStand, walkSeq: SEQ.golemWalk,
    orientation: 0, combat: GOLEM_COMBAT, attackable: false,
  };
}

// ---- The attack clock (R: 248 of 256 gaps between standing attacks are 10 ticks) ----

export const ATTACK_TICKS = 10;
/** First attack 10 ticks after she spawns (L 4057: respawned t928, symbols t938). */
export const FIRST_ATTACK = 10;
/** First attack after she stands up: stand seq + 10 (R 8 of 8). */
export const AFTER_STAND = 10;

/**
 * Which attack (R, 256 standing attacks), fitted per slot from the ticks since the last of each kind:
 * - the rock formation: never under 50 ticks after the last one; at 50 13 of 43 slots, at 60 26 of 32, from 70 always;
 * - the symbols: never under 30 after the last set; 28 of 178 slots from 30 to 70, from 80 always (18 of 18);
 * - a golem: never under 50 after the last one, 10 in the session (about 1 in 16 slots from there), at full armour
 *   too (R t396, t1010, t1565, t1967: armour 300);
 * - else the stomp: pebbles 13 of 153, boulders the rest.
 */
export const PICK = {
  formationMin: 50, formationAt50: 0.3, formationAt60: 0.8, formationForced: 70,
  symbolsMin: 30, symbolsChance: 0.16, symbolsForced: 80,
  golemMin: 50, golemChance: 0.06,
  pebbleChance: 0.085,
} as const;

// ---- Boulders ----

/** Boulder tiles: the player's tile first, then random tiles, 5 in all, duplicates merged (R 138 of 140 five, 137 player first). */
export const BOULDERS = 5;
/** Random boulder tiles fall in this box (R 558 random tiles: x 3022..3039, y 6037..6061). */
export const BOULDER_BOX = { x0: 3022, x1: 3039, y0: 6037, y1: 6061 } as const;
/** Shadow on the seq tick with delay 60, damage on the tile 9 ticks later (R 2 of 3 hits at +9; the third reads +8 from tile lag). */
export const BOULDER_SHADOW_DELAY = 60;
export const BOULDER_HIT = 9;
/** Boulder damage 1..45 (R hits 18, 45, 45; W "40+"). UNVERIFIED distribution. */
export const BOULDER_MAX = 45;

// ---- Pebbles ----

/** Pebbles land 2 ticks after the stomp with spot 60 (R 13 of 13); 10 more on random tiles. */
export const PEBBLE_HIT = 2;
export const PEBBLE_TILES = 10;
/** Pebble damage 0..8 (R 0..6 in 13, two of them 0; W "a few hitpoints"). UNVERIFIED max. */
export const PEBBLE_MAX = 8;

// ---- Rock formation ----

/** Projectile 1728: start 60, end 150, heights 364 / 128, angle 10, progress 128 (R 47 of 47). */
export const FORMATION_FLIGHT = { start: 60, end: 150, startHeight: 364, endHeight: 128, slope: 10, progress: 128 } as const;
/** Shatter anim, sound 156, the damage and the next rock's glow 5 ticks after the seq; the old rock dims one tick later (R 47 of 47). */
export const FORMATION_HIT = 5;
/** A player within 1 tile of the 3x3 rock (centre distance <= 2) takes 24..35 (R 27, 28, 31 at distance 2; W "21+"). UNVERIFIED range. */
export const FORMATION_REACH = 2;
export const FORMATION_DAMAGE = { min: 24, max: 35 } as const;

// ---- Symbols ----

/** Symbol locs added 1 tick after the seq, removed 24 ticks after that (R 42 of 47 sets; the rest end when she falls). */
export const SYMBOL_ADD = 1;
export const SYMBOL_LIFE = 24;
/**
 * The seven symbol layouts (R 47 sets, every set one of these): SW tiles of the 3x3 symbols. A set of 12 has 4 blue, a
 * set of 16 or 20 has 5 blue, chosen at random (R 23 / 16 / 8 sets).
 */
export const SYMBOL_LAYOUTS: readonly (readonly (readonly [number, number])[])[] = [
  [[3026, 6045], [3026, 6052], [3030, 6041], [3030, 6046], [3030, 6051], [3030, 6056], [3035, 6041], [3035, 6046], [3035, 6051], [3035, 6056], [3039, 6045], [3039, 6052]],
  [[3026, 6044], [3026, 6053], [3030, 6042], [3030, 6046], [3030, 6051], [3030, 6055], [3035, 6042], [3035, 6046], [3035, 6051], [3035, 6055], [3039, 6044], [3039, 6053]],
  [[3025, 6046], [3025, 6051], [3029, 6045], [3029, 6052], [3030, 6041], [3030, 6056], [3035, 6041], [3035, 6056], [3036, 6045], [3036, 6052], [3040, 6046], [3040, 6051]],
  [[3025, 6044], [3025, 6053], [3029, 6040], [3029, 6047], [3029, 6050], [3029, 6057], [3030, 6044], [3030, 6053], [3035, 6044], [3035, 6053], [3036, 6040], [3036, 6047], [3036, 6050], [3036, 6057], [3040, 6044], [3040, 6053]],
  [[3024, 6046], [3024, 6051], [3028, 6044], [3028, 6053], [3030, 6040], [3030, 6057], [3031, 6047], [3031, 6050], [3034, 6047], [3034, 6050], [3035, 6040], [3035, 6057], [3037, 6044], [3037, 6053], [3041, 6046], [3041, 6051]],
  [[3023, 6046], [3023, 6051], [3026, 6045], [3026, 6052], [3030, 6042], [3030, 6047], [3030, 6050], [3030, 6055], [3035, 6042], [3035, 6047], [3035, 6050], [3035, 6055], [3039, 6045], [3039, 6052], [3042, 6046], [3042, 6051]],
  [[3022, 6045], [3022, 6052], [3026, 6044], [3026, 6053], [3029, 6042], [3029, 6055], [3030, 6038], [3030, 6047], [3030, 6050], [3030, 6059], [3035, 6038], [3035, 6047], [3035, 6050], [3035, 6059], [3036, 6042], [3036, 6055], [3039, 6044], [3039, 6053], [3043, 6045], [3043, 6052]],
];
export const blueCount = (n: number): number => (n <= 12 ? 4 : 5);
/**
 * An orange symbol burns 0 for its first three ticks (ages 0-2, R 10 burns of 0), then up to 8 per tick of age, capped
 * at 24 (R 4..24). It reads the tile the player ended the last tick on (R t331 on it, t332 the burn).
 */
export const burnMax = (age: number): number => (age < 3 ? 0 : Math.min(8 * (age - 2), 24));
/**
 * Run energy a burn drains (100 = 1%), on top of running: none at ages 0-2 (R 10 of 10), about 4% at age 3 (R 382, 384,
 * 573), about 13.5% from age 4 (R 1269, 1328, 1383, 1409). Fitted to these 7 drains.
 */
export const burnDrain = (age: number): number => (age < 3 ? 0 : age === 3 ? 450 : 1350);
/** The burn's spot, message and the player's "Agh!" come at most every 5 ticks, the hit every tick (R t705/706, t815/819/820, t895/896). */
export const BURN_MESSAGE_TICKS = 5;

// ---- Golem ----

/** Projectile 1729: start 60, end 175, heights 364 / 28, angle 10, progress 128 (R 10 of 10). */
export const GOLEM_FLIGHT = { start: 60, end: 175, startHeight: 364, endHeight: 28, slope: 10, progress: 128 } as const;
/** Floor spot 1730 at +5 (delay 25, height 28), the golem at +6 (R 7 of 10; 3 came later). */
export const GOLEM_SPOT = 5;
export const GOLEM_ADD = 6;
export const GOLEM_SPOT_DELAY = 25;
/** Where the golem projectiles landed (R 9 spawns, one tile twice): along the walls, at most 2 tiles in. */
export const GOLEM_TILES: readonly Tile[] = [
  t(3045, 6051), t(3030, 6038), t(3036, 6061), t(3031, 6037), t(3031, 6039), t(3035, 6038), t(3044, 6054), t(3045, 6054), t(3044, 6051),
];
/** When she falls a golem stops where it is and is removed 6 ticks later (R t2801 fall, idle, t2807 removed). */
export const GOLEM_FALL_DESPAWN = 6;
/** Next to one of her edges (never a corner) the golem plays 8410, gets spot 1730 a tick later and heals her the tick after (R 6 of 6). */
export const GOLEM_MERGE_SPOT = 1;
export const GOLEM_MERGE_HEAL = 2;
/** Heal = 50 x its hp / 14 (W: 50 at full hp; R 50, 50 and 39). */
export const golemHeal = (hp: number): number => Math.floor((50 * Math.max(0, Math.min(GOLEM_HP, hp))) / GOLEM_HP);
/** Killed, it drops 16..24 imbued tephra (W). No kill is recorded (R: 0 of 10 golems, L: 0 of 2). */
export const GOLEM_DROP = { min: 16, max: 24 } as const;

// ---- Downed ----

/** Downed for 21..30 ticks between the fall and stand seqs (R 21, 25, 24, 29, 30, 29, 28, 24; L 29, 22, 25, 21, 28). UNVERIFIED distribution. */
export const DOWNED = { min: 21, max: 30 } as const;
/** The shockwave 6 ticks after the stand seq: every tephra destroyed, players under or beside her thrown (R 8 of 8). */
export const SHOCKWAVE = 6;
/**
 * Thrown 2 tiles straight away from her centre by an exact move, start delay 0, end 15 cycles (R t1230, t1491); the hit
 * 1 tick later (R t1231 12, t1492 8; UNVERIFIED distribution). A move click 2 ticks after the throw is dropped, the next
 * walks (R t1232 / t1233): locked through throw + 2.
 */
export const SHOCKWAVE_THROW = 2;
export const SHOCKWAVE_SLIDE = 15;
export const SHOCKWAVE_LOCK = 2;
export const SHOCKWAVE_MAX = 12;
/** Under her while she is down: 3..10 a tick (W "around 3-10 per tick"; R one hit of 4). UNVERIFIED. */
export const UNDERFOOT = { min: 3, max: 10 } as const;
/** Death seq the tick after the lethal mine, removed 9 ticks later (R t2809 splat, t2810 seq, t2819 removed; L t908 / t917). */
export const DEATH_DESPAWN = 9;

// ---- The player ----

/** One throw every 3 ticks while she stands (R 135 of 158 gaps). */
export const THROW_TICKS = 3;
/** Projectile 1731: start 21, end 22 + 5 x the chebyshev distance to her centre, heights 163 / 358, angle 12, progress 11 (R 191 of 191). */
export const THROW_FLIGHT = { start: 21, base: 22, perTile: 5, startHeight: 163, endHeight: 358, golemEndHeight: 146, slope: 12, progress: 11 } as const;
export const throwEnd = (d: number): number => THROW_FLIGHT.base + THROW_FLIGHT.perTile * d;
/** The splat lands (end + 29) / 30 ticks after the throw: ends 37..57 at +2, 62..82 at +3 (R 191 of 191). */
export const throwDelay = (end: number): number => Math.floor((end + 29) / 30);
/** Tephra max: 4 + (Smithing + Runecraft) / 14 (R 99 / 99: 18; W writes 5 + ...). On a blue symbol x1.5 and the better of two rolls (R 27, mean 18.1 of 133). */
export const tephraMax = (smithing: number, runecraft: number): number => 4 + Math.floor((smithing + runecraft) / 14);
export const blueMax = (max: number): number => Math.floor((max * 3) / 2);
/** Mining her: max from the wiki table on Mining + max((P - 40) / 15, 0), P = the pickaxe's level (W; R 99 + dragon: 33). */
export function mineMax(mining: number, pickaxeLevel: number): number {
  const e = mining + Math.max(Math.floor((pickaxeLevel - 40) / 15), 0);
  return e >= 95 ? 33 : e >= 85 ? 32 : e >= 75 ? 31 : 30;
}
/** One swing every 3 ticks (R 36 of 48 downed gaps, dragon pickaxe; 10 were 2). The chip splat 1 tick after the swing (R). */
export const SWING_TICKS = 3;
export const CHIP_DELAY = 1;
/**
 * One tephra a roll at the glowing rock (R gave 1..4 a roll, 60 / 34 / 36 / 7 of 137, with Varrock armour 4 and an
 * unseen ring: those gear bonuses are not modelled); one a tick at the furnace and at the altar, the first on arrival
 * (R t42-47, t74-81).
 */
export const REFINE_TICKS = 1;

/**
 * Pickaxes the setup may carry (W Pickaxe, fetched 2026-12-11): level, ticks between rolls, and the chance a
 * roll comes a tick early (dragon, infernal and 3rd age 1/6, crystal 1/4; R dragon: 10 of 46 downed gaps were 2).
 */
export interface Pickaxe { readonly level: number; readonly ticks: number; readonly fast: number }
const pick = (level: number, ticks: number, fast = 0): Pickaxe => ({ level, ticks, fast });
export const PICKAXES: ReadonlyMap<number, Pickaxe> = new Map([
  [1265, pick(1, 8)], [1267, pick(1, 7)], [1269, pick(6, 6)], [1273, pick(21, 5)], [1271, pick(31, 4)], [1275, pick(41, 3)],
  [11920, pick(61, 3, 1 / 6)], [12797, pick(61, 3, 1 / 6)], [13243, pick(61, 3, 1 / 6)], [20014, pick(61, 3, 1 / 6)], [23680, pick(71, 3, 1 / 4)],
]);
/** The Supplied option's stack of imbued tephra at the start and after each shockwave: enough to break the armour. A practice stand-in. */
export const SUPPLIED_STACK = 50;
export const ITEM = { tephra: 23905, refined: 23906, imbued: 23907 } as const;

export const MSG = {
  falls: 'Zalcano falls to the ground, hurt and vulnerable.',
  stands: 'Zalcano stands from the floor, ready to fight back.',
  shockwave: 'A shockwave from Zalcano destroys your tephra.',
  noTephra: 'You need to bring Zalcano down before you can do any damage to her.',
  last: 'That was your last one!',
  blue: 'You feel the symbol beneath your feet fill you with power.',
  burn: 'You feel the symbol beneath your feet burning through you.',
  swingRock: 'You swing your pick at the rock.',
  mined: 'You manage to mine some tephra.',
  smelt: 'You heat the tephra in the furnace and smelt it down into a refined lump.',
  imbue: "You bind the altar's power into some refined tephra.",
  swingZalcano: 'You swing your pick at Zalcano.',
  chip: 'You chip away at Zalcano and deal some damage to her.',
  noPickaxe: 'You need a pickaxe to mine Zalcano.',
  /** UNVERIFIED wording (not in a recording). */
  noPickaxeRock: 'You need a pickaxe to mine this rock.',
  noRaw: 'You must have Tephra to use this furnace.',
  noRefined: 'You must have Refined tephra to use this Altar.',
  full: "You don't have enough inventory space.",
  agh: 'Agh!',
} as const;
/** The blue symbol's message and spot come at most once every 5 ticks (R t89, 94, 99, 104). */
export const BLUE_MESSAGE_TICKS = 5;

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 8440 ZALCANO_DEATH). */
export const STAGE_SEQ = { despawn: 8440 } as const;
