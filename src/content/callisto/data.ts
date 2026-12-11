// Callisto and Artio numbers (docs/bosses/callisto.md). Sources: [CACHE] = cache dumps (npc defs, seqs, spotanims,
// loc 47146, map squares 13473 / 7092), [W page oldid] = the wiki (Callisto 15360463, Callisto/Strategies 15368267,
// Artio 15358758), [R] = the 17 recordings under replays/community/ ('...Callisto-<n>-rev23x-GridMaster' and
// '...CallistoSingles-<n>-...'; 15 Callisto kills, ~125 Artio kills), measured from their transcripts. The recordings
// are on a game mode that cuts the player's damage taken by 15%, so recorded splats read 0.85x the base numbers.
// UNVERIFIED = no recording or wiki number backs it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export type Bear = 'Callisto' | 'Artio';
export const BEARS: readonly Bear[] = ['Callisto', 'Artio'];

/** Callisto's Den, map square (52 << 8 | 161) [CACHE]; Artio's den in Hunter's End is the same room 1600 west and 1216 north (7092). */
export const REGION: { readonly [B in Bear]: number } = { Callisto: 13473, Artio: 7092 };
/** Artio's room = Callisto's + this offset [CACHE: both floors dumped, identical; R: spawn and trap tiles match it]. */
export const ARTIO_OFFSET = { x: -1600, y: 1216 } as const;

export const NPC = { callisto: 6609, artio: 11992 } as const;

/**
 * Seqs [CACHE, all skeletal on one skeleton; R: every recorded boss seq is one of these]: stand 10011, walk 10009, melee
 * 10012, ranged 10013, knockback orb 10014, roar 10015, spawn 10016, death 10017. The frame seqs 10018-10023 of the old
 * model never appear in the recordings (no block seq either: 0 in 17 files).
 */
export const SEQ = { stand: 10011, walk: 10009, melee: 10012, ranged: 10013, magic: 10014, roar: 10015, spawn: 10016, death: 10017 } as const;
/** The player's knockback flight seq [R: 67 of 67 knockbacks, delay 20 cycles; CACHE 12212]. */
export const FLYBACK_SEQ = 12212;
export const FLYBACK_DELAY = 20;
/** Bear trap loc's spring seq [R: loc_anim 9999 on every sprung trap; CACHE: frame seq, 30 cycles]. */
export const TRAP_SPRING_SEQ = 9999;

/**
 * Spotanims [CACHE, R]: 2349 on the boss with each ranged attack, 2350 the ranged projectile, 2351 its impact on the
 * player (sent with the cast, delay = flight end), 133 the knockback orb, 2352 / 2353 the roar glow on Callisto / Artio
 * (same model, scale 65 / 40), 2343 a trap appearing on its tile.
 */
export const SPOT = { stomp: 2349, rangedProj: 2350, rangedImpact: 2351, orb: 133, roarCallisto: 2352, roarArtio: 2353, trapAppear: 2343 } as const;
/** Bear trap loc [R loc_add 47146 shape 10 rotation 0; CACHE: no collision, idle anim 10000]. */
export const TRAP_LOC = 47146;
export const TRAP_SHAPE = 10;

/**
 * Sounds [R]: 6908 at each trap as it appears (area, range 15), 6891 when one springs (area, range 3), 6934 + 6960 on
 * the player when the orb knocks them back. The attack seqs carry their own frame sounds (engine).
 */
export const SOUND = { trapAppear: 6908, trapSpring: 6891, knockImpact: 6934, knockFly: 6960 } as const;
export const SOUND_RANGE = { trapAppear: 15, trapSpring: 3 } as const;

/** Levels [CACHE stats = W infobox]; bonuses [W infoboxes]. Callisto: 30% elemental weakness (shared npc table). */
export const COMBAT: { readonly [B in Bear]: NpcCombat } = {
  Callisto: {
    hitpoints: 1000, attack: 350, strength: 300, defence: 225, ranged: 200, magic: 140,
    attackBonus: 0, attackBonuses: { melee: 0, ranged: 100, magic: 0 },
    defenceBonus: { stab: 150, slash: 130, crush: 125, magic: 0, ranged: 50 },
    rangedDefence: { light: 50, standard: 50, heavy: 50 },
    attackSpeed: 6,
  },
  Artio: {
    hitpoints: 450, attack: 250, strength: 270, defence: 150, ranged: 120, magic: 90,
    attackBonus: 0, attackBonuses: { melee: 0, ranged: 60, magic: 0 },
    defenceBonus: { stab: 125, slash: 110, crush: 110, magic: 0, ranged: 40 },
    rangedDefence: { light: 40, standard: 40, heavy: 40 },
    attackSpeed: 6,
  },
};

