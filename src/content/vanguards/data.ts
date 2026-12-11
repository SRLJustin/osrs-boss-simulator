// The Vanguards (Chambers of Xeric): every id, tile, stat and timing the fight uses, with its source
// (docs/bosses/vanguards.md). Recordings: replays/bosses/cox/OSRS-COX-CM.bin and OSRS-COX-CM2.bin (official, trio,
// Challenge Mode), replays/community/bosses/cox/OSRS-CoX-843-rev234-GridMaster.bin, the vanguard rooms of
// replays/community/bosses/OSRS-Yama-3285-rev234-GridMaster.bin and OSRS-Yama-3389-rev235-GridMaster.bin (solo, normal
// mode), and the official solo normal-mode recording OSRS-vanguards (rev 240, "official solo"); ticks are transcript
// ticks. Wiki: Vanguard oldid 15402259. "n/N" = held on n of N recorded cases.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Template region of the room in the Challenge Mode recordings ((3264 >> 6) << 8 | (5312 >> 6)), plane 0. */
export const REGION = 13139;

/** Npc ids (cache names raids_vanguard_*; the npcs change form in place, recorded transformations). */
export const NPC = { dormant: 7525, moving: 7526, melee: 7527, ranged: 7528, magic: 7529 } as const;
export type Style = 'melee' | 'ranged' | 'magic';
export const STYLES: readonly Style[] = ['melee', 'ranged', 'magic'];

/**
 * Npc seqs (cache defs; all one skeleton, framemap 1669). up = the basic-to-style transition played on the rise
 * (4 ticks), down = style-to-basic on the dig (2 ticks); stand = the form's def stand seq.
 */
export const SEQ = {
  dormant: 7427, emerge: 7428, movingWalk: 7429, movingStand: 7430, heal: 7431, death: 7432,
  magic: { up: 7433, stand: 7434, defend: 7435, attack: 7436, down: 7437 },
  melee: { up: 7438, stand: 7439, defend: 7440, attack: 7441, down: 7442 },
  ranged: { up: 7443, stand: 7444, defend: 7445, attack: 7446, down: 7447 },
} as const;

/**
 * Spotanims: swirls on a vanguard whose hp is too low (56) or too high (57) against the others (recorded, height 0);
 * the ranged rocks 1334 (at the target) / 1333 / 1332 and their splash 305; the magic bolt 1331 and its blast 659.
 * Both impact spots also go on the player on the cast tick, delayed by the flight's end cycle (305: 25 of 33 ranged
 * casts, 659: 14 of 33 magic casts in 843 / 3285 / 3389 / official solo, every one with delay = end; the rest show none).
 */
export const SPOT = { swirlLow: 56, swirlHigh: 57, rangedSplash: 305, magicBlast: 659, magicBolt: 1331, rock0: 1332, rock1: 1333, rock2: 1334 } as const;

/**
 * Area sounds (sound_area on the attack tick, 843 and CM2): ranged launch 239 and magic launch 3530 at the
 * vanguard's centre (range 10), melee 3308 at its centre; the landing 360 (ranged) / 156 (magic) at each target
 * (range 8): the main one delayed by the flight's end cycle, the two others 3 and 6 cycles after their landing tick.
 */
export const SOUND = { ranged: 239, rangedLand: 360, magic: 3530, magicLand: 156, melee: 3308 } as const;
export const SOUND_RANGE = { launch: 10, land: 8 } as const;
export const OFF_SOUND_DELAY = [3, 6] as const;
/** Magic blast 659 on an off tile shows 10 cycles into its landing tick (54/70 recorded; 305 at 0, 52/60). */
export const MAGIC_BLAST_DELAY = 10;

/**
 * The three spots, south-west tiles in template coordinates (CM and CM2: every rise and dig sat on one of them).
 * The transcript's npc coords in these rotated chunks are the instance's SW corner seen from the template; the
 * projectile sources (centres 3309,5325 / 3317,5330 / 3310,5334) fix the SW tiles.
 */
export const SPOTS: readonly Tile[] = [t(3308, 5324), t(3316, 5329), t(3309, 5333)];

