// Scurrius, the Rat King, Varrock Sewers (docs/bosses/scurrius.md). Every id, tile, stat and timing with its
// source: C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim defs, region 13210 collision), W = the OSRS
// wiki ("Scurrius" oldid 15409706, "Scurrius/Strategies" 15418461, "Giant rat (Scurrius)" 15418462), R = the
// recording replays/bosses/OSRS-Scurrius.bin (one private kill by a player on a main-game world, rev 239),
// R2 = replays/gameplay audits/OSRS-Scurrius-Manual.bin (a longer session of stomps and hits), O = a second-hand
// log of four more solo kills (rev 243) and a write-up of main-game captures: not one of our
// recordings, so a figure only O carries stays second-hand (docs/bosses/scurrius.md 9). UNVERIFIED = no source settles it.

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

/** Every rubble tile and rat lands on this floor (O); the cache walkable floor is x 27-42, y 4-19 (C collision). */
export const FLOOR = { x0: 26, x1: 42, y0: 4, y1: 19 } as const;
export const onFloor = (p: { readonly x: number; readonly y: number }): boolean =>
  p.x >= BASE.x + FLOOR.x0 && p.x <= BASE.x + FLOOR.x1 && p.y >= BASE.y + FLOOR.y0 && p.y <= BASE.y + FLOOR.y1;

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
   * Rubble min-max. W: 15-22 solo, 15-24 public. R2 shows 14 (t181) and 15 (t388), so the floor is below the wiki's:
   * 12 is UNVERIFIED (the lowest the port's reference notes record).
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
    rubble: [12, 22],
  },
  // The public defence bonuses are the solo ones: the wiki's advanced data lists the same values for both (UNVERIFIED
  // for a difference it does not show).
  Public: {
    npcId: NPC.public, name: 'Scurrius', combatLevel: 250,
    combat: { hitpoints: 1500, attack: 300, strength: 100, defence: 100, ranged: 100, magic: 100, ...bonuses },
    maxHit: { melee: 13, magic: 14, ranged: 13 },
    rubble: [12, 24],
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

/** O: he attacks 4 ticks after he appears (2 of 2 kills). R shows 6 (appears t38, first stomp t44) with the player 5 tiles off: UNVERIFIED which. */
export const FIRST_ATTACK = 4;
/** W, R (stomps t44, 48, 56; melee t52, 60), R2: every attack 4 ticks apart beside the player and in the middle. */
export const ATTACK_SPEED = 4;
/** O: turns at a pile 5, 6 or 7 ticks apart in 3, 9 and 6 of 18 turns (R: 70 -> 75 -> 81 is 5, 6). */
export const FEEDING_SPEEDS: readonly (readonly [number, number])[] = [[5, 3], [6, 9], [7, 6]];
export const FEED_THRESHOLD = 0.8; // W
export const ENRAGE_THRESHOLD = 0.3; // W
/** O: the pile round's heals, 3 to 5 (3, 3, 3, 4, 5 recorded). */
export const FEED_HEALS: readonly [number, number] = [3, 5];
/** O: 10 in 12 of 22 heals, 5 in the rest (W: 5 or 10 per player). Weights. */
export const HEAL_WEIGHTS: readonly (readonly [number, number])[] = [[10, 12], [5, 10]];
/** O: 3-5 swipes between rounds (3, 3, 4, 4 recorded; W). */
export const SWIPES_BETWEEN: readonly [number, number] = [3, 5];
/** O: a round ends with a stomp of its own in 3 of 6. */
export const LAST_TURN_STOMP: readonly [number, number] = [1, 2];
/** O: back to the same pile in 1 round of 3. */
export const SAME_PILE: readonly [number, number] = [1, 3];
/** O: he steps two tiles off the pile, a tick after he gets up (5 after a last stomp). */
export const STEP_OFF = { tiles: 2, ticks: 1, afterStomp: 5 } as const;
/** O: about two ticks after the last swipe he runs back to a pile. */
export const BACK_TO_EATING = 2;
/** O: his first turn at a pile or in the middle comes 2 ticks after he arrives. */
export const FIRST_TURN = 2;
/** UNVERIFIED (the port's own choice): out of reach with no step for an attack cycle, he stomps. */
export const STUCK_TICKS = ATTACK_SPEED;
/** UNVERIFIED: a walk that gets nowhere this long is given up. */
export const WALK_STALL_LIMIT = 10;
/** R: the death seq plays at t104 and he is removed at t109. */
export const DEATH_TICKS = 5;

/** O: his shares. Beside the player in phase one: swipe 7, stomp 3 (out of reach he stomps); eating 4/4/2/1; enraged 2/2/3/1. */
export const PHASE_ONE: readonly (readonly [string, number])[] = [['melee', 7], ['stomp', 3]];
export const EATING: readonly (readonly [string, number])[] = [['magic', 4], ['ranged', 4], ['stomp', 2], ['summon', 1]];
export const ENRAGED: readonly (readonly [string, number])[] = [['magic', 2], ['ranged', 2], ['stomp', 3], ['summon', 1]];

/** R (hits land on the cast tick, melee splat t52 / t60) and R: ranged cast t91 -> splat t95, magic t95 -> t99. */
export const BOLT_TICKS = 4;
/** R map_projanim: start 30, end 120, angle 40, progress 0, start height 200, end height 100 (every one). */
export const PROJECTILE = { start: 30, end: 120, slope: 40, progress: 0, startHeight: 200, endHeight: 100 } as const;
/** O: the impact and splash graphics are drawn 100 up on the player. */
export const IMPACT_HEIGHT = 100;

/** Rubble: twelve tiles per stomp (O: 12 in 18 of 25 stomps, fewer where they overlapped), one under the player. */
export const RUBBLE = { tiles: 12, lands: 9, delayCycles: 60 } as const;

/** W: six rats a call, at most twelve calls. O: the shortest gap between calls 41 ticks; they come 2 ticks into the call. */
export const RATS = { perWave: 6, waves: 12, cooldown: 41, spawnAfter: 2, firstBite: 2, deathTicks: 12 } as const;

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
