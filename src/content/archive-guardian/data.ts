// The Archive Guardian (The Fractured Archive, first boss) numbers; docs/bosses/archive-guardian.md has the prose.
// Tags: [CACHE] npc / seq / spotanim / loc defs (dumped from the default cache), [W] the OSRS wiki (Archive Guardian,
// Inert Guardian and The Fractured Archive/Strategies, read 2026-12-10), [REC] a recording of a raid:
// replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-OcellusP1-02.bin (one flying, grounded, flying
// cycle, ticks 787-932), [SOLO] a solo kill: replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Practice.bin
// (touched t2531, killed t3895: six groundings, the enraged loop, 7 breaths), [TEAM] the other raid recordings named
// in the doc, UNVERIFIED = a value no source above gives.

import { npcStats, type NpcCombat, type NpcSpawn, type Tile } from '../../shared';

/** The room is an instance of map square 64,87 copied unrotated: a local tile + (4096, 5568) is the world tile [REC: boss at 4125,5597 = local 29,29]. */
export const REGION = (64 << 8) | 87;
const BASE_X = 4096;
const BASE_Y = 5568;
/** A tile of the room from its local coordinates. */
export const L = (x: number, y: number): Tile => ({ x: BASE_X + x, y: BASE_Y + y, plane: 0 });

export const NPC = {
  dormant: 16657, // [CACHE] "Inert Guardian", 5x5, op "Touch", stand 14757
  flying: 16659, // [CACHE][W] 550 hp (the shield), 5x5, "Attack"
  grounded: 16660, // [CACHE][W] 1,100 hp
  batteryInactive: 16661, // [CACHE] 2x2, no seq, no ops
  battery: 16662, // [CACHE] 2x2, stand 15024, "Attack"
  batteryWreck: 16663, // [CACHE] 2x2 rubble
  vine: 16664, // [CACHE] 1x1, stand 14770
} as const;

export const SEQ = {
  dormant: 14757, // [CACHE]
  wake: 14755, // [SOLO t2531] on the touch
  flyingIdle: 14745, // [CACHE][REC]
  rocks: 14751, // [REC] 'range_attack01'
  slam: 14752, // [TEAM] replays/bosses/tfa/OSRS-TFA-Played-Guardian-05.bin (2 slams)
  chase: 14750, // [REC] 'swoosh_attack01'
  mushrooms: 14753, // [REC] 'special_attack01'
  hyperBeam: 14754, // [SOLO t3754] with spotanim 4204, the focus line
  land: 14747, // [REC] 'idle_to_ground01'
  groundedIdle: 14746, // [CACHE]
  rise: 14748, // [REC] 'ground_to_flying01'
  death: 14749, // [SOLO t3895]
  batteryIdle: 15024, // [CACHE]
  batteryDeath: 15025, // [SOLO t2730, t3785]
  vineSpawn: 14771, // [SOLO t2810]
  vineSwipe: 14768, // [SOLO t2813]
  vineDespawn: 14769, // [SOLO t2822]
  vineIdle: 14770, // [CACHE]
} as const;

export const SPOT = {
  wake: 4206, // [REC]
  rocks: 4199, // [REC] on it as it throws
  rockProjectile: 4201, // [REC] projanim starttime 48, endtime 116, angle 127, heights 0
  mushrooms: 4205, // [REC]
  hyperBeam: 4204, // [SOLO t3754]
  land: 4202, // [REC]
  /** Map anim on the footprint's centre tile as it lands, delay 20 cycles [SOLO t2805, t2964, t3175]. */
  landing: 4389,
  rise: 4203, // [REC]
  vine: 4208, // [SOLO t2810]
} as const;
export const LANDING_ANIM_DELAY = 20;

/** Rock flight in cycles from the throw [REC]. */
export const ROCK_FLIGHT = { start: 48, end: 116, startHeight: 0, endHeight: 0, slope: 127, progress: 0 } as const;

/** Mushroom locs (growing, ripe, bursting) and their seqs [CACHE: interact type 0, no collision]. */
export const MUSHROOM_LOC = { growing: 62578, ripe: 62579, bursting: 62580 } as const;
export const MUSHROOM_SEQ = { growing: 14756, ripe: 8631, bursting: 8632 } as const;
export const MUSHROOM_SHAPE = 10;

/** Area sounds the server sends on a tile: [id, range, delay cycles] [SOLO: burst t2595, vine t2810]. */
export const SOUND = { burst: [12175, 2, 12], vine: [12218, 4, 0] } as const;