/** Player start in the south corridor; the room floor is about x 3306..3320, y 5321..5339 (map dump). */
export const PLAYER_START = t(3314, 5318);
/** Tiles the off-target projectiles may land on must be inside this box (and walkable). */
export const ROOM = { minX: 3306, maxX: 3320, minY: 5321, maxY: 5339 } as const;

/** Vanguard judgement book (loc 30026) after the last death: +8 ticks (CM2, 843; CM +14), CM's tile. */
export const BOOK = { id: 30026, tile: t(3312, 5339), after: 8 } as const;

// ---- timings ----

/** The dormant vanguards emerge when the player is within this many tiles of one (843: emerge seq the tick after the player reached 5 tiles; once). UNVERIFIED rule. */
export const WAKE_RANGE = 5;
/** Emerge seq E, combat forms and up transitions on E+5 (843, 3/3). */
export const EMERGE_TO_UP = 5;
/** First attack 5 ticks after each rise, then every 4 (843, CM2: all three on every rise; wiki attack speed 4). */
export const FIRST_ATTACK = 5;
export const ATTACK_SPEED = 4;
/**
 * Ticks up before a timed dig, from the first rise of the set. After the wake: 15 (843, the one case); the sim picks
 * 15 + 4k, k 0..4 (UNVERIFIED spread). After a rise from a dig: 18 to 31, never 15 (16/16: 19, 23, 19, 31 CM; 27, 27,
 * 27, 19, 23 CM2; 19 843; 23 3285; 22 3389; 26 official solo t196); the sim picks 19 + 4k, k 0..3. Mod Ash: "20 - 36
 * ticks, I think".
 */
export const UP_TICKS_WAKE: readonly number[] = [15, 19, 23, 27, 31];
export const UP_TICKS: readonly number[] = [19, 23, 27, 31];
/** Timed dig D to the next rise: 10 ticks (CM 6/6, CM2 3/6 with 9 and 11, 843 9 and 10). */
export const DOWN_TICKS = 10;
/** On a timed dig they start moving underground on D+3 (17/17 digs) at up to 2 tiles a tick. */
export const MOVE_AFTER = 3;
export const MOVE_SPEED = 2;
/**
 * Forced heal, per vanguard from its own dig D: heal seq on all, heal splats to full on D+4, rise on D+12 (843, 3389,
 * official solo: 8 heal digs, 23 of 24 vanguards; 3285 rose a tick early on two). Underground they move 1 tile a tick
 * from D+0 (11 of 18; D+1 4, D+2..3 3). They stay on their spots on 3 of 5 heal digs in the official solo (t184,
 * t277, t312), 0 of 4 in 843 / 3285 / 3389: the sim stays on one in three (UNVERIFIED odds). Timed digs always move
 * (17 of 17).
 */
export const HEAL = { splat: 4, up: 12, moveAfter: 0, speed: 1, stayOdds: 3 } as const;
/** Heal when the hp percentages of the living vanguards differ by this much (wiki: 40% in groups of four or less). */
export const HEAL_DRIFT = 40;
/**
 * On a heal dig the vanguards after the one whose hit crossed the drift (npc index order) dig on that tick, it and
 * those before it on the next (official solo t139/140, t183/184, t254/255; 3285, 3389 t4002; the crosser itself dug
 * at once in 843 t741 and 3389 t4036).
 */
export const HEAL_LAG = 1;
/** Swirl shown every 2 ticks while the drift is at least this (recorded at 21-35%, none at 10%); UNVERIFIED threshold. */
export const SWIRL_DRIFT = 20;
export const SWIRL_EVERY = 2;
/**
 * A risen vanguard takes the player as its target only within this many tiles of its footprint, and keeps it until a
 * dig that moves it (wiki: "When shuffling, they will lose aggression over their current target"; "aggression range was
 * reduced"). Official solo: at most one vanguard attacks per rise, the one by the player (7 rises; the idle ones about 7 and
 * 10 tiles out); after a heal dig in place the ranged one shot again from 9 (t329). 843 / 3285 / 3389: the magic one
 * opens from 5 (843 t758), the melee one starts walking from 4-6. UNVERIFIED value.
 */
export const AGGRO_RANGE = 6;
/** Death seq D, npc gone D+3 (843, 3/3). */
export const DESPAWN_AFTER_DEATH = 3;

