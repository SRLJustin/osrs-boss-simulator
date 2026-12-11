// Bork and the Smorks (The Fractured Archive, second boss) numbers; docs/bosses/bork.md has the prose.
// Tags: [CACHE] npc / seq / spotanim / loc defs of the default cache, [W] the OSRS wiki (Bork oldid 15419408, The Smorks
// oldid 15419409, The Fractured Archive/Strategies "Bork and the Smorks", read 2026-12-10), [REC] the recordings
// replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-01/-02/-03 (ends at Bork) checked against every other
// OSRS-TFA-*Guardian-Bork* recording (21 distinct raids, 5-player teams); "01 t780" = tick 780 of -01.
// UNVERIFIED = a value no source above gives.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The room is map square 65,87; the transcripts' npc and player tiles are these template tiles [REC build_area 4160,5568 rotation 0]. */
export const REGION = (65 << 8) | 87;
const T = (x: number, y: number): Tile => ({ x, y, plane: 0 });

export const NPC = {
  bork: 16640, // [CACHE] "Bork", 4x4, stand 14540, walk 14539
  smorks: 16641, // [CACHE] "The Smorks", 3x3, stand 14553
} as const;

export const SEQ = {
  borkIdle: 14540, // [CACHE]
  borkWalk: 14539, // [CACHE]
  gong: 14542, // [REC] every beat
  stun: 14545, // [REC] 'npc_bork_14_cycle_stun01', on the big bomb's landing
  stompIn: 14549, // [REC] with "Bork very angry!!"
  stomp: 14550, // [REC] first slam 1 tick on
  stompOut: 14551, // [REC] stomp + 6
  death: 14541, // [REC] on Bork's death tick with spot 4036, gone 7 ticks later
  smorksIdle: 14553, // [CACHE]
  cannon: 14554, // [REC] ranged, magic and napalm shots
  bigCannon: 14555, // [REC] the big bomb
} as const;

export const SPOT = {
  stun: 4041, // [REC] on Bork with 14545
  stomp: 4039, // [REC] on Bork with 14550 and 14551
  rangedShot: 4056, // [REC] projectile, source the Smorks' centre
  magicShot: 4057, // [REC] projectile
  magicHit: 4058, // [REC] on the player, delay = the flight
  napalm: 4045, // [REC] projectile at a tile
  napalmFire: 4046, // [REC] map anim on each splashed tile on landing
  napalmSplat: [4047, 4048, 4049, 4050], // [REC] with 4046: 4047 + the oil loc's rotation on that tile (2,797 of 2,797)
  oilGone: [4051, 4052, 4053, 4054], // [REC] on every oil tile left when the room is won, 4051 + its rotation (OcellusP1-01 t885)
  bigBomb: 4440, // [REC] projectile at a tile
  napalmShadow: 1447, // [REC] map anim on the napalm's target tile at the shot (01 t797)
  bombShadow: 1448, // [REC] map anim on the big bomb's target tile at the shot (01 t819)
  dust: 4395, // [REC] 'tfa_wave_dust_short' map anims, the beats' and slams' hit area
  borkDeath: 4036, // [REC] on Bork with 14541 (OcellusP1-01 t855)
  smorksDeath: [4060, 4061, 4062], // [CACHE] 'vfx_smork_tower_death' / 'goblins_death' / 'death_explosion'; [REC 9 of 9] 2 ticks after "Uh oh.", no delay
} as const;

/** Projectile flights in cycles from the shot [REC]: Smork shots 150 / 120 / 90 by attack speed 7 / 6 / 5-4 and enraged. */
export const SHOT = { start: 0, startHeight: 270, endHeight: 100, slope: 20, progress: 100 } as const;
export const SHOT_END: Readonly<Record<number, number>> = { 7: 150, 6: 120, 5: 90, 4: 90, 2: 90 };
export const NAPALM_FLIGHT = { start: 0, end: 120, startHeight: 270, endHeight: 0, slope: 30, progress: 100 } as const;
export const BOMB_FLIGHT = { start: 15, end: 150, startHeight: 270, endHeight: 0, slope: 30, progress: 100 } as const;

