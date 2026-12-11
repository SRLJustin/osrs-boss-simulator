// The Whisperer (Desert Treasure II, Lassar Undercity) numbers. Every value cites docs/bosses/whisperer.md by
// section. [REC] = replays/bosses/dt2/OSRS-Whisperer-normal.bin (4 normal kills, rq file 270) or the awakened
// kills in rsprox-3299 / rsprox-3285 (Grid Master: boss timing only), [CACHE] = npc / seq / loc defs, [W] = the
// wiki (The Whisperer oldid via tools/wiki.py, The Whisperer/Strategies oldid 15384099), "wiki (awakened)" =
// awakened numbers only the wiki gives, UNVERIFIED = no recording or wiki source.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export type Mode = 'Awakened' | 'Normal';
export const MODES: readonly Mode[] = ['Awakened', 'Normal'];
export const MODE_OPTION = 'mode';

/** Real arena square and its Shadow Realm copy 256 tiles west (whisperer.md 1) [REC + CACHE]. */
export const REGION = 10595;
export const SHADOW_REGION = 9571;
export const SHADOW_DX = -256;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });
export const toShadow = (p: Tile): Tile => ({ ...p, x: p.x + SHADOW_DX });
export const toReal = (p: Tile): Tile => (p.x < 2500 ? { ...p, x: p.x - SHADOW_DX } : p);
export const isShadow = (p: Tile): boolean => p.x < 2500;

/** Npc ids [CACHE] (whisperer.md 0). Awakened is the same npc with scaled numbers. */
export const NPC = {
  boss: 12204,
  tentacle: 12208,
  columnShadow: 12209,
  column: 12210,
  soul: 12211,
  soulShadow: 12212,
} as const;

/** Seqs [CACHE + REC] (whisperer.md 0). */
export const SEQ = {
  stand: 10230,
  walk: 10232,
  melee: 10234,
  ranged: [10237, 10238] as const,
  magic: [10243, 10244] as const,
  teleportOut: 10247,
  teleportIn: 10248,
  screechStart: 10250,
  screechIdle: 10251,
  screechEnd: 10252,
  leeches: 10254,
  soulsStart: 10256,
  soulsIdle: 10257,
  soulsAttack: 10259,
  death: 10260,
  tentacleSpawn: 10263,
  tentacleStand: 10264,
  tentacleAttack: 10266,
  columnSpawn: 10226,
  columnStand: 8867,
  soulStand: 5538,
  soulWalk: 5539,
} as const;

/** Spotanims [REC] (whisperer.md 0). */
export const SPOT = {
  ranged: 2444,
  magic: 2445,
  bind: 2467,
  screech: 2471,
  screechCast: 2470,
  larvae: 2456,
  ghostIn: 668,
  ghostOut: 2458,
  seedSpawn: 2459,
  seedVanish: 2461,
  seedHatch: 2462,
  seedSquash: 2463,
  /** Tentacle line splashes by distance from the target: 3, 2, 1, 0 tiles. */
  splash: [2450, 2449, 2448, 2447] as const,
  wave: 2451,
  tentacleSpawn: 2452,
  tentacleAttack: 2454,
  /** On you at every magic landing, height 100 [REC 70-72: 177 for 178 magic shots]. */
  magicImpact: 2446,
  /** On her at the bind cast, height 120 [REC 236, 309, 528 ...]. */
  bindCast: 177,
} as const;

/** Locs [CACHE]: seeds (shadow weak / shadow danger / real), the column's 2x2 blocker. */
export const LOC = { seedWeak: 47573, seedDanger: 47574, seedReal: 47575, column: 47577 } as const;
export const LOC_SHAPE = 10;
/**
 * Sounds [REC]: a tentacle splash on its target tile (area, delay 21 cycles, range 5); the tentacle hit (yours,
 * 328, 1855); her hurt (area at her centre, range 9, on every tick she takes damage: 305 in the 5 normal kills).
 */
export const SOUND = { splash: 7321, tentacleHit: 7473, hurt: 7487 } as const;

/** Item ids: the blackstone fragment (inactive / active) [CACHE]; iop 0 = Activate. */
export const FRAGMENT = [28357, 28356] as const;

