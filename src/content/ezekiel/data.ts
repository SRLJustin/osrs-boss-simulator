// Ezekiel, the second boss of The Fractured Archive (docs/bosses/ezekiel.md). Every id, tile, stat and timing with its
// source: C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim defs, region 16214 collision), W = the OSRS wiki
// ("Ezekiel" oldid 15421824, "Animated Sword", "The Fractured Archive/Strategies"), R = our recording
// replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Xarth-Ocellus-02.bin (one raid: 4 cleave pairs, 4
// specials, 4 stuns, the last phase, his death), P = replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Practice.bin
// (a solo kill of 22 minutes: 202 cleaves, 51 specials, 47 bursts, transcript ticks), A = all 14 recordings of him in
// replays/bosses/tfa/ (126 specials, 15 last phases), F = published fight logs of 20+ kills read for the port (counts
// given where a line leans on them). Numbers none of them give are marked UNVERIFIED.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export const PLANE = 0;
/** Map square 63,86 (C); the raid room is an instance of it, copied unrotated (R rebuild_region). */
export const REGION = 16214;
const BASE_X = 63 * 64;
const BASE_Y = 86 * 64;
/** A room tile (0..63 inside the square, the way the logs read it) as a world tile. */
export const room = (x: number, y: number): Tile => ({ x: BASE_X + x, y: BASE_Y + y, plane: PLANE });
/** The room coordinates of a world tile. */
export const toRoom = (t: Tile): readonly [number, number] => [t.x - BASE_X, t.y - BASE_Y];

export const NPC = { boss: 16652, sword: 16653, fallen: 16654, lightning: 16655, deathSword: 16656 } as const;
export const SIZE = { boss: 3, sword: 3, fallen: 3, lightning: 1, deathSword: 3 } as const;

/** Npc seqs: stand / walk are the cache def's (C), the rest are the ones R and F show on him. */
export const SEQ = {
  stand: 14683, walk: 14684, cleave: 14685, magic: 14686, special: 14687, strengthen: 14688, stunned: 14691, recover: 14693,
  enrage: 14694, death: 14697, sword: 14707, fallenStand: 14729, deathSword: 14690,
} as const;
/** Poses he holds (stunned 14692, last phase 14696) are not played: the engine keeps one stand seq per npc. UNVERIFIED look. */
export const SEQ_POSE = { stunned: 14692, lastPhase: 14696 } as const;

/** The player's dodge seqs: a roll for 2-3 tiles, a backstep for 1 (F, 393 of 393 dodges). */
export const DODGE_SEQ = { step: 14706, leap: 14705 } as const;

/** Spots on him / the floor (R, P). heal: 4173 and 4174 with his heal (P t4061); finaleLoop: 4178 as the middle closes (P t5709); burst: 4175 again with each burst, 225 cycles on (P t5716). */
export const SPOT = {
  special: 4169, magic: 4167, magicHit: 4168, star: [4170, 4171, 4172], cleave: 4394, enrage: [4175, 4177], lightning: [4197, 4198],
  heal: [4173, 4174], finaleLoop: 4178, burst: 4175,
} as const;
export const BURST_SPOT_CYCLES = 225;

/** Fallen sword drop / hold seqs by the block's south-west room tile (F, same in 4 of 4 rooms). */
export const FALLEN_SEQ: Readonly<Record<string, { readonly drop: number; readonly hold: number }>> = {
  '27,33': { drop: 14731, hold: 14732 }, '30,33': { drop: 14733, hold: 14734 }, '33,33': { drop: 14735, hold: 14736 },
  '27,30': { drop: 14739, hold: 14740 }, '33,30': { drop: 14737, hold: 14738 },
  '27,27': { drop: 14741, hold: 14742 }, '30,27': { drop: 14743, hold: 14744 }, '33,27': { drop: 14731, hold: 14732 },
};
/** The V's three swords: rise, hold, fall seqs and the spot on each as lightning strikes it (F, 4 of 4). */
export const VEE_SEQ = {
  tip: { rise: 14710, hold: 14713, fall: 14712, struck: 4182 },
  left: { rise: 14718, hold: 14721, fall: 14720, struck: 4190 },
  right: { rise: 14722, hold: 14725, fall: 14724, struck: 4194 },
} as const;
export type VeePart = keyof typeof VEE_SEQ;
export const VEE_PARTS: readonly VeePart[] = ['tip', 'left', 'right'];

