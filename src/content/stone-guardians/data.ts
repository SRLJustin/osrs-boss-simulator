// Guardians (Chambers of Xeric): every id, tile and timing the fight uses, with its source (docs/bosses/stone-guardians.md).
// Sources: [CACHE] = cache dumps; [W] = wiki Guardian_(Chambers_of_Xeric) oldid 15315357, Pickaxe oldid 15358358 and
// Chambers_of_Xeric/Strategies as fetched 2026-12-10; [MAP] = collision built from region 13138 plane 2;
// [R820] = replays/community/bosses/cox/OSRS-CoX-820-rev234-GridMaster.bin (normal mode, four players);
// [RCM] = replays/bosses/cox/OSRS-COX-CM.bin, OSRS-COX-CM2.bin, OSRS-COX-CM3.bin (Challenge Mode, teams).
// The solo recording replays/bosses/cox/OSRS-COX-Solo.bin has no Guardians room. "n/N" = rule held on n of N cases.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Template map square of the room ((3264 >> 6) << 8 | (5248 >> 6)) [CACHE]; the room is plane 2. */
export const REGION = 13138;
export const PLANE = 2;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/**
 * Guardian south-west tiles (size 2) in template coordinates. Every recorded raid built these chunks with rotation 3;
 * the transcripts flip each rotated chunk's tiles, corrected in the doc (section 1). Left (west) and right (east)
 * flank the corridor x 3310..3311 to the passage north [R820, RCM].
 */
export const GUARDIAN_TILE = { left: t(3308, 5271), right: t(3312, 5271) } as const;
/** Player start: a tile on the recorded way in, south of the guardians [R820 t1426]. */
export const PLAYER_START = t(3318, 5263);
/** Walkable floor of the room [MAP]: chamber x 3305..3319, y 5262..5270, and the corridor to the passage. */
export const ROOM = { minX: 3305, maxX: 3319, minY: 5262, maxY: 5272 } as const;
/** Invisible blocking locs added on entry in the corridor to the passage (4/4 raids, [R820] t1416 and t4214, [RCM] CM t3333, CM2 t3050). */
export const BLOCKERS = { id: 26209, tiles: [t(3310, 5273), t(3311, 5273)] } as const;

/** Npc ids [CACHE, R820]: the live statues and the rubble each turns into 2 ticks after its death. */
export const NPC = { left: 7569, right: 7570, leftDead: 7571, rightDead: 7572 } as const;
/** Size 2 [CACHE]. */
export const SIZE = 2;

/** Seqs: stand 7526 and rubble stand 3280 [CACHE]; cleave 1203, stomp 4278, block 430, death 836 [R820, RCM]. */
export const SEQ = { stand: 7526, deadStand: 3280, cleave: 1203, stomp: 4278, block: 430, death: 836 } as const;
/** Ticks from the death seq to the rubble form (2/2 [R820] t1665 -> 1667, t1733 -> 1735). */
export const DEAD_FORM_AFTER = 2;

/** Rock fall [R820, RCM]: projectile 645 from height 900 to 25, cycles 15..30; impact mapanim 305 delayed 30 cycles. */
export const ROCK = { projectile: 645, impact: 305, startCycle: 15, endCycle: 30, startHeight: 900, endHeight: 25, impactDelay: 30 } as const;
/** The rock lands and hits the tick after the stomp (22/22 on-tile hits, first 820 room [R820]). */
export const ROCK_DELAY = 1;
/** A rock hits the 3x3 around its tile: Chebyshev 1 hit 2 of 2, 2 hit 0 of 3 [R820]; wiki "3x3 area" [W]. */
export const ROCK_RADIUS = 1;
/**
 * Rock damage: 1..35 recorded through Protect from Melee in a four-player normal raid, never 0 on the tile (22 hits
 * [R820]). UNVERIFIED for a solo raid: the wiki gives no number and no solo recording has the room.
 */
export const ROCK_HIT = { min: 1, max: 35 } as const;

/**
 * Area sounds (range 6) [R820, RCM]: cleave 2533 and stomp 3188 at the guardian; rock impact 360 at the rock tile on the
 * landing tick with no delay; death 977 at the guardian on its death seq's tick (8/8: [R820] t1665, 1733, 4431, 4508,
 * [RCM] CM t3427, 3447, CM2 t3150, 3208).
 */
export const SOUND = { cleave: 2533, stomp: 3188, rockImpact: 360, death: 977 } as const;
export const SOUND_RANGE = 6;

/**
 * Ticks between attacks: 4 or 5 in normal mode (110 and 104 gaps [R820], wiki "4 ticks" [W]), 5 in Challenge Mode
 * (20 of 24 gaps [RCM]). What makes a 5 is UNVERIFIED: the sim rolls 4 or 5 evenly in normal mode.
 */
export const ATTACK_GAP = { Normal: [4, 5], 'Challenge Mode': [5, 5] } as const;
/** Cleave or stomp, even odds: 117 cleaves and 104 stomps [R820], 32 and 28 [RCM, three raids]. */
export const STOMP_CHANCE = 0.5;

export type Mode = 'Normal' | 'Challenge Mode';
export const MODES: readonly Mode[] = ['Normal', 'Challenge Mode'];

