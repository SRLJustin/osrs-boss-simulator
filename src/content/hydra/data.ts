// Alchemical Hydra, Karuulm Slayer Dungeon (docs/bosses/hydra.md). Every id, tile, stat and timing with its source:
// R = our recording replays/bosses/OSRS-AlchemicalHydra.bin (rev 240, three full kills: t10-269, t311-566,
// t608-842), C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim / loc defs, region 5536 collision),
// W = the OSRS wiki ("Alchemical Hydra", "Alchemical Hydra/Strategies"). UNVERIFIED = neither the wiki nor our
// recording shows it: the number comes from a second capture set (150+ kills) that was not re-read here, or is a guess.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export const PLANE = 0;
/** The chamber's map square (C): x 1344-1407, y 10240-10303. The fight is an instance copy of it (R coords are world coords). */
export const REGION = 5536;
const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** Floor scan bounds around the chamber (C collision of 5536: the room is x 1357-1377, y 10256-10279). */
export const SCAN = { x0: 1350, x1: 1382, y0: 10252, y1: 10284 } as const;

export const BOSS_SIZE = 6;
/** Where it stands when the player comes in, and where its flame special walks it back to (R npc add t10; the SW tile). */
export const BOSS_START = t(1364, 10265);
/** The tile the door puts the player on (R: first fight position, UNVERIFIED for the exact tile). */
export const PLAYER_START = t(1356, 10259);
/** Every lightning ball lands here (R t124 map_anim at 1367,10267). */
export const LIGHTNING_CENTRE = t(1367, 10267);

/** One npc type a form (C). hydraboss_4 is the electric form, hydraboss_2 the enraged one: the gameval numbers do not follow the phases. */
export const NPC = {
  serpentine: 8615, toElectric: 8616, toFlame: 8617, toEnraged: 8618, electric: 8619, flame: 8620, enraged: 8621, dead: 8622,
} as const;
/** Form of each phase 0..3 and the transition npc leaving it (R t100 / t134 / t199 npc id changes). */
export const FORM = [NPC.serpentine, NPC.electric, NPC.flame, NPC.enraged] as const;
export const TRANSITION = [NPC.toElectric, NPC.toFlame, NPC.toEnraged] as const;
export const PHASE_NAMES = ['serpentine', 'electric', 'flame', 'enraged'] as const;

/** Sequences by phase 0..3 (C names hydra_stage_N_*; R every one played on the matching npc). The enraged form has no special of its own: it throws poison with a ranged attack. */
export const SEQ = {
  idle: [8233, 8240, 8247, 8254],
  walk: [8232, 8239, 8246, 8253],
  ranged: [8235, 8242, 8249, 8256],
  magic: [8236, 8243, 8250, 8255],
  special: [8234, 8241, 8248, 8256],
  /** The heads sway back after a style's third attack (phases 0..2, R t35 / t121 / t150). */
  sway: [9111, 9112, 9113],
  /** A head falls (phases 0..2, R t97 stage_1_death) and the next form spawns (R t100 stage_2_spawn). */
  phaseOut: [8237, 8244, 8251],
  phaseIn: [8238, 8245, 8252],
  death: 8257,
  finalDeath: 8258,
} as const;

/** hydra_geyser (160 cycles) and hydra_geyser_off, the vents' eruption and rest (R loc_anim, C loc anim 8280). */
export const GEYSER_SEQ = { erupt: 8279, off: 8280 } as const;

export const SPOT = {
  magic: 1662, ranged: 1663, poison: 1644, poisonSplash: 1645,
  /** hydraboss_pools_landing_<angle> then _landed_<angle> for angle 0, 45 ... 315 (C names). */
  poolLanding: [1646, 1647, 1648, 1649, 1650, 1651, 1652, 1653],
  poolLanded: [1654, 1655, 1656, 1657, 1658, 1659, 1660, 1661],
  lightningCaster: 1664, lightning: 1665, shock: 1666, fireTravel: 1667, fire: 1668,
} as const;

/** The chamber's three vents (C locs 34568-34570, shape 10, interact type 0: a player stands on them; R loc_anim tiles). */
export const VENT_LOC = { red: 34568, green: 34569, blue: 34570 } as const;
export const VENTS = { red: t(1371, 10263), green: t(1371, 10272), blue: t(1362, 10272) } as const;
export type Colour = keyof typeof VENTS;
export const VENT_SHAPE = 10;