/** Sounds from the index (F): area sounds [id, range, delay cycles]. */
export const SOUND = {
  special: [[12454, 31, 0], [12441, 31, 90], [12441, 31, 150]],
  stunned: [[7115, 10, 0], [12455, 20, 0]],
  struck: [[12398, 10, 0]],
  swordFly: [12458, 12459, 12460, 12461],
  vee: [[12400, 15, 0], [12400, 15, 0], [12400, 15, 0]],
  lit: { left: 12413, tip: 12417, right: 12423 },
  bolts: 12407,
  burst: 12416,
  /** P t4539, t4961: at his middle before that tick's step, range 7, 30 cycles on. */
  magic: [12432, 7, 30],
  /** P t5709 (and every last phase in A): as the middle closes, at his middle, range 20. */
  close: [12407, 20, 0],
} as const;

/** Lines he says (W Transcript, F). */
export const LINES = {
  greeting: ['Your defence of this place ends with me.', 'To stand against good is to be evil, regardless of reason.', 'You choose to stand against me? Fall then.'],
  special: ['Divine consequence!', 'Divine judgement!', 'Your evil plots end at me!'],
  stunned: 'Agh!',
  strengthen: 'Saradomin, give me strength.',
  death: '...Formidable.',
} as const;

// ---- the room (C collision, F tiles) ----

/** The 9x9 floor, room tiles 27..35 (C: open; everything round it blocked). */
export const PLATFORM = { low: 27, high: 35 } as const;
/** South-west tiles of the swords' starting places sit at 24 / 36, off the floor (F, 64 swords). */
export const ROOM_EDGE = { low: 24, high: 36 } as const;
/** The 3x3 the players are held in at the end (F). */
export const MIDDLE = { low: 30, high: 32 } as const;
/** F: he stands in the middle at the start in the sim; in game he has walked round the room by then (32,32 / 33,33 / 27,33 / 27,27). */
export const BOSS_START = room(30, 30);
/** F, 21 players in 4 raids: each comes in from the east and stops on 34,31. */
export const PLAYER_START = room(34, 31);

/**
 * His south-west tile in the last phase by the side of the middle he goes to, and his facing (JAU11) there (F, 13 of 13
 * kills; A: the nearest of the four to his south-west tile in 15 of 15, the four-way ties west 4 of 4, east over north once).
 */
export const SIDES = {
  west: { pos: [27, 30], facing: 1536 },
  south: { pos: [30, 27], facing: 1024 },
  east: { pos: [33, 30], facing: 512 },
  /** P t5703 (and 2 more in A): the north cell, its V's tip toward the middle. */
  north: { pos: [30, 33], facing: 0 },
} as const;
export type Side = keyof typeof SIDES;

/**
 * The swords of his special by south-west room tile (W: "one of eleven possible configurations"). A: 126 specials show
 * eight sets of four (each pair of a four shares a lane and flies at each other; seen 20, 13, 11, 10, 10, 8, 6 and 2
 * times) and the two rows of three: ten. The wiki's eleventh is in no recording (UNVERIFIED).
 */
export const SWORD_FOURS: readonly (readonly (readonly [number, number])[])[] = [
  [[27, 36], [27, 24], [24, 30], [36, 30]], [[33, 36], [33, 24], [24, 33], [36, 33]], [[33, 36], [33, 24], [24, 30], [36, 30]],
  [[24, 32], [36, 32], [24, 28], [36, 28]], [[32, 36], [32, 24], [28, 36], [28, 24]], [[30, 36], [30, 24], [24, 27], [36, 27]],
  [[33, 36], [33, 24], [24, 27], [36, 27]], [[30, 36], [30, 24], [24, 33], [36, 33]],
];
/** Rows of three fly one tick apart in this order (F, 19 rows; A 46 of 46): west edge north to south, north edge west to east. */
export const SWORD_ROWS: readonly (readonly (readonly [number, number])[])[] = [
  [[24, 33], [24, 30], [24, 27]], [[27, 36], [30, 36], [33, 36]],
];
/**
 * A: every special is a four until his hp has once been at or under 80% (floored percent: a row came at 80.1%, a four at
 * 81.8%); from then on rows and fours take turns, a row first (126 of 126 specials). Which four or row: random.
 */
export const ROWS_FROM_PERCENT = 80;

// ---- stats ----

