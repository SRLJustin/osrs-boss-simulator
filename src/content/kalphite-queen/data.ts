// Kalphite Queen numbers (docs/bosses/kalphite-queen.md). Sources: [CACHE] = cache dumps of the current
// DEFAULT_CACHE_ID; [W page oldid] = the wiki as fetched 2026-12-10 (Kalphite_Queen 15430025, Kalphite_Queen/Strategies
// 15429017, Flinching 15259611); [R file tN] = a recording under replays/community/bosses/ (R1511 =
// OSRS-KalphiteQueen-1511-rev224, a plain world; R545 / R1864 = OSRS-KalphiteQueen-545 / -1864-rev227-LeaguesV, Leagues
// worlds, 52 kills between them). UNVERIFIED = no recording or wiki line pins it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The Queen's chamber of the Kalphite Lair, map square (54 << 8 | 148) [CACHE], plane 0. */
export const REGION = 13972;
export const PLANE = 0;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** Npc ids [CACHE]: 963 the grounded (crawling) form, 965 the airborne form. Both 5x5 [CACHE size]. */
export const NPC = { crawling: 963, airborne: 965 } as const;
export const SIZE = 5;

/**
 * Grounded form seqs: stand / walk [CACHE npc 963]; attacks, block and death [R545 + R1864, all on framemap 1422]. Her
 * melee plays 6241 (jaws) or 1185 (claws) [R1864: 23 and 12 of 35 grounded melee attacks, both landing on the attack tick].
 */
export const CRAWL_SEQ = { stand: 6239, walk: 6238, melee: 6241, claws: 1185, ranged: 6240, magic: 1172, block: 6232, death: 6242 } as const;
/**
 * Airborne form seqs: stand = walk 6236 [CACHE npc 965]; attacks, block, death and the emerge seq 6270 played on the new
 * form [R545 t2452 transformation line: spotanim 1055 + seq 6270]; all on framemap 1425 [CACHE].
 */
export const AIR_SEQ = { stand: 6236, walk: 6236, melee: 6235, ranged: 6234, magic: 1170, block: 6237, death: 6233, emerge: 6270 } as const;

/**
 * Spotanims [R]: 278 / 279 the magic cast on the Queen (grounded / airborne), 280 the magic orb, 281 its impact on the
 * target (delay = the orb's end cycle), 288 / 289 the ranged spines (grounded / airborne), 1055 the shed exoskeleton
 * when she changes form [R545 t2452].
 */
export const SPOT = { castCrawl: 278, castAir: 279, orb: 280, impact: 281, spinesCrawl: 288, spinesAir: 289, shed: 1055 } as const;

/**
 * The shed legs: loc 23591 "Kalphite queen legs" (5x5, def anim 6269 of 345 cycles [CACHE]), added on her SW tile with
 * shape 10 on the tick she changes form and removed 9 ticks later [R, loc_del at +9 in 52 of 52 kills]. Rotation 0 in
 * 41 of 52 (1 or 3 in the rest, where she faced west or east); UNVERIFIED: the rule, so the fight always uses 0.
 */
export const LEGS = { id: 23591, shape: 10, seq: 6269, ticks: 9 } as const;

/**
 * Server sounds [R545, R1511]: area 557 the grounded magic cast (range 16, at her tile), area 559 its impact (range 10,
 * at the target tile, delay = the orb's end cycle), area 564 the grounded death (range 20), area 552 the form change
 * (range 20); synths 555 the ranged attack (both forms), 563 with the grounded jaws 6241 (24 of 24), 574 with its claws
 * 1185 (13 of 13) [R1511, R1864], 551 the airborne melee, 558 + 559 the airborne magic, 553 the airborne death [R1864].
 */
export const SOUND = {
  castCrawl: 557, impact: 559, deathCrawl: 564, change: 552, ranged: 555, meleeCrawl: 563, meleeClaws: 574, meleeAir: 551, castAir: 558,
  deathAir: 553,
} as const;
export const SOUND_RANGE = { cast: 16, impact: 10, death: 20, change: 20 } as const;

/**
 * Levels [CACHE stats 300 / 300 / 300 / 255 / 1 / 150 = W]; aggressive stats all +0 [W]. Defence bonuses per form
 * [W infobox switch]: crawling stab 50, slash 50, crush 10, magic 100, ranged 100; airborne stab / slash / crush 100,
 * magic 10, ranged 10. Her overhead prayers only stand for these bonuses, they block nothing [W Strategies].
 */