/** Combat stats [W infobox, Normal / Challenge Mode]; slash +180 means a crush pickaxe style is the one to use. */
function combat(mode: Mode, hitpoints: number): NpcCombat {
  const cm = mode === 'Challenge Mode';
  return {
    hitpoints,
    attack: cm ? 210 : 140,
    strength: cm ? 210 : 140,
    defence: cm ? 150 : 100,
    ranged: 1,
    magic: 1,
    // Wiki "Aggressive stats": +0 attack, +20 strength.
    attackBonus: 0,
    attackBonuses: { melee: 0, ranged: 0, magic: 0 },
    defenceBonus: { stab: 80, slash: 180, crush: -10, magic: 0, ranged: 0 },
    rangedDefence: { light: 0, standard: 0, heavy: 0 },
    attackSpeed: 4,
  };
}

/** Cleave max hit [W]: 20 normal, 33 Challenge Mode. Slash [W "Attack style"]. */
export const CLEAVE_MAX = { Normal: 20, 'Challenge Mode': 33 } as const;
/**
 * Protect from Melee does not stop the cleave: 5 of 31 cleaves on a recorder praying it dealt 2..12 [R820 t1479-1658].
 * Whether the prayer lowers it is UNVERIFIED; the sim lets the accuracy roll decide.
 */
export const CLEAVE_PRAYABLE = false;

/** Mining levels the setup offers (the sim has no Mining skill; the level feeds hitpoints and damage). */
export const MINING_LEVELS = ['99', '90', '85', '80', '75', '70', '61', '50', '41', '31', '1'] as const;

/**
 * Hitpoints [W]: 151 x (1 + floor(team / 2)) + floor(average Mining) x team; solo = 151 + Mining (250 at 99).
 * Challenge Mode: x 1.5 (wiki CM 375 at 99); applying it to the formula is UNVERIFIED.
 */
export function hitpoints(mode: Mode, mining: number): number {
  const base = 151 + Math.floor(mining);
  return mode === 'Challenge Mode' ? Math.floor(base * 1.5) : base;
}

/**
 * Pickaxes and their Mining level requirement [W Pickaxe]; obj ids and names [CACHE]. Any other weapon, spell or
 * ammo deals 0 [W].
 */
export const PICKAXES: Readonly<Record<number, number>> = {
  1265: 1, // Bronze pickaxe
  1267: 1, // Iron pickaxe
  1269: 6, // Steel pickaxe
  12297: 11, // Black pickaxe
  1273: 21, // Mithril pickaxe
  1271: 31, // Adamant pickaxe
  1275: 41, // Rune pickaxe
  23276: 41, // Gilded pickaxe
  11920: 61, // Dragon pickaxe
  12797: 61, // Dragon pickaxe (upgraded copy)
  23677: 61, // Dragon pickaxe (or)
  13243: 61, // Infernal pickaxe
  25063: 61, // Infernal pickaxe (or)
  20014: 61, // 3rd Age pickaxe
  23680: 71, // Crystal pickaxe
};
/** The pickaxe level counted is capped so no pickaxe beats a dragon one (Mod Ash 29 Jul 2019, cited by [W]). */
export const PICKAXE_LEVEL_CAP = 61;

/**
 * Damage multiplier on a pickaxe hit [W, Mod Ash 15 Jun 2018]: (50 + Mining + pickaxe level) / 150. The rounding of the
 * scaled hit is UNVERIFIED (the sim floors it).
 */
export function pickaxeDamage(rolled: number, weaponId: number | undefined, mining: number): number {
  const req = weaponId === undefined ? undefined : PICKAXES[weaponId];
  if (req === undefined) return 0;
  return Math.floor((rolled * (50 + mining + Math.min(req, PICKAXE_LEVEL_CAP))) / 150);
}

export type Side = 'left' | 'right';

export function guardianSpawn(side: Side, mode: Mode, mining: number): NpcSpawn {
  return {
    npcId: NPC[side],
    name: 'Guardian',
    // The cache gives combat level 0; the wiki lists N/A.
    combatLevel: 0,
    tile: GUARDIAN_TILE[side],
    size: SIZE,
    standSeq: SEQ.stand,
    walkSeq: SEQ.stand,
    // Facing south into the room [R820 facing lines].
    orientation: 0,
    combat: combat(mode, hitpoints(mode, mining)),
    boss: true,
    freezable: false,
  };
}

/** The rubble a guardian leaves: no Attack op [CACHE ops], stand 3280. */
export function rubbleSpawn(side: Side, mode: Mode): NpcSpawn {
  return {
    ...guardianSpawn(side, mode, 99),
    npcId: side === 'left' ? NPC.leftDead : NPC.rightDead,
    standSeq: SEQ.deadStand,
    walkSeq: SEQ.deadStand,
    boss: false,
    attackable: false,
  };
}

export function modeOf(options: Readonly<Record<string, boolean | string>>): Mode {
  return options.mode === 'Challenge Mode' ? 'Challenge Mode' : 'Normal';
}

export function miningOf(options: Readonly<Record<string, boolean | string>>): number {
  const n = Number(options.mining);
  return Number.isFinite(n) && n >= 1 && n <= 99 ? n : 99;
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 803 HUMAN_SMOKEPUFF_TELE_APPEAR, 804 HUMAN_SMOKEPUFF_TELE_DISAPPEAR). */
export const STAGE_SEQ = { spawn: 803, despawn: 804 } as const;
