// The Wyrd (The Blood Moon Rises, the Burgh de Rott ruin): every id, tile, stat and timing the fight uses, each with
// its source (docs/bosses/wyrd.md). Sources: C = the game cache (npc / seq / spotanim / loc defs and map square 11892,
// dumped), W = OSRS wiki (Wyrd), R = replays/community/quests/OSRS-TheBloodMoonRises-4288-rev239 (three attempts:
// t27784-28016 died, t28612-28895 died, t28996-29297 cleared; "R t<tick>"). UNVERIFIED = no recording or wiki fact.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square of the ruin (C; R: every fight tile is in it, no instance offset in the transcript). */
export const REGION = 11892;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

export const NPC = {
  wyrd: 16212, // C "Wyrd", level 564, size 3 (R t27784 add)
  post: 15996, // C: the form he takes as the fight ends (R t29295 transformation)
  holder: 15746, // C: invisible npc that carries the roar spotanims (R t27801 add)
  veliaf: 15882, // C "Veliaf Hurtz", slumped (R t27784 add, never acts)
  vanescula: 15912, // C "Vanescula Drakan", unconscious (R t27784 add, never acts)
} as const;

export const SIZE = 3; // C, W

/** Seqs (C: the Wyrd's are skeletal, skeleton 2672, like his stand 14014 and walk 14016). */
export const SEQ = {
  stand: 14014,
  walk: 14016,
  punchRight: 14018, // R: 12 of 21 punches
  punchLeft: 14019, // R: 9 of 21 punches (the hand looks random: no tie to his step or the player's side found)
  tantrum: 14021, // R: the ranged attack (65), the taunt pose (5), the left-hand slam (R t27960)
  slam: 14022, // R: the right-hand slam (5 of 5 recorded right-hand slams)
  screech1: 14023, // R: the one-wave screech before the slams, and the taunt
  screech2: 14024, // R: the two-wave screech
  screech3: 14025, // R t28007 / t28883: the bloody screech
  playerImpact: 13948, // R t27804: the player as a screech wave lands
  poolSpawn: 14031, // R t28006: loc anim on every blood pool as it appears
} as const;

/** Npc seqs of the scenery (C stand seqs). */
export const SCENERY_SEQ = { veliaf: 6282, vanescula: 14166 } as const;

/** Spotanims (C; R for use and delays). */
export const SPOT = {
  tantrum: 3852, // on him with every ranged tantrum (R 65 of 65)
  tantrumImpact: 3866, // on the player with every ranged tantrum, delay 10 (R 65 of 65)
  roar: 3863, // on the holder at his centre tile, one per screech wave (R t27801)
  shockwave: 3588, // map anim on every tile a slam reaches (R t27828)
  poolBurst: 3859, // map anim as the player bursts a blood pool (R t28008)
  lightning: 3861, // map anim as lightning clears a pool (R t28009)
  shield: 3862, // map anim at his centre with the bloody screech (R t28007)
} as const;

/** The blood pool loc (C: size 1, interact type 0 = no collision, idle anim 14032; R t28006 shape 10 rotation 0). */
export const POOL_LOC = 61318;
export const POOL_SHAPE = 10;

/** Sounds (R). */
export const SOUND = {
  tantrum: 6182, // synth on the player with every ranged tantrum (R 65 of 65)
  slam: 11968, // area at his centre, range 15, with each slam (R t27828, t27830, t27958, t27960)
  bloodRain: 11943, // area at his centre as the pools appear (R t28006, t28882)
  lightning: 11971, // area at each cleared pool, range 15, delay 15 cycles (R t28009)
  hurt: 11947, // synth each time he is hit (R 299 times, one per hitsplat on him)
} as const;
export const SOUND_RANGE = 15;

/** Levels [C stats = W infobox: attack 250, defence 180, strength 250, hp 1100, ranged 250, magic 250]; bonuses [W]. */
export const COMBAT: NpcCombat = {
  hitpoints: 1100, attack: 250, strength: 250, defence: 180, ranged: 250, magic: 250,
  attackBonus: 80, attackBonuses: { melee: 80, ranged: 80, magic: 80 },
  defenceBonus: { stab: 30, slash: 30, crush: 30, magic: 30, ranged: 150 },
  rangedDefence: { light: 150, standard: 150, heavy: 150 },
  attackSpeed: 5, // W "5 ticks"
};
export const LEVEL = 564; // C, W