/** Oil left by the napalm [REC]: loc 'tfa_bork_ragged_tile', shape 10, random turn; removed 199 ticks later. */
export const OIL_LOC = 62544;
export const OIL_SHAPE = 10;

/** Server area sounds on a tile: [id, range] [REC, the event on the same tick in every recording]. */
export const SOUND = {
  gong: [10051, 10], // 132 of 132 beats
  napalmLaunch: [12240, 15],
  napalmLand: [12239, 6],
  bombLaunch: [12248, 15], // delay 15 cycles
  stun: [12249, 20], // the bomb landing: stun 46 of 46, miss 13 of 13
  bombMissEcho: [12250, 20], // delay 30, miss 13 of 13
  stunCrash: [3201, 20],
  stunVoice: [12273, 15],
  stunRumble: [12758, 15], // 46 of 46 stuns
  start: [12769, 30], // with "Challenge started", at Bork's SW + 2 (01 t776)
  smorksDeath: [12761, 15], // with "Uh oh." (OcellusP1-01 t876)
  smorksCollapse: [12251, 15], // with the death graphics, 2 later (OcellusP1-01 t878)
} as const;
/** The Smorks' voice with every napalm line, one of these at their centre, range 15 [REC 01 t796 12747, Moia-2raids-03 t1200 12748, OcellusP1-01 t872 12754]. */
export const NAPALM_VOICES: readonly number[] = [12747, 12748, 12749, 12750, 12751, 12752, 12753, 12754, 12755, 12756];
/** Synths to the shot's target: 12245 ranged / 12241 magic at the shot, 24 delayed by the flight [REC 01 t789, OcellusP1-01 t866]. */
export const SHOT_SYNTH = { ranged: 12245, magic: 12241, impact: 24 } as const;

export const BORK_SIZE = 4; // [CACHE]
export const SMORKS_SIZE = 3; // [CACHE]
/** Spawn tiles (south-west) [REC 01 t769: Bork 4194,5604 facing east, the Smorks 4190,5598 facing west]. */
export const BORK_START = T(4194, 5604);
export const SMORKS_TILE = T(4190, 5598);
/** The pre-room teleporter puts the player here [REC 01 t780]. */
export const PLAYER_START = T(4185, 5599);
/** Open floor [REC: union of every slam's dust, 242 tiles; cache collision dump agrees]: x 4184..4198, y 5591..5607 less the four corners and the Smorks. */
export const FLOOR = { x0: 4184, x1: 4198, y0: 5591, y1: 5607 } as const;

// ---- timings (ticks) ----
/** "Challenge started" (the sim's tick 1) to Bork's first beat and the Smorks' first shot [REC: 8 and 13 in all 25 distinct fights]. */
export const START_TICK = 1;
export const FIRST_GONG = 8;
export const FIRST_SHOT = 13;
/** Beat and shot speed by tier (Smorks above 75% / 50% / 25% / below) [W: 7, one faster per 25% the Smorks lose; REC gong gaps 7x261, 6x238, 5x268, 4x154]. */
export const SPEEDS = [7, 6, 5, 4] as const;
/** The second beat lands 2 ticks after the first [REC: dust on G and G+2 in every beat, sound 10051 on both in 458 of 489]. */
export const BEAT2 = 2;
/**
 * The first beat dusts every ring around Bork out to his target's distance at the end of the tick before (at least 1)
 * [REC 452 of 489 beats]; the second only ring 1 [REC 458 of 458]. Both read his tile before that tick's step. The
 * widest seen is 7; past 8 UNVERIFIED (no hit).
 */
