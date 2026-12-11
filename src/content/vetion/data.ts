// Vet'ion, Vet'ion's Rest, and Calvar'ion, the Skeletal Tomb (docs/bosses/vetion.md). Every id, tile, stat and timing
// with its source: C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim defs, regions 13215 and 7604),
// W = the OSRS wiki ("Vet'ion" oldid 15360817, "Vet'ion/Strategies" 15313276, "Calvar'ion" 15397210,
// "Calvar'ion/Strategies", "Skeleton Hellhound (Vet'ion)" 15358786, "Greater Skeleton Hellhound (Vet'ion)" 15358787,
// "Skeleton Hellhound (Calvar'ion)" 15358761, "Greater Skeleton Hellhound (Calvar'ion)" 15370225),
// R = replays/community/bosses/OSRS-Vetion-3411-rev235-GridMaster (25 Vet'ion kills), R8 / R9 = the same folder's
// OSRS-Vetion-3408 / -3409 (one Calvar'ion kill each), S3..S7 = replays/community/skills/slayer/OSRS-Slayer-3403..3407-rev235-GridMaster
// (Vet'ion kills on a slayer task). All are on a Grid Master world. UNVERIFIED = no source settles it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export const BOSS_OPTION = 'boss';
export type Variant = "Vet'ion" | "Calvar'ion";
export const VARIANTS: readonly Variant[] = ["Vet'ion", "Calvar'ion"];
export const variantOf = (o: Readonly<Record<string, unknown>>): Variant => (o[BOSS_OPTION] === "Calvar'ion" ? "Calvar'ion" : "Vet'ion");

/** Both rooms stand on plane 1 (C collision, R / R8 coords). */
export const PLANE = 1;

/** Npc ids (C names vetion, vetion_2, vetion_trans, vetion_trans_2, vetion_hellhound_jnr / snr and their _single copies). */
export const NPC = {
  vetion: 6611, vetionEnraged: 6612, vetionTrans: 12002, vetionTransHelper: 12106, vetionHound: 6613, vetionGreaterHound: 6614,
  calvarion: 11993, calvarionEnraged: 11994, calvarionTrans: 11995, calvarionTransHelper: 11996, calvarionHound: 12107, calvarionGreaterHound: 12108,
} as const;
export const SIZE = { boss: 3, hound: 2 } as const;

/** Seqs (C ids, skeletal skeleton 2104 for every boss seq; R plays each). */
export const SEQ = {
  stand: 9965, walk: 9967, enragedStand: 9966, enragedWalk: 9968,
  magic: 9969, melee: 9971, enragedMelee: 9972, bash: 9973, enragedBash: 9974, summon: 9975, enragedSummon: 9976,
  spawn: 9977, enrage: 9978, enrageHelper: 9979, death: 9981,
  /** Hounds (C stand 6580, walk 6577; R 11756 attack, 11755 when hit, 11754 death). */
  houndStand: 6580, houndWalk: 6577, houndAttack: 11756, houndBlock: 11755, houndDeath: 11754,
} as const;

export const SPOT = {
  /** On him with the sword swing (R: 2348 with 9971 / 9972, delay 30). */
  sword: 2348,
  /** On him with the staff cast: normal 2344, enraged 2345 (R, delay 30); 2345 also with the enrage seq (R, delay 0). */
  staff: 2344, enragedStaff: 2345,
  /** A bolt on its tile: normal 2346, enraged and the enrage ring 2347 (R map_anim, delay 0). */
  bolt: 2346, enragedBolt: 2347,
  /** Shield bash: shadows on the area at the cast, dust on it as it lands (R map_anim). */
  bashShadow: 1446, bashDust: 2184,
} as const;

/** R sound_area: [id, range, delay in cycles]. Lightning from his south-west tile, bash and call from his centre. */
export const AREA_SOUND = { lightning: [6182, 15, 90], bash: [6953, 10, 0], summon: [6910, 15, 0] } as const satisfies Record<string, readonly [number, number, number]>;

