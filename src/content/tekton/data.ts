// Tekton (Chambers of Xeric): every id, tile and timing the fight uses, with its source (docs/bosses/tekton.md).
// Recordings: [843] replays/community/bosses/cox/OSRS-CoX-843-rev234-GridMaster.bin (solo, normal, room rotation 0),
// [820] replays/community/bosses/cox/OSRS-CoX-820-rev234-GridMaster.bin (team of 4, normal, rotation 2), [CM1] /
// [CM2] replays/bosses/cox/OSRS-COX-CM.bin / OSRS-COX-CM2.bin (official trio, Challenge Mode, rotation 3), [3285] /
// [3389] replays/community/bosses/OSRS-Yama-3285-rev234-GridMaster.bin / -3389-rev235- (solo, killed before the anvil),
// [LG] eight team raids replays/community/agility/Other/OSRS-Agility-Other-{20241215T1033,20241216T0730,20241218T0559,
// 20241218T1438,20241218T1552,20241219T1557,20241222T1454}-rev227*.bin and -20260209T1842-rev236.bin (mostly Leagues;
// 36 anvil visits with their heals in view).
// Ticks are transcript ticks; "n/N" = held on n of N recorded cases. [W] = wiki Tekton oldid 15395603,
// [WS] = wiki Chambers_of_Xeric/Strategies (Tekton section), [CACHE] = cache dumps (current DEFAULT_CACHE_ID).