const LEVELS = { hitpoints: 255, attack: 300, strength: 300, defence: 300, ranged: 1, magic: 150 } as const;
const NO_ATTACK = { attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 } } as const;
/** Attack speed 4 [W; R: 453 of 462 attack gaps are 4, 8 are 8 = one skipped]. */
export const ATTACK_SPEED = 4;
export const CRAWL_COMBAT: NpcCombat = {
  ...LEVELS, ...NO_ATTACK, attackSpeed: ATTACK_SPEED,
  defenceBonus: { stab: 50, slash: 50, crush: 10, magic: 100, ranged: 100 },
  rangedDefence: { light: 100, standard: 100, heavy: 100 },
};
export const AIR_COMBAT: NpcCombat = {
  ...LEVELS, ...NO_ATTACK, attackSpeed: ATTACK_SPEED,
  defenceBonus: { stab: 100, slash: 100, crush: 100, magic: 10, ranged: 10 },
  rangedDefence: { light: 10, standard: 10, heavy: 10 },
};

/**
 * Every attack's max hit is 31 [W]; ranged and magic always hit, melee rolls (stab) [W]. R, unprayed: 5 of ~170 spines
 * and 0 of 20 orbs splat 0 (1 in 32 rolls 0), the highest 30; Protect from Missiles stops 53 of 53 spines and Protect
 * from Magic 189 of 189 orbs.
 */
export const MAX_HIT = 31;
/** A ranged hit that rolls above 0 drains 1 prayer point, prayed or not [W Strategies]. */
export const RANGED_PRAYER_DRAIN = 1;

/**
 * Attack range for ranged and magic, edge to edge: 10 [R: attacks seen from distance 1..10, never 11; at 11 she steps
 * in and attacks on that same tick from the new tile, R545 t2606 / t2691; within 10 she never steps (0 steps over the
 * R545 and R1864 kills)]. In melee reach (a side tile) she picks melee, ranged or magic, otherwise ranged or magic, with
 * equal odds [R: side tiles, grounded 35 melee / 37 ranged / 48 magic, airborne 47 / 39 / 48; beyond reach grounded
 * 69 ranged / 71 magic, airborne 79 / 67 - each consistent with equal weights]. The two grounded melee seqs are
 * taken at equal odds (UNVERIFIED: 23 / 12 recorded).
 * Aggressive: she attacks on the first tick the player is within this range with line of sight, whether or not he
 * has attacked her [R: 54 of 54 pulls; R1511 t19 before his first click t45, R1864 t2603 before t2645]. Until then
 * she does not chase him (in the recordings she wanders near her spawn: not modelled, she stands).
 */
export const ATTACK_RANGE = 10;
/** The airborne form alive 20 minutes (2000 ticks) reverts to the grounded form, keeping its hp [W]. */
export const REVERT_TICKS = 2000;

/** A projectile's flight [R map_projanim_v1 fields: starttime, endtime = base + perTile * distance, angle, progress, heights]. */
export interface Flight {
  readonly start: number;
  readonly base: number;
  readonly perTile: number;
  readonly slope: number;
  readonly progress: number;
  readonly startHeight: number;
  readonly endHeight: number;
}
/** Spines 288: end 34 at distance 1 .. 106 at distance 10 [R545 t2440 (106), R1511 t63 (34)]. */
export const RANGED_CRAWL: Flight = { start: 30, base: 26, perTile: 8, slope: 20, progress: 255, startHeight: 30, endHeight: 31 };
/** Spines 289 [R545 t2465 (42 at distance 2), t2564 (98 at 9)]. */
export const RANGED_AIR: Flight = { start: 10, base: 26, perTile: 8, slope: 10, progress: 170, startHeight: 50, endHeight: 31 };
/** Orb 280 grounded: 55 at distance 1 .. 190 at distance 10 [R1511 t47 (55), R545 t2428 (190)]. */
export const MAGIC_CRAWL: Flight = { start: 45, base: 40, perTile: 15, slope: 10, progress: 144, startHeight: 65, endHeight: 43 };
/** Orb 280 airborne: 19 at distance 1 .. 46 at distance 10 [R1864 t1066 (19), R545 t2469 (22 at 2)]. */
export const MAGIC_AIR: Flight = { start: 10, base: 16, perTile: 3, slope: 10, progress: 170, startHeight: 63, endHeight: 31 };

export const flightEnd = (f: Flight, d: number): number => f.base + f.perTile * d;

/**
 * Ticks from the attack to the hitsplat [R: attacks with the player standing still, distance from the projectile's end
 * cycle]. Melee lands on the attack tick (grounded 31 of 32, airborne 44 of 45). Ranged lands floor(end / 30) later in
 * both forms: 1 tick at distance 1..4 (123 of 123), 3 at 9..10 (83 of 83).
 */
