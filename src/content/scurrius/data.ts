// Scurrius, the Rat King, Varrock Sewers (docs/bosses/scurrius.md). Every id, tile, stat and timing with its
// source: C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim defs, region 13210 collision), W = the OSRS
// wiki ("Scurrius" oldid 15409706, "Scurrius/Strategies" 15418461, "Giant rat (Scurrius)" 15418462), R = the
// recording replays/bosses/OSRS-Scurrius.bin (ten solo kills on a main-game world, rev 239, transcript ticks;
// kill one is t38-109), R2 = replays/gameplay audits/OSRS-Scurrius-Manual.bin (thirteen solo kills), R+R2 = counts
// over those 23 kills, O = a second-hand log of four more solo kills (rev 243) and a write-up of main-game captures:
// not one of our recordings, so a figure only O carries stays second-hand (docs/bosses/scurrius.md 9).
// UNVERIFIED = no source settles it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square 51,154 (C): the lair; base tile (3264, 9856). */
export const REGION = 13210;
export const BASE = { x: 3264, y: 9856 } as const;
const t = (x: number, y: number): Tile => ({ x: BASE.x + x, y: BASE.y + y, plane: 0 });
/** A lair tile from local coordinates (the numbers in the tables below are local to the map square). */
export const local = t;

export const LAIR_OPTION = 'lair';
export type Lair = 'Solo' | 'Public';
export const LAIRS: readonly Lair[] = ['Solo', 'Public'];
export const lairOf = (o: Readonly<Record<string, unknown>>): Lair => (o[LAIR_OPTION] === 'Public' ? 'Public' : 'Solo');

export const NPC = {
  /** Private instance, 3x3 (C 7222, W Monster ID). */
  solo: 7222,
  /** Public lair (C 7221). */
  public: 7221,
  /** Giant rat, 2x2 (C 7223). */
  rat: 7223,
} as const;
export const SIZE = { boss: 3, rat: 2 } as const;

/** Boss seqs (C ids; R shows each in play: 10686 spawn, 10693 / 10694 / 10696 / 10698 attacks, 10705 death). */
export const SEQ = {
  stand: 10687, walk: 10690, run: 10691, spawn: 10686,
  melee: 10693, ranged: 10694, magic: 10696, stomp: 10698,
  /** The attack seqs he uses at a food pile (R: 10695 / 10697 / 10699 each seen while he eats). */
  feedingRanged: 10695, feedingMagic: 10697, feedingStomp: 10699,
  /** The rat call: 10703 at a pile (O), 10706 the enraged screech below 30% (O). */
  feedingSummon: 10703, enragedSummon: 10706,
  /** His eating stand (C): not drawn, the stand seq of the npc def is fixed (docs/bosses/scurrius.md 7). */
  feedingIdle: 10689,
  death: 10705,
  /** Rats: the cache def stands on 4932 and walks on 4931 (C); 4933 bite, 4935 death (O). */
  ratStand: 4932, ratWalk: 4931, ratBite: 4933, ratDeath: 4935,
} as const;

export const SPOT = {
  /** On him as he casts: below 30% (2638), at a pile (2639) (C names vfx_rat_boss_*, O). */
  magicCast: 2638, feedingMagicCast: 2639,
  magicProjectile: 2640, magicImpact: 2641,
  rangedProjectile: 2642, rangedImpact: 2643,
  /** The falling rubble, drawn on each of its tiles (R map_anim, delay 60). */
  debris: 2644,
  /** A bolt that does not land on you splashes (every combat spell's graphic). */
  splash: 85,
} as const;

/** Synths and area sounds: R `synth_sound` on the tick of each event; the brick sound is an R `sound_area`. */
export const SOUND = { magicCast: 7700, rangedCast: 7722, magicImpact: 7670, splash: 227, rangedImpact: 7696 } as const;
/** [id, range, delay in cycles]: the brick (R t44: id 4175, range 5, delay 240); the stomp pair and the call (O). */
export const AREA_SOUND = {
  brick: [4175, 5, 240], stomp1: [7699, 9, 0], stomp2: [7667, 9, 0], call: [7717, 9, 90],
} as const satisfies Record<string, readonly [number, number, number]>;