import type { MeleeType, NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The solo room is template region 13394 ((3328 >> 6) << 8 | (5280 >> 6)), plane 1: the variant [843] used. */
export const REGION = 13394;
export const PLANE = 1;
const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** Room floor [CACHE collision of region 13394 plane 1]: x 3335..3349, y 5286..5301 (the corners are cut). */
export const ROOM = { x0: 3335, x1: 3349, y0: 5286, y1: 5301 } as const;
/** The player walks in from the south corridor (x 3343..3344) [843 t933-941]. */
export const PLAYER_START = t(3343, 5286);

export type Mode = 'Normal' | 'Challenge Mode';
export const MODES: readonly Mode[] = ['Normal', 'Challenge Mode'];

/** Npc forms [CACHE names, W ids; 820 / CM1 / CM2 transformations]. All are size 4 [CACHE]. */
export const NPC = { waiting: 7540, walking: 7541, fighting: 7542, walkingEnraged: 7543, fightingEnraged: 7544, hammering: 7545 } as const;
export const SIZE = 4;
/** Boss select: the fighting form (stand 7480 = his combat stance). */
export const LOBBY_NPC = NPC.fighting;

/** Stand / walk seqs per form [CACHE npc defs]. */
export const FORM_SEQ: { readonly [id: number]: { readonly stand: number; readonly walk: number } } = {
  [NPC.waiting]: { stand: 7473, walk: 7473 },
  [NPC.walking]: { stand: 7476, walk: 7477 },
  [NPC.fighting]: { stand: 7480, walk: 7477 },
  [NPC.walkingEnraged]: { stand: 7485, walk: 7486 },
  [NPC.fightingEnraged]: { stand: 7490, walk: 7486 },
  [NPC.hammering]: { stand: 7473, walk: 7477 },
};

/** Action seqs [CACHE names; recorded in 820, CM1, CM2]. All share framemap 1668 [CACHE]. */
export const SEQ = {
  /** Off the anvil when the player comes near; walks 2 ticks later. */
  wake: 7474,
  /** Into the hammering form at the anvil, recorded with delay 15 cycles. */
  toAnvil: 7475,
  toAnvilDelay: 15,
  /** Into the combat stance on contact, recorded with delay 30 cycles (enraged 7488). */
  ready: 7478,
  readyEnraged: 7488,
  readyDelay: 30,
  /** Off the anvil enraged. */
  rise: 7487,
  defend: 7481,
  defendEnraged: 7491,
  death: 7495,
} as const;
/** Attack seqs per melee type: normal / enraged [CACHE names, 820 CM1 CM2]. */
export const ATTACK_SEQ: { readonly [K in MeleeType]: { readonly normal: number; readonly enraged: number } } = {
  stab: { normal: 7482, enraged: 7493 },
  slash: { normal: 7483, enraged: 7494 },
  crush: { normal: 7484, enraged: 7492 },
};
export const MELEE_TYPES: readonly MeleeType[] = ['stab', 'slash', 'crush'];

/** Room locs [843 tiles; CACHE defs]. */
export const LOC = {
  /** "Giant Anvil" 6x4 in the map at (3340, 5302) rot 0 [CACHE]. */
  anvil: 29867,
  /** "Fire" 2x2 over the south corridor: lit when he first walks [843 t943], gone on his death [843 t953]. */
  fire: 30021,
  /** "Crystal" 2x2 over the east exit, smashed on his death [843 t953]. */
  crystal: 30017,
  /** The journal left where he died (Take) [843 t952]. */
  book: 30022,
} as const;
export const FIRE_TILE = t(3343, 5281);
export const CRYSTAL_TILE = t(3350, 5296);
/** The journal sits at his SW tile + (1, 1), rotation 3 [843 t952, 1/1]. */
export const BOOK_OFFSET = { dx: 1, dy: 1, rotation: 3 } as const;
/** Crystal smash loc seq and its sounds: 1021, then 3821 5 cycles later, range 10 [843 t953, CM1 t1499]. */
export const SMASH = { seq: 7506, sound: 1021, sound2: 3821, sound2Delay: 5, range: 10 } as const;

/**
 * His SW tile while waiting (facing north at the anvil) [843 t934, spawnangle north], and while hammering: one tile
 * further from the anvil, [820] waiting NE corner (3282, 5301) vs anvil (3282, 5300) at room rotation 2 (4/4 visits),
 * the same 1-tile shift in [CM1] [CM2] at rotation 3. Room A's anvil (3278, 5302) sits where room C's (3340, 5302) does.
 */
export const WAIT_TILE = t(3341, 5298);
export const ANVIL_TILE = t(3341, 5297);
export const NORTH = 1024;

/**
 * He wakes when the player comes within this edge distance of his footprint: in both solo wakes the player stood 6
 * off (not woken: 3285 t14907-14910 for four ticks) and then 4 off, and the wake seq came 2 ticks after the first
 * tick at 4 ([843] t939 -> t941, [3285] t14911 -> t14913). The sim's controller reads the player's tile a tick late
 * (npcs act first), so WAKE_DELAY is 1. The walk starts WALK_AFTER_WAKE after the wake seq (843, 3285, CM1, CM2:
 * 4/4; the 820 team's walk came 18 ticks after). [3285] = replays/community/bosses/OSRS-Yama-3285-rev234-GridMaster.bin
 * (solo, room A at rotation 2, t14902-14943).
 */
export const WAKE_DISTANCE = 4;
export const WAKE_DELAY = 1;
export const WALK_AFTER_WAKE = 2;

/**
 * Stance and attacks (820: 9 stances, CM1 3, CM2 3):
 * - contact: the ready seq and the fighting form on the tick his step touches the player (843 and the 820 enraged
 *   stances, 6/6), or the next tick when the player stepped up to him;
 * - first attack 3 ticks after the stance (3/3) or after the enrage ends (7/7), 2 when enraged (7/7);
 * - one attack every 3 ticks (W "3 ticks"; every recorded gap);
 * - the first stance lasts 9 attacks (3/3); a stance after the anvil is 6 enraged attacks, the form turning back on
 *   the 6th attack tick (7/7), then 10 normal ones (5/5); the last attack tick is also the tick he turns to walk.
 * - the walk back starts 1 or 2 ticks after that: 1 on 24, 2 on 20 of 44 recorded ([820] 2 x6, [CM1] [CM2] 1, [3389]
 *   2, [LG] 1 x22, 2 x13), with no link to the mode or the room's 4-tick clock; drawn evenly.
 */
export const STANCE = { firstAttack: 3, firstAttackEnraged: 2, speed: 3, firstStance: 9, enraged: 6, afterEnrage: 10 } as const;
export const RETURN_STEP = { min: 1, max: 2 } as const;

/**
 * Stomp: a player under his footprint while he walks takes a small typeless hit each tick [WS "rapid stomp damage"].
 * [820] t2634-2635 the recorder stood under him as he walked and took 2 on t2635 and 1 on t2636: the hit comes the
 * tick after (the sim reads that tile a tick late, so it lands at once). UNVERIFIED: the 1..3 range (two splats).
 */
export const STOMP = { minHit: 1, maxHit: 3 } as const;

/**
 * Defence-draining specials [W Mechanics, Strategies]: the first dragon warhammer or elder maul special always hits;
 * one that misses still drains 5% of his current Defence; the Bandos godsword special drains at least 10 levels, hit
 * or miss. Item ids [CACHE]: dragon warhammer 13576 (ornament 26710), elder maul 21003 (ornament 27100), Bandos
 * godsword 11804 (ornament 20370).
 */
export const SPECIAL = {
  hammers: [13576, 26710, 21003, 27100] as readonly number[],
  godswords: [11804, 20370] as readonly number[],
  missDrain: 0.05,
  godswordMinDrain: 10,
} as const;

/**
 * Hit delay from the attack seq: stab and crush 1 tick, slash 2 (820 CM1 CM2: crush 21/21, stab 12/13, slash 20/21 of
 * the attacks a recorder was hit by). The hit lands only if the player still stands in the struck area then (the
 * flinch method [WS]): the side he faces and his right side [W, WS].
 */
export const HIT_DELAY: { readonly [K in MeleeType]: number } = { stab: 1, slash: 2, crush: 1 };
/**
 * Protect from Melee does not block or reduce his swings: [820] the recorder, praying melee all fight, took 39-48 on
 * 7 swings (t2717 40, t2719 45, t2726 42, t2731 44, t2737 41, t2874 48, t2958 39), above half the max; [CM2] t1336 35.
 */
export const PRAYER_BLOCKS = false;

/**
 * The anvil (820: 6 visits, CM1 1, CM2 1): he steps onto ANVIL_TILE on tick R, is snapped there on R+1 and starts
 * hammering on A = R+2 (8/8). Heals every 3 ticks from A+3, 3 to 6 of them; he rises (SEQ.rise) 3 ticks after the
 * last heal (44/44 visits with [LG]) and walks enraged 2 ticks after that (8/8). The count is random: 3 x11, 4 x8,
 * 5 x12, 6 x13 of 44 visits, with no link to his hp on arrival ([820] 6 heals at 568 missing, 6 at 1651, 5 at 3029,
 * 3 at 4343, 4 at 5731, 4 at 7456 of 7650) or to the visit number (CM first visits 4 and 3); drawn uniformly.
 */
export const ANVIL = { snapAfter: 1, hammerAfter: 2, healEvery: 3, minHeals: 3, maxHeals: 6, walkAfterRise: 2 } as const;
/** Each heal is 1/90 of his max hp: 10 on the CM trio's 900 (7/7), 85 in [820] (28/28). Solo: 3 (normal), 5 (CM). */
export const HEAL_DIVISOR = 90;
/** Stats restore 1 level per 15 ticks [W]; the anvil no longer resets his Defence [W changes, 29 November 2023]. */
export const RESTORE_TICKS = 15;

/**
 * Sparks (wiki: sparks fly from the lava; [WS] "two sparks for each player", 3x3, 10-20 damage). Recorded: a volley
 * every 4 ticks on the room's 4-tick clock (in phase with his wake tick, 3/3 files) on every clock tick from the
 * hammer tick A through his rise + 1 (34/34 visits). Two sparks per player in the room, at most four a volley, one per
 * lava source in order: teams of 3+ get four ([820] 29/29, [CM1] 5/5, [CM2] 4/4, the trio's first target taking two,
 * sources 1 and 2), and a lone player two - [LG] 20241218T1438 t1423-1511, the recorder out of the room: seven volleys
 * of two sparks at the one raider left, both at his tile (one more with one spark in view).
 */
export const SPARK = {
  clock: 4,
  /** Launch cycle 0..30, end 85..140 in steps of 5, angle 20..25, heights 0, progress 0 [CM1 CM2: 36 sparks]. */
  startMax: 30, endMin: 85, endMax: 140, endStep: 5, angleMin: 20, angleMax: 25,
  /** Blast on launch + ceil(end / 30) (rounded from 152 recorded pairs: 2-5 ticks); blast mapanim delay 0..5 (152/152). */
  blastDelayMax: 5,
  /** 3x3 around the blast, 10..20 typeless, no prayer [WS]; recorded hits 13-16 (5/5 on the blast tick). */
  radius: 1, minHit: 10, maxHit: 20,
  /** Area sounds, range 8: 155 at the source delayed by the launch cycle, 156 at the blast with its delay [820 CM1 CM2]. */
  launchSound: 155, blastSound: 156, soundRange: 8,
} as const;
export const SPOT = { spark: 660, blast: 659 } as const;
/**
 * Lava sources in launch order. Room A's four ([820] (3271,5291) (3284,5285) (3290,5300) (3276,5306), the same in
 * every volley, all lava tiles: overlay 152 in the cache) placed in room C by the anvil offset (+62, 0) - room C's
 * floor round the anvil is room A's moved by 62 [CACHE overlays of regions 13138 / 13394 plane 1]. The second sits by
 * the south corridor, which is 2 tiles further east in room C (x 3343 vs 3279 + 62), so it moves with the corridor
 * (+64): the other three land on lava at +62, it would land on the corridor floor. UNVERIFIED in room C itself (no
 * recording there reaches the anvil); the tiles only set where the sparks fly from.
 */
export const SPARK_SOURCES: readonly Tile[] = [t(3333, 5291), t(3348, 5285), t(3352, 5300), t(3338, 5306)];
export const SPARKS_PER_VOLLEY = 2;

/** Death: seq 7495 (90 cycles), removed on D+3 with the journal; fire out and the crystal smashed on D+4 [843 t949-953]. */
export const DEATH = { despawn: 3, smash: 4 } as const;

/** "Tekton's anvil protects him from your attacks." while hammering [CM1 t1448]. */
export const ANVIL_MSG = "Tekton's anvil protects him from your attacks.";

/**
 * Levels and bonuses per mode and form [W switch versions Normal / Enraged / Normal (CM) / Enraged (CM)]: hp 300 /
 * 450, attack and strength 390 / 585, defence and magic 205 / 246, ranged 1; melee attack +64; strength +20, +30
 * enraged; defence stab / slash / crush +155 / +165 / +105, enraged +280 / +290 / +180; magic and ranged +0. Speed 3.
 */
function combat(mode: Mode, enraged: boolean): NpcCombat {
  const cm = mode === 'Challenge Mode';
  return {
    hitpoints: cm ? 450 : 300, attack: cm ? 585 : 390, strength: cm ? 585 : 390, defence: cm ? 246 : 205, ranged: 1, magic: cm ? 246 : 205,
    attackBonus: 64, attackBonuses: { melee: 64, ranged: 0, magic: 0 },
    defenceBonus: enraged ? { stab: 280, slash: 290, crush: 180, magic: 0, ranged: 0 } : { stab: 155, slash: 165, crush: 105, magic: 0, ranged: 0 },
    rangedDefence: { light: 0, standard: 0, heavy: 0 },
    attackSpeed: STANCE.speed,
  };
}
export const COMBAT = { normal: (m: Mode) => combat(m, false), enraged: (m: Mode) => combat(m, true) } as const;
/** Max hits [W]: 52, enraged 59; CM 78, enraged 87. Recorded through Protect from Melee up to 48 ([820] 55 hits). */
export const MAX_HIT: { readonly [M in Mode]: { readonly normal: number; readonly enraged: number } } = {
  Normal: { normal: 52, enraged: 59 },
  'Challenge Mode': { normal: 78, enraged: 87 },
};
/** Ranged does nothing, magic deals 20% [W "immune to Range and takes 80% reduced Magic damage"]. */
export const MAGIC_SHARE = 0.2;

export function form(id: number, mode: Mode): Pick<NpcSpawn, 'npcId' | 'name' | 'standSeq' | 'walkSeq' | 'combat'> {
  const enraged = id === NPC.walkingEnraged || id === NPC.fightingEnraged;
  return {
    npcId: id, name: enraged ? 'Tekton (enraged)' : 'Tekton', standSeq: FORM_SEQ[id]!.stand, walkSeq: FORM_SEQ[id]!.walk,
    combat: enraged ? COMBAT.enraged(mode) : COMBAT.normal(mode),
  };
}

export function tektonSpawn(mode: Mode): NpcSpawn {
  // Combat level N/A [W]; the cache def has 0.
  return { ...form(NPC.waiting, mode), combatLevel: 0, tile: WAIT_TILE, size: SIZE, orientation: NORTH, boss: true, freezable: false };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 7473 TEKTON_SPAWN, 7495 TEKTON_DEATH). */
export const STAGE_SEQ = { spawn: 7473, despawn: 7495 } as const;