export const BEAT_REACH = 8;
/** Beat dust delay in cycles = Manhattan distance from Bork's SW tile + (2, 2) [REC 14,728 of 14,728 tiles; second beat 8,424 of 8,424]. */
export const BEAT_ORIGIN = 2;
/**
 * Slam dust delay in cycles = Manhattan distance from a foot tile of his 4x4 (under him too, 0 there) [REC 219 of 219
 * slams]. The two feet flank the way he faces, slams 1 and 3 on the first, 2 and 4 on the second; he faces the
 * Smorks in most stomps [REC]. Offsets from his SW tile by 8-way direction E, NE, N, NW, W, SW, S, SE.
 */
export const FEET: readonly (readonly [readonly [number, number], readonly [number, number]])[] = [
  [[3, 1], [3, 2]], [[3, 2], [2, 3]], [[2, 3], [1, 3]], [[1, 3], [0, 2]],
  [[0, 2], [0, 1]], [[0, 1], [1, 0]], [[1, 0], [2, 0]], [[2, 0], [3, 1]],
];
/** A say comes 1 tick before the napalm shot and 2 before the big bomb [REC 105 of 105 napalms; 77 of 77 bombs]. */
export const NAPALM_SAY = 1;
export const BOMB_SAY = 2;
/** Gap to the next shot after a napalm and after a big bomb, by speed s [REC: 13/11/9/7 and 12/10/8/6]. */
export const afterNapalm = (s: number): number => 2 * s - 1;
export const afterBomb = (s: number): number => 2 * s - 2;
/**
 * Napalm splash, a streak along the flight from the Smorks' centre tile (SW + 1,1) to the target, snapped to one of 8
 * directions; offsets [x, y] below are for a flight going north (straight) or north-east (diagonal), turned a quarter
 * clockwise per two directions. The core always splashes; each side tile on its own roll (percent). Tiles off the
 * floor, on the Smorks, on a corner or already oiled drop out [REC 300 of 300 napalm landings in every recording:
 * core all splashed, nothing outside core + sides; W "a 3-tile-wide line pointing toward the Smorks"]. The side
 * percents are UNVERIFIED fits (straight 53 of 89 and 16 of 59, diagonal 105 of 325).
 */
export const NAPALM_CORE = {
  straight: [[0, 0], [0, 1], ...[-2, -1, 2, 3].flatMap((y) => [-1, 0, 1].map((x) => [x, y] as const))],
  diagonal: [[0, 0], [1, 1], [-1, -1], [-2, -1], [-1, -2], [-2, -2], [2, 2], [3, 2], [2, 3], [3, 3]],
} as const satisfies Record<string, readonly (readonly [number, number])[]>;
export const NAPALM_SIDES = {
  straight: [[-1, 0, 60], [1, 0, 60], [-1, 1, 27], [1, 1, 27]],
  diagonal: [[-1, 0, 32], [0, -1, 32], [1, 0, 32], [0, 1, 32], [1, 2, 32], [2, 1, 32]],
} as const satisfies Record<string, readonly (readonly [number, number, number])[]>;
/** Napalm fire map-anim delay in cycles = 3 x the Chebyshev distance from the target tile [REC 300 of 300 landings]. */
export const FIRE_DELAY_PER_TILE = 3;
/**
 * A missed big bomb splashes on landing (fire 4046 at delay 0 + splats, oil next tick): its tile and random free tiles
 * of the 3x3 round it, 3 to 6 tiles in all [REC 22 distinct misses: 3 x4, 4 x5, 5 x11, 6 x2; one of 1 left out].
 */
export const BOMB_SPLASH_SIZES: readonly (readonly [number, number])[] = [[3, 4], [4, 5], [5, 11], [6, 2]];
/** Napalm lands 4 ticks on (fire on the tiles), its oil appears 5 on and lasts 199 [REC 140 of 140; 381 oil tiles]. */
export const NAPALM_LAND = 4;
export const OIL_AT = 5;
export const OIL_TICKS = 199;
/** The big bomb lands 5 ticks on [REC BOMB_FLIGHT]. */
export const BOMB_LAND = 5;
/**
 * In the 6-shot cycle counted from the first shot the napalm is shot 2 [REC 105 of 105] and the big bomb shot 4 or 5
 * [REC 36 / 41; no rule found]. A missed bomb and Bork's death leave the cycle as it is (every recorded miss and
 * enrage: the next napalm 6 shots after the last).
 */