export const BOSS_SIZE = 5; // [CACHE]
export const BATTERY_SIZE = 2; // [CACHE]
/** South-west tile of the boss at the start [REC]. */
export const BOSS_START = L(29, 29);
/** Where the tank stands for the first attacks, three tiles south of it. UNVERIFIED. */
export const PLAYER_START = L(31, 25);

/**
 * The four batteries' south-west tiles [SOLO t2536: (4114,5592), (4114,5605), (4139,5605), (4139,5592); the
 * south-east one gets no ops]. reach: [W] the south-west and north-east are in melee's reach, the north-west only in
 * ranged and magic's, the south-east in nobody's (only the beam breaks it [SOLO t3804]).
 */
export const BATTERIES = [
  { id: 'sw', tile: L(18, 24), reach: 'any' },
  { id: 'nw', tile: L(18, 37), reach: 'distance' },
  { id: 'ne', tile: L(43, 37), reach: 'any' },
  { id: 'se', tile: L(43, 24), reach: 'none' },
] as const;
export type BatteryId = (typeof BATTERIES)[number]['id'];

// ---- timings (ticks) ----
/** It is touched as the countdown ends, one tick in. UNVERIFIED (the touch is not modelled). */
export const WAKE_TICK = 1;
/** Touched to flying: the form changes [SOLO: wake seq t2531, flying t2536]. */
export const WAKE_TICKS = 5;
/** Flying form to its first attack [REC: 787 -> 791; SOLO 2536 -> 2540] and every attack after [W][REC: 5]. */
export const FIRST_ATTACK = 4;
export const ATTACK_SPEED = 5;
/** Rise to first attack [REC: 871 -> 876; SOLO 2840 -> 2845]. */
export const AFTER_RISE = 5;
/**
 * Mushroom waves take an attack slot: from 24 ticks after it first flies, 15 after a rise and 25 after a wave, each
 * slot then 1 in 2, never with the shield under 15% [SOLO: waves 2560 (+24), 2590, 2617, 2643, 2673, 2703; 2860 (rise
 * +20), 3060 / 3085 / 3110 25 apart; the 1-in-2 roll and the 15% floor UNVERIFIED].
 */
export const MUSHROOM_FIRST = 24;
export const MUSHROOM_AFTER_RISE = 15;
export const MUSHROOM_INTERVAL = 25;
export const MUSHROOM_ONE_IN = 2;
export const MUSHROOM_MIN_SHIELD = 0.15;
/** A rock lands 4 ticks after the throw [SOLO 2540 -> 2544]; the slam lands 1 tick after it. */
export const ROCK_IMPACT = 4;
export const SLAM_IMPACT = 1;
/**
 * The slam comes only for a target under it the tick before, 1 in 2 [TEAM, every Guardian recording: the recorder
 * under it before 9 attack slots got 5 slams and 4 volleys; beside an edge 0 slams in 25, at a corner 0 in 6; the
 * other raiders' faced tiles agree, 9 slams all from under it, 0 in 29 beside]. It lands a tick later on a player
 * still under it: 5 of 5 slams on a recorder who stepped out on the slam tick drew no splat
 * (replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Moia-Xarth-Ocellus-4raids.bin t3202, t3207, t3232, t5789).
 */
export const SLAM_ONE_IN_UNDER = 2;
/**
 * Charge: a target more than 6 tiles off its edge [SOLO: 20 of 20 charges at 7-10] is charged between attack slots,
 * at least 2 ticks after an attack, 4 after a rise, 1 after it first flies; the next attack comes 3 ticks after it
 * [SOLO 2542 -> 2545, 2594 -> 2597, 2620 -> 2623 ...; REC 824 -> 827].
 */
export const CHASE_DISTANCE = 7;
export const CHASE_ATTACK_DELAY = 3;
export const CHARGE_AFTER_ATTACK = 2;
/** After a mushroom wave the charge waits 3 ticks [TEAM + SOLO, every Guardian recording: 43 charges 3 after a wave, none at 2; 54 at 2 after rocks]. */
export const CHARGE_AFTER_MUSHROOMS = 3;
export const CHARGE_AFTER_RISE = 4;
export const CHARGE_AFTER_START = 1;
/**
 * Where it lands, tried in order, as south-west tile minus the target's tile [SOLO: (3,-2) in 15 of 20 charges, the
 * target 3 tiles off its west edge; the order of the others UNVERIFIED]. Bounds UNVERIFIED (they hold every SOLO landing).
 */