/** Sounds (R sound_area ids, ranges and delays seen on every one). magicHit / rangedHit: one per basic attack on the player's tile, range 1, delay = flight end (R 51 / 52 of them). */
export const SOUND = {
  switch: 4106, roar: 4076, geyser: 4078, death: 4080, poison: 4135, landing: 3944, shock: 3887, fire: 4099, tracking: 4133, magicHit: 4083, rangedHit: 4120,
} as const;
/** The player's seq when a fire throws them off its tile (R t541 / t757 agilityarena_player_spikedback, with "Yowch!"). */
export const PLAYER_SHOVE_SEQ = 1114;

export const MESSAGES = {
  weakened: "The chemicals neutralise the Alchemical Hydra's defences!",
  empowered: 'The chemicals are absorbed by the Alchemical Hydra, empowering it further!',
  absorbed: "The Alchemical Hydra's defences partially absorb your attack!",
  enraged: 'The Alchemical Hydra becomes enraged!',
  changingForm: 'You cannot attack the Alchemical Hydra as it changes form!',
  stunned: 'The Alchemical Hydra temporarily stuns you.',
  paralysed: '<col=ff0000>The electricity temporarily paralyzes you!</col>',
  // R t541 / t757 scorched, burn messages +5 / +10 / +15 / +20, cleared +25.
  scorched: 'The fire scorches you leaving a lingering burn...',
  burning: 'You continue to suffer from the burn.',
  cleared: 'The burn clears up.',
} as const;
export const ROAR = 'Roaaaaaaaaaaar!';

// ---- stats (W infobox; C npc def levels 100 / 100 / 100 / 1100 / 260 / 260) ----

export const HITPOINTS = 1100;
/** Hitpoints it leaves each phase at: 75%, 50%, 25% of 1100 (W Fight overview; R: head falls at 825 / 550 / 275). */
export const PHASE_BELOW = [825, 550, 275, 0] as const;
/**
 * Ticks from the sim's head fall to the next form. R, 3 of 3 kills: the head falls with the crossing hit's splat and the
 * next form comes 3 / 2 / 3 ticks after it (t97 -> 100, t132 -> 134, t196 -> 199; t378 -> 381, t463 -> 465, t505 -> 508;
 * t648 -> 651, t715 -> 717, t783 -> 786). The sim starts the change on the tick after the hit (no hook after the
 * player's hits), so 2 / 1 / 2 here puts the new form on the recorded tick.
 */
export const CHANGE_TICKS = [2, 1, 2] as const;
/** First attack of a new form, ticks after it spawns (R: t100 -> 106, t381 -> 387, t651 -> 657; t465 -> 471, t717 -> 723; t199 -> 203, t508 -> 512, t786 -> 790). */
export const AFTER_SPAWN = [6, 6, 6, 4] as const;

/** W: wiki stats; defence per style from the infobox (stab 75, slash 150, crush 150, magic 150, ranged 45), +45 ranged and magic attack. */
export const COMBAT: NpcCombat = {
  hitpoints: HITPOINTS,
  attack: 100,
  strength: 100,
  defence: 100,
  ranged: 260,
  magic: 260,
  defenceBonus: { stab: 75, slash: 150, crush: 150, magic: 150, ranged: 45 },
  attackBonus: 0,
  attackBonuses: { melee: 0, ranged: 45, magic: 45 },
  attackSpeed: 6,
};

export const ATTACK_TICKS = 6; // W, R
export const ENRAGED_ATTACK_TICKS = 4; // W, R (t203 -> t207 ...)
export const FIRST_ATTACK = 1; // R: a respawn with the player inside attacks the next tick (t311 -> 312, t608 -> 609)
export const STYLE_EVERY = 3; // W, R: three basic attacks a style, the count carried over a phase change (R t141 / t147 ranged after t130)
export const SWAY_AFTER = 3; // R: the heads sway 3 ticks after the third attack of a style (t32 -> t35); the sound plays even when a falling head cuts the seq (t648)
export const SPECIAL_AT = 4; // W, R: a phase's fourth attack is its special (t38) ...
export const SPECIAL_EVERY = 10; // ... then every tenth (R t215 -> t255 enraged; t405 then nine basics to t459, the change at t463 took the tenth)
/** The enraged form's first attack is magic, whatever came last (R t203 after magic t190, t512, t790: 3 of 3). */
export const ENRAGED_FIRST: 'magic' = 'magic';
/**
 * It walks while the player is more than CLOSE_IN tiles off its footprint (R, 3 kills: at 2-4 tiles off it stayed
 * 477 of 479 ticks, at 5+ it walked 86 of 98). It attacks from up to REACH tiles (UNVERIFIED, second capture set).
 */