export const CYCLE = 6;
export const NAPALM_POS = 2;
export const BOMB_POS: readonly number[] = [4, 5];
/**
 * Big bomb on a tile of Bork's 4x4 at the landing: stunned on the landing (51 of 51; every miss was off his 4x4, 13 of 13;
 * the wiki's "3x3" does not fit); "Bork very angry!!" + 14549 14 later, stomp 16, out 22 (47 of 47 that got there) [REC].
 * In a team "Bork smash <name> now." 13 after the stomp and the beats again 17 after it (170 of 170 stomps with the
 * line); with his target the only player left, no line and the beats again 15 after the stomp (3 of 3, 01 t1373 ->
 * t1388) [REC] - the sim is solo, so 15.
 */
export const STUN = { angry: 14, stomp: 16, out: 22 } as const;
export const GONG_AFTER_STOMP = 15;
/**
 * Big bomb missed: he still walks and beats until "It stomp time!" 7 after the shot, stomp 10, out 16 [REC 13 of 13;
 * beats on the landing tick 6, the next 1]. The stun and that line drop a pending second beat [REC 80 of 80 with the
 * gong 1 or 2 ticks before].
 */
export const MISS = { say: 7, stomp: 10, out: 16 } as const;
/**
 * The Smorks still fire up to 10 ticks into a stomp, then wait: their next shot is one beat after his beats come back
 * [REC every stomp: after a miss shots at +0/+2 and +6/+9, then gong + speed (17 + 7 = 24); after a stun gong + speed;
 * lone target 01 t1373: gong +15, shot +19 at speed 4; W "who will not attack during this period"].
 */
export const SMORKS_HOLD_FROM = 11;
/** Slams 1, 4, 7 and 10 ticks after 14550 [REC 103 of 105], each with area sound 10051 [REC 219 of 220]. */
export const SLAMS: readonly number[] = [1, 4, 7, 10];
/** Bork dead: despawns 7 later; the Smorks shout 7 later, shoot 11 later, then every 2 (napalm gap 3, after it 3) [REC 9 kills]. */
export const BORK_GONE = 7;
export const ENRAGE = { say: 7, first: 11, speed: 2, napalmGap: 3, afterNapalm: 3 } as const;
/** The Smorks dead first: Bork stomps without end [W]; one stomp right after another, UNVERIFIED (never recorded). */
export const ENDLESS_STOMP_GAP = 12;
/** "Uh oh." to the Smorks' death graphics [REC 9 of 9]. */
export const SMORKS_DEATH_SPOTS = 2;
/** "Uh oh." (the Smorks die) to the end of the challenge [REC 9 kills: 9]. */
export const WIN_AFTER = 9;

// ---- damage ----
/**
 * Beat: always hits a player on its dust, 15-31; Protect from Melee leaves a quarter, rounded up, 4-8 [REC the
 * recorder's lone splats on dust: 79 unprayed 15-31, 639 prayed 4-8, no zero in either].
 */
export const BEAT_MIN = 15;
export const BEAT_MAX = 31;
export const BEAT_PRAYED: readonly [number, number] = [4, 8];
/** Slam: always hits off the shelter, 28-52 [REC 14 unprayed 28-51; W 52]; Protect from Melee leaves 17-33 [REC 40 prayed 17-33, one 9; the rule UNVERIFIED]. */
export const SLAM_MIN = 28;
export const SLAM_MAX = 52;
export const SLAM_PRAYED: readonly [number, number] = [17, 33];
/**
 * Smork shot: rolled, up to 29 [REC most seen 29 magic, 28 ranged]; the protection prayer leaves up to 7 (a quarter),
 * enraged too [REC 710 prayed shots 0-7, 398 of them 0; W "up to 7 through prayers" once Bork dies].
 */