// ---- the rooms ----

/**
 * Room geometry, local to `base` (C collision of plane 1): rows 1-15 open for x 0-18, rows 0 and 16 for x 1-17, the
 * way out x 8-10 at rows -3 to -1. Both rooms have the same shape.
 */
export const ROOM = { x0: 0, x1: 18, y0: 0, y1: 16, exit: { x0: 8, x1: 10, y0: -3, y1: -1 } } as const;
export const onFloorLocal = (x: number, y: number): boolean =>
  (y >= 1 && y <= 15 && x >= 0 && x <= 18) || ((y === 0 || y === 16) && x >= 1 && x <= 17) || (x >= 8 && x <= 10 && y >= -3 && y <= -1);
/**
 * Where his four free bolts can fall (R: 664 such bolts, R8: 656): any tile of x 1-17, rows 1-14, or of the 3x3 at
 * the way out (x 8-10, rows -2 to 0), about evenly, wherever he stands.
 */
export const BOLT_AREA = { x0: 1, x1: 17, y0: 1, y1: 14, exit: { x0: 8, x1: 10, y0: -2, y1: 0 } } as const;

export interface Room {
  readonly region: number;
  /** South-west corner of the room's bounding box (local 0,0). */
  readonly base: { readonly x: number; readonly y: number };
  /** His spawn, south-west tile (R t78 / R8 t8: local 8,7). */
  readonly bossStart: Tile;
  /** Where the recorded player landed on entering (R t77 3295,10203; R8 t7 1886,11545). */
  readonly playerStart: Tile;
}

export const ROOMS: Readonly<Record<Variant, Room>> = {
  "Vet'ion": {
    region: 13215, base: { x: 3286, y: 10194 },
    bossStart: { x: 3294, y: 10201, plane: PLANE }, playerStart: { x: 3295, y: 10203, plane: PLANE },
  },
  "Calvar'ion": {
    region: 7604, base: { x: 1878, y: 11538 },
    bossStart: { x: 1886, y: 11545, plane: PLANE }, playerStart: { x: 1886, y: 11545, plane: PLANE },
  },
};

// ---- stats ----

export interface BossStats {
  readonly name: string;
  readonly combatLevel: number;
  readonly ids: { readonly normal: number; readonly enraged: number; readonly trans: number; readonly helper: number; readonly hound: number; readonly greaterHound: number };
  readonly combat: NpcCombat;
  /** Lightning on the struck tile, min-max per form [normal, enraged]. */
  readonly direct: readonly [readonly [number, number], readonly [number, number]];
  /** Lightning anywhere else in a bolt's 3x3, 0-max per form. */
  readonly adjacent: readonly [number, number];
  /** Shield bash min-max per form. */
  readonly bash: readonly [readonly [number, number], readonly [number, number]];
  /** Hounds: footprint gap (Chebyshev) of a new hound from the anchor; anchor 'player' or 'boss'. */
  readonly houndSpawn: { readonly anchor: 'player' | 'boss'; readonly gap: readonly [number, number] };
}

/** W infobox (C agrees: stats att 430, def 395, str 430, hp 255, mag 300): +0 aggressive stats, defences as listed. */
const VETION_COMBAT: NpcCombat = {
  hitpoints: 255, attack: 430, strength: 430, defence: 395, ranged: 1, magic: 300,
  defenceBonus: { stab: 201, slash: 200, crush: -10, magic: 250, ranged: 270 },
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  // W: 6 ticks, 5 enraged; R: 23 of 24 normal gaps 6, 58 of 60 enraged lightning gaps 5.
  attackSpeed: 6,
};
/** W infobox (C agrees: att 250, def 225, str 250, hp 150, mag 178). */
const CALVARION_COMBAT: NpcCombat = {
  hitpoints: 150, attack: 250, strength: 250, defence: 225, ranged: 1, magic: 178,
  defenceBonus: { stab: 130, slash: 128, crush: -10, magic: 198, ranged: 211 },
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  // W: 6 / 5 ticks; R8: 135 of 135 normal lightning gaps 6.
  attackSpeed: 6,
};

