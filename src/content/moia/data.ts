// Moia, the third boss of The Fractured Archive on its left-hand path (after Ezekiel or Bork, before Xarth or the
// Dagon'hai; docs/bosses/moia.md). Every id, tile, stat and timing with its source:
// C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim defs, map square 63,88),
// W = the OSRS wiki ("Moia" oldid 15419410, "Undead binder" oldid 15412398,
//     "The Fractured Archive/Strategies" oldid 15430133, section Moia),
// A = the 11 recorded fights in the 7 replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Moia* recordings (7 kills with
//     4 to 8 raiders, one 4-raider wipe seen by four recorders); "T+N" = ticks after her add, counts as n of m.
// No recording is solo: the solo hp is W's, every team-only rule is kept as recorded. Numbers none of them give are
// marked UNVERIFIED.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export const PLANE = 0;
/** Map square 63,88 (A build_area: the room is copied unrotated from (4032, 5632), so npc lines read template tiles). */
export const REGION = 16216;
export const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** C / A: the raiders' floor is the 9x9 inside the fence ring; every recorder tile in a fight lies in it. */
export const ARENA = { x0: 4059, y0: 5659, x1: 4067, y1: 5667 } as const;
export const CENTRE = T(4063, 5663);
/** A: the transporter (loc 62610 at 4074,5663) teleports the player here, facing west, the tick it is clicked. */
export const PLAYER_START = T(4066, 5663);

export const NPC = { moia: 16667, binder: 16670 } as const;
/** C: 3x3 and 1x1. */
export const SIZE = { moia: 3, binder: 1 } as const;

/**
 * C: Moia's stand 14783 (also her walk; she never walks); A: daggers / volleys / the charge blast 14785
 * (moia_projectile_attack01), the smoke spell 14786, the enrage chant 14787, the teleport 14788, death 14784.
 * The binder's stand 14789 / walk 14790 (C); A: its swing 14791 and death 14792.
 */
export const SEQ = { stand: 14783, death: 14784, attack: 14785, infect: 14786, chant: 14787, teleport: 14788 } as const;
export const BINDER_SEQ = { stand: 14789, walk: 14790, attack: 14791, death: 14792 } as const;
/** A: the player shoved off a binder's tile plays 14531. */
export const SHOVED_SEQ = 14531;

/**
 * A: 4214 dagger, 4213 magic volley, 4218 smoke spell projectiles; 4219 with the teleport seq on her (and a map anim at
 * her centre when she hides), 4220 on every add / telejump / return, 4221 on her death tick, 4217 with the smoke spell,
 * 4216 on the volley's target as it lands (height 80), 2421 map anim on each new binder, 4224 then 4223 on each binder
 * of an enrage set, 1103 on a coughing target (height 160). 4222 (C name: the empower's out) is never recorded:
 * sent on the binders still up when a charge fills (UNVERIFIED).
 */
export const SPOT = {
  volley: 4213, dagger: 4214, volleyImpact: 4216, infectCast: 4217, infect: 4218, teleportOut: 4219, teleportIn: 4220, death: 4221,
  empowerOut: 4222, empower: 4223, empowerIn: 4224, binderSpawn: 2421, cough: 1103,
} as const;
export const HEIGHT = { volleyImpact: 80, cough: 160 } as const;

/**
 * A sounds: one dagger synth per throw, 12482 / 12483 / 12484 at random, delay 40 cycles; 12472 with each volley (the
 * target's own since the game update of 3 November 2026, W Changes); area 150 range 15 at her centre with the smoke
 * spell; area 9140 range 10 at each new binder.
 */
export const SOUND = { dagger: [12482, 12483, 12484], daggerDelay: 40, volley: 12472, infect: [150, 15], binderSpawn: [9140, 10] } as const;

export const LINES = {
  enrage: 'Cease this futile resistance!', firstSet: 'Useless corpses... Give me your strength!', nextSet: 'Again!', death: 'Hmph!',
  shove: 'Grah!', cough: '*Cough*',
  smoke: 'Moia casts a smoke spell, targeting you!', poisoned: 'You have been poisoned!', infected: 'You are infected!',
  cured: 'You are no longer infected.',
} as const;

// ---- stats ----