export const LEVEL: { readonly [B in Bear]: number } = { Callisto: 470, Artio: 320 };
/** Footprint [CACHE size; W infobox 5x5 / 3x3]. */
export const SIZE: { readonly [B in Bear]: number } = { Callisto: 5, Artio: 3 };

/**
 * Ticks to the next attack after each kind [R, consecutive attack seqs, none shorter]: melee 6 (Artio 206 melee ->
 * melee, Callisto 9), ranged 5 (Artio 271 ranged -> ranged, Callisto 100), orb 8 (Artio 55 of 56, Callisto 16 of 18).
 * Longer gaps are the player out of reach. The wiki says 4 (Callisto) and 5 (Artio); the recordings win.
 */
export const ATTACK_GAP = { melee: 6, ranged: 5, magic: 8 } as const;
/** First attack 7 ticks after the spawn seq [R: Artio 112 of 122 respawns, Callisto 4 of 8]. */
export const FIRST_ATTACK = 7;
/** Next attack 6 ticks after a roar [R: Artio 113 of 253, Callisto 16 of 16; the rest wait on the player]. */
export const ROAR_ATTACK_DELAY = 6;

/**
 * Melee [W: 35..55 Callisto, 15..35 Artio, no accuracy roll]: R splats 30..47 and 12..30 (0.85x), 0 zeros in 441
 * swings, on the swing tick. Protect from Melee: Artio a third of the roll [R: 4..10 prayed, 236 swings, so 5..11];
 * Callisto about half [W "~50%"; no prayed Callisto melee recorded: UNVERIFIED 18..28].
 */
export const MELEE: { readonly [B in Bear]: { readonly min: number; readonly max: number; readonly prayedMin: number; readonly prayedMax: number } } = {
  Callisto: { min: 35, max: 55, prayedMin: 18, prayedMax: 28 },
  Artio: { min: 15, max: 35, prayedMin: 5, prayedMax: 11 },
};
/** Ranged max [W 31 / 17]: accuracy rolled (R Artio 0s on 159 of 188 unprayed splats), blocked in full (R 309 prayed splats, all 0). */
export const RANGED_MAX: { readonly [B in Bear]: number } = { Callisto: 31, Artio: 17 };

/** A projectile's flight [R map_projanim_v2: starttime, endtime = base + perTile * chebyshev(boss centre, player), angle, progress, heights]. */
export interface Flight { readonly start: number; readonly base: number; readonly perTile: number; readonly slope: number; readonly progress: number; readonly startHeight: number; readonly endHeight: number }
/** 2350: end 30 + 6d [R: Callisto 60 at d 5 (36 of 36), 78 at 8; Artio 48 at 3, 66 at 6 (41 of 50)]. */
export const RANGED_FLIGHT: Flight = { start: 30, base: 30, perTile: 6, slope: 10, progress: 50, startHeight: 0, endHeight: 40 };
/** 133: end 60 + 12d [R: Callisto 132 at d 6 (6 of 6), 120 at 5; Artio 96 at 3, 120 at 5]. */
export const ORB_FLIGHT: Flight = { start: 60, base: 60, perTile: 12, slope: 10, progress: 50, startHeight: 40, endHeight: 40 };
export const flightEnd = (f: Flight, d: number): number => f.base + f.perTile * d;
/** Ranged hit lands floor(end / 30) after the cast [R: 361 of 368 Artio, 138 of 141 Callisto]; the prayer is read on the cast tick [R flicks]. */
export const rangedDelay = (d: number): number => Math.floor(flightEnd(RANGED_FLIGHT, d) / 30);
/** The orb reaches the player floor(end / 30) after the cast: knockback on that tick, prayer read then [R: 65 of 67 knockbacks, flicks 6 of 6]. */
export const orbDelay = (d: number): number => Math.floor(flightEnd(ORB_FLIGHT, d) / 30);

/**
 * Orb cadence [R, 42 orb-to-orb stretches]: an orb is thrown only while the player is out of melee reach (Artio 46 of
 * 352 attacks out of reach, 4 of 391 in it); it comes 8..12 attacks after the last one (33 of 42), and 0..2 attacks
 * into a kill (22 of 27). A player who stays in melee reach never sees one (Artio 31 swings in a row; none in the 103
 * melee kills of one recording).
 */
export const ORB_FIRST = { min: 0, max: 2 } as const;
export const ORB_EVERY = { min: 8, max: 12 } as const;