export const REACH = 10;
export const CLOSE_IN = 4;

/** Max hit and heads an attack, by phase and style (W infobox: 17x2 | 35, 26x2 empowered | 35, 52 empowered | 55). */
export const STYLES = [
  { ranged: { maxHit: 17, hits: 2 }, magic: { maxHit: 17, hits: 2 } },
  { ranged: { maxHit: 35, hits: 1 }, magic: { maxHit: 17, hits: 2 } },
  { ranged: { maxHit: 35, hits: 1 }, magic: { maxHit: 35, hits: 1 } },
  { ranged: { maxHit: 55, hits: 1 }, magic: { maxHit: 55, hits: 1 } },
] as const;
/** W: the empowered max hits (17 -> 26, 35 -> 52); the enraged 55 stays. */
export function empoweredMax(maxHit: number): number {
  return maxHit === 17 ? 26 : maxHit === 35 ? 52 : maxHit;
}
/** W: 75% damage reduction while shielded (R: "defences partially absorb" on every hit of a shielded form). */
export const SHIELD_SHARE = 0.25;

/**
 * Basic attack flight (R t20: start 30, end 85 for 9 tiles; heads at 120 / 140 high to 64, progress 64 / 0). End = 40 + 5 a
 * tile from the SW tile, the hit lands floor(end / 30) ticks later (R: 102 of 103 attacks), at least 1. The protection
 * prayer is read on the attack tick, not as it lands (R: 99 of 102 splats follow the prayer of the attack tick; 56 switch
 * mid-flight, e.g. t20 off at the cast -> 15 lands at t22 under the prayer).
 */
export const FLIGHT = { start: 30, base: 40, perTile: 5, startHeights: [120, 140], endHeight: 64, progress: [64, 0] } as const;
export const flightEnd = (tiles: number): number => FLIGHT.base + FLIGHT.perTile * tiles;
export const hitDelay = (tiles: number): number => Math.max(1, Math.floor(flightEnd(tiles) / 30));

/** Where each head launches from, from the SW tile, by the way it faces its target (UNVERIFIED offsets from the second set; R t20 SE head (5, 2)). */
export const HEADS: Readonly<Record<string, { readonly magic: readonly [number, number]; readonly ranged: readonly [number, number] }>> = {
  N: { magic: [1, 4], ranged: [4, 4] },
  NE: { magic: [3, 5], ranged: [5, 3] },
  E: { magic: [4, 4], ranged: [4, 1] },
  SE: { magic: [5, 2], ranged: [3, 0] },
  S: { magic: [4, 1], ranged: [1, 1] },
  SW: { magic: [2, 0], ranged: [0, 2] },
  W: { magic: [1, 1], ranged: [1, 4] },
  NW: { magic: [0, 3], ranged: [2, 5] },
};
export const OCTANTS = ['E', 'NE', 'N', 'NW', 'W', 'SW', 'S', 'SE'] as const;

// ---- vents ----

/** R: the vents erupt together every 8 ticks (t26, 34, 42 ...), loc_anim hydra_geyser, off 5 ticks later (t31, 39 ...), sound 4078 delay 38 range 10. */
export const VENT_EVERY = 8;
export const VENT_ON_TICKS = 5;
/** Ticks after an eruption that a vent under its footprint counts (R: all 27 neutralise / empower messages come 2 ticks after one, t42 -> t44 ...). */
export const VENT_COUNTS_AFTER = 2;
/** The vent that weakens each phase: red for green, green for blue, blue for red (W; R t44 / t100 / t148 weakened). */
export const WEAKENED_BY: readonly (Colour | null)[] = ['red', 'green', 'blue', null];
export const SHIELD_PHASE = [true, true, true, false] as const;

// ---- poison (serpentine and enraged special) ----