/** Spawn tiles [R: the same in all three attempts]. Facing west (JAU11 512), the scenery south-east (1792). */
export const BOSS_START = t(2972, 7455);
export const PLAYER_START = t(2968, 7455);
export const VELIAF_TILE = t(2966, 7459);
export const VANESCULA_TILE = t(2965, 7454);
export const FACE = { west: 512, southEast: 1792 } as const;

/** The ruin's floor [C: map square 11892 plane 0, walkable tiles], x from 2958, top row y 7470. */
export const ROOM_X = 2958;
export const ROOM_TOP = 7470;
export const ROOM = [
  '###################################', '###################################', '###################################',
  '################..###.#############', '##############.....#....###########', '#############......#.....##########',
  '#############.............#########', '##############...........##########', '##########..##...........##..######',
  '#########.....................#####', '########.......................####', '#######.......................#####',
  '######.........................####', '######........................#####', '######.............##.......#######',
  '######......................#######', '######.......................######', '#######.....................#######',
  '#########...................#######', '##########.................########', '###########.##...........##########',
  '##############...........##########', '#############.............#########', '##############.....#......#########',
  '################..##......#########', '#####################.##.##########', '###################################',
  '###################################', '###################################', '###################################',
  '###################################',
];
/** Inside the ruin [R: every recorded player, boss and pool tile is in x 2964..2988, y 7446..7462]. */
export const ARENA = { x0: 2963, x1: 2989, y0: 7445, y1: 7465 } as const;

// ---- Cadence [R, 106 attack seqs over the three attempts] ----

/**
 * After a punch or a tantrum on tick A he stands on A + 1 and chases from A + 2: the goal is the player's tile as
 * the chase starts, and he steps toward it until his footprint covers it (R: tantrum -> tantrum is idle, idle, then
 * walks, 60 of 60; gap - walks = 2; his footprint ends on the goal 46 of 103 chases, within 1 of it 73 - the rest UNVERIFIED). Then he
 * throws the tantrum standing on the next tick. A punch is a chase step that lands his footprint on the player.
 */
export const CHASE_FROM = 2;
/** A tantrum is never sooner than this after the last attack [W attack speed 5; R shortest tantrum gaps 6 and 7]. */
export const TANTRUM_GAP = 5;
/**
 * A punch: on a chase tick with the player within a tile of his footprint he steps onto them and punches (R: 21 of
 * 21 punches on a step tick, the player under his new footprint 17 of 21). No sooner than PUNCH_GAP after a tantrum
 * [R: 3, twice] and PUNCH_AFTER_PUNCH after a punch [W attack speed 5; R punch -> punch 5 six times, 4 three, 6 once].
 */
export const PUNCH_GAP = 3;
export const PUNCH_AFTER_PUNCH = 5;
/** The opening punch comes no sooner than 7 ticks after the spawn (R: t+7 with the player 3 tiles off, t+11, t+10). */
export const FIRST_ATTACK = 7;
/** The chase gives up and attacks after this many steps (UNVERIFIED: R longest chase 8 steps). */
export const CHASE_CAP = 14;
/** Spawn: he stands two ticks, chases from the third, and opens with a punch (R: walks t+3, punches t+7 / +11 / +10). */
export const FIRST_CHASE = 3;

/** The screech comes exactly 5 ticks after every second punch (R 8 of 8), whatever the player does. */
export const PUNCHES_PER_SCREECH = 2;
export const SCREECH_AFTER_PUNCH = 5;
/** He stands through a screech and chases from S + 7 (R: 6 of 6 two-wave screeches, next attack S + 10 / S + 13). */
export const SCREECH_HOLD = 7;
/** The screech's cast takes the attack slot: the next attack counts from S + 5 like after a punch (R: S + 10 / S + 13). */
export const SCREECH_CAST = 5;
/**
 * Screech waves land 3 ticks after the seq, one tick apart (R t27804 / t27805: 20 and 18 off a two-wave screech).
 * A wave hits only a player with an overhead protection prayer on (R: 1 landed screech, prayer on; 6 with no
 * overhead, no splat; W "turn off overhead prayers"). Damage 16..22 UNVERIFIED (R: only 20 and 18 recorded).
 */