export const STATS: Readonly<Record<Variant, BossStats>> = {
  "Vet'ion": {
    name: "Vet'ion", combatLevel: 454,
    ids: { normal: NPC.vetion, enraged: NPC.vetionEnraged, trans: NPC.vetionTrans, helper: NPC.vetionTransHelper, hound: NPC.vetionHound, greaterHound: NPC.vetionGreaterHound },
    combat: VETION_COMBAT,
    // R: direct hits 19-34 in the normal form (5 hits), 23-31 enraged (4 hits); W infobox max hit 44 as the enraged top
    // (UNVERIFIED which form or attack it is; both floors are the lowest recorded, UNVERIFIED).
    direct: [[19, 34], [23, 44]],
    // R: 0-18 in both forms (about 150 hits off the struck tile).
    adjacent: [18, 18],
    // R: 22-30 normal (8 hits), 25-39 enraged (14 hits); every player in the area was hit. Bounds UNVERIFIED past those.
    bash: [[22, 30], [25, 39]],
    // R: 50 of 80 hounds 1-3 tiles from the player (2 on him, the rest up to 11 off); UNVERIFIED as a rule.
    houndSpawn: { anchor: 'player', gap: [1, 3] },
  },
  "Calvar'ion": {
    name: "Calvar'ion", combatLevel: 264,
    ids: { normal: NPC.calvarion, enraged: NPC.calvarionEnraged, trans: NPC.calvarionTrans, helper: NPC.calvarionTransHelper, hound: NPC.calvarionHound, greaterHound: NPC.calvarionGreaterHound },
    combat: CALVARION_COMBAT,
    // R8: direct 12-29 (50 hits). Enraged: one recorded pair off the struck tile (R9), so UNVERIFIED as the normal form's.
    direct: [[12, 29], [12, 29]],
    // R8 0-12, R9 0-14 (about 40 hits); enraged UNVERIFIED as the normal form's.
    adjacent: [14, 14],
    // R8 / R9: 12-17 (19 hits); enraged UNVERIFIED as the normal form's.
    bash: [[12, 17], [12, 17]],
    // R8 / R9: 4 hounds 4-11 tiles from his footprint; 3-6 UNVERIFIED.
    houndSpawn: { anchor: 'boss', gap: [3, 6] },
  },
};

/** Hound stats: C (att, def, str, hp) and W (defences, max hit, crush, 4 ticks). W lists the greater Vet'ion hound att 228 / str 295, C 240 / 310. */
export interface HoundStats { readonly name: string; readonly combatLevel: number; readonly combat: NpcCombat; readonly maxHit: number }
const hound = (name: string, combatLevel: number, att: number, str: number, def: number, d: readonly [number, number, number, number, number], maxHit: number): HoundStats => ({
  name, combatLevel, maxHit,
  combat: {
    hitpoints: 30, attack: att, strength: str, defence: def, ranged: 1, magic: 1,
    defenceBonus: { stab: d[0], slash: d[1], crush: d[2], magic: d[3], ranged: d[4] },
    attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 }, attackSpeed: 4,
  },
});
export const HOUNDS: Readonly<Record<number, HoundStats>> = {
  [NPC.vetionHound]: hound('Skeleton Hellhound', 194, 210, 250, 150, [101, 103, 10, 180, 266], 26),
  [NPC.vetionGreaterHound]: hound('Greater Skeleton Hellhound', 231, 240, 310, 180, [150, 163, 20, 210, 275], 32),
  [NPC.calvarionHound]: hound('Skeleton Hellhound', 115, 110, 150, 95, [76, 73, 10, 126, 155], 16),
  [NPC.calvarionGreaterHound]: hound('Greater Skeleton Hellhound', 139, 150, 170, 110, [95, 101, 15, 156, 184], 18),
};