export const SHOT_MAX = 29;
export const SHOT_PRAYED = 7;
export const ENRAGED_PRAYED = 7;
/** Napalm blast on any splashed tile: 19-30 [REC 19 of 19 hit, 19-28; W up to 30]; oil 6-7 a tick to a player on it at the end of the tick before [W; REC 38 of 50, 6-7]. */
export const NAPALM_MIN = 19;
export const NAPALM_MAX = 30;
export const OIL_HIT: readonly [number, number] = [6, 7];
/** Oil splashed onto Bork: 25-30 to him [W]. */
export const OIL_ON_BORK: readonly [number, number] = [25, 30];
/** Big bomb on the player's tile: up to 30 [W]; 1-2 tiles off it no hit [REC 36 of 36]; on it never recorded. */
export const BOMB_MAX = 30;

// ---- shadow ----
/**
 * The Smorks' 3x3 shelters a tile from a slam and from a beat's dust [W: "behind the Smorks"]: a tile is safe when no
 * tile of Bork's middle 2x2 has the game's projectile line of sight to it, nor it to that tile, with the Smorks' 3x3 the
 * only blocker [REC every distinct burst of 21+ dust tiles: 44 of 44 slams and 38 of 38 beats exact].
 */

// ---- tiers ----
/** Smorks below 75 / 50 / 25% of their hitpoints [REC say ticks at 74 / 51 / 26%]: the next speed, and Bork's flat armour +2 [W]. */
export const TIER_AT: readonly number[] = [0.75, 0.5, 0.25];
export const TIER_LINES: readonly (readonly [string, string])[] = [
  ['Bork get into it!', 'Smorks go faster!'],
  ['Bork make fast drum!', 'Smorks feeling drum beat now!'],
  ['Bork maximum crush!', 'Smorks go fastest!'],
]; // [REC]
export const LINES = {
  napalm: ['Fireeeeeeeeee!', 'Burny gloop!', 'Hot stuff!'],
  bomb: 'Big bomb! Bork watch out!',
  stunned: 'Oof.',
  smorksSorry: ['No! Fearless leader!', 'That you fault!', 'Bork! We sorry! No go!'],
  angry: 'Bork very angry!!',
  stompTime: 'It stomp time!',
  borkDead: 'Smorks... avenge... Bork.', // on his death tick (OcellusP1-01 t855)
  avenge: 'Human die for that!',
  smorksDead: 'Uh oh.',
} as const; // [REC]

// ---- combat ----
/** Solo hitpoints [W Bork / The Smorks: 1,650 and 650 since 11 November 2026; the cache and the recordings predate it: 1,500 / 600]. */
export const BORK_HP = 1650;
export const SMORKS_HP = 650;
/** Bork's flat armour 8 (+2 per 25% the Smorks lose, at most 14), 0 while stunned; magic resistance 0 (+2 per 25%) [W]. */
export const FLAT_ARMOUR = 8;
export const SMORKS_FLAT_ARMOUR = 2; // [W]
/** Flat armour is lifted for 32 ticks from the stun, and every melee hit on him lands in the first 26 [W Strategies]. */
export const NO_ARMOUR_TICKS = 32;
export const ALWAYS_HIT_TICKS = 26;

// ---- effects on the player ----
/**
 * Burn: the napalm blast adds 2 stacks, each tick on oil 1 [W "a burn that starts at 2 damage"; REC: blast 26 at
 * Ocellus-02 t1904 -> burn 2 x5, oil 7 at t1936 -> burn 1 x5, three oil ticks Bork-02 t1429-1431 -> 3 x4 then 1,
 * Ocellus-03 t837-839 the same]. A stack is held 20 ticks: present 20 after it, gone by 22 (Bork-02 t1451, Ocellus-04 t784).
 */