/**
 * W infobox: 1,900 hitpoints for a team of 1 or 2 (W Hitpoints table; A: 3,550 at 4, 4,350 at 5, 5,150 at 6, 6,750 at
 * 8 on the boss HUD), Attack 1, Strength 1, Defence 195, Magic 350, Ranged 200; magic attack +300, magic strength +15,
 * ranged attack +350, ranged strength +35; defence stab +20 / slash +110 / crush +15, magic +30, ranged light +60 /
 * standard +120 / heavy +140; attack speed 5. C stats agree [1, 195, 1, 1900, 200, 350]. W: her Defence drains to 117
 * at the least (60% cap).
 */
export const MOIA_COMBAT: NpcCombat = {
  hitpoints: 1900,
  attack: 1,
  strength: 1,
  defence: 195,
  ranged: 200,
  magic: 350,
  defenceBonus: { stab: 20, slash: 110, crush: 15, magic: 30, ranged: 120 },
  rangedDefence: { light: 60, standard: 120, heavy: 140 },
  attackBonus: 350,
  attackBonuses: { melee: 0, ranged: 350, magic: 300 },
  attackSpeed: 5,
  defenceFloor: 117,
};
/**
 * W infobox: 95 hitpoints for a team of 1 or 2 (A: 170 at 4, 210 at 5, 250 at 6, 330 at 8 from the damage each took
 * to die), Attack 1, Strength 170, Defence 225, Magic 50, Ranged 1, strength +15, defence stab +12 / slash +15 / crush
 * +10, magic -20, ranged light +30 / standard +90 / heavy +20, attack speed 5, max hit 22 crush; freeze 100% resistance.
 * C stats agree [1, 225, 170, 95, 1, 50].
 */
export const BINDER_COMBAT: NpcCombat = {
  hitpoints: 95,
  attack: 1,
  strength: 170,
  defence: 225,
  ranged: 1,
  magic: 50,
  defenceBonus: { stab: 12, slash: 15, crush: 10, magic: -20, ranged: 90 },
  rangedDefence: { light: 30, standard: 90, heavy: 20 },
  attackBonus: 0,
  attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  attackSpeed: 5,
};
/** C combat levels (W's infobox says 1,064 for her; A shows 1,124..1,375 by team size). */
export const LEVEL = { moia: 1004, binder: 135 } as const;

// ---- posts ----

/**
 * A: her four posts (south-west tiles) round the floor and the enrage centre. She is added on WEST facing east (11 of
 * 11), telejumps between the four and comes back from the enrage hide on CENTRE facing north.
 */
export const POSTS = { west: T(4055, 5662), south: T(4062, 5655), north: T(4062, 5669), east: T(4069, 5662) } as const;
export type Post = keyof typeof POSTS;
export const START_POST: Post = 'west';
export const ENRAGE_POST = T(4062, 5662);
export const RETURN_ANGLE = 1024;

// ---- cadence ----

/** A: she is added 3 ticks after "Challenge started: Moia." (11 of 11), her first dagger 5 after her add (11 of 11). */
export const ADD_AFTER_START = 3;
export const FIRST_ATTACK = 5;
/** A: one action every 5 ticks (every 14785 / 14786 / 14788 / 14787 sits on a 5-tick grid from her add). */
export const SLOT = 5;
/**
 * A: a special takes a slot: the first is slot 5 of a phase (her add, or the first enrage chant = slot 0), each later
 * one 4 or 5 slots after the last; enrage chants count as slots. Which of 4 or 5 is random here (UNVERIFIED).
 */
export const FIRST_SPECIAL = 5;
export const SPECIAL_GAP = { min: 4, max: 5 } as const;
/** A: teleport, teleport, smoke spell, repeating (every special of every fight). The enrage's only special is the volley. */
export const SPECIAL_ORDER = ['teleport', 'teleport', 'infect'] as const;
/** A: after the teleport slot the volley leaves 1 tick later from the new post; her Attack op is back a tick after that. */
export const VOLLEY_AFTER_TELEPORT = 1;
export const OPS_BACK = 1;

// ---- attacks ----

/**
 * A: the dagger, from her centre tile: start 10, end 30, angle 135, progress 20, heights 340 -> 95 at every distance: it
 * lands 1 tick after the throw. Protect from Missiles on the throw tick blocks it (228 of 229 prayed throws splat 0);
 * unprayed splats 10 to 32 (22 of 24; 2 misses).
 */