export const MESSAGES = {
  seeds: '<col=6800bf>Leeches begin to grow from the shadows...',
  screech: '<col=6800bf>The Whisperer prepares to let out a powerful screech...',
  souls: '<col=6800bf>The Whisperer begins to call upon the lost...',
  pulses: '<col=ef0083>Your blackstone fragment pulses with dark energy...',
  fades: '<col=e00a19>Your blackstone fragment loses all its energy.',
  unresponsive: 'Your blackstone fragment seems unresponsive.',
  deter: '<col=06600c>You manage to deter all of the shadow leeches.',
  deterPerfect: '<col=06600c>You manage to deter all of the shadow leeches perfectly, regaining some sanity.',
  hatch: 'Leeches from the shadows hatch, draining your health and mind!',
  bind: '<col=e00a19>The Whisperer binds you in place!',
  enrage: '<col=ef0083>The Whisperer pulls you into the Shadow Realm...',
  insane: 'The darkness of the Shadow Realm begins to consume your mind!',
  soulsAll: "You fully disturb the Whisperer's chant.",
  soulsSome: "<col=06600c>You manipulated the Whisperer's chant in your favour.",
  soulsFail: "<col=e00a19>You fail to disrupt the Whisperer's chant.",
  soulsLeft: "<col=e00a19>You manipulated the Whisperer's chant, but she takes advantage of the souls you left behind.",
} as const;

// ---- arena (whisperer.md 1) ----

/** Boss start tile (SW of her 3x3) and the player's tile on the first recorded volley [REC]. */
export const BOSS_TILE = t(2655, 6368);
export const BOSS_SIZE = 3;
export const PLAYER_START = t(2655, 6376);
/** Screech position: the south end [REC telejump 2655,6356]. */
export const SCREECH_TILE = t(2655, 6356);
/** Floor box (map dump of region 10595): x 2643..2669, y 6353..6386 with the corridor north. */
export const ARENA = { x0: 2643, x1: 2669, y0: 6353, y1: 6380 } as const;

// ---- normal attacks (whisperer.md 2) ----

/** Shots per volley on consecutive ticks; each lands 3 ticks after its seq (flight 30..90) [REC]. */
export const SHOTS: Readonly<Record<Mode, number>> = { Normal: 3, Awakened: 5 };
export const SHOT_FLIGHT = { start: 30, end: 90, startHeight: 350, endHeight: 100, slope: 254, progress: 128 } as const;
export const SHOT_LAND = 3;
/** Strictly below a share of her max hitpoints (the game's threshold test). */
export const below = (hp: number, max: number, percent: number): boolean => hp * 100 < percent * max;
/**
 * Ticks between volley starts by her hitpoints at the volley: 10, 8 below 50% [REC normal 1709 hp 452 -> 10,
 * 1719 hp 420 -> 8; every gap of 5 normal kills fits]. Awakened uses the same rule (UNVERIFIED).
 */
export const volleyGap = (hp: number, max: number): number => (below(hp, max, 50) ? 8 : 10);

/** Max hits [W]; awakened = wiki (awakened). */
export const MAX_HIT: Readonly<Record<Mode, { ranged: number; magic: number }>> = {
  Normal: { ranged: 40, magic: 36 },
  Awakened: { ranged: 53, magic: 45 },
};

export type Style = 'ranged' | 'magic';
/**
 * Volley styles (A = a random style, B = the other) [REC]: normal by her hitpoints, AAA from 80% up, AAB below,
 * ABA below 30% (5 normal kills; Grid Master 3281 t2722 / t3821 alternate at hp 94 / 92 with only two specials
 * done); awakened by specials done, AABBB, ABBAA after two, ABABA after seven (rsprox-3299).
 */
export function volleyPattern(mode: Mode, specials: number, hp: number, max: number): string {
  if (mode === 'Normal') return below(hp, max, 30) ? 'ABA' : below(hp, max, 80) ? 'AAB' : 'AAA';
  return specials >= 7 ? 'ABABA' : specials >= 2 ? 'ABBAA' : 'AABBB';
}