export const POISON = {
  blobs: 5,
  /**
   * One blob while the fire phase's fires still stand (UNVERIFIED: second set, 94 of 98). R has 4 enraged throws: t215
   * one and t255 five fit it, t524 five (grid up) and t802 one (the grid's last tick) do not.
   */
  blobsWhileFire: 1,
  /** The other blobs land on random floor tiles this far from the player (UNVERIFIED: recorded offsets run 1-7, mostly 3). */
  spread: 4,
  /**
   * R: start 30, end 60 + 10 a tile from the launching head (27 of 27), 124 high at the end; 160 high at the start in the
   * serpentine form (t38, t330, t627), 140 enraged (t215, t255, t524, t802).
   */
  flight: { start: 30, base: 60, perTile: 10, startHeight: 160, startHeightEnraged: 140, endHeight: 124 },
  /** A blob lands floor(end / 30) ticks after the throw (R: 27 of 27 landing graphics, end 70 -> +2 ... 140 -> +4); the pool shows a tick later. */
  poolShowsAfter: 1,
  /** A pool hurts on each of these ticks (UNVERIFIED, second set: 13). */
  poolTicks: 13,
  /** UNVERIFIED (second set: 2-7). R has no hit from standing in a pool: its 25 poison splats are the player's poison. */
  poolDamage: [2, 7],
  splashMaxHit: 7, // W: the blob's 3x3 splash (R t217: 7 poison splat as it lands on the player, "You have been poisoned!")
  /** Player poison severity from the aimed blob and the others (W: 6 and 4 damage; R t248: 6 every 30 ticks, one less every 5 hits). */
  poisonAimed: 30,
  poisonNear: 20,
} as const;
/** Player poison: a hit every 30 ticks of floor((severity + 4) / 5), severity down one a hit (W Poison; same rule as the npc poison). */
export const POISON_INTERVAL = 30;
export const poisonHit = (severity: number): number => Math.floor((severity + 4) / 5);

// ---- lightning (electric special) ----

export const LIGHTNING = {
  /** R t124: caster flight start 30, end 70 (40 + 5 a tile), 160 high to 255; the graphic on the centre 255 high. */
  caster: { start: 30, base: 40, perTile: 5, startHeight: 160, endHeight: 255 },
  spreadAfter: 3, // R t124 -> t127
  /** R t127: the n-th current flies from cycle 15 + 30n to 30 + 30n, 255 high to the floor. */
  travel: (n: number) => ({ start: 15 + 30 * n, end: 30 + 30 * n, startHeight: 255, endHeight: 0 }),
  /** A current shows on its tile this many ticks (R t678: each of the four shows 12 ticks, t679-690 ... t682-693). */
  lifetime: 12,
  damage: [8, 22], // W: up to 22 (R t417 18, t419 10); the 8 floor is UNVERIFIED
  /** Ticks the player cannot move from a hit (R t419: move clicks on t419-421 refused, first step t422). */
  bindTicks: 3,
  /** Each current starts on a random tile of its quadrant's 3x3 block, in random order (R t127 / t408 / t678: 12 of 12 inside). */
  blocks: [
    { x0: 1360, x1: 1362, y0: 10261, y1: 10263 },
    { x0: 1360, x1: 1362, y0: 10272, y1: 10274 },
    { x0: 1371, x1: 1373, y0: 10261, y1: 10263 },
    { x0: 1371, x1: 1373, y0: 10272, y1: 10274 },
  ],
} as const;

// ---- fire (flame special) ----