export const DAGGER = { start: 10, end: 30, slope: 135, progress: 20, startHeight: 340, endHeight: 95, land: 1, min: 10, max: 32 } as const;
/**
 * A: the magic volley at the player: start 15, end 180 from a post (lands 6 after), end 210 from the enrage centre (lands
 * 7 after); angle 150, progress 100, heights 340 -> 95. Protect from Magic on the landing tick blocks it (a 0 splat on
 * each of 49 prayed landings); unprayed 36, 42 (from a post), 44 (from the centre) (W infobox: max hit 44).
 */
export const VOLLEY = { start: 15, end: 180, enrageEnd: 210, slope: 150, progress: 100, startHeight: 340, endHeight: 95, max: 44 } as const;
/** Ticks from the cast to the landing: the end cycle / 30 (6 and 7). */
export const volleyLand = (enraged: boolean): number => Math.round((enraged ? VOLLEY.enrageEnd : VOLLEY.end) / 30);
/** A: the smoke spell at one player: start 20, end 120, angle 127, progress 0, heights 255 -> 124; "You are infected!" 4 after the cast. */
export const INFECT = { start: 20, end: 120, slope: 127, progress: 0, startHeight: 255, endHeight: 124, land: 4 } as const;

// ---- infection ----

/**
 * A: the infected player coughs on infection and every 8 ticks after, 4 coughs; "You are no longer infected." 27 after
 * the infection. Each cough drains prayer that tick and a poison splat comes a tick later: splats 2, 5, 13 and drains
 * 2, 6, 15, 38 unresisted (one recorded infection; the fourth splat is W's 20), 2 and 2 every cough with a serpentine
 * helm worn (8 of 8).
 */
export const COUGH = { every: 8, count: 4, lasts: 27, splatAfter: 1, damage: [2, 5, 13, 20], drain: [2, 6, 15, 38], resisted: 2 } as const;
/** C: serpentine helm (charged), tanzanite helm, magma helm. */
export const SERPENTINE = [12931, 13197, 13199] as const;
/** A: a player's cough infects binders within 1 tile (2 of 2; one 2 off was not); a binder's cough spreads nothing. A binder's cough splat 1 to 20 (UNVERIFIED range; recorded 2, 13, 20). */
export const COUGH_SPREAD = 1;
export const BINDER_COUGH = { min: 1, max: 20 } as const;

// ---- binders ----

/**
 * A / W: nine stations in one loop; every shuffle moves each binder one station on (a 4-tile walk, diagonal first, one
 * tile a tick). The first 8 stand on every station but WEST (11 of 11, W "except for the central-west tile").
 */
export const STATIONS = [
  T(4059, 5663), T(4063, 5663), T(4059, 5667), T(4063, 5665), T(4067, 5667), T(4067, 5663), T(4067, 5659), T(4063, 5661), T(4059, 5659),
] as const;
export const STATION = { west: 0, centre: 1, nw: 2, nInner: 3, ne: 4, east: 5, se: 6, sInner: 7, sw: 8 } as const;
/** A: the first binders 3 ticks after her add (8 of them, 11 of 11). */
export const BINDERS_AFTER_ADD = 3;
/** A: shuffles every 15 from T+10 (T+10, 25, 40 ... in 11 of 11; W says 10). */
export const FIRST_SHUFFLE = 10;
export const SHUFFLE_EVERY = 15;
/**
 * A: a wave every 30 from T+20 of max(1, 6 - binders up) on free stations in loop order from NW (T+20/50/80/110; 1 with
 * 6 or more up, else topped up to 6). The team always stood near NW, so whether the order follows the players is UNVERIFIED.
 */
export const FIRST_WAVE = 20;
export const WAVE_EVERY = 30;
export const KEPT_UP = 6;
/** A: a swing every 5 at a player within 2 tiles, the splat on the swing tick; the first 4 after its last step. W: max hit 22, crush. */
export const BINDER_REACH = 2;
export const BINDER_READY = 4;
export const BINDER_MAX = 22;
/** W: Protect from Melee "slightly mitigates" it; 2 of 2 prayed swings splat 0 in A. The prayed range 0..11 is UNVERIFIED. */
export const BINDER_PRAYED_MAX = 11;
/** A: removed 5 ticks after its death seq. */
export const BINDER_GONE = 5;

