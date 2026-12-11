// The Maggot King (Vampyrium): every id, tile, stat and timing the fight uses, each with its source (docs/bosses/maggot-king.md).
// Sources: C = game cache 2746 (npc / seq / spotanim / loc defs, dumped), W = OSRS wiki (Maggot King oldid 15424238,
// Strategies 15428982, Ur-maggot larvae 15376036), R = replays/bosses/OSRS-Maggot.bin (7 kills, "R t<tick>"),
// O = a separate 15-kill observation set. A value that only O gives is marked UNVERIFIED.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square the lair's instance copies (R: his spawn tile (2909,8039) is local 29,39 of it). */
export const REGION = 11645;
export const X0 = (REGION >> 8) * 64;
export const Y0 = (REGION & 255) * 64;

/** Tile from coordinates local to the map square. */
export const tile = (x: number, y: number): Tile => ({ x: X0 + x, y: Y0 + y, plane: 0 });
/** Local coordinates of a world tile. */
export const local = (t: { readonly x: number; readonly y: number }): [number, number] => [t.x - X0, t.y - Y0];

export const NPC = { king: 15742, larva: 15743 } as const;
export const KING_SIZE = 5; // C

/** Seqs (C; the king's are skeletal). Larva flight is 80 frames = 240 cycles = 8 ticks (C). */
export const SEQ = {
  idle: 13926, walk: 13927, ranged: 13933, magic: 13934, screech: 13922, slam: 13925, death: 13936,
  larvaFlight: 13914, larvaIdle: 1270, larvaWalk: 1269, larvaDeath: 1272,
} as const;

/** Spotanims (C; R for use). */
export const SPOT = {
  rangedSpit: 1792, // R t28: the ranged spit projectile and its drops
  magicSpit: 3445, // R t71
  spitImpact: 2293, // on the player as a spit is cast, delay 60 cycles (R t28; 139 of 171 spits, none other in the rest)
  splat: 3999, // on the three tiles a spit splashes (R t30, height 12)
  screech: 3793, // on him, R t58 delay 10
  roar: 3794, // on him 3 ticks in, R t61 delay 15
  death: 3795, // C
  carrion: 3796, // R t61: the pile in flight, 120 cycles
  fragment: 3797, // R t65: a fragment of a pile, 60 cycles
  eat: 3799, // a larva eating carrion (R: map anim at a larva's tile)
  shadow: 1447, // on a tile a pile will land on (R t61, height 12)
  debris: 3998, // on a tile a fragment will land on (R t65, height 12)
  slamImpact: 2953, // on the slam's tiles as it lands (R t149)
} as const;

/** Floor locs (C: interact type 0, so no collision). */
export const LOC = { poisonBile: 33423, stickyBile: 33424, carrion: 33425 } as const;
/** Loc shape of all three: one loc per (tile, shape) replaces what lay there (centrepiece). */
export const LOC_SHAPE = 10;

/** Sounds (R: sound_area / synth ids at the matching ticks). */
export const SOUND = {
  spitRange: 11837, // area, range 1, delay 60 cycles, on the player's tile (R t28)
  spitMagic: 11822, // same, magic
  pileBreaks: 11840, // area, range 2, from a pile as it breaks
  lands: 11027, // area, range 2, one per carrion or bile tile as it lands, 3 to 5 cycles in (R: 3 per spit, 171 of 171)
  hurt: 11820, // the king is hit
  larvaHit: 603,
  larvaDies: 602,
} as const;

/** The player's floor, local (R: all 53 screeches' piles and fragments fall in x 24..38, y 33..36). South of the bones at y 37, which let projectiles through. */
export const FLOOR = { minX: 24, maxX: 38, minY: 33, maxY: 36 } as const;
export const onFloor = (x: number, y: number): boolean => x >= FLOOR.minX && x <= FLOOR.maxX && y >= FLOOR.minY && y <= FLOOR.maxY;

/** His south-west tile far (y 39, x 25..33) and near on the bones (y 37, x 23..36), local (R: 51 and 192 steps; y 38 is the walk between). */
export const FAR_Y = 39;
export const NEAR_Y = 37;
export const FAR_X = { min: 25, max: 33 } as const;
export const NEAR_X = { min: 23, max: 36 } as const;
export const KING_START = tile(29, FAR_Y); // R: (2909, 8039)
export const PLAYER_START = tile(31, 33); // R: (2911, 8033), beside the lair's entrance
/** Far, he steps while the player is more than this many columns from his middle (R: 24 steps at 5-7, none in 867 ticks at 0-4). */
export const FAR_REACH = 4;
/** Near, he holds still this many ticks after a slam starts (R: no step in 437 such ticks). */
export const SLAM_HOLD = 3;
/** Near, he slams once the player is within this many columns of his middle, else steps first (R: every slam of 110). */
export const SLAM_REACH = 1;