/** Melee when you stand beside her: two hits on the seq tick and the next, the second the same [REC 961/962]. */
export const MELEE: Readonly<Record<Mode, { unprayed: readonly [number, number]; prayed: readonly [number, number] }>> = {
  // Normal: max 42 [W]; prayed 25 / 26 recorded, the prayed cap 30 is UNVERIFIED.
  Normal: { unprayed: [0, 42], prayed: [0, 30] },
  // wiki (awakened).
  Awakened: { unprayed: [50, 72], prayed: [37, 52] },
};
/** Next volley 5 ticks after a melee [REC 961 -> 966, 1360 -> 1365]. */
export const AFTER_MELEE = 5;

// ---- tentacles (whisperer.md 3) ----

/**
 * Tentacles (3x3) rise with their centre 4 tiles from your tile one tick after the last shot (volley + shots + 1),
 * attack the next tick, splash along their line to your tile on the tick after, and hit the tile you ended that
 * tick on [REC 61-64, 325-328, 23242-23245]. Only one tentacle hits.
 */
export const TENTACLE = { attack: 1, splash: 2, hit: 3, gone: 4, reach: 4 } as const;
export const TENTACLE_DAMAGE: Readonly<Record<Mode, number>> = { Normal: 20, Awakened: 30 };
/** Diagonal X [REC]. */
export const X_DIRS: readonly (readonly [number, number])[] = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
/** Plus [REC 261, 269 ...]. */
export const PLUS_DIRS: readonly (readonly [number, number])[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];
export const ALL_DIRS = [...X_DIRS, ...PLUS_DIRS];
/**
 * Normal: the + can replace the X once she is below 55% [REC: 21 waves at hp 498-737 after the first special all
 * X in the 5 normal kills; a + at hp 483 -> 413 with one special done, Grid Master 3281 t5391]. Below it 24 of 57
 * recorded waves were a +; the 1 in 2 roll is UNVERIFIED.
 */
export const PLUS_BELOW = 55;
/** Awakened X: the four corners, east, west and one of north / south [REC rsprox-3285 t23242 north, t23252 south; W "seven tentacles"]. */
export const awakenedXDirs = (north: boolean): (readonly [number, number])[] => [...X_DIRS, [-1, 0], [1, 0], north ? [0, 1] : [0, -1]];

// ---- specials (whisperer.md 4) ----

export type Special = 'seeds' | 'screech' | 'souls';
/** The two rotations [W + REC]; a kill picks one and cycles it. */
export const ROTATIONS: readonly (readonly Special[])[] = [['seeds', 'screech', 'souls'], ['screech', 'souls', 'seeds']];
/** Special thresholds: normal 80 / 55 / 30% [W, REC]; awakened "roughly" these [wiki (awakened)]. */
export const THRESHOLDS: Readonly<Record<Mode, readonly number[]>> = {
  Normal: [720, 495, 270],
  Awakened: [2400, 2120, 1820, 1600, 1310, 1050, 800, 500],
};
/** Damage taken while a special runs: 30% outside the realm, 40% inside [W]. */
export const SPECIAL_TAKEN = { real: 0.3, shadow: 0.4 } as const;

/** Offsets from the special's first tick (teleport out seq) [REC kill 1: 116 seeds, 197 screech, 280 souls]. */
export const SPEC = {
  announce: 1,
  seeds: { leeches: 3, spawn: 6, screechStart: 8, screechIdle: 10 },
  screech: { start: 3, idle: 5, firstEnd: 17, every: 6, windowEnd: 14 },
  souls: { idle: 3, spawn: 4 },
} as const;
/** Seed timer from the spawn: normal 40 ticks, awakened 26 [REC bar 35: -2 / -3 a tick]. */
export const SEED_TIMER: Readonly<Record<Mode, number>> = { Normal: 40, Awakened: 26 };
/** Stepping on a dark seed [W, REC 24 / 21]; awakened wiki (awakened). */
export const SEED_DANGER: Readonly<Record<Mode, readonly [number, number]>> = { Normal: [15, 25], Awakened: [60, 75] };
/** Hatch hit and sanity loss: Grid Master recorded 26 (normal) and 22 (awakened) after its damage cut; UNVERIFIED. */
export const SEED_HATCH: Readonly<Record<Mode, number>> = { Normal: 30, Awakened: 25 };
export const SEED_PERFECT_SANITY = 15;