// ---- timings (ticks) ----

/** R: first attack 5 ticks after he appears (25 of 25 spawns; R8, R9 too). */
export const FIRST_ATTACK = 5;
/** W: 6 ticks normal, 5 enraged (R, R8: see the combat stats). */
export const ATTACK_SPEED = { normal: 6, enraged: 5 } as const;
/** R: the attack after a hound call comes 6 ticks later in both forms (20 of 20 normal, 15 of 16 enraged; R9 1 of 1). */
export const AFTER_SUMMON = 6;
/** R / R8: every step comes 4 or 5 ticks after his last attack (R8 173 of 173 steps, R 125 of 191). */
export const STEP_AFTER = 4;
/** R: a bolt's damage lands 3 ticks after the cast (142 of 158 player splats; R8 181 of 185). */
export const LAND_DELAY = 3;
/** R: five bolts every cast (166 of 166; R8 164 of 164): one on or next to the player's tile, four free. */
export const BOLTS = { aimed: 1, free: 4 } as const;
/** R: the aimed bolt is 0 or 1 tiles (Chebyshev) from the tile the player ended the tick before on (166 of 166). */
export const AIM_SPREAD = 1;
/**
 * R + R8 + R9: share of sword swings (seq 9971 / 9972 with gfx 2348) over staff casts (9969) by the player's distance
 * from his footprint: 36 of 39 at 0, 184 of 254 at 1, 16 of 41 at 2, 4 of 24 further. The look only: both are lightning.
 */
export const SWORD_SHARE: readonly (readonly [number, number])[] = [[36, 39], [184, 254], [16, 41], [4, 24]];
/** R + R8 + R9: a bash in 70 of 364 attacks with the player within 1 tile of his footprint (never further, W). */
export const BASH_SHARE: readonly [number, number] = [70, 364];
/** R: the bash seq plays with delay 60 cycles (R 9973 / 9974 every one). */
export const BASH_SEQ_DELAY = 60;
/** R: the dust lands 3 ticks after the shadows (37 of 37; R8 28 of 28), delay 2 on the inner row, 4 on the outer. */
export const BASH = { lands: 3, innerDelay: 2, outerDelay: 4 } as const;
/**
 * The stagger, from the tick the bash lands (message on that tick: R 22, R8 16, R9 4). R t1385: a player attacking
 * every tick attacks again 10 ticks after it with no food between; with food eaten between it is 13 in 12 of 13
 * (R 10, S3 t186, S5 t74; R t180 is 10): food adds 3 to a running attack delay. W says
 * 4.8 seconds (8 ticks); the recordings win. Set to at least 10, not added to the weapon's delay: UNVERIFIED (every
 * recorded player had a 1-tick weapon, whose delay is spent by then).
 */
export const BASH_STAGGER = { ticks: 10, message: 'The shield bash staggers you, slowing your next attack!' } as const;
/** R: the lightning seq and its gfx play with delay 30 cycles. */
export const CAST_DELAY = 30;
/**
 * W: below half hp he calls two hounds at his next attack (R: 40 of 40 calls brought 2; R8, R9 too). W's "1 or 0" is
 * listed as a bug, and the 25 March 2026 update cut the count only for larger groups: a solo fight keeps 2.
 */
export const HOUNDS_PER_CALL = 2;
/** W: 90% damage resistance below half hp until he calls them. */
export const RESIST = 0.1;
/** R: hounds walk in and attack every 4 ticks (38 of 38 gaps); first attack 1-3 ticks after they appear in 43 of 54. */
export const HOUND = { firstAttack: 1, despawn: 5 } as const;
/**
 * R + R8 + R9: with the last hound dead he shouts on his next attack tick instead of attacking (42 of 42 shouts on
 * tick 5 or 6 after his last attack), and his immunity ends the tick after the shout (52 of 52 player hits before
 * it or on it were 0, 39 of 71 after it hit).
 */