// ---- timing ----

/** First spit this many ticks after he appears (R: 7 of 7 kills, spawn t22 -> t28; O says 4: contradicted). */
export const FIRST_ATTACK = 6;
/** Ticks between attacks: before the first screech (R: 6 in 29 of 76 gaps, rest 5 after later screeches), after it, and slams. */
export const FIRST_SPEED = 6;
export const DISTANT_SPEED = 5; // R: mage 61 of 61, ranged 5 in 47 of 76
export const SLAM_SPEED = 4; // R: the gap is 4 unless he had to step first, then the tick after his last step (110 of 110 slams)
/** Attacks per rotation before a screech: 4, 5, 6 or 7 with these weights (R: 15, 24, 10 and 4 of 53 rotations; W 4-8). */
export const ROTATION = { min: 4, max: 7 } as const;
export const ROTATION_WEIGHTS = [15, 24, 10, 4] as const;
/** Screech to the next rotation's first attack: 13 at or above 1050 hp, else 11 (R: far rotations 13 at 1071+, 11 at 1044-, 26 of 26); a slam may come later while he steps into place. */
export const AFTER_SCREECH = { high: 13, low: 11 } as const;
export const SLOW_SCREECH_HP = 1050; // R: between 1044 and 1071
export const SPIT_TICKS = 2; // R: block / hit splat 2 ticks after the spit (t28 -> t30)
export const BILE_TICKS = 3; // R: bile lies 3 ticks after the spit lands (t34 spit, t39 poison splat)
export const THROW_TICK = 3; // R: piles, larvae and roar 3 ticks into the screech
export const PILE_TICKS = 4; // R: projectile 3796 flies 120 cycles
export const FRAGMENT_TICKS = 2; // R: projectile 3797 flies 60 cycles; a fragment hits 9 ticks into the screech (32 of 32)
export const SLAM_TICKS = 2; // R t147 slam -> t149 hit (48)
export const ROAR_WINDOW = [3, 8] as const; // his Defence is halved 3..8 ticks into a screech (UNVERIFIED: inferred from O; W only says during the screech)
export const DEFENCE_RESTORED = 9; // W: drained Defence restored after a screech
export const SCREECH_HURTS = [3, 4] as const; // UNVERIFIED (O): a protection prayer up on these ticks is hurt (W: "up to three times"; R: prayer never up)
export const DEATH_TICKS = 7; // R: death seq to corpse 7 ticks in 6 of 6 kills (t245 -> t252)

// ---- hitpoint lines (screech decides; R checked the first three, W the "~" values) ----
export const LARVA_HP = 1275; // R: none at 1288, one at 1232; W ~1250; O none at 1290 / one at 1274
export const MELEE_HP = 980; // W ~980; R: far at 995, near at 943
export const FINAL_HP = 305; // W ~305; O near for good at 303, far again at 350
export const FILL_HP = 299; // R: a fill at 13 and 82; W ~299

// ---- damage ----
export const SPIT_MAX = 46; // W, fully stopped by the matching prayer
export const SLAM_MAX = 55; // W
export const SLAM_PRAYED_MAX = 35; // W: 35 through Protect from Melee
export const PILE_MAX = 25; // W (no pile hit in R)
export const FRAGMENT_DAMAGE = [3, 6] as const; // R: 32 of 32 hits 3..6 (W: up to 10)
export const SCREECH_DAMAGE = [2, 25] as const; // W 15..25; O saw 2 and 18: UNVERIFIED lower bound
export const POISON_CONTACT = [1, 4] as const; // R: 2..4 (13 hits); O 1..4
export const STICKY_DAMAGE = [1, 4] as const; // R: 1..4 (7 hits); O 2..4
/** A ranged spit poisons as it is cast, prayed or not, starting at 8 a hit (W): severity 36 on the poison scale (damage floor((s + 4) / 5)); R t109, t1576: the poison varp goes 0 -> 36 on the cast tick of a prayed spit. A slam that hits poisons too (R t1142, t2466: the immunity erodes). */
export const SPIT_POISON = 36;
export const POISON_INTERVAL = 30;
/** A punish: a melee hit on the tick a slam lands costs no weapon time and does half as much again (W, R t149 scythe at +2: 24 of 98). */
export const PUNISH_BONUS = 1.5;
/** A crush punish rolls against a defence roll 85% lower (W); applied to the crush bonus part only (UNVERIFIED). */
export const CRUSH_PUNISH_KEEP = 0.15;
export const BURN_MAGIC_DEFENCE = 20; // W: per stack
export const BURN_PULSES = 5; // W: fire spells add 5 burn damage (one per pulse per stack)
export const BURN_PERIOD = 4; // W
export const BURN_STACKS = 5; // W
/** Fire spell objs that burn him (standard book, W "Fire spells apply a burn only when used against the Maggot King"). */
export const FIRE_SPELLS: ReadonlySet<number> = new Set([3279, 3291, 3307, 3321, 21879]);