// ---- the room ----

/** The lair floor (O); the cache walkable floor is x 27-42, y 4-19 (C collision), the way in at x 26. */
export const FLOOR = { x0: 26, x1: 42, y0: 4, y1: 19 } as const;
export const onFloor = (p: { readonly x: number; readonly y: number }): boolean =>
  p.x >= BASE.x + FLOOR.x0 && p.x <= BASE.x + FLOOR.x1 && p.y >= BASE.y + FLOOR.y0 && p.y <= BASE.y + FLOOR.y1;
/** Rubble falls on x 27-42, y 4-19 (R+R2: 1562 scattered tiles over 129 stomps, none at x 26). */
export const RUBBLE_AREA = { x0: 27, x1: 42, y0: 4, y1: 19 } as const;
/**
 * A rat's south-west tile: x 26-42, y 4-19, never in x 33-37, y 9-14 round the middle (R+R2: 234 rats, 0 there).
 * Its 2x2 body may reach x 43 / y 20 where the floor is open.
 */
export const RAT_AREA = { x0: 26, x1: 42, y0: 4, y1: 19, hole: { x0: 33, x1: 37, y0: 9, y1: 14 } } as const;

/** He appears here facing south (R: coord 3301,9867 spawn angle south, every kill). South-west tile of his body. */
export const BOSS_START = t(37, 11);
/** Below 30% he runs to the middle of the room and stays (O: 4 of 4 kills; R2 shows him at 3298,9867). */
export const CENTRE = t(34, 11);
/** Where a player comes in through the broken bars (O); the sim starts you here. */
export const PLAYER_START = t(26, 12);

export interface Pile {
  readonly name: 'north' | 'east' | 'south';
  /** His south-west tile while he eats from it (O: all three piles). */
  readonly stand: Tile;
  /** The tile he faces while he eats. */
  readonly face: Tile;
  /** Which side of him the pile is: he never steps off towards it. */
  readonly pile: readonly [number, number];
}
export const PILES: readonly Pile[] = [
  { name: 'north', stand: t(33, 17), face: t(34, 20), pile: [0, 1] },
  { name: 'east', stand: t(40, 10), face: t(43, 11), pile: [1, 0] },
  { name: 'south', stand: t(34, 4), face: t(35, 3), pile: [0, -1] },
];

// ---- stats ----

export interface LairStats {
  readonly npcId: number;
  readonly name: string;
  readonly combatLevel: number;
  readonly combat: NpcCombat;
  /** W infobox max hits: solo 13 / 8 / 7, public 13 / 14 / 13. */
  readonly maxHit: { readonly melee: number; readonly magic: number; readonly ranged: number };
  /**
   * Rubble min-max. W: 15-22 solo, 15-24 public. R2 shows 14 (t181), 15 (t388) and 19 (t2278), so the solo floor is
   * 14, below the wiki's (a lower floor is UNVERIFIED: O notes a 12). Public keeps W's 15-24 (no public landing recorded).
   */
  readonly rubble: readonly [number, number];
}

/** W "Combat stats" (C agrees: cache stats att 300, def 60 / 100, str 100, hp 500 / 1,500, rng 50 / 100, mag 50 / 100). */
const bonuses = {
  // W: melee defence +20 each, magic +10, ranged +20; aggressive +150 melee / magic / ranged attack.
  defenceBonus: { stab: 20, slash: 20, crush: 20, magic: 10, ranged: 20 },
  attackBonus: 150,
  attackBonuses: { melee: 150, ranged: 150, magic: 150 },
  attackSpeed: 4,
} as const;