/**
 * Seed layouts in real tiles, rows north to south [REC, every layout seen in 13 seeds specials]: W = weak (step on
 * it), D = danger; two layouts with two patterns each.
 */
export const SEED_LAYOUTS: readonly { readonly x0: number; readonly y1: number; readonly rows: readonly string[] }[] = [
  { x0: 2650, y1: 6375, rows: ['.....DDD.....', '.............', '.....WDW.....', '.............', '.W.W.....W.W.', '.............', 'DWDD.....DDWD', '.............', '.W.W.....W.W.', '.............', '.....WDW.....', '.............', '.....DDD.....'] },
  { x0: 2650, y1: 6375, rows: ['.....WDW.....', '.............', '.....WDW.....', '.............', '.D.W.....W.D.', '.............', 'DWDD.....DDWD', '.............', '.D.W.....W.D.', '.............', '.....WDW.....', '.............', '.....WDW.....'] },
  { x0: 2652, y1: 6373, rows: ['..W.D.W..', '.....D.D.', 'W...W.D.W', '.......D.', 'D.W...W.D', '.D.......', 'W.D.W...W', '.D.D.....', '..W.D.W..'] },
  { x0: 2652, y1: 6373, rows: ['..W.W.W..', '.....D.D.', 'W...W.D.W', '.......D.', 'W.W...W.W', '.D.......', 'W.D.W...W', '.D.D.....', '..W.W.W..'] },
];
export function seedLayout(i: number): { weak: Tile[]; danger: Tile[] } {
  const l = SEED_LAYOUTS[i]!;
  const weak: Tile[] = [];
  const danger: Tile[] = [];
  l.rows.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === 'W') weak.push(t(l.x0 + c, l.y1 - r));
    if (ch === 'D') danger.push(t(l.x0 + c, l.y1 - r));
  }));
  return { weak, danger };
}

/** Floating columns (2x2), the same 8 tiles every kill [REC]; hp per column shuffled each screech special. */
export const COLUMN_TILES: readonly Tile[] = [
  t(2646, 6365), t(2648, 6361), t(2651, 6363), t(2654, 6364), t(2657, 6364), t(2660, 6363), t(2663, 6361), t(2665, 6365),
];
/**
 * Column hitpoints. Normal: one 60, each other column 40 one time in three, else 20 [REC shadow-column health
 * bars on spawn, 13 screeches: one 60 every time, 26 of 91 others 40 (1 to 3 a screech)]. Awakened: the one
 * recorded screech's set 100/80/60/40/40/20 x3 [REC 3285], shuffled.
 */
export const COLUMN_HP: Readonly<Record<Mode, readonly number[]>> = {
  Normal: [60, 40, 20],
  Awakened: [100, 80, 60, 40, 40, 20, 20, 20],
};
export const COLUMN_MEDIUM_CHANCE = 3;
export const COLUMN_HIT = 20;
/** Screeches per special: 3 / 5 [REC]. */
export const SCREECHES: Readonly<Record<Mode, number>> = { Normal: 3, Awakened: 5 };
/** Screech hit and sanity loss [W]; Grid Master recorded 39 / 60 after its damage cut. */
export const SCREECH_DAMAGE: Readonly<Record<Mode, number>> = { Normal: 45, Awakened: 70 };
/** The screech flies to your column 1 tick after the end seq (0..40), sanity on +1, hitpoints on +2 [REC 20989/20990]. */
export const SCREECH_FLIGHT = { start: 0, end: 40, startHeight: 400, endHeight: 40, slope: 127, progress: 128 } as const;
/** Safe tiles: the 2x2 directly north of (behind) a standing column [W + REC wave map anims]. */
export function columnShadow(c: Tile): Tile[] {
  return [t(c.x, c.y + 2), t(c.x + 1, c.y + 2), t(c.x, c.y + 3), t(c.x + 1, c.y + 3)];
}