export const IMMUNE_AFTER_SHOUT = 0;
/**
 * Hp 0 in the normal form (R 25 of 25, R8, R9): the transition form at once, the shout and the ring of bolts 1 tick
 * later (landing 3 after that), the enrage seq and helper npc at 3, the enraged form at full hp at 5; his first
 * enraged attack 3 ticks after that (27 of 27).
 */
export const TRANSITION = { say: 1, enrage: 3, transform: 5, firstAttack: 3 } as const;
/** R: the ring is 12 bolts at these offsets from his south-west tile (24 of 25 identical; R8, R9). */
export const RING_OFFSETS: readonly (readonly [number, number])[] = [
  [-2, 0], [-2, 2], [-1, -1], [-1, 3], [0, -2], [0, 4], [2, -2], [2, 4], [3, -1], [3, 3], [4, 0], [4, 2],
];
/** W: not killed within five minutes of enraging, he turns back with the same hp (no recording shows it). */
export const ENRAGE_REVERT = 500;
/** R: the death seq plays on the killing hit, he is removed 6 ticks later (25 of 25). */
export const DEATH_TICKS = 6;

/** R shouts, each with its attack (pools as recorded; the enraged form shouts them in capitals). */
export const SHOUTS = {
  lightning: [
    'You are powerless to me!', 'I will smite you!', 'You are weak! You are feeble!', 'Die, rodent!', 'Stand still, rat!', "You're mine now!",
    "I've got you now!", 'Hold still so I can smite you!', 'Time to die, mortal!', 'Raaargh!', 'For the lord!', "You can't escape!", 'Dodge this!',
    'I will cut you down!', 'I will end you!', 'You call that a weapon?!', 'Die!', 'Perish, fool!', 'Filthy whelps!',
  ],
  bash: ["Now I've got you!", 'Hands off, wretch!', 'Grrrah!', 'Take this!', "You're not blocking this one!", 'Defend yourself!', 'Back off, mutt!', 'Too close!'],
  summon: [
    'Time to feast, hounds!', 'Hounds! Dispose of these tresspassers!', 'Hounds! Get rid of these interlopers!', 'Go forth, my hounds, and destroy them!',
    "I've had enough of this! Hounds!", 'Gah! Hounds! Get them!',
  ],
  houndsDead: ["I'll kill you for killing my pets!", "My hounds! I'll make you pay for that!", 'Must I do everything around here?!', "Fine! I'll deal with you myself!"],
  /** Mixed case in both forms (R). */
  death: ["This isn't... the last... of me...", 'Urk! I... failed...', "I'll get you... next... time...", "My lord... I'm... sorry...", 'Urgh... not... again...', "I'll... be... back..."],
  /** The transition form, mixed case (R 25 of 25). */
  transform: 'Now... DO IT AGAIN!!!',
} as const;

export function bossSpawn(v: Variant, tile: Tile): NpcSpawn {
  const s = STATS[v];
  return {
    npcId: s.ids.normal, name: s.name, combatLevel: s.combatLevel, tile, size: SIZE.boss, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: 0, combat: s.combat, boss: true,
  };
}

export function houndSpawn(id: number, tile: Tile): NpcSpawn {
  const h = HOUNDS[id]!;
  return { npcId: id, name: h.name, combatLevel: h.combatLevel, tile, size: SIZE.hound, standSeq: SEQ.houndStand, walkSeq: SEQ.houndWalk, orientation: 0, combat: h.combat };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 9977 NPC_VETION_SPAWN_01, 9980 NPC_VETION_DEATH_01). */
export const STAGE_SEQ = { spawn: 9977, despawn: 9980 } as const;