export const FIRE = {
  walkTicksMax: 15, // UNVERIFIED guess: a walk that cannot end breathes where it stands
  stunAfter: 1, // R t164 / t495 / t747 stun message, a tick after it is solid (t163 / t494 / t746)
  stunTicks: 7, // R t164: move clicks t166-170 refused, first step t171 (W: the player can still attack)
  breathEvery: 3, // R t166 / 169 / 172 after t163 (3 of 3 kills)
  nextAttackAfter: 12, // R t172 tracking -> t184 attack (W: "roughly seven ticks")
  blockerTicks: 56, // R: the 36 blocking locs turn non-blocking 56 ticks on (t163 -> 219, t746 -> 802)
  /** Straight walls, 4 wide and 8 long (R t166 north, t169 west): the first row 45 cycles, 5 more a row. */
  wall: { width: 4, length: 8, first: 45, perTile: 5 },
  /** Diagonal bands out of a corner (R t497 / t749 north-west, t500 / t752 south-west, the same tiles in both kills): 8 steps of 5 tiles. */
  band: { length: 8, first: 45, perStep: 5 },
  /** R t166: the fire flies from (+1, +4) of its footprint, start 30, end 45, 140 high to the floor. */
  travel: { from: [1, 4], start: 30, end: 45, startHeight: 140, endHeight: 0 },
  /** The tracking fire runs this tick and the next (R t172-173, t503-504) ... */
  trackTicks: 1,
  /** ... and chases for 12 ticks after a fire of the special scorches the player (R t757 scorch -> fires t758-769). */
  chaseTicks: 12,
  /** The tracking fire takes two steps a tick while it is more than 1 tile from the player (R t755 two steps at 2 tiles, t760-764). */
  trackFast: 1,
  trackFire: (step: number) => 60 + 15 * step,
  /** Beside a side it starts on the side's fourth tile (R t503 / t755 (1363, 10268) for a player west); diagonal: off the corner (R t172). */
  trackSide: 3,
  /** C: hydraboss_fire's sequence lasts 1300 cycles; a fire burns as long as it shows (R t504 fire still burns at t541). */
  fireLastsCycles: 1300,
  /** A fire burns floor(delay / 30) ticks after it is thrown (R t755 fire of delay 75 scorches at t757). */
  activeAfter: (delayCycles: number) => Math.max(1, Math.floor(delayCycles / 30)),
  scorch: [9, 25], // W: up to 25 (R t541 14, t757 20); the 9 floor is UNVERIFIED
  /** W, R t541 / t757: five hits of 5, 5 ticks apart; each message a tick before its hit (+5 ... +20, cleared +25, hits +6 ... +26). */
  burn: { damage: 5, hits: 5, every: 5, hitAfterMessage: 1 },
  /** The fire throws the player one tile diagonally off its tile (R t541 / t757: south-west both times); the order after it is UNVERIFIED. */
  shove: [[-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [0, -1], [1, 0], [0, 1]] as readonly (readonly [number, number])[],
  /**
   * The two directions it breathes for the player's octant, clockwise first. Diagonal: straight walls (R t166 N then t169 W
   * for a player north-west); beside a side: diagonal bands (R t497 NW then t500 SW for a player west, kills 2 and 3).
   * The other octants are the same rule turned (UNVERIFIED).
   */
  sides: {
    NW: ['N', 'W'], NE: ['E', 'N'], SE: ['S', 'E'], SW: ['W', 'S'], N: ['NE', 'NW'], E: ['SE', 'NE'], S: ['SW', 'SE'], W: ['NW', 'SW'],
  } as Record<string, readonly [string, string]>,
  steps: { N: [0, 1], NE: [1, 1], E: [1, 0], SE: [1, -1], S: [0, -1], SW: [-1, -1], W: [-1, 0], NW: [-1, 1] } as Record<string, readonly [number, number]>,
} as const;

// ---- death (R t259 stage_4_death, t262 hydra_death, npc deleted t269) ----

export const LAST_FORM_AFTER = 3;
export const DEATH_TICKS = 10;

export function bossSpawn(phase: number, tile: Tile = BOSS_START, hp: number = HITPOINTS): NpcSpawn {
  return {
    npcId: FORM[phase]!, name: 'Alchemical Hydra', combatLevel: 426, tile, size: BOSS_SIZE,
    standSeq: SEQ.idle[phase]!, walkSeq: SEQ.walk[phase]!, orientation: 0, combat: COMBAT, boss: true, hp, freezable: false,
  };
}

/** A form it passes through as a head falls: no stand of its own (C), so the old form's. */
export function transitionSpawn(phase: number, tile: Tile, hp: number): NpcSpawn {
  return { ...bossSpawn(phase, tile, hp), npcId: TRANSITION[phase]! };
}

/** What is left of it for 7 ticks after its death (R t262-269): only its death animation, not attackable. */
export function deadSpawn(tile: Tile): NpcSpawn {
  return { ...bossSpawn(3, tile, 1), npcId: NPC.dead, attackable: false, boss: false, standSeq: SEQ.finalDeath, walkSeq: SEQ.finalDeath };
}