/** Lost souls: 12 tiles [REC], awakened + the four cardinal ones [REC 3285]. */
export const SOUL_TILES: readonly Tile[] = [
  t(2650, 6375), t(2650, 6373), t(2648, 6373), t(2660, 6375), t(2662, 6373), t(2648, 6366), t(2650, 6364), t(2652, 6362),
  t(2662, 6362), t(2662, 6364), t(2664, 6364), t(2664, 6371),
];
export const SOUL_TILES_AWAKENED: readonly Tile[] = [...SOUL_TILES, t(2655, 6376), t(2647, 6369), t(2657, 6360), t(2666, 6367)];
export type Phrase = 'Vita!' | 'Oratio!' | 'Sanitas!' | 'Mors!';
/** Set sizes [W, REC]: 2 / 3 / 3 / 4; awakened four of each [REC rsprox-3285 t23329: 16 shouts, four per phrase]. */
export const SOUL_SETS: Readonly<Record<Mode, readonly (readonly [Phrase, number])[]>> = {
  Normal: [['Vita!', 2], ['Oratio!', 3], ['Sanitas!', 3], ['Mors!', 4]],
  Awakened: [['Vita!', 4], ['Oratio!', 4], ['Sanitas!', 4], ['Mors!', 4]],
};
/** The chant ends 21 ticks after the special starts, awakened 37 [REC 280 -> 301, 23319 -> 23356]. */
export const SOUL_CHANT: Readonly<Record<Mode, number>> = { Normal: 21, Awakened: 37 };
/**
 * Results land 3 ticks after the chant [REC 304, 23359]; souls say their phrase every 3 ticks from 7 after the
 * special's first tick [REC 287/290/293/296/299 for the start 280, 5 of 5 siphons].
 */
export const SOUL_RESULT = 3;
export const SOUL_SAY_EVERY = 3;
export const SOUL_SAY_FIRST = 7;
/** Set effects [W]: Vita 20% hitpoints, Sanitas 15 sanity, Mors 50 to her (75 when all are killed). */
export const SOUL_EFFECT = { vita: 0.2, sanitas: 15, mors: 50, morsAll: 75 } as const;
/**
 * A failed normal chant (no set killed): as much hitpoints and sanity, and she heals 75 [REC Grid Master 3285, 3 of 3
 * normal fails: 34 + 34 sanity, heal 75]. 40 is the value its ~0.87 damage cut brings to 34 (UNVERIFIED; the wiki's
 * 50 cannot give 34). Awakened leftovers keep the wiki's 50 / 100 with no sanity (UNVERIFIED; Grid Master 3285
 * recorded 30 + 30 sanity and a 63).
 */
export const SOUL_FAIL: Readonly<Record<Mode, { damage: number; sanity: number; heal: number }>> = {
  Normal: { damage: 40, sanity: 40, heal: 75 },
  Awakened: { damage: 50, sanity: 0, heal: 100 },
};

/** After a special: you return to the real world, then the bind (whisperer.md 5). Offsets from the special's end. */
export const AFTER = { seeds: { eject: 2, bind: 3 }, screech: { leeches: 4, eject: 9, bind: 10 }, souls: { eject: 7, bind: 8 } } as const;
/** The bind flies 80..170 cycles [REC 140..200] (awakened ..140 [REC 3285 t23306, t23403]) and roots you where it lands. */
export const BIND_FLIGHT = { start: 80, end: 170, startHeight: 580, endHeight: 0, slope: 16, progress: 150 } as const;
export const BIND_FLIGHT_END: Readonly<Record<Mode, number>> = { Normal: 170, Awakened: 140 };
/** Bind cast -> landing and its message [REC normal 14 of 14 +6; awakened 3285 t23306 -> 23311, t23403 -> 23408]. */
export const BIND_LAND: Readonly<Record<Mode, number>> = { Normal: 6, Awakened: 5 };
/**
 * She walks at you one tile a tick from the bind + 5 (awakened + 3) [REC normal 14 of 14; 3285 t23309-23315
 * walks, not runs] for at most 10 steps (awakened 8, the wiki's 2 + 6, UNVERIFIED); in melee reach she melees and
 * the volley follows 5 later. Otherwise she turns back 4 ticks after her last step, at most 15 after the cast, and
 * attacks 2 later [REC 12 of 12 normal walks: frozen ones attack last step + 6 (t243 -> 249), the full walk
 * cast + 17 (151 -> 168)].
 */