export const BURN = { blast: 2, oil: 1, ticks: 20 } as const;
/**
 * Bleed from an unprayed ranged shot that deals damage, 2 a hit [W]: 2 of the 12 recorded such hits on the recorder bled
 * (Bork-01 t900, Ocellus-3raids t2060), none of 152 prayed. One in 6 is that ratio, UNVERIFIED; every 4 ticks
 * (Ocellus-3raids t2061 / 2065 / 2069, runs on top) [REC], 14 ticks the engine's default [W Bleed].
 */
export const BLEED = { damage: 2, every: 4, oneIn: 6 } as const;
/**
 * Buff from an unprayed magic shot that deals damage: one style's levels +10 (Attack and Strength together, or Ranged;
 * Magic +4 [W]), never above base + 10, never lowered [REC: 35 -> 45 and 41 -> 51 Attack / Strength, 99 -> 109 Ranged,
 * Ranged 112 re-sent unchanged twice]. 6 of the 23 recorded such hits buffed: one in 4, UNVERIFIED; style picked evenly
 * (seen melee 2, Ranged 3, Magic 1).
 */
export const BUFF = { melee: 10, ranged: 10, magic: 4, oneIn: 4 } as const;
export const DEFENCE_FLOOR = 180; // [W] 300 x 0.6

/** Bork [W infobox; CACHE levels]: crush, speed 7. */
export const BORK_COMBAT: NpcCombat = {
  hitpoints: BORK_HP, attack: 200, strength: 200, defence: 300, ranged: 200, magic: 90,
  defenceBonus: { stab: 140, slash: 130, crush: 10, magic: 300, ranged: 50 },
  rangedDefence: { light: 80, standard: 50, heavy: 5 },
  attackBonus: 100, attackBonuses: { melee: 100, ranged: 0, magic: 0 },
  attackSpeed: SPEEDS[0], defenceFloor: DEFENCE_FLOOR,
};

/** The Smorks [W infobox; CACHE levels]: ranged and magic, speed 7; Defence can be drained to 0. */
export const SMORKS_COMBAT: NpcCombat = {
  hitpoints: SMORKS_HP, attack: 1, strength: 1, defence: 220, ranged: 185, magic: 185,
  defenceBonus: { stab: 220, slash: 170, crush: 160, magic: 400, ranged: 150 },
  rangedDefence: { light: 80, standard: 150, heavy: 80 },
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 250, magic: 185 },
  attackSpeed: SPEEDS[0], defenceFloor: 0,
};

export function borkSpawn(): NpcSpawn {
  return {
    npcId: NPC.bork, name: 'Bork', combatLevel: 871, tile: BORK_START, size: BORK_SIZE, standSeq: SEQ.borkIdle, walkSeq: SEQ.borkWalk,
    orientation: 1536, combat: BORK_COMBAT, boss: true, freezable: false,
  };
}

export function smorksSpawn(): NpcSpawn {
  return {
    npcId: NPC.smorks, name: 'The Smorks', combatLevel: 640, tile: SMORKS_TILE, size: SMORKS_SIZE, standSeq: SEQ.smorksIdle, walkSeq: SEQ.smorksIdle,
    orientation: 512, combat: SMORKS_COMBAT, freezable: false,
  };
}

/** Team-size hitpoints [W Bork "Hitpoints"; not used: the sim fights solo]. */
export const TEAM_HP: Readonly<Record<number, readonly [number, number]>> = {
  1: [1500, 600], 2: [1500, 600], 3: [2390, 940], 4: [3090, 1220], 5: [3780, 1490], 6: [4470, 1760], 7: [5160, 2030], 8: [5850, 2300],
};

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 14541 NPC_BORK_DEATH01). */
export const STAGE_SEQ = { despawn: 14541 } as const;