export const WAVE_FIRST = 3;
export const WAVE_DAMAGE = { min: 16, max: 22 } as const;
/** Prayer drained by a landed wave = damage / 2 (R: prayer 77 -> 66 -> 57 over the two waves, one point of it the passive drain). */
export const WAVE_DRAIN_DIVISOR = 2;
export const SCREECH_MESSAGE = "<col=ff0000>The Wyrd's screech disrupts your concentration!";
/** Roar spotanim delays per wave, in cycles (R t27801: 0 and 30; the bloody screech's eight R t28007). */
export const ROAR_DELAYS = { one: [0], two: [0, 30], bloody: [0, 0, 30, 60, 90, 120, 150, 180] } as const;
/** The holder goes 7 ticks after the screech (R t27801 -> t27808). */
export const HOLDER_LIFE = 7;

/**
 * Every third screech from the second (2nd, 5th, ...) is the one-wave kind and the slams follow it: first slam
 * S + 7, second S + 9 (R 3 of 3 sets), each a hit the tick after (R t27829 24, t27831 19, t29179 35, t29181 26).
 * Then he chases from the second slam + 2 (R 3 of 3).
 */
export const SLAM_SCREECH_FIRST = 2;
export const SLAM_SCREECH_EVERY = 3;
export const SLAM_AFTER = 7;
export const SLAM_SECOND = 2;
export const SLAM_HIT_DELAY = 1;
/** Slam damage: not cut by any prayer (R 24 and 19 through Protect from Melee); max 35 [R highest 35], min 0 UNVERIFIED. */
export const SLAM_MAX = 35;
/**
 * Each slam hits the side of the hand of the matching punch of the pair before the screech [W "the areas of ground
 * he smashes matches the hand(s) he punched with"; R: right slams 14022 after right punches 5 of 5, a left slam 14021
 * at t27960 after the left punch of t27946]. The side is left / right of his facing (held cardinal through the
 * screech, R t27821-27830): every tile up to SLAM_REACH from his centre on that side or on the centre line, outside
 * his footprint. The recorded fans are rays of this half-plane (46 to 145 tiles); the exact ray shape is UNVERIFIED.
 */
export const SLAM_REACH = 9;
/** Shockwave map anim delay in cycles by chebyshev distance from the centre (R t27828: 2 next to him, then 10, 15 ... 30). */
export const shockDelay = (d: number): number => (d <= 1 ? 2 : 5 * d);

/** Punch [W max hit 30, chip through prayer; R 6 prayed punches 0..5, unprayed 0s 9 of 15 = accuracy rolled]. */
export const PUNCH_MAX = 30;
export const PUNCH_PRAYED = { minHit: 0, maxHit: 5 } as const;
/** Tantrum: max 30 [W], rolled vs ranged defence [R 23 0s in 65]; not cut by Protect from Melee or Magic [R t27896 19, t27912 21]. */
export const TANTRUM_MAX = 30;
/** Both basic attacks land one tick after the seq (R 86 of 86). */
export const HIT_DELAY = 1;

/**
 * A punch knocks the player one tile away from his centre as it stood at the start of the tick, on the longer axis
 * (R 17 of 17); a diagonal tie goes NE -> N, SE -> E, SW -> S, NW -> W (R 4 of 4). The game moves the player with an
 * exact move (from cycle 23 to 28, R 21 of 21); the sim snaps the player there.
 */
export const KNOCK_MOVE = { start: 23, end: 28 } as const;
/** Back to a wall: "You hit the wall behind you painfully." [W]; the damage, 0..10, is UNVERIFIED (never recorded). */
export const WALL_MESSAGE = 'You hit the wall behind you painfully.';
export const WALL_MAX = 10;

// ---- Bloody screech (W "second phase": blood pools instead of the screech) ----

/**
 * The screech slot arms it once he is at or below this hp, and from then on every screech slot (UNVERIFIED: W
 * "instead of a normal screech"; R saw one per attempt before the player died). Threshold: R normal screech at 468
 * (t29171), bloody slots at 411 and 454 - UNVERIFIED in (411, 468); R t27986 also skipped a slot at hp 503.
 */