export const CHARGE_SIDES: readonly (readonly [number, number])[] = [[3, -2], [-2, -7], [-7, -7], [3, -7], [-2, 3], [3, 3], [-7, -2], [-7, 3]];
export const CHARGE_BOUNDS = { minX: 4116, maxX: 4136, minY: 5580, maxY: 5615 } as const;
/** The glide: min(60, 30 + 2 x tiles flown) cycles [SOLO 2542: 6 tiles, 42; 2577: 10 tiles, 50]. */
export const chargeCycles = (tiles: number): number => Math.min(60, 30 + 2 * tiles);
/** The hit that breaks the shield, then 3 ticks to the landing [SOLO 2802 -> 2805, 3172 -> 3175]. */
export const FALL_TICKS = 3;
/** Landed to flying: 35, then 6 more each later grounding [SOLO: 35, 41, 47, 53, 59; REC 836 -> 871]. */
export const GROUNDED_TICKS = 35;
export const GROUNDED_STEP = 6;
/** First vines 5 ticks after landing, then every 3, none in the last 6 ticks [SOLO 2810 .. 2834 for a 2805 landing]. */
export const VINE_FIRST = 5;
export const VINE_EVERY = 3;
export const VINE_LAST_BEFORE_RISE = 6;
/** A vine swipes at +3, +6, +9, sinks at +12, gone at +13 [SOLO: vine added 2810, 14768 at 2813 / 2816 / 2819, 14769 2822, gone 2823]. */
export const VINE_SWIPES: readonly number[] = [3, 6, 9];
export const VINE_DESPAWN = 12;
export const VINE_GONE = 13;
/**
 * A mushroom is ripe 3 ticks after it grows, bursts at the earliest 5 ticks after it grows when the player is beside
 * it, hits 1 tick on by his tile at the burst, gone 2 ticks on [SOLO: grown 2590, ripe 2593, burst 2595, splash 2596].
 */
export const MUSHROOM_RIPE = 3;
export const MUSHROOM_TRIGGER = 5;
export const MUSHROOM_HIT = 1;
export const MUSHROOM_GONE = 2;
/** Beam: lands 10 ticks after the focus; enraged: mushrooms, the focus 5 on, mushrooms 15 after that [SOLO: 3749 / 3754 / 3764 / 3769 / 3774 ...]. */
export const BEAM_IMPACT = 10;
export const ENRAGED_TO_BEAM = 5;
export const ENRAGED_TO_MUSHROOMS = 15;
/** Enraged, an out-of-reach target is charged 2 ticks before the focus [SOLO 3772 / 3774, 3792 / 3794, 3872 / 3874]. */
export const CHARGE_BEFORE_FOCUS = 2;
/**
 * A destroyed battery: its death seq 1 tick after the killing splat, rubble 3 ticks, the blast on the boss 4 ticks
 * [SOLO: splat 2729, 15025 2730, 16663 2732, blast 2733]; the boss's last form 7 ticks after its death [SOLO 3895 -> 3902].
 */
export const BATTERY_DEATH_SEQ = 1;
export const BLAST_TICKS = 4;
export const WRECK_TICKS = 3;
export const DEATH_TICKS = 7;

// ---- numbers ----
export const SHIELD = 550; // [CACHE][W] team of 1
export const HEALTH = 1100; // [CACHE][W]
/** Enraged once floor(hp x 100 / 1,100) <= 33 [W "below 33%"; SOLO 3741: 373 (33.9%) enraged]. */
export const ENRAGE_PERCENT = 33;
export const isEnrageHp = (hp: number): boolean => Math.floor((hp * 100) / HEALTH) <= ENRAGE_PERCENT;
export const BASE_DEFENCE = 260; // [CACHE][W]
export const DEFENCE_FLOOR = 156; // [W] 260 x 0.6
export const BASE_MAGIC = 250; // [CACHE][W]
/** On rising: Defence = 260 - 130 x damage / 1,100, Magic = 250 + 125 x damage / 1,100 [W]. */
export const DEFENCE_LOST = 130;
export const MAGIC_GAINED = 125;
/**
 * Rocks: up to 50 [W strategy page "up to 50+"; TEAM: 12 hits on a recorder without Protect from Missiles at the throw,
 * 2-48, e.g. replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-Ocellus-4raids-02.bin t10854 -> 48].
 * Protect from Missiles leaves 0-10 [TEAM: 437 of 438 prayed hits on recorders 0-10], read on the throw tick [TEAM: prayed
 * the tick after a throw, replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-OcellusP1-01.bin t345 -> 24 at t349].
 */