export const CHASE: Readonly<Record<Mode, { start: number; walk: number }>> = {
  Normal: { start: 5, walk: 10 },
  Awakened: { start: 3, walk: 8 },
};
export const CHASE_END = { afterStep: 4, cap: 15, attack: 2 } as const;
/** A cleanly cleared seeds special skips the bind one time in three; she attacks the tick after [REC 880 -> 884 (bind tick 883), 1 of 5 normal clears; the 1 in 3 is UNVERIFIED]. */
export const SEEDS_SKIP_BIND = 3;
/** Under 100 hitpoints she skips the bind and attacks the next tick [W "cancel the melee attempt"; REC Grid Master 3281 t2941]. */
export const BIND_CANCEL_HP = 100;

// ---- sanity (whisperer.md 6) ----

/** Every 4 ticks: -3 sanity and prayer in the realm, +1 outside (normal); awakened -4 inside, none outside [W, REC]. */
export const SANITY: Readonly<Record<Mode, { every: number; drain: number; regen: number }>> = {
  Normal: { every: 4, drain: 3, regen: 1 },
  Awakened: { every: 4, drain: 4, regen: 0 },
};
/** At 0 sanity you die 10 ticks later unless it rises [W "within 10 ticks", REC 20995 -> 21005]. */
export const INSANE_TICKS = 10;

// ---- enrage (whisperer.md 7) ----

/** At 0 hp: heal, pull you in at +5, attack from +7 every 2 ticks [REC 380 -> 385 -> 387, 15963 -> 15970]. */
export const ENRAGE = { announce: 4, pull: 5, firstAttack: 7, every: 2 } as const;
export const ENRAGE_HEAL: Readonly<Record<Mode, number>> = { Normal: 140, Awakened: 250 };
/** Death: seq at the killing tick, gone and you back outside 5 ticks later [REC 415 -> 420]. */
export const DEATH_DESPAWN = 5;

// ---- stats (whisperer.md 8): levels [CACHE / W], awakened column of the wiki infobox ----

export function bossCombat(mode: Mode): NpcCombat {
  const a = mode === 'Awakened';
  return {
    hitpoints: a ? 2700 : 900, attack: a ? 378 : 280, strength: a ? 378 : 280, defence: a ? 300 : 250,
    ranged: a ? 243 : 180, magic: a ? 225 : 180,
    defenceBonus: { stab: 180, slash: 300, crush: 220, magic: 10, ranged: 300 },
    attackBonus: 140, attackBonuses: { melee: 140, ranged: 160, magic: 190 }, attackSpeed: 10,
  };
}

export const COMBAT_LEVEL: Readonly<Record<Mode, number>> = { Normal: 791, Awakened: 1146 };

export function bossSpawn(mode: Mode): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'The Whisperer', combatLevel: COMBAT_LEVEL[mode], tile: BOSS_TILE, size: BOSS_SIZE,
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 0, combat: bossCombat(mode), boss: true, freezable: true,
  };
}

const INERT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
};

export function tentacleSpawn(sw: Tile): NpcSpawn {
  return {
    npcId: NPC.tentacle, name: 'Tentacle', combatLevel: 0, tile: sw, size: 3, standSeq: SEQ.tentacleStand, walkSeq: -1,
    orientation: 0, combat: INERT, attackable: false, blocksNpcs: false,
  };
}

export function columnSpawn(tile: Tile, shadow: boolean, hp: number, max: number): NpcSpawn {
  return {
    npcId: shadow ? NPC.columnShadow : NPC.column, name: 'Floating Column', combatLevel: 0, tile, size: 2,
    standSeq: SEQ.columnStand, walkSeq: -1, orientation: 0, combat: { ...INERT, hitpoints: max }, attackable: false, hp,
  };
}

export function soulSpawn(tile: Tile, shadow: boolean): NpcSpawn {
  return {
    npcId: shadow ? NPC.soulShadow : NPC.soul, name: 'Lost Soul', combatLevel: 0, tile, size: 1, standSeq: SEQ.soulStand,
    walkSeq: SEQ.soulWalk, orientation: 0, combat: INERT, attackable: shadow, blocksNpcs: false,
  };
}

export const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 10260 NPC_WHISPERER_01_DEATH_01). */
export const STAGE_SEQ = { despawn: 10260 } as const;