/** W infobox: 3,000 hitpoints solo (team of 1 or 2), levels 250 / 150 / 200 / 80 / 200, attack +280, magic +250; C agrees. */
export const BASE_LEVELS = { attack: 250, strength: 150, defence: 200, magic: 200 } as const;
export const BOSS_COMBAT: NpcCombat = {
  hitpoints: 3000,
  attack: 250,
  strength: 150,
  defence: 200,
  ranged: 80,
  magic: 200,
  defenceBonus: { stab: 150, slash: 90, crush: 35, magic: 200, ranged: 370 },
  rangedDefence: { light: 445, standard: 370, heavy: 320 },
  attackBonus: 280,
  attackBonuses: { melee: 280, ranged: 0, magic: 250 },
  attackSpeed: 5,
  /** W: a 60% cap on Defence reduction (hotfix 21 Oct 2026): 200 x 0.6. */
  defenceFloor: 120,
};
/** W Animated Sword: 120 hitpoints (raised by half 11 Nov 2026), Defence 115, Magic 90, +100 defence. Ranged defence UNVERIFIED (W has "?"). */
export const SWORD_HP = 120;
/** Fully charged: the sim keeps a sword at 1 hp (it is never killed), so all it can take. */
export const SWORD_FULL = SWORD_HP - 1;
export const SWORD_COMBAT: NpcCombat = {
  hitpoints: SWORD_HP, attack: 1, strength: 1, defence: 115, ranged: 1, magic: 90,
  defenceBonus: { stab: 100, slash: 100, crush: 100, magic: 100, ranged: 100 }, attackBonus: 0, attackSpeed: 4,
};
export const FIXTURE_COMBAT: NpcCombat = { ...SWORD_COMBAT, hitpoints: 1, defence: 1, magic: 1 };

/**
 * A (15 last phases, boss hp from the HUD): it begins the tick after his hp is at or under 33% (floored percent, i.e.
 * under 34%), not at 35% (W "At 35% health"): P t5703 1016 of 3000 (33.9%) began it where 34.7% 14 ticks before had not;
 * the enrage 4 ticks after that tick in 13 of 15; the other 2 came inside a special's 5 still ticks and waited for their end.
 */
export const LAST_PHASE_PERCENT = 34;
/** Under LAST_PHASE_PERCENT, in whole numbers (34% of 3000 is not under it). */
export const underLastPhase = (hp: number, maxHp: number): boolean => hp * 100 < maxHp * LAST_PHASE_PERCENT;
/** The highest hp under it (the practice start). */
export const lastPhaseHp = (maxHp: number): number => Math.ceil((maxHp * LAST_PHASE_PERCENT) / 100) - 1;

// ---- timings (ticks) ----

/** F (4 of 4): his first cleave 6 ticks after the fight starts, his line 2 ticks after the start. */
export const FIRST_CLEAVE = 6;
export const GREETING = 2;
/** W: 5 ticks. R: cleaves 360 / 365, 396 / 401, 433 / 438, 469 / 474 (5 apart). */
export const ATTACK_SPEED = 5;
/** W: the swords come "after having performed two melee attacks"; R: two cleaves then the special 5 on (365 -> 370). */
export const CLEAVES_BEFORE_SPECIAL = 2;
/** R: his next cleave 7 ticks after the special in 3 of 4 (406 -> 413, 443 -> 450, 479 -> 486), 8 in 1 (370 -> 378); F 18 of 18: 7. */
export const AFTER_SPECIAL = 7;
/** F: the special's animation holds him still 5 ticks. */
export const SPECIAL_TICKS = 5;
/** W: 14 ticks (8.4 s) after the special; R: the stun 384 after 370 (14), 421 after 406 (15), 457 after 443 (14), 494 after 479 (15). */
export const SWORD_FLIGHT = 14;
/** F: the swords are gone 2 ticks after they fly. */
export const SWORD_GONE = 2;
/** R: recover (14693) 8 ticks after "Agh!" (384 -> 392, 421 -> 429, 457 -> 465); F 16 of 16; P 25 of 25. */
export const STUN_TICKS = 8;
/** R: his next cleave 12 ticks after the stun (384 -> 396, 421 -> 433, 457 -> 469). */
export const AFTER_STUN = 12;
/**
 * W "stun him for longer": a four whose sword through him was fully charged before the tick it flew stuns him 12 ticks
 * and he cleaves 16 after (A: 9 of 9, e.g. ...-Xarth-Ocellus-01 t464 -> 476 -> 480; a sword filled on its flight tick
 * stunned 8, ...-03 t914, ...-07 t638; a full row-of-three sword stunned 8, 9 of 9). The sim keeps a sword at 1 hp,
 * so full = SWORD_HP - 1 taken.
 */