// ---- enrage ----

/** A: on her slot when her whole percent is 33 or less (W: "below 34%"): the line, no attack. */
export const ENRAGE_PERCENT = 33;
/**
 * A: +1 she hides (map anim 4219 at her centre), the binders up heal to full and max(1, 6 - up) join on free stations
 * (which ones: random here, UNVERIFIED); +5 they walk to their ring tiles; +11 she is back on the centre; +13 the first
 * set's chant.
 */
export const HIDE_AFTER = 1;
export const GATHER_AFTER_HIDE = 4;
export const RETURN_AFTER_HIDE = 10;
export const CHANT_AFTER_RETURN = 2;
/** A: the 8 ring tiles round her centre 3x3, clockwise from W. */
export const RING = [T(4059, 5663), T(4061, 5665), T(4063, 5666), T(4065, 5665), T(4067, 5663), T(4065, 5661), T(4063, 5660), T(4061, 5661)] as const;
/** A: station -> ring tile of the gather (13 of 13 walks); CENTRE never seen walking (its ring tile UNVERIFIED). */
export const GATHER = [0, 2, 1, 2, 3, 4, 5, 6, 7] as const;
/**
 * A: a set steps one ring tile on (clockwise in 2 of 8 sets, anticlockwise in 6) at chant +2 (a fresh "Again!" set only),
 * +14 and +25; every 11 after that is UNVERIFIED. The way round is random per set, 1 in 4 clockwise (UNVERIFIED odds).
 */
export const RING_STEPS = { fresh: 2, second: 14, third: 25, every: 11 } as const;
/** A: a fresh set is 6 of the 8 ring tiles at random. */
export const SET_SIZE = 6;
/** A: empower gfx on each binder of a set: 4224 (delay 5 cycles) at chant +1, 4223 at chant +4. */
export const EMPOWER = { inAfter: 1, inDelay: 5, after: 4 } as const;
/**
 * A: the charge: 36, then 34, then 32 ticks from the chant (7 / 7 / 3 set starts); 2 shorter per set after that and the
 * floor of 10 are UNVERIFIED (W says 40, then 2 less a set). At the fill: 14785 with no projectile; the next set's chant
 * comes 5 ticks later and the grid slot between is dropped (10 of 10).
 */
export const CHARGE = { first: 36, step: 2, min: 10 } as const;
export const chargeTicks = (set: number): number => Math.max(CHARGE.min, CHARGE.first - CHARGE.step * set);
export const NEXT_SET_AFTER_FILL = 5;
/** W: the fill blasts "roughly 20 - 30 damage to all of the players in the arena per undead binder alive" (never recorded with a binder up). */
export const BLAST_PER_BINDER = { min: 20, max: 30 } as const;

// ---- death ----

/** A: 14784 with 4221 and "Hmph!"; she is removed 5 ticks later (4 of 4), her binders die 1 tick after her. */
export const DEATH_GONE = 5;
export const BINDERS_DIE_AFTER = 1;

export function moiaSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.moia, name: 'Moia', combatLevel: LEVEL.moia, tile, size: SIZE.moia, standSeq: SEQ.stand, walkSeq: SEQ.stand,
    // A: added facing east.
    orientation: 1536, combat: MOIA_COMBAT, boss: true, freezable: false,
  };
}

export function binderSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.binder, name: 'Undead binder', combatLevel: LEVEL.binder, tile, size: SIZE.binder, standSeq: BINDER_SEQ.stand, walkSeq: BINDER_SEQ.walk,
    // A: added facing south; binders walk through each other on the shuffles (UNVERIFIED clip rule).
    orientation: 0, combat: BINDER_COMBAT, blocksNpcs: false, freezable: false,
  };
}

export const inArena = (t: Tile): boolean => t.x >= ARENA.x0 && t.x <= ARENA.x1 && t.y >= ARENA.y0 && t.y <= ARENA.y1;
export const chebyshev = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Her centre tile (projectile source) at a post. */
export const centreOf = (sw: Tile): Tile => T(sw.x + 1, sw.y + 1);

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 14784 MOIA_DEATH01). */
export const STAGE_SEQ = { despawn: 14784 } as const;
