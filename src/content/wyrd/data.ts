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

/**
 * The ruin's floor [C: map square 11892 plane 0, tiles with no full movement block in the built collision], x from
 * 2958, top row y 7470. R: no player, boss, pool or shockwave tile of the three attempts is on a '#'.
 */
export const ROOM_X = 2958;
export const ROOM_TOP = 7470;
export const ROOM = [
  '###################################', '###################################', '###################################',
  '###################################', '################..###.#############', '##############....###...###########',
  '##############....###....##########', '###############.........###########', '###############.........###########',
  '##########..##...........##..######', '#########.....................#####', '########.....................######',
  '#######.......................#####', '######............####.....########', '######............####.....########',
  '######............####.....########', '######......................#######', '#########..................########',
  '##########.................########', '###########.##...........##########', '###############.........###########',
  '###############.........###########', '##############....###....##########', '################..###....##########',
  '#####################.##.##########', '###################################', '###################################',
  '###################################', '###################################', '###################################',
  '###################################',
];
/** The ruin's walkable box [C: the open tiles above span x 2964..2987, y 7446..7466; R: every map anim is inside]. */
export const ARENA = { x0: 2964, x1: 2987, y0: 7446, y1: 7466 } as const;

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
 * at t27960 after the left punch of t27946]. The side is left / right of his cardinal facing toward the player,
 * taken again at each slam [W "if you dodge more, the Wyrd will turn around"; R: the facing pointed at the player at
 * all 6 slams]. The shockwave covers his footprint and every open tile on that side or on his centre line within
 * manhattan distance R of his centre, R = the player's manhattan distance at the slam + SLAM_REACH_PAST (R: the drawn
 * tiles match this exactly at all 6 slams, t27828 / 27830 / 27958 / 27960 / 29178 / 29180, R 6, 6, 19, 15, 10, 10).
 * The hit lands on a player standing on one of those tiles (R: 5 hits on the fan, the one player off it unhit, t27958).
 */
export const SLAM_REACH_PAST = 3;
/**
 * Shockwave map anim delay in cycles: 0 on his centre, 2 on the rest of his footprint, floor(30 * m / R) at manhattan
 * distance m beyond it (R: every one of the 563 recorded tiles).
 */
export const shockDelay = (dx: number, dy: number, reach: number): number =>
  dx === 0 && dy === 0 ? 0 : Math.max(Math.abs(dx), Math.abs(dy)) <= 1 ? 2 : Math.floor((30 * (Math.abs(dx) + Math.abs(dy))) / reach);

/** Punch [W max hit 30, chip through prayer; R 6 prayed punches 0..5, unprayed 0s 9 of 15 = accuracy rolled]. */
export const PUNCH_MAX = 30;
export const PUNCH_PRAYED = { minHit: 0, maxHit: 5 } as const;
/** Tantrum: max 30 [W], rolled vs ranged defence [R 23 0s in 65]; not cut by Protect from Melee or Magic [R t27896 19, t27912 21]. */
export const TANTRUM_MAX = 30;
/** Both basic attacks land one tick after the seq (R 86 of 86). */
export const HIT_DELAY = 1;

/**
 * A punch knocks the player one tile away from his centre as it stood at the start of the tick, on the longer axis
 * (R 17 of 17); a diagonal tie goes NE -> N, SE -> E, SW -> S, NW -> W (R 4 of 4), as an exact move from cycle 23
 * to 28 (R 21 of 21).
 */
export const KNOCK_MOVE = { start: 23, end: 28 } as const;
/** Back to a wall: "You hit the wall behind you painfully." [W]; the damage, 0..10, is UNVERIFIED (never recorded). */
export const WALL_MESSAGE = 'You hit the wall behind you painfully.';
export const WALL_MAX = 10;

// ---- Bloody screech (W "second phase": blood pools instead of the screech) ----

/**
 * A punch pair whose first punch comes with him below this hp ends in the bloody screech instead of the screech; a
 * pair begun above it keeps its screech (and slams) [R: bloody pairs began at 524 (t27977) and 426 (t28869), normal
 * pairs at 663 (t27932) and 945 (t29044, its slot at 468); hp at the slot does not split them: 503 bloody, 468 not].
 * The value in (524, 663] is UNVERIFIED; 660 = 60%.
 */
export const BLOODY_HP = 660;
/**
 * The slot only arms it: he chases and throws tantrums as before, and fires it on the first attack with the player in
 * his reach, standing, with the tantrum seq and no gfx, sound or hit (R: tantrums at t27990 / t27999 with the player
 * 4 and 7 from his centre, then the bloody screech at t28006 and t28882 with the player beside his footprint).
 */