export const STUN_TICKS_CHARGED = 12;
export const AFTER_STUN_CHARGED = 16;
/** F (3 of 3, a set of four that missed): line 2 ticks after the last flew, held 3, heal 4 ticks on, next cleave 7 after. */
export const STRENGTHEN = { say: 2, hold: 3, heal: 4, next: 7 } as const;

/** W: his max hit 77 (the cleave, his strongest seen). UNVERIFIED for the tank: no recording has him unprayed (others took 36 and 22 in A). */
export const CLEAVE_MAX = 77;
/** P: 202 cleaves on the solo player through Protect from Melee, 0 to 6; A: the tank of a four, 19 cleaves 0 to 7 (F: 0 to 9). */
export const CLEAVE_PRAYED_MAX = 7;
/**
 * W "a powerful magic attack that targets all players", max 77. P t4539 / t4961: cast the tick after his beat when his
 * step on the beat left him out of reach (he steps that tick too), landing 2 ticks on, 4168 on the target 30 cycles on;
 * 21 and 22 through Protect from Melee (A: 14 and a 0). Max and the prayer's effect UNVERIFIED.
 */
export const MAGIC_MAX = 77;
export const MAGIC_IMPACT = 2;
export const MAGIC_HIT_CYCLES = 30;
/**
 * A (126 of 126 stars): round his middle, by Chebyshev distance d: the ring at 2, the middle three of each side at 3,
 * one tile straight out at 4 and at 5; cut off at the floor's edge.
 */
export function onStar(dx: number, dy: number): boolean {
  const d = Math.max(Math.abs(dx), Math.abs(dy));
  return d === 2 || (d === 3 && Math.min(Math.abs(dx), Math.abs(dy)) <= 1) || ((d === 4 || d === 5) && (dx === 0 || dy === 0));
}
export const STAR_REACH = 5;
/** F (7 hits), P 64 of 64: twice, 3 and 5 ticks after the special (W: "two ticks apart"). */
export const STAR_HITS = [3, 5] as const;
/**
 * P: 64 hits through Protect from Melee 20 to 34 (20 at t4956), A: 30 and 31 without: the prayer does not cut it.
 * W: 25-35; no recording shows a 35.
 */
export const STAR_DAMAGE = { min: 20, max: 34 } as const;
/** F (18 stars): the star's three graphics 36, 66 and 96 cycles on, 2 cycles later per tile out from 3. */
export const STAR_CYCLES = [36, 66, 96] as const;
export const starRingCycles = (distance: number): number => (distance - 3) * 2;
/** F (962 tiles in 74 cleaves): the cleave graphic 5 to 7 cycles on. */
export const CLEAVE_CYCLES = { min: 5, max: 7 } as const;

/**
 * W: up to 55 and a bleed of 2. P (22 hits, uncharged): a row-of-three sword 27 to 32 (14), a four's lane (two swords
 * flying at each other) 46 to 54 (8; t4286 50, t5031 49). F: 28 to 55.
 */
export const SWORD_DAMAGE = { row: { min: 27, max: 32 }, four: { min: 46, max: 54 } } as const;
/** W: a charged sword adds what was dealt to it, up to 70 (cap since 11 Nov 2026). No recording has a charged sword on the recorder. */
export const CHARGED_SWORD_CAP = 70;
/** F (16 bleeds): 2 at 6, 11, 16 ticks in all, at 3 in 10 of 16 and at each other tick 2-15 about an eighth of the time. */
export const BLEED_DAMAGE = 2;
export const BLEED_TICKS = [6, 11, 16] as const;
export const BLEED_MAYBE: readonly (readonly [ticks: number, chance: number])[] = [[3, 5 / 8], ...[2, 4, 5, 7, 8, 9, 10, 12, 13, 14, 15].map((t): [number, number] => [t, 1 / 8])];
/**
 * One splat on him a tick after the swords flew, each sword through him 12 to 15 plus its charge (A: one uncharged sword
 * 12-15, two 24-30, four 53-58, a full sword 92-95 = 12-15 + its 80; F: 12 to 16, no 16 in A).
 */