/**
 * Knockback [R + W Callisto/Strategies]: off Protect from Magic the player flies up to 3 tiles away from the boss and
 * is stunned; one hit 3 ticks after the orb lands of 5 / 20 / 35 / 50 for 3 / 2 / 1 / 0 tiles achieved (R 5, 17, 30, 43
 * = 0.85x: 46, 5, 3, 4 times). A bear trap in the way stops the flight on it and the hit stays 5 (R: 5 beside the
 * trap's own hit). On the prayer: a 0 one tick after it lands (R 7 of 14, the rest no splat). The flight direction is
 * a best fit (major axis away from the boss centre, diagonal on a tie: 38 of 63 recorded pushes) - UNVERIFIED.
 */
export const KNOCK = { tiles: 3, hitDelay: 3, prayedDelay: 1, damage: [50, 35, 20, 5] as readonly number[] } as const;
/** The player cannot act until the knockback hit lands [R: first step off the landing tile on knockback + 4 at the soonest, 24 of 67]. */
export const KNOCK_STUN = 3;
/** The player's exact move [R exactmove: from tile at cycle 10 to the end tile at 30, 67 of 67]. */
export const KNOCK_MOVE = { start: 10, end: 30 } as const;

/**
 * Roar [W, R]: at 2/3 and 1/3 hp (Callisto 667 / 333, Artio 300 / 150), the tick after the hit that crosses
 * (R 177 of 262); seq 10015 + the glow spotanim. Traps start the tick after the first roar and keep coming.
 */
export const ROAR_FRACTIONS = [2, 1] as const;
/**
 * The roar breaks a freeze [W Callisto/Strategies "breaking free of binds"]: a frozen bear walks again 4 ticks after
 * the roar [R: 36 of the 46 frozen roars he moved within 12 ticks of], and an ice spell landing from then on freezes him
 * again (R: ices every 2 ticks after a roar leave one step, at +4). So the freeze and its immunity end at roar + 3.
 */
export const ROAR_UNFREEZE = 3;

/**
 * Bear traps [R]: batches of 5 (559 of 559 outside one double-sent file), the 2343 spotanim and sound one tick before
 * the loc (3245 of 3290). First batch the tick after the first roar, then every 6 ticks (329 of 465 gaps), held back
 * while a ranged attack is 2..4 ticks old or an orb is between its cast + 3 and its hit (the 9 / 7 / 8 gaps).
 * A trap left alone goes after 49 ticks (Artio) / 29 (Callisto): none lasts longer, 832 of 2781 / 300 of 455 removals at that age.
 */
export const TRAP = { batch: 5, interval: 6, rangedHold: [2, 4] as const, orbHoldFrom: 3 } as const;
export const TRAP_LIFE: { readonly [B in Bear]: number } = { Callisto: 29, Artio: 49 };
/**
 * Stepping on a trap [R, 45 sprung under the recorder]: it springs the tick after the player stands on it (35 of 45),
 * the hit lands a tick later (29 of 35) and the loc goes then (44 of 45); the player stays put through spring + 2 (19 of
 * 45 move on spring + 3, none sooner but 1). Damage 10..14 [R 9..12 walk-ins at 0.85x; W "up to 15"].
 */
export const TRAP_HIT = { min: 10, max: 14, delay: 1 } as const;
export const TRAP_HOLD = 2;
export const TRAP_MESSAGE = '<col=ef1020>The bear trap immobilizes you.</col>';

/** Death seq 10017, removed 4 ticks later [R: 137 of 143]. */
export const DESPAWN = 4;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });
const shift = (b: Bear, tile: Tile): Tile => (b === 'Artio' ? t(tile.x + ARTIO_OFFSET.x, tile.y + ARTIO_OFFSET.y) : tile);

/** Boss spawn, SW tile [R: Callisto 10 adds at (3356, 10322), Artio 124 at (1756, 11538)], facing south. */
export const spawnTile = (b: Bear): Tile => shift(b, t(3356, 10322));
/** Player start: where the den's entrance puts the player [R: entry tiles 3358..3360, 10334..10336]. */
export const playerStart = (b: Bear): Tile => shift(b, t(3359, 10336));
/** Trap tiles: a random floor tile in this box [R: every recorded trap tile falls in it]. */
export function trapBox(b: Bear): { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number } {
  const lo = shift(b, t(3351, 10317)), hi = shift(b, t(3367, 10336));
  return { x0: lo.x, x1: hi.x, y0: lo.y, y1: hi.y };
}

export function bearSpawn(b: Bear): NpcSpawn {
  return {
    npcId: b === 'Callisto' ? NPC.callisto : NPC.artio, name: b, combatLevel: LEVEL[b], tile: spawnTile(b), size: SIZE[b],
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 0, combat: COMBAT[b], boss: true,
    // W: ice spells freeze both bears (the roar breaks it).
    freezable: true,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 10016 NPC_CALLISTO_SPAWN01, 10017 NPC_CALLISTO_DEATH01). */
export const STAGE_SEQ = { spawn: 10016, despawn: 10017 } as const;
