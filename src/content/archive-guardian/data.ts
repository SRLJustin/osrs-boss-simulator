// The Archive Guardian (The Fractured Archive, first boss) numbers; docs/bosses/archive-guardian.md has the prose.
// Tags: [CACHE] npc / seq / spotanim / loc defs (dumped from the default cache), [W] the OSRS wiki (Archive Guardian,
// Inert Guardian and The Fractured Archive/Strategies, read 2026-12-10), [REC] a recording of a raid:
// replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-OcellusP1-02.bin (one flying, grounded, flying
// cycle, ticks 787-932), UNVERIFIED = a value no source above gives.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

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
  wake: 14755, // UNVERIFIED id (the cache seq has sounds, so it is a real animation)
  flyingIdle: 14745, // [CACHE][REC]
  rocks: 14751, // [REC] 'range_attack01'
  slam: 14752, // UNVERIFIED (not in the recording)
  chase: 14750, // [REC] 'swoosh_attack01'
  mushrooms: 14753, // [REC] 'special_attack01'
  hyperBeam: 14754, // UNVERIFIED (not in the recording)
  land: 14747, // [REC] 'idle_to_ground01'
  groundedIdle: 14746, // [CACHE]
  rise: 14748, // [REC] 'ground_to_flying01'
  death: 14749, // UNVERIFIED
  batteryIdle: 15024, // [CACHE]
  batteryDeath: 15025, // UNVERIFIED
  vineSpawn: 14771, // UNVERIFIED
  vineSwipe: 14768, // UNVERIFIED
  vineDespawn: 14769, // UNVERIFIED
  vineIdle: 14770, // [CACHE]
} as const;

export const SPOT = {
  wake: 4206, // [REC]
  rocks: 4199, // [REC] on it as it throws
  rockProjectile: 4201, // [REC] projanim starttime 48, endtime 116, angle 127, heights 0
  mushrooms: 4205, // [REC]
  hyperBeam: 4204, // UNVERIFIED
  land: 4202, // [REC]
  rise: 4203, // [REC]
  vine: 4208, // UNVERIFIED
} as const;

/** Rock flight in cycles from the throw [REC]. */
export const ROCK_FLIGHT = { start: 48, end: 116, startHeight: 0, endHeight: 0, slope: 127, progress: 0 } as const;

/** Mushroom locs (growing, ripe, bursting) and their seqs [CACHE: interact type 0, no collision]. */
export const MUSHROOM_LOC = { growing: 62578, ripe: 62579, bursting: 62580 } as const;
export const MUSHROOM_SEQ = { growing: 14756, ripe: 8631, bursting: 8632 } as const;
export const MUSHROOM_SHAPE = 10;

/** Area sounds the server sends on a tile: [id, range, delay cycles]. UNVERIFIED. */
export const SOUND = { burst: [12175, 2, 12], vine: [12218, 4, 0] } as const;

export const BOSS_SIZE = 5; // [CACHE]
export const BATTERY_SIZE = 2; // [CACHE]
/** South-west tile of the boss at the start [REC]. */
export const BOSS_START = L(29, 29);
/** Where the tank stands for the first attacks, three tiles south of it. UNVERIFIED. */
export const PLAYER_START = L(31, 25);

/**
 * The four batteries' south-west tiles [UNVERIFIED; the cache map has tall vines
 * (blocked tiles) on their west and east sides]. reach: [W] the south-west and north-east are in melee's reach, the
 * north-west only in ranged and magic's, the south-east in nobody's.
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
/** Touched to flying: the form changes. UNVERIFIED. */
export const WAKE_TICKS = 5;
/** Flying form to its first attack [REC: 787 -> 791] and every attack after [W][REC: 5]. */
export const FIRST_ATTACK = 4;
export const ATTACK_SPEED = 5;
/** Rise to first attack [REC: 871 -> 876]. */
export const AFTER_RISE = 5;
/** Regular attacks before mushrooms: [W] "roughly every 3-5"; first run 4-6, then 2-6 (UNVERIFIED counts; the recording's first run is 5). */
export const MUSHROOMS_AFTER_FIRST: readonly [number, number] = [4, 6];
export const MUSHROOMS_AFTER: readonly [number, number] = [2, 6];
/** The hit lands 4 ticks after a rock throw [UNVERIFIED]; the slam 1 tick after. */
export const ROCK_IMPACT = 4;
export const SLAM_IMPACT = 1;
/** A target under it the tick before goads the slam "a majority of the time" [W]; 5 of 9 turns UNVERIFIED. */
export const SLAM_CHANCE = 5 / 9;
/** Chase: target this far off its edge (UNVERIFIED), its next attack 2 ticks on (the recording: mushrooms 821, swoosh 824, attack 827). */
export const CHASE_DISTANCE = 5;
export const CHASE_ATTACK_DELAY = 2;
/** The hit that breaks the shield, then 3 ticks to the landing. UNVERIFIED. */
export const FALL_TICKS = 3;
/** Landed to flying [REC: 836 -> 871 = 35; the wiki says 34]. */
export const GROUNDED_TICKS = 35;
/** First vines after landing [UNVERIFIED 5; the wiki says 6], then every 3 [W]; none in the last 6 ticks (UNVERIFIED). */
export const VINE_FIRST = 5;
export const VINE_EVERY = 3;
export const VINE_LAST_BEFORE_RISE = 6;
/** A vine swipes 3 times [W], 3 ticks apart; it sinks 12 ticks after it grows and is gone one tick later (UNVERIFIED timings). */
export const VINE_SWIPES: readonly number[] = [3, 6, 9];
export const VINE_DESPAWN = 12;
export const VINE_GONE = 13;
/** A mushroom is ripe 3 ticks after it grows [UNVERIFIED; the wiki says 5], bursts when the player is beside it; hits 1 tick on, gone 2 ticks on. */
export const MUSHROOM_RIPE = 3;
export const MUSHROOM_HIT = 1;
export const MUSHROOM_GONE = 2;
/** Beam: lands 10 ticks after it starts (UNVERIFIED); enraged: mushrooms, beam 5 on, mushrooms 15 after that (UNVERIFIED). */
export const BEAM_IMPACT = 10;
export const ENRAGED_TO_BEAM = 5;
export const ENRAGED_TO_MUSHROOMS = 15;
/** A destroyed battery's blast hits the boss 4 ticks on, its form becomes rubble 3 ticks on, the boss's last form 7 ticks after death (UNVERIFIED). */
export const BLAST_TICKS = 4;
export const WRECK_TICKS = 3;
export const DEATH_TICKS = 7;