export const SWORD_STRIKE = { min: 12, max: 15 } as const;
/** W (11 Nov 2026): wind spells deal 125% more on a sword; F: they always max. */
export const WIND_ON_SWORD = 2.25;
/** The wind spells (spell obj ids, src/shared/spells.ts): strike, bolt, blast, wave, surge. */
export const WIND_SPELLS: ReadonlySet<number> = new Set([3273, 3281, 3294, 3313, 21876]);
/** W: "heals a significant amount"; F (3 of 3): 561 of a raid of four's 5,610, a tenth. */
export const HEAL_SHARE = 0.1;
/** W: "roughly 10-40 levels" up to 200% of his start (150% for Defence). */
export const STRENGTHEN_LEVELS = { min: 10, max: 40 } as const;
export const LEVEL_CAP = { attack: 2, strength: 2, defence: 1.5, magic: 2 } as const;
/** W: "an extremely high magic resistance that reduces roughly 85% of incoming damage" - he takes 15%. Not in R / F (nobody cast at him). */
export const MAGIC_TAKEN = 0.15;

/** F (4 of 4): the last phase: he walks to his side at once, enrages 3 ticks on, the blockers close at 5, the swords drop at 6, the V rises at 8, the first lightning at 12. */
export const ENRAGE_AT = 3;
export const BLOCK_AT = 5;
export const FALLEN_AT = 6;
export const VEE_AT = 8;
export const FIRST_BURST = 12;
/** F (32 bursts): a burst every 11 ticks; its first bolt 4 ticks after the swords are lit, the others a tick apart. */
export const BURST_EVERY = 11;
export const STRIKE_AT = 4;
/**
 * F (125 bolts): damage by bolt, first to last, unprayed and through Protect from Magic (9-14, 6-14, 2-12; W: the prayer
 * "slightly reduces the damage"). P (43 bolts, Protect from Melee): 16-22, 11-24, 5-15, so the second's max is 24.
 */
export const BOLTS: readonly { readonly min: number; readonly max: number; readonly prayed: { readonly minHit: number; readonly maxHit: number } }[] = [
  { min: 16, max: 23, prayed: { minHit: 9, maxHit: 14 } },
  { min: 10, max: 24, prayed: { minHit: 6, maxHit: 14 } },
  { min: 5, max: 19, prayed: { minHit: 2, maxHit: 12 } },
];
/** F (32 bursts): each burst's bolt order, the tip never last (W). The sword in each is the one NOT struck. */
export const BURST_ORDERS: readonly (readonly VeePart[])[] = [['tip', 'left', 'right'], ['tip', 'right', 'left'], ['left', 'tip', 'right'], ['right', 'tip', 'left']];
/** F (32 bursts): graphics on the struck sword 30 cycles a bolt; the floor's 124 cycles on, 2 more per row. */
export const BOLT_CYCLES = 30;
export const FLOOR_STRIKE_CYCLES = 124;
/** F (4 of 4): the room is done 10 ticks after his death, the fixtures gone 1 tick after it. */
export const DEATH_TICKS = 10;
export const FIXTURES_GONE = 1;

/** W: 5% special attack energy back per sword dodge (11 Nov 2026) and per bolt dodge. The sim cannot grant it (no context call): UNVERIFIED gap. */
export const DODGE_ENERGY = 5;
/** F (75 dodges): up to 3 tiles toward the clicked tile, onto a tile the attack does not strike, not with an attack target. */
export const DODGE_REACH = 3;

export function bossSpawn(): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'Ezekiel', combatLevel: 984, tile: BOSS_START, size: SIZE.boss, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: 0, combat: BOSS_COMBAT, boss: true, freezable: false,
  };
}

export function swordSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.sword, name: 'Animated Sword', combatLevel: 0, tile, size: SIZE.sword, standSeq: SEQ.sword, walkSeq: SEQ.sword,
    orientation: 0, combat: SWORD_COMBAT, blocksNpcs: false, freezable: false,
  };
}

/** A scenery npc: no Attack op, no entity clip (the fallen swords, the V, the sword he leaves). */
export function fixtureSpawn(npcId: number, tile: Tile, size: number, standSeq: number, orientation = 0): NpcSpawn {
  return { npcId, name: '', combatLevel: 0, tile, size, standSeq, walkSeq: standSeq, orientation, combat: FIXTURE_COMBAT, attackable: false, blocksNpcs: false, freezable: false };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 14689 NPC_EZEKIEL_DEATH01). */
export const STAGE_SEQ = { despawn: 14689 } as const;