export const rangedDelay = (d: number): number => Math.floor(flightEnd(RANGED_CRAWL, d) / 30);
/**
 * Grounded magic: 2 + ceil(3 (d - 1) / 4) ticks, well after the orb's flight. Each orb's splat follows the prayer the
 * player had on its landing tick (0 under Protect from Magic, damage without), which a guardian's or a spine's does
 * not: 2 ticks at distance 1 (R1511 + R1864, 41 of 41 prayed), 3 at 2 (R1864, 5 of 5), 4 at 3 (R545 1 of 1), 5 at 4 (R1511, 9 of 9) and at 5
 * (1 of 1), 8 at 8 (R545, 2 of 2) and at 9 (19 of 19), 9 at 10 (R545, 49 of 49). UNVERIFIED: distances 6 and 7 (no
 * recording), taken from the same rule (6 and 7).
 */
export const magicCrawlDelay = (d: number): number => 2 + Math.ceil((3 * (Math.max(1, d) - 1)) / 4);
/**
 * Airborne magic: on the attack tick at distance 1 (48 of 48), 1 tick at 2..5 (47 of 47), 2 at 9..10 (18 of 18).
 * UNVERIFIED: distances 6..8 (no recording) taken as 1.
 */
export const magicAirDelay = (d: number): number => (d <= 1 ? 0 : d <= 8 ? 1 : 2);

/**
 * Form change [R, 52 of 52 kills]: the grounded form's death seq 6242 starts 3 ticks after a ranged killing hitsplat
 * (R545, 36 of 37) and 4 after a melee one (R1864, 14 of 15); the airborne form appears 4 ticks after that (52 of 52:
 * spotanim 1055, seq 6270, sound 552, the legs loc) and attacks 13 ticks later (51 of 52; one 14). Ranged kill to the
 * second form's first attack = 20 ticks [W: "20 game ticks" for the transition].
 */
export const CRAWL_DEATH_SEQ_DELAY = 3;
export const CRAWL_DEATH_SEQ_DELAY_MELEE = 4;
export const CHANGE_DELAY = 4;
export const AIR_FIRST_ATTACK = 13;
/**
 * Airborne death seq 6233 one tick after the last hitsplat (melee 15 of 15; ranged 19 of 37, the other 18 on it:
 * UNVERIFIED what splits them), gone 6 ticks later with the kill message (52 of 52).
 */
export const AIR_DEATH_SEQ_DELAY = 1;
export const AIR_DESPAWN = 6;

/** Flinching [W Flinching 15259611, its Kalphite Queen example]: a hit while out of combat holds her attack floor(4 / 2) ticks; combat timer 8. */
export const COMBAT_TICKS = 8;
export const RETALIATION_DELAY = Math.floor(ATTACK_SPEED / 2);

/** Her spawn: SW tile (3474, 9496), facing south [R545 t2394 add line, R1864 t977 / every respawn]. */
export const QUEEN_TILE = t(3474, 9496);
export const QUEEN_FACING = 0;

export type StartMode = 'Rope' | 'In range';
export const START_MODES: readonly StartMode[] = ['Rope', 'In range'];
/**
 * Player starts: Rope = the tile the lair rope lands on (R545 t2415); In range = 10 tiles east of her spawn, the
 * distance the R545 ranger fought from (t2428: (3484, 9493) with her at (3470, 9498)).
 */
export const STARTS: { readonly [M in StartMode]: Tile } = { Rope: t(3508, 9493), 'In range': t(3488, 9493) };

/** The grounded form's fields; the form change is the game's transformation of the same npc [R: index kept, 52 of 52]. */
export const CRAWL_FORM = { npcId: NPC.crawling, standSeq: CRAWL_SEQ.stand, walkSeq: CRAWL_SEQ.walk, combat: CRAWL_COMBAT } as const;
export const AIR_FORM = { npcId: NPC.airborne, standSeq: AIR_SEQ.stand, walkSeq: AIR_SEQ.walk, combat: AIR_COMBAT } as const;

/**
 * Overheads [W]: the grounded form Protect from Magic and Missiles at once, the airborne form Protect from Melee. They
 * only stand for her defence bonuses; damage rules stay the fight's.
 */
export const OVERHEAD = { crawling: 'ranged_magic', airborne: 'melee' } as const;

export function crawlSpawn(tile: Tile, facing: number): NpcSpawn {
  return { ...CRAWL_FORM, name: 'Kalphite Queen', combatLevel: 333, tile, size: SIZE, orientation: facing, boss: true };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 6242 KALPHITE_UPDATE_QUEEN_DEATH). */
export const STAGE_SEQ = { despawn: 6242 } as const;