// ---- numbers ----
export const SHIELD = 550; // [CACHE][W] team of 1
export const HEALTH = 1100; // [CACHE][W]
/** Enrage below a third of its true hitpoints [W]. */
export const ENRAGE_BELOW = 0.33;
export const BASE_DEFENCE = 260; // [CACHE][W]
export const DEFENCE_FLOOR = 156; // [W] 260 x 0.6
export const BASE_MAGIC = 250; // [CACHE][W]
/** On rising: Defence = 260 - 130 x damage / 1,100, Magic = 250 + 125 x damage / 1,100 [W]. */
export const DEFENCE_LOST = 130;
export const MAGIC_GAINED = 125;
/** Rocks: [W] infobox max hit 25 but the strategy page says "up to 50+"; 50 UNVERIFIED. Protect from Missiles leaves 20% [W: reduced]. */
export const ROCK_MAX = 50;
export const ROCK_PRAYED_MAX = 10;
/** Slam: UNVERIFIED 50, 27 through Protect from Melee (scaled as the vines are). */
export const SLAM_MAX = 50;
export const SLAM_PRAYED_MAX = 27;
/** Landing: "up to 30" to players adjacent [W]. */
export const LAND_MAX = 30;
/** Vines: up to 20, around 11 with Protect from Melee [W]; 17-20 and 10-11 UNVERIFIED (fixed near-max hits). */
export const VINE_HIT: readonly [number, number] = [17, 20];
export const VINE_PRAYED_HIT: readonly [number, number] = [10, 11];
/** Mushroom: 10 to a player beside it as it bursts [W]; poison and the run lock are not modelled (no engine support). */
export const MUSHROOM_DAMAGE = 10;
/** Beam: infobox "99+" [W]; 96 UNVERIFIED. Protect from Magic and a wall each take a third off [W]. */
export const BEAM_DAMAGE = 96;
export const BEAM_THIRD = 2 / 3;
/** Inert Guardian: UNVERIFIED 150 hitpoints solo (cache row says 180), flat armour -4 [W]. */
export const BATTERY_HP = 150;
export const BATTERY_FLAT_ARMOUR = 4;
/** Blast: 40% of its maximum shield while flying, 15% of its maximum hitpoints while grounded [W]. */
export const BLAST_SHIELD = 0.4;
export const BLAST_HEALTH = 0.15;
/** Halberds reach it in the air [W]: dragon, crystal, noxious (ids UNVERIFIED as a complete list). */
export const HALBERDS: ReadonlySet<number> = new Set([3204, 23987, 29796]);

export const MESSAGES = {
  melee: "It's flying too high to hit using melee.", // UNVERIFIED text
  beam: 'The Archive Guardian focuses intently on you!', // [W]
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

/** Boss combat numbers per form [W infobox]: magic defence +130 flying, +50 grounded; Magic level rises as it rises. */
export function bossCombat(grounded: boolean, magic: number = BASE_MAGIC): NpcCombat {
  return {
    hitpoints: grounded ? HEALTH : SHIELD,
    attack: LEVELS.attack,
    strength: LEVELS.strength,
    defence: BASE_DEFENCE,
    ranged: LEVELS.ranged,
    magic,
    defenceBonus: { stab: 120, slash: 110, crush: 20, magic: grounded ? 50 : 130, ranged: 120 },
    rangedDefence: { light: 55, standard: 120, heavy: 50 },
    attackBonus: 0,
    attackBonuses: { melee: 0, ranged: 350, magic: 350 },
    attackSpeed: ATTACK_SPEED,
    defenceFloor: DEFENCE_FLOOR,
  };
}

const NO_BONUS = { stab: 0, slash: 20, crush: -20, magic: -20, ranged: 20 }; // [W] Inert Guardian infobox
const BATTERY_COMBAT: NpcCombat = {
  hitpoints: BATTERY_HP, attack: 1, strength: 1, defence: 50, ranged: 1, magic: 50, defenceBonus: NO_BONUS, attackBonus: 0, attackSpeed: 4,
};
const MINOR_COMBAT: NpcCombat = { ...BATTERY_COMBAT, hitpoints: 1 };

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