// ---- attacks ----

/** Wiki max hits, normal mode (Challenge Mode: 33 / 27 / 33). */
export const MAX_HIT: { readonly [S in Style]: number } = { melee: 18, ranged: 22, magic: 22 };
/** Protection prayers cut the damage but do not block it (wiki); the sim rolls 0..half. UNVERIFIED amount. */
export const PRAYED_FRACTION = 0.5;
/** The melee vanguard hits three times on its attack tick (843, every melee attack in reach). */
export const MELEE_HITS = 3;

/** A projectile volley: per projectile id, start cycle and angle; the main one (first) flies to the player. */
export interface Volley {
  readonly ids: readonly [number, number, number];
  readonly start: readonly [number, number, number];
  readonly angle: readonly [number, number, number];
  readonly progress: number;
  readonly startHeight: number;
  readonly endHeight: number;
  /** End cycle = base + perTile * Chebyshev distance from the vanguard's centre to the main target. */
  readonly base: number;
  readonly perTile: number;
}
/** Ranged: end 40 + 6d (46/46: d 2..9 -> 52..94), the three ids start 23 / 25 / 26 at angles 10 / 16 / 19. */
export const RANGED_VOLLEY: Volley = {
  ids: [SPOT.rock2, SPOT.rock1, SPOT.rock0], start: [23, 25, 26], angle: [10, 16, 19], progress: 96, startHeight: 100, endHeight: 5, base: 40, perTile: 6,
};
/** Magic: end 21 + 25d (42/42: d 2..11 -> 71..296), main starts 45, the others 30, angles 60 / 61 / 62. */
export const MAGIC_VOLLEY: Volley = {
  ids: [SPOT.magicBolt, SPOT.magicBolt, SPOT.magicBolt], start: [45, 30, 30], angle: [60, 61, 62], progress: 64, startHeight: 150, endHeight: 5, base: 21, perTile: 25,
};
/** The two other projectiles land one on a tile 2 and one 4 tiles (Chebyshev) from the main target (88/88). */
export const OFF_RINGS = [2, 4] as const;

export const volleyEnd = (v: Volley, d: number): number => v.base + v.perTile * d;
/** Landing tick offset: floor(end / 30) (off-target splashes: ranged 92/92, magic 68/70). */
export const landTicks = (end: number): number => Math.floor(end / 30);

// ---- stats (wiki infobox, normal mode, scaled for one max-combat player) ----

const BASE = { hitpoints: 180, attack: 150, strength: 150, defence: 160, ranged: 150, magic: 150 } as const;
export const COMBAT: { readonly [S in Style]: NpcCombat } = {
  magic: {
    ...BASE, attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 40 }, attackSpeed: ATTACK_SPEED,
    defenceBonus: { stab: 315, slash: 340, crush: 400, magic: 110, ranged: 50 },
  },
  melee: {
    ...BASE, attackBonus: 20, attackBonuses: { melee: 20, ranged: 0, magic: 0 }, attackSpeed: ATTACK_SPEED,
    defenceBonus: { stab: 150, slash: 150, crush: 150, magic: 20, ranged: 400 },
  },
  ranged: {
    ...BASE, attackBonus: 0, attackBonuses: { melee: 0, ranged: 40, magic: 0 }, attackSpeed: ATTACK_SPEED,
    defenceBonus: { stab: 55, slash: 60, crush: 100, magic: 400, ranged: 300 },
  },
};
/** Melee type of the melee vanguard's hits: the wiki gives only "Melee". UNVERIFIED. */
export const MELEE_TYPE = 'crush' as const;

/** A dormant vanguard on its spot (no Attack op until it rises; size 3, cache def). */
export function dormantSpawn(style: Style, tile: Tile): NpcSpawn {
  return {
    npcId: NPC.dormant, name: 'Vanguard', combatLevel: 0, tile, size: 3, standSeq: SEQ.dormant, walkSeq: SEQ.dormant,
    orientation: 0, combat: COMBAT[style], boss: true, attackable: false,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 7428 VANGUARD_SPAWN, 7432 VANGUARD_DEATH). */
export const STAGE_SEQ = { spawn: 7428, despawn: 7432 } as const;