export const STATS: Readonly<Record<Lair, LairStats>> = {
  Solo: {
    npcId: NPC.solo, name: 'Scurrius', combatLevel: 200,
    combat: { hitpoints: 500, attack: 300, strength: 100, defence: 60, ranged: 50, magic: 50, ...bonuses },
    maxHit: { melee: 13, magic: 8, ranged: 7 },
    rubble: [14, 22],
  },
  // The public defence bonuses are the solo ones: the wiki's advanced data lists the same values for both (UNVERIFIED
  // for a difference it does not show).
  Public: {
    npcId: NPC.public, name: 'Scurrius', combatLevel: 250,
    combat: { hitpoints: 1500, attack: 300, strength: 100, defence: 100, ranged: 100, magic: 100, ...bonuses },
    maxHit: { melee: 13, magic: 14, ranged: 13 },
    rubble: [15, 24],
  },
};

/** W "Giant rat (Scurrius)" and C def: hp 15, att 100, str 25, def 10, rng 1, mag 1; melee +68 attack, max hit 4, speed 4. */
export const RAT_COMBAT: NpcCombat = {
  hitpoints: 15, attack: 100, strength: 25, defence: 10, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 },
  attackBonus: 68, attackBonuses: { melee: 68, ranged: 0, magic: 0 }, attackSpeed: 4,
};
export const RAT_MAX_HIT = 4;
/** W, O: Protect from Melee leaves a rat's bite 0-1. */
export const RAT_PRAYED = { minHit: 0, maxHit: 1 } as const;

// ---- timings (ticks unless noted) ----

/** R+R2: he attacks 4 ticks after he appears in 15 of 23 kills (R 9 of 10; the rest 5-8). */
export const FIRST_ATTACK = 4;
/** W, R (stomps t44, 48, 56; melee t52, 60), R2: every attack 4 ticks apart beside the player and in the middle. */
export const ATTACK_SPEED = 4;
type Weights<T> = readonly (readonly [T, number])[];
/**
 * R+R2, ticks from a heal to the next heal at a pile: 5 / 6 / 7 in 21 / 28 / 30 after a fur ball or bolt, 9 / 10 in
 * 5 / 8 after a stomp or rat call ('heavy').
 */
export const FEED_GAPS: { readonly shot: Weights<number>; readonly heavy: Weights<number> } = {
  shot: [[5, 21], [6, 28], [7, 30]], heavy: [[9, 5], [10, 8]],
};
/** R+R2, ticks from the last heal to getting up: 3 / 4 in 11 / 13 after a shot, 6 / 7 in 3 / 10 after a stomp or call. */
export const RISE_GAPS: { readonly shot: Weights<number>; readonly heavy: Weights<number> } = {
  shot: [[3, 11], [4, 13]], heavy: [[6, 3], [7, 10]],
};
/** R+R2: a turn's attack comes the tick after its heal in 106 of 129 turns, on the same tick in 23. */
export const ATTACK_AFTER_HEAL: Weights<number> = [[1, 106], [0, 23]];
export const FEED_THRESHOLD = 0.8; // W
export const ENRAGE_THRESHOLD = 0.3; // W
/** R+R2: heals in a full visit 3 / 4 / 5 in 15 / 8 / 9; a heal that leaves him at 30% or less is the last (5 visits). */
export const FEED_HEALS: Weights<number> = [[3, 15], [4, 8], [5, 9]];
/** R+R2: 10 in 66 of 129 heals, 5 in 63 (W: 5 or 10 per player). */
export const HEAL_WEIGHTS: Weights<number> = [[10, 66], [5, 63]];
/** R+R2: swipes between visits 2 / 3 / 4 in 2 / 8 / 5 rounds, none more. */
export const SWIPES_BETWEEN: Weights<number> = [[2, 2], [3, 8], [4, 5]];
/** R+R2: getting up with nothing / a stomp / a rat call in 24 / 8 / 5 of 37 visits. */
export const RISE_ACTION: Weights<'none' | 'stomp' | 'summon'> = [['none', 24], ['stomp', 8], ['summon', 5]];
/** R+R2: the next pile is the one he left in 3 of 14 visits (O: 1 of 3). */
export const SAME_PILE: readonly [number, number] = [3, 14];
/** R+R2: he steps two tiles off the pile 1 tick after he gets up, 5 after a stomp or call (37 of 37). */
export const STEP_OFF = { tiles: 2, ticks: 1, afterAction: 5 } as const;
/** R+R2: 1-4 ticks after the last swipe (2 or 3 in 11 of 15) he runs back to a pile. */
export const BACK_TO_EATING = 2;
/** R+R2: his first heal at a pile comes 2 ticks after he parks (28 of 37, else 1); R, R2: the first attack in the middle 2 after he arrives. */
export const FIRST_TURN = 2;
/** R+R2: +1 hp, no splat, every 20 ticks on spawn + 20k + 1 (97 of 97). */
export const REGEN = { every: 20, phase: 1 } as const;
/** UNVERIFIED (the port's own choice): out of reach with no step for an attack cycle, he stomps. */
export const STUCK_TICKS = ATTACK_SPEED;
/** UNVERIFIED: a walk that gets nowhere this long is given up. */
export const WALK_STALL_LIMIT = 10;
/** R: the death seq plays at t104 and he is removed at t109 (5 ticks in 27 of 27 kills of all three recordings). */
export const DEATH_TICKS = 5;