export const ROCK_MAX = 50;
export const ROCK_PRAYED_MAX = 10;
/** Slam: UNVERIFIED 50 [W "heavy damage"], 27 through Protect from Melee (scaled as the vines are; no slam has hit a recorder). */
export const SLAM_MAX = 50;
export const SLAM_PRAYED_MAX = 27;
/**
 * Landing: up to 30 [W] to a player under it or beside it [SOLO t3528 -> 27; TEAM: 24-28 on all 9 landings with the
 * recorder within a tile, none 2 or more tiles out (59 landings)].
 */
export const LAND_HIT: readonly [number, number] = [24, 30];
/**
 * Vines: 17-19 [W "up to 20"; TEAM: 103 of 108 unprayed swipes on recorders 17-19], 10-11 with Protect from Melee read
 * on the swipe [SOLO 3364 / 3367 / 3370: 10; TEAM: 122 of 125 prayed swipes 10-11].
 */
export const VINE_HIT: readonly [number, number] = [17, 19];
export const VINE_PRAYED_HIT: readonly [number, number] = [10, 11];
/**
 * Mushroom, a tick after the burst by the tile he ended the burst tick on: beside it a 10 poison splat and poison
 * starting at 10 (severity 50), run off and refused for 12 ticks, then back on [W; SOLO 2649: poison 0 -> 50, a 10
 * poison splat, run off, "You're too drowsy to run!" at 2655, run on at 2661; 2685 -> 2697]. A poison immunity takes no
 * splat and no poison but run still goes off [W Strategies; TEAM]; a serpentine helm takes the splat, no poison, and
 * run can be turned back on at once [W Strategies]. 2 tiles off: a 3 or 4 poison splat (2 one time in 20), nothing
 * else [SOLO 2596: 4, 2654: 4, 2893: 3]; nothing farther.
 */
export const MUSHROOM_DAMAGE = 10;
export const MUSHROOM_SPLASH_RANGE = 2;
export const mushroomSplash = (roll: number): number => (roll === 0 ? 2 : 3 + (roll & 1));
export const MUSHROOM_SPLASH_ROLL = 20;
export const DROWSY_TICKS = 12;
/**
 * Beam: 60-71, two thirds through Protect from Magic on its tick [SOLO: 7 prayed breaths 40-46 = two thirds of
 * 60-70; W: prayer and a wall each take a third, multiplied]. Team breaths are split along the line, no solo range.
 */
export const BEAM_DAMAGE: readonly [number, number] = [60, 71];
export const BEAM_THIRD = 2 / 3;
/** Inert Guardian: 150 hitpoints solo [SOLO: splats 2583-2729 sum to 150, a breath splat of 150 at 3804], flat armour -4 [W]. */
export const BATTERY_HP = 150;
/** Blast: 40% of its maximum shield while flying, 15% of its maximum hitpoints while grounded [W]. */
export const BLAST_SHIELD = 0.4;
export const BLAST_HEALTH = 0.15;
/** Halberds reach it in the air [W]: the weapon category the game's halberds share. */
export const REACHES_FLYING = 'polearm';

export const MESSAGES = {
  melee: "It's flying too high to hit using melee.", // [SOLO t2840; TEAM: 94 times]
  beam: 'The Archive Guardian focuses intently on you!', // [W][TEAM: 61 times]
  poisoned: 'You have been poisoned!', // [TEAM: 50 times]
  /** The north-west Inert Guardian behind its short vines: the game's line for a target melee cannot reach. UNVERIFIED for it. */
  reach: "I can't reach that!",
} as const;

/** Tiles of the room's east and west walls that stop the beam: pillars (2x2), wall pieces beside them and low walls. UNVERIFIED (the pillar columns 21-22 / 40-41 match the cache's blocked tiles). */
const pillar = [[22, 22], [22, 28], [22, 35], [22, 41], [41, 22], [41, 28], [41, 35], [41, 41]]
  .flatMap(([x, y]) => [[x!, y!], [x! + 1, y!], [x!, y! + 1], [x! + 1, y! + 1]]);