export const BLOODY_HP = 462;
/** It fires on the 1st..3rd attack after the slot (R: 3rd t28006, 1st t28882); that attack is a tantrum seq that deals nothing. */
export const BLOODY_DEFER = { min: 1, max: 3 } as const;
/** Pools on every open floor tile 3..7 tiles (chebyshev) from his centre [R t28006: 114, t28882: 126, dx and dy within -7..7]. */
export const POOL_RING = { inner: 3, outer: 7 } as const;
/**
 * From the screech tick on, a pool under the player's tile (where they ended the last tick) bursts: the pool goes and
 * a hit lands that tick of 18, then 11 more for each pool burst since the rain began [R: 19, 26, 38 and 18, 29, 40, 49]
 * plus 0..2 (UNVERIFIED spread). Not cut by prayer.
 */
export const BURST = { base: 18, ramp: 11, spread: 2 } as const;
/** Lightning clears 5..8 pools a tick from the screech + 2 [R: 5, 7, 7, 3, 7, 18, 13 and 5, 8, 7, 3, 6, 21, 15, 21, 16, 13]. */
export const LIGHTNING_FROM = 2;
export const LIGHTNING_COUNT = { min: 5, max: 8 } as const;
/** The rain ends this many ticks after the screech, whatever pools are left (UNVERIFIED: both recorded players died in it). */
export const RAIN_TICKS = 30;

// ---- End and taunts ----

/** The fight ends the tick a hit takes him to this hp or below (R t29295: 155 -> 141, so in 141..154; W "~10%"); 143 UNVERIFIED. */
export const END_HP = 143;
/** Status 'won' this many ticks after the end (R t29295 transformation -> t29297 the fight npcs removed). */
export const END_DESPAWN = 2;

/**
 * Taunts [R: 5]: screech01 and an overhead line, then a tantrum seq pose 2 ticks later with no gfx, sound or hit.
 * Order "<name>... Leave!" then "Your blood... I... Hunger!" (R 2 attempts; the third only the second). The trigger
 * is UNVERIFIED: here the line comes due as hp falls below 80% / 55% (R hp 873 / 873 at "Leave", 574 / 596 / 439
 * at "Hunger") and is said on the next chase tick 4 or more ticks after an attack.
 */
export const TAUNTS = [
  { frac: 0.8, text: '... Leave!', name: true },
  { frac: 0.55, text: 'Your blood... I... Hunger!', name: false },
] as const;
export const TAUNT_AFTER = 4;
export const TAUNT_POSE = 2;
/** Punch grunts (R: 6 of 21 punches; "Grah!" 5, "Ragh!" 1). */
export const GRUNTS = ['Grah!', 'Ragh!'] as const;
export const GRUNT_ONE_IN = 4;
export const LIGHTNING_SOUND_DELAY = 15;

export function wyrdSpawn(): NpcSpawn {
  return {
    npcId: NPC.wyrd, name: 'Wyrd', combatLevel: LEVEL, tile: BOSS_START, size: SIZE, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: FACE.west, combat: COMBAT, boss: true,
    // W: 100% freeze resistance.
    freezable: false,
  };
}

const NO_COMBAT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
};

/** Veliaf and Vanescula lie in the ruin (R t27784), not attackable, not in anyone's way. */
export function scenerySpawns(): NpcSpawn[] {
  return [
    { npcId: NPC.veliaf, name: 'Veliaf Hurtz', combatLevel: 0, tile: VELIAF_TILE, size: 1, standSeq: SCENERY_SEQ.veliaf, walkSeq: SCENERY_SEQ.veliaf, orientation: FACE.southEast, combat: NO_COMBAT, attackable: false, blocksNpcs: false },
    { npcId: NPC.vanescula, name: 'Vanescula Drakan', combatLevel: 0, tile: VANESCULA_TILE, size: 1, standSeq: SCENERY_SEQ.vanescula, walkSeq: SCENERY_SEQ.vanescula, orientation: FACE.southEast, combat: NO_COMBAT, attackable: false, blocksNpcs: false },
  ];
}

/** The roar holder at his centre, facing his screech direction (R t27801 spawnangle east, t27847 north). */
export function holderSpawn(tile: Tile, orientation: number): NpcSpawn {
  return { npcId: NPC.holder, name: '', combatLevel: 0, tile, size: 1, standSeq: -1, walkSeq: -1, orientation, combat: NO_COMBAT, attackable: false, blocksNpcs: false };
}