/** Pools on every open floor tile 3..7 tiles (chebyshev) from his centre [R t28006: 114, t28882: 126, dx and dy within -7..7]. */
export const POOL_RING = { inner: 3, outer: 7 } as const;
/**
 * From the tick after the pools, a pool under the player's tile (where they ended the last tick) bursts: the pool goes
 * and a hit lands that tick of 18, then 11 more for each pool burst since the rain began [R: 19, 26, 38 and 18, 29,
 * 40, 49] plus 0..2 (UNVERIFIED spread). Not cut by prayer.
 */
export const BURST = { base: 18, ramp: 11, spread: 2 } as const;
/**
 * Lightning, by age = ticks since the pools (R: the same pattern in both rains, t28006 and t28882):
 * - scattered strikes on SCATTER[age - 3] random pools a tick from age 3 to 8, each pool's distance from his centre in
 *   [b - 0.5, b + 1.5), b = 3 + 1.4 * (age - 3) (R: 5, 7 / 8, 7, 3, then 2 and 1 / 2 beside the dome, all in band);
 * - from age 7 a dome clears every pool within (age - 3.5) of his centre, one tile wider a tick, until no pool is left
 *   (R: bands 3.0-3.2, 3.6-4.5, 5.0-5.4, 5.7-6.4, 6.7-7.3, 7.6-8.5 at ages 7..12; the last pools, up to 9.9 out,
 *   go by age 14 on this rule, past where the players died).
 * Each strike draws the lightning spotanim and sound on the pool.
 */
export const SCATTER = [5, 7, 7, 3, 2, 2] as const;
export const SCATTER_FROM = 3;
export const scatterBand = (age: number): readonly [number, number] => {
  const b = 3 + 1.4 * (age - SCATTER_FROM);
  return [b - 0.5, b + 1.5];
};
export const DOME_FROM = 7;
export const domeRadius = (age: number): number => age - 3.5;
/**
 * The dome hurts a player inside it [W "the dome of lightning around the boss will grow progressively larger, to the
 * edges of the blood pools, with damage from it starting at 6"]: 6 the first tick, 6 more each further tick inside
 * (the ramp is UNVERIFIED: no recorded player lived to it). Not cut by prayer.
 */
export const DOME_HIT = { base: 6, ramp: 6 } as const;

// ---- End and taunts ----

/** The fight ends the tick a hit takes him to this hp or below (R t29295: 155 -> 141, so in 141..154; W "~10%"); 143 UNVERIFIED. */
export const END_HP = 143;
/** Status 'won' this many ticks after the end (R t29295 transformation -> t29297 the fight npcs removed). */
export const END_DESPAWN = 2;

/**
 * Taunts [R: 5]: screech01 and an overhead line, then a tantrum seq pose 2 ticks later with no gfx, sound or hit, and
 * the player answers on the pose tick. A taunt comes due on the hit that takes him below 80% / 55% hp and is said on
 * the first chase tick 4 or more ticks after an attack with no punch since the last screech; a newer due taunt
 * replaces one still unsaid. R fits it 5 of 5: "Leave!" on the 887 -> 873 / 886 -> 873 hits (t27865, t28699),
 * "Hunger!" on the 608 -> 596 hit (t28786) and, its 55% hit coming mid punch pair, after the slams (t27964, t29184,
 * slam + 4); the third attempt crossed 80% mid pair too and only "Hunger!" was said. The recorded first line starts
 * with the player's name ("<name>... Leave!"); the sim has none.
 */
export const TAUNTS = [
  { frac: 0.8, text: '... Leave!', answer: 'No! Safalaan, stay with me!' },
  { frac: 0.55, text: 'Your blood... I... Hunger!', answer: 'You can beat this Safalaan!' },
] as const;
export const TAUNT_AFTER = 4;
export const TAUNT_POSE = 2;

/**
 * Overhead prayers the screech punishes [W "turn off overhead prayers during the screech"; R: only Protect from
 * Melee recorded; Retribution, Redemption and Smite UNVERIFIED].
 */
export const SCREECH_OVERHEADS = ['protect_from_magic', 'protect_from_missiles', 'protect_from_melee', 'retribution', 'redemption', 'smite'] as const;
/**
 * Earmuffs or a slayer helmet "negate some of the damage" of the screech [W]: the sim halves it (UNVERIFIED). Ids:
 * Earmuffs 4166, every (colour) slayer helmet and its (i) [C].
 */
export const EAR_COVER: ReadonlySet<number> = new Set([
  4166, 11864, 11865, 19639, 19641, 19643, 19645, 19647, 19649, 21264, 21266, 21888, 21890, 23073, 23075,
  24370, 24444, 25898, 25900, 25904, 25906, 25910, 25912, 29816, 29818, 33066, 33068,
]);
export const EAR_COVER_FACTOR = 0.5;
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