const pieces = [21, 22, 40, 41].flatMap((x) => [21, 22, 27, 28, 34, 35, 40, 41].map((y) => [x, y]));
const low = [
  ...[[22, 24], [22, 26], [40, 24], [40, 26], [40, 37], [40, 39]].flatMap(([x, y]) => [[x!, y!], [x!, y! + 1]]),
  ...[[18, 21], [20, 21], [43, 21], [45, 21], [43, 28], [45, 28], [43, 41], [45, 41]].flatMap(([x, y]) => [[x!, y!], [x! + 1, y!]]),
];
export const BEAM_WALLS: ReadonlySet<string> = new Set([...pillar, ...pieces, ...low].map(([x, y]) => `${x},${y}`));

/** Local tile key of a world tile. */
export const localKey = (t: Tile): string => `${t.x - BASE_X},${t.y - BASE_Y}`;

const LEVELS = { attack: 250, strength: 240, ranged: 280 } as const; // [CACHE][W]

/** Boss combat numbers per form [W infobox]: slash +110 / +90, magic +130 / +50, ranged +120 / +115 flying / grounded; Magic level rises as it rises. */
export function bossCombat(grounded: boolean, magic: number = BASE_MAGIC): NpcCombat {
  return {
    hitpoints: grounded ? HEALTH : SHIELD,
    attack: LEVELS.attack,
    strength: LEVELS.strength,
    defence: BASE_DEFENCE,
    ranged: LEVELS.ranged,
    magic,
    defenceBonus: { stab: 120, slash: grounded ? 90 : 110, crush: 20, magic: grounded ? 50 : 130, ranged: grounded ? 115 : 120 },
    rangedDefence: { light: 55, standard: grounded ? 115 : 120, heavy: 50 },
    attackBonus: 0,
    attackBonuses: { melee: 0, ranged: 350, magic: 350 },
    attackSpeed: ATTACK_SPEED,
    defenceFloor: DEFENCE_FLOOR,
  };
}

const NO_BONUS = { stab: 0, slash: 20, crush: -20, magic: -20, ranged: 20 }; // [W] Inert Guardian infobox
const MINOR_COMBAT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 50, ranged: 1, magic: 50, defenceBonus: NO_BONUS, attackBonus: 0, attackSpeed: 4,
};
/** Flat armour -4 [W]: each successful melee or ranged hit does 4 more. */
const BATTERY_COMBAT: NpcCombat = { ...MINOR_COMBAT, hitpoints: BATTERY_HP, flatArmour: npcStats(NPC.battery)?.flatArmour ?? -4 };

const base = { size: BOSS_SIZE, walkSeq: -1, orientation: 0, combatLevel: 984 } as const;

export function dormantSpawn(): NpcSpawn {
  return { ...base, npcId: NPC.dormant, name: 'Inert Guardian', tile: BOSS_START, standSeq: SEQ.dormant, combat: MINOR_COMBAT, attackable: false };
}

/** The flying form with its shield, or the grounded form with `hp` of its hitpoints. */
export function bossSpawn(grounded: boolean, tile: Tile, opts: { hp?: number; defence?: number; magic?: number; orientation?: number } = {}): NpcSpawn {
  return {
    ...base, npcId: grounded ? NPC.grounded : NPC.flying, name: 'Archive Guardian', tile, standSeq: grounded ? SEQ.groundedIdle : SEQ.flyingIdle,
    orientation: opts.orientation ?? 0, combat: bossCombat(grounded, opts.magic), boss: true, blocksNpcs: false, freezable: false,
    ...(opts.hp !== undefined ? { hp: opts.hp } : {}), ...(opts.defence !== undefined ? { defence: opts.defence } : {}),
  };
}

export function batterySpawn(tile: Tile, form: 'inactive' | 'active' | 'wreck', attackable: boolean): NpcSpawn {
  const active = form === 'active';
  return {
    npcId: form === 'inactive' ? NPC.batteryInactive : active ? NPC.battery : NPC.batteryWreck, name: 'Inert Guardian', combatLevel: 0, tile, size: BATTERY_SIZE,
    standSeq: active ? SEQ.batteryIdle : -1, walkSeq: -1, orientation: 0, combat: active ? BATTERY_COMBAT : MINOR_COMBAT, attackable: active && attackable,
    blocksNpcs: false,
  };
}

export function vineSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.vine, name: 'Vine', combatLevel: 0, tile, size: 1, standSeq: SEQ.vineIdle, walkSeq: -1, orientation: 0, combat: MINOR_COMBAT,
    attackable: false, blocksNpcs: false,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 14755 NPC_ARCHIVE_GUARDIAN_SPAWN01, 14749 NPC_ARCHIVE_GUARDIAN_DEATH01). */
export const STAGE_SEQ = { spawn: 14755, despawn: 14749 } as const;