// ---- piles and fragments ----
/** Five piles to each half of the floor: east x 30..38, west 24..33 (R: 10 piles per screech, 53 of 53, every one fits these halves; a 31 / 32 split fails 3). */
export const HALVES = [[30, 38], [24, 33]] as const;
export const PILES_PER_HALF = 5;
export const FRAGMENTS_PER_PILE = 4; // R: 30..40 fragments per screech, never more than 4 a pile
export const SLAM_BILES = 3; // W
/** Where a pile is thrown from: local y 39..45, x its target's -1..+1 (R: 530 piles, every y 71..82 times). */
export const PILE_FROM_Y = [39, 45] as const;

// ---- larvae ----
export const LARVA_SPAWN_Y = 43; // R: all first spawns at y 43
export const LARVA_FLIGHT_TICKS = 8; // C 240 cycles; R t99 -> y 35 at t107
export const LARVA_WEST_X = 27; // R: first larva at x 27, then 37, alternating
export const LARVA_EAST_X = 37;
export const LARVA_LEECH_START = 3; // W "starting at 3 damage and increasing by 1 every tick"; R t767-769: 3, 4, 5, healing him as much
export const LARVA_DEATH_TICKS = 2; // R: death seq 1272 to removal 2 ticks, 61 of 61
/** Ids of standard bows (arrows) that kill a larva in the air; names with "bow" but not "crossbow" count too (W). */
export const STANDARD_BOWS: ReadonlySet<number> = new Set([20997, 25865, 27610, 22550, 27655, 4212]);

// ---- combat numbers (C levels, W bonuses) ----

export type Version = 'Far' | 'Nearby' | 'Roaring';

/** W infobox: three versions differing in Defence level (Roaring 100) and Magic defence (Nearby +400, others +150). */
export function kingCombat(v: Version, extra: { readonly burnStacks?: number; readonly crushPunish?: boolean } = {}): NpcCombat {
  const baseMagic = v === 'Nearby' ? 400 : 150;
  const magic = Math.max(0, baseMagic - BURN_MAGIC_DEFENCE * (extra.burnStacks ?? 0)); // UNVERIFIED: never below 0
  const crush = extra.crushPunish ? Math.floor((45 + 64) * CRUSH_PUNISH_KEEP) - 64 : 45;
  return {
    hitpoints: 1500, attack: 200, strength: 250, defence: v === 'Roaring' ? 100 : 200, ranged: 300, magic: 200,
    defenceBonus: { stab: 172, slash: 100, crush, magic, ranged: 158 },
    rangedDefence: { light: 232, standard: 158, heavy: 43 },
    attackBonus: 400, attackBonuses: { melee: 400, ranged: 200, magic: 200 },
    attackSpeed: DISTANT_SPEED,
  };
}

/** W Ur-maggot larvae: 30 hitpoints, all bonuses 0; it chips as typeless (attack speed 4, max hit 3 on the wiki). */
export const LARVA_COMBAT: NpcCombat = {
  hitpoints: 30, attack: 80, strength: 20, defence: 35, ranged: 1, magic: 100,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  attackSpeed: 4,
};

export function kingSpawn(): NpcSpawn {
  return {
    npcId: NPC.king, name: 'Maggot King', combatLevel: 741, tile: KING_START, size: KING_SIZE, standSeq: SEQ.idle, walkSeq: SEQ.walk,
    orientation: 0, combat: kingCombat('Far'), boss: true, freezable: false,
  };
}

export function larvaSpawn(t: Tile): NpcSpawn {
  return {
    npcId: NPC.larva, name: 'Ur-maggot larvae', combatLevel: 65, tile: t, size: 1, standSeq: SEQ.larvaIdle, walkSeq: SEQ.larvaWalk,
    orientation: 0, combat: LARVA_COMBAT, blocksNpcs: false,
  };
}

export const MESSAGES = {
  screech: "The Maggot King's screech disrupts your concentration!", // UNVERIFIED (O)
  poisonErodes: 'The poison erodes your immunity!', // R (13 times)
  sticky: 'The sticky acid hampers your ability to attack!', // R (6 times)
} as const;

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 13936 NPC_MAGGOT_KING_DEATH_01). */
export const STAGE_SEQ = { despawn: 13936 } as const;