/**
 * R+R2 attack counts. Phase one beside the player: 85 swipes, 35 stomps (out of reach 5 of 5 stomps). At a pile, turns
 * with no rat alive: magic 41, ranged 34, stomp 10, rat call 11. In the middle: magic 39, ranged 33, stomp 68; the call
 * stays O's 1 in 8 (R+R2: 4 of 18 slots with no rat alive, too few to settle).
 */
export const PHASE_ONE: Weights<string> = [['melee', 85], ['stomp', 35]];
export const EATING: Weights<string> = [['magic', 41], ['ranged', 34], ['stomp', 10], ['summon', 11]];
export const ENRAGED: Weights<string> = [['magic', 39], ['ranged', 33], ['stomp', 68], ['summon', 20]];

/** R (hits land on the cast tick, melee splat t52 / t60) and R: ranged cast t91 -> splat t95, magic t95 -> t99. */
export const BOLT_TICKS = 4;
/** R map_projanim: start 30, end 120, angle 40, progress 0, start height 200, end height 100 (every one). */
export const PROJECTILE = { start: 30, end: 120, slope: 40, progress: 0, startHeight: 200, endHeight: 100 } as const;
/** O: the impact and splash graphics are drawn 100 up on the player. */
export const IMPACT_HEIGHT = 100;

/**
 * Rubble: twelve draws per stomp, one under the player; a draw on a tile already taken is lost (R+R2: 12 tiles in
 * 84 of 129 stomps, 9-11 in most of the rest).
 */
export const RUBBLE = { tiles: 12, lands: 9, delayCycles: 60 } as const;

/**
 * W: six rats a call, at most twelve calls. O: the shortest gap between calls 41 ticks (R+R2: one repeat call, 43);
 * they come 2 ticks into the call. R+R2: a dead rat is removed 4 ticks after its death seq (234 of 234).
 */
export const RATS = { perWave: 6, waves: 12, cooldown: 41, spawnAfter: 2, firstBite: 2, deathTicks: 4 } as const;

export function bossSpawn(lair: Lair, tile: Tile = BOSS_START): NpcSpawn {
  const s = STATS[lair];
  return {
    npcId: s.npcId, name: s.name, combatLevel: s.combatLevel, tile, size: SIZE.boss, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: 0, combat: s.combat, boss: true,
  };
}

export function ratSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.rat, name: 'Giant rat', combatLevel: 46, tile, size: SIZE.rat, standSeq: SEQ.ratStand, walkSeq: SEQ.ratWalk,
    orientation: 0, combat: RAT_COMBAT,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 10686 NPC_RAT_BOSS_SPAWN_01, 10705 NPC_RAT_BOSS_DEATH_01). */
export const STAGE_SEQ = { spawn: 10686, despawn: 10705 } as const;
