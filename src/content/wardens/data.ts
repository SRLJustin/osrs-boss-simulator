// Wardens P3 and P4 (Tombs of Amascut) numbers. Every value cites docs/bosses/wardens.md by section: [REC] from the
// 23 recordings listed there, [CACHE] npc / seq / loc defs (cache 2746), [W] the wiki pages listed in 1, [PLUGIN]
// a client plugin's timing tables. UNVERIFIED = no recording or wiki source.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Region 15696, plane 1, template coordinates (wardens.md 3). */
export const REGION = 15696;
export const PLANE = 1;
export const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

export type Side = 'Tumeken' | 'Elidinis';
export const SIDES: readonly Side[] = ['Tumeken', 'Elidinis'];
export type Stage = 'Whole fight' | 'Phase 3' | 'Phase 4';
export const STAGES: readonly Stage[] = ['Whole fight', 'Phase 3', 'Phase 4'];
/** Raid levels offered (wardens.md 2.3 suggests 0-600, default 300). */
export const RAID_LEVELS = ['0', '100', '200', '300', '400', '500', '600'] as const;
/** Wardens speed invocations (tiers: each needs the one before) and their slam cadence in ticks (wardens.md 4.3, 45
 * P3 windows): none 7 (6 below 50% hp, slamCadence), Overclocked 5, Overclocked 2 4, Insanity 3. */
export const INVOCATIONS = ['None', 'Overclocked', 'Overclocked 2', 'Insanity'] as const;
export type Invocation = (typeof INVOCATIONS)[number];
export const SLAM_CADENCE: Readonly<Record<Invocation, number>> = { None: 7, Overclocked: 5, 'Overclocked 2': 4, Insanity: 3 };
/** Cadence after a slam: with no speed invocation 7 at >= 50% of P3 hp, 6 below (4.3; the 50% cut is UNVERIFIED, recorded between 48% and 51%). */
export const slamCadence = (base: number, hp: number, maxHp: number): number => (base === SLAM_CADENCE.None && hp * 2 < maxHp ? 6 : base);
/** Quiet Prayers: a protected phantom hit rolls up to 10% of its max (wiki "10% less effective"; exact rule UNVERIFIED, recorded chip 1-4; wardens.md 14). */
export const QUIET_PRAYERS_SHARE = 0.1;
/** Deadly Prayers: prayer drained by 20% of damage taken (wiki only; rounding UNVERIFIED; wardens.md 14). */
export const DEADLY_PRAYERS_SHARE = 0.2;

/** Npc ids per warden (wardens.md 2.1): P3 form, charging form, death npcs, east and west phantoms. */
export const NPC = {
  Tumeken: { warden: 11762, charging: 11764, death: 11765, east: 11774, west: 11775 },
  Elidinis: { warden: 11761, charging: 11763, death: 11766, east: 11777, west: 11776 },
  amascut: 11767,
  amascutEnraged: 11768,
  siphon: 11772,
  siphonReversed: 11773,
} as const;
export const PHANTOM_NAME: Readonly<Record<number, string>> = { 11774: "Zebak's Phantom", 11775: "Ba-Ba's Phantom", 11776: "Kephri's Phantom", 11777: "Akkha's Phantom" };
/** Phantom sizes [CACHE]: all 5. */
export const PHANTOM_SIZE = 5;

/** Stand seqs [CACHE]. */
export const STAND = {
  warden: 9657, charging: 9683, death: 9696, amascut: 9716, amascutEnraged: 9717, siphon: 9736,
  11774: 9618, 11775: 9741, 11776: 9572, 11777: 9760,
} as const;

/** Seqs (wardens.md 4.1, 5, 6, 7). Slam seqs: [slow '01', fast '02']. */
export const SEQ = {
  slamWest: [9674, 9675],
  slamEast: [9676, 9677],
  slamCentre: [9678, 9679],
  stagger: 9680,
  release: 9681,
  charge: 9682,
  enrage: 9684,
  enragedIdle: 9685,
  death: [9691, 9692, 9693, 9694, 9695],
  amascutEnrage: 9718,
  zebak: 9626,
  baba: 9743,
  kephri: 9577,
  akkhaRanged: 9772,
  akkhaMagic: 9774,
  akkhaSwitch: 9777,
} as const;

/** Spotanims (wardens.md 4.2, 5, 6, 7). */
export const SPOT = {
  slam: [2220, 2221, 2222, 2223],
  siphonBomb: 2226,
  beam: 2227,
  tile: 2228,
  amascutIdle: 2229,
  amascutIdle2: 2230,
  amascutEnrage: 2231,
  siphonEnd: [2156, 2157, 2158, 2159],
  shadow90: 1446,
  shadow120: 1447,
  lightning: 2197,
  wardenIdle: 2219,
  zebakMagic: 2176,
  zebakRanged: 2178,
  zebakSplitRanged: 2185,
  zebakSplitMagic: 2186,
  zebakOpenedMagic: 2181,
  zebakOpenedRanged: 2187,
  boulder: 2250,
  boulderFast: 2251,
  akkhaMagic: 2253,
  akkhaRanged: 2255,
  kephriBomb: 2266,
  kephriSelf: 1481,
} as const;

/** Area sounds the server sends (wardens.md 8): [id, range]. */
export const SOUND = {
  charge: [3614, 14],
  siphonAdd: [6159, 6],
  siphonLoop: [6230, 7],
  enrage: [167, 15],
  wardenHit: [6591, 9],
  kephriLaunch: [5896, 12],
  kephriBoom: [6475, 6],
} as const;
/** Per collapsing tile: [id, delay cycles], range 9 (wardens.md 6.3). */
export const COLLAPSE_SOUNDS: readonly (readonly [number, number])[] = [[6247, 0], [6153, 30], [6124, 60], [6219, 90]];
export const COLLAPSE_SOUND_RANGE = 9;

/**
 * Broken floor locs, shape 22 (wardens.md 6.3): back row 45730 r1 with 45731 / 45732 at its west / east ends,
 * inner rows 45726 r3 or 45728 r0, inner row ends 45736. The second stage locs (45727 / 45735 / 45737 / 45738) are
 * not used (which position takes which is not measured).
 */
export const LOC = { backRow: 45730, backWest: 45731, backEast: 45732, inner: [45726, 45728], innerEnd: 45736 } as const;
export const LOC_SHAPE = 22;

// ---- arena (wardens.md 3) ----

/** Warden SW tile, size 5, facing north; never moves. */
export const WARDEN_TILE = t(3934, 5152);
export const WARDEN_SIZE = 5;
export const CENTRE = t(3936, 5154);
/** Slam origin (dx' / dy' are relative to it). */
export const SLAM_ORIGIN = t(3936, 5157);
/** Siphon bombs leave from here and come back to it. */
export const SIPHON_SOURCE = t(3936, 5156);
export const BEAM_SOURCE = t(3936, 5155);
export const AMASCUT_TILE = t(3932, 5127);
export const AMASCUT_SIZE = 8;
/** Phantoms (wardens.md 2.1): east (Zebak / Akkha) and west (Ba-Ba / Kephri) SW tiles. */
export const EAST_TILE = t(3943, 5153);
export const WEST_TILE = t(3925, 5153);
/** Death npcs (wardens.md 2.1). */
export const DEATH_TILES: readonly Tile[] = [5152, 5147, 5142, 5137, 5132].map((y) => t(3934, y));
/** Entry tiles at S (wardens.md 3). */
export const ENTRY: readonly Tile[] = [3935, 3936, 3937].flatMap((x) => [5160, 5161, 5162].map((y) => t(x, y)));

export const FLOOR_Y0 = 5157;
export const FLOOR_Y1 = 5165;
/** Half width of floor row y around x 3936 (wardens.md 3; matches the map's walkable trapezoid). */
export const halfWidth = (y: number): number => Math.min(10, 4 + (y - FLOOR_Y0));
export const onFloor = (p: Tile): boolean => p.y >= FLOOR_Y0 && p.y <= FLOOR_Y1 && Math.abs(p.x - SLAM_ORIGIN.x) <= halfWidth(p.y);
export function rowTiles(y: number): Tile[] {
  const h = halfWidth(y);
  const out: Tile[] = [];
  for (let x = SLAM_ORIGIN.x - h; x <= SLAM_ORIGIN.x + h; x++) out.push(t(x, y));
  return out;
}
export function floorTiles(): Tile[] {
  const out: Tile[] = [];
  for (let y = FLOOR_Y0; y <= FLOOR_Y1; y++) out.push(...rowTiles(y));
  return out;
}

export const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
export const key = (p: Tile): string => `${p.x},${p.y}`;

// ---- stats (wardens.md 2.2, 2.3) ----

/** Raid level scaling: hp x (1 + RL/250) rounded to 10; damage x min(2.5, 1 + RL/250) [W, REC 22/22]. */
export const round10 = (v: number): number => Math.round(v / 10) * 10;
export const baseHp = (rl: number): number => round10(880 * (1 + rl / 250));
export const damageScale = (rl: number): number => Math.min(2.5, 1 + rl / 250);

export function wardenCombat(hp: number, defence: number): NpcCombat {
  return {
    hitpoints: hp, attack: 150, strength: 150, defence, ranged: 150, magic: 150,
    defenceBonus: { stab: 40, slash: 40, crush: 20, magic: 20, ranged: 20 },
    rangedDefence: { light: 20, standard: 20, heavy: 20 },
    attackBonus: 0, attackSpeed: 7, defenceFloor: 120,
  };
}
/** Defence in P3 / after the enrage (wardens.md 2.2). */
export const DEFENCE = { p3: 150, p4: 180 } as const;
export const COMBAT_LEVEL = 544;

/** Npcs that never fight (Amascut, death npcs, reversed siphons, phantoms: no Attack op [CACHE]). */
export const IDLE_COMBAT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
};
/** Energy siphon [CACHE stats 1/150/1/1/1/150]; hp 1 solo (wardens.md 2.3). */
export const SIPHON_COMBAT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 150, ranged: 1, magic: 150,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
};

export function wardenSpawn(side: Side, form: 'warden' | 'charging', maxHp: number, hp: number, defence: number): NpcSpawn {
  return {
    npcId: NPC[side][form], name: `${side}'s Warden`, combatLevel: COMBAT_LEVEL, tile: WARDEN_TILE, size: WARDEN_SIZE,
    standSeq: form === 'warden' ? STAND.warden : STAND.charging, walkSeq: form === 'warden' ? STAND.warden : STAND.charging,
    orientation: 1024, combat: wardenCombat(maxHp, defence), boss: true, hp, defence, freezable: false,
  };
}

export function idleSpawn(npcId: number, name: string, tile: Tile, size: number, standSeq: number, orientation = 1024): NpcSpawn {
  return { npcId, name, combatLevel: 0, tile, size, standSeq, walkSeq: standSeq, orientation, combat: IDLE_COMBAT, attackable: false, blocksNpcs: false, freezable: false };
}

// ---- P3 slams (wardens.md 4) ----

/** Safe column of a slam: west (x <= 3935), east (x >= 3937), centre (x = 3936). Always this order [REC 825/825]. */
export type Safe = 'west' | 'east' | 'centre';
export const ROTATION: readonly Safe[] = ['west', 'east', 'centre'];
export const slamSeq = (s: Safe, fast: boolean): number => ({ west: SEQ.slamWest, east: SEQ.slamEast, centre: SEQ.slamCentre })[s][fast ? 1 : 0];
/** Fast ('02') set at cadence 4 or less (4.1). */
export const fastSet = (cadence: number): boolean => cadence <= 4;
/** Mapanim delay of a slam tile: base + 6 * max(|dx'|, dy'), base 60 fast / 90 slow (4.2). */
export const slamDelay = (p: Tile, fast: boolean): number => (fast ? 60 : 90) + 6 * Math.max(Math.abs(p.x - SLAM_ORIGIN.x), p.y - SLAM_ORIGIN.y);
/** Ticks from the slam seq to the hit on a tile: floor(delay / 30); the tile at hit - 1 decides (4.2). */
export const slamHitOffset = (p: Tile, fast: boolean): number => Math.floor(slamDelay(p, fast) / 30);
/** Tiles a slam hits (4.2, 1017/1017): every floor tile but the safe side. */
export function slamTiles(s: Safe): Tile[] {
  return floorTiles().filter((p) => {
    const dx = p.x - SLAM_ORIGIN.x;
    return s === 'west' ? dx >= 0 : s === 'east' ? dx <= 0 : dx !== 0;
  });
}
/** Ticks from S to the first slam: 6, 4 on Insanity (rev 234-239, 4.4). */
export const firstSlam = (cadence: number): number => (cadence === 3 ? 4 : 6);
/** First slam after a siphon wave: stagger or release + 9 (4.4, 147/147). */
export const SLAM_AFTER_WAVE = 9;
/** Slam max hit before raid scaling (4.5: fits 20 x scale, rolled near the top). UNVERIFIED. */
export const SLAM_MAX = 20;

// ---- P3 siphons (wardens.md 5) ----

/** Waves at 80, 60, 40, 20% of P3 base hp (5.1, 176/176). */
export const THRESHOLDS = [0.8, 0.6, 0.4, 0.2] as const;
/** Solo siphon layouts by wave, (dx, dy) from the warden SW tile (5.2). */
export const SIPHON_LAYOUTS: readonly (readonly (readonly [number, number])[])[] = [
  [[-1, 10], [2, 8], [2, 12], [5, 10]],
  [[-2, 12], [0, 9], [2, 12], [4, 9], [6, 12]],
  [[0, 8], [0, 10], [0, 12], [4, 8], [4, 10], [4, 12]],
  [[-4, 9], [-2, 12], [0, 9], [2, 12], [4, 9], [6, 12], [8, 9]],
];
export const siphonTiles = (wave: number): Tile[] => SIPHON_LAYOUTS[wave]!.map(([dx, dy]) => t(WARDEN_TILE.x + dx, WARDEN_TILE.y + dy));
/** Charge -> bombs launch +2 (land +6 = 120 cycles) -> siphons spawn +6 (5.1). */
export const BOMB_AT = 2;
export const SIPHONS_AT = 6;
/** Siphon release on tick N of the wave counting the spawn tick as 1 (solo table, 5.4): [normal, Insanity]. UNVERIFIED for speeds 4-6. */
export const RELEASE_N = { normal: [15, 18, 20, 22], insanity: [7, 9, 10, 11] } as const;
/** Reversal: all reversed on R -> despawn R+1, stagger R+2, hit R+3 of about 5% of base hp (5.3; rounding UNVERIFIED). */
export const REVERSE_HIT_SHARE = 0.05;
/** Shockwave at release + 1 (5.4): radius from the centre and damage per unreversed siphon. UNVERIFIED (one hit, 71 at RL 310, 5 out). */
export const SHOCKWAVE = { radius: 7, perSiphon: 8 } as const;
/** Release floor wave (5.4): 2220-2223 on every floor tile without a siphon, delay 30 + 6 * Chebyshev from this tile. */
export const SHOCKWAVE_ORIGIN = t(3936, 5161);
export const shockwaveDelay = (p: Tile): number => 30 + 6 * cheb(p, SHOCKWAVE_ORIGIN);
/** The warden keeps her charging form until release + 5 (5.4). */
export const RELEASE_XFORM_AT = 5;
/** Beam 2227 and loop sound 6230 on every siphon, blue or reversed, every 2 ticks (5.1). */
export const SIPHON_LOOP_EVERY = 2;
/** Spotanim 2219 on the warden every 3 ticks from S+1, every form, P3 and P4 (2.1). */
export const WARDEN_IDLE_EVERY = 3;

// ---- P4 (wardens.md 6) ----

/** Enrage under 5% of P3 base hp; heal 20% of base (6.1). */
export const ENRAGE_SHARE = 0.05;
export const ENRAGE_HEAL_SHARE = 0.2;
/** Warden enraged idle seq every 2 ticks from E+2; Amascut xform at E+9 (6.1). */
export const ENRAGED_IDLE_FROM = 2;
export const AMASCUT_XFORM_AT = 9;
/** Amascut from E+9: 2229 every 2 ticks, 2230 at E+16 and every 12 while the warden lives, no 2229 the tick after a 2230 (6.1). */
export const AMASCUT_PULSE = { first: 16, every: 12 } as const;
/** Lightning: bursts of 3 shadow ticks every 6 from E+5; strike 3 ticks after each shadow (6.2, 711/711). */
export const LIGHTNING = { first: 5, every: 6, ticks: 3, strike: 3, max: 13 } as const;
/** Bolts per shadow tick: the first bursts (3, 2 on Insanity) and later bursts, by tick of the burst (6.2 means). UNVERIFIED rule. */
export const BOLTS_EARLY = [9, 8, 6] as const;
export const BOLTS_LATE = [18, 14, 11] as const;
export const EARLY_BURSTS = (insanity: boolean): number => (insanity ? 2 : 3);
/** Later bursts shrink with the standing floor, never under this (6.2: 8-9 on the last row). UNVERIFIED. */
export const BOLTS_MIN = 8;
/** Chance a burst's first tick strikes the player's own tile (6.2: 61 of 246 solo waves). */
export const BOLT_ON_PLAYER = 61 / 246;
/** Floor collapse: row y 5165 at E+6, then one row closer every 18 ticks (12 on Insanity), 8 rows (6.3). */
export const COLLAPSE = { first: 6, gap: 18, gapInsanity: 12, rows: 8, spread: 4 } as const;
/** Collapse projectile target (6.3). */
export const COLLAPSE_TARGET = t(3936, 5130);

// ---- phantoms (wardens.md 6.4, 7) ----

/** Phantom attack cycles [PLUGIN, REC]: first after spawning, before and after the enrage; Ba-Ba on Insanity differs. */
export function phantomCycle(npcId: number, insanity: boolean, enraged: boolean): number {
  const baba = npcId === NPC.Tumeken.west;
  if (!insanity) return enraged ? 5 : 8;
  if (enraged) return baba ? 3 : 4;
  return baba ? 6 : 7;
}
export const phantomFirst = (insanity: boolean): number => (insanity ? 7 : 8);
/** Phantoms join with wave 2 (east) and wave 3 (west) at C+2 (5.5). */
export const EAST_WAVE = 1;
export const WEST_WAVE = 2;

/** Zebak (7.1): unopened rock A -> split A+4 at (3941,5159), opened rock lands A+8, prayer read A+7. */
export const ZEBAK = {
  rockFrom: t(3943, 5156), split: t(3941, 5159), splitAt: 4, readAt: 7, hitAt: 8,
  rock: { start: 30, end: 120, startHeight: 200, endHeight: 700, slope: 30 },
  opened: { start: 0, end: 90, startHeight: 700, endHeight: 90, slope: 127 },
  /** Chance per attack of switching style (7.1: 15 switches in 68 attack pairs; no rule found). */
  switchChance: 15 / 68,
  /** Max hit before raid scaling (7.1: 30-63 unprayed at RL 500-530). UNVERIFIED. */
  max: 25,
} as const;
/** Ba-Ba (7.2): boulder on the player's tile of A-1, lands A+6 (2250), A+4 on Insanity (2251) at any path level; tile at land - 1 decides. */
export const BABA = { land: 6, landInsanity: 4, max: 25 } as const;
/** Akkha (7.3): projectile at A+2 from (3945,5155), ranged 6 / magic 10 cycles per tile (min 30), read at launch. */
export const AKKHA = {
  from: t(3945, 5155), launch: 2, heights: { startHeight: 404, endHeight: 138, slope: 12 },
  /** At most 3 attacks of one style, then a switch slot (7.3: 22 of 22 runs); before that a switch slot with this chance per slot (9 of 40). */
  maxRun: 3,
  earlySwitch: 9 / 40,
  /** Max hit before raid scaling (7.3: 2-42 unprayed). UNVERIFIED. */
  max: 17,
} as const;
export const akkhaFlight = (d: number, magic: boolean): number => Math.max(30, (magic ? 10 : 6) * d);
/** Ticks from launch to the splat (7.3: 65 of 69 shots, flights 30-150). */
export const akkhaSplat = (flight: number): number => Math.floor((flight + 19) / 30);
/** Kephri (7.4): seq + self projectile on A, bombs A+3 from (3928,5156) landing A+7 (120 cycles); 3x3 with Aerial Assault (74/74), 1x1 without (wiki, UNVERIFIED). */
export const KEPHRI = {
  from: t(3928, 5156), launch: 3, land: 7,
  self: { start: 39, end: 90, startHeight: 340, endHeight: 38, slope: 46 },
  bomb: { start: 0, end: 120, startHeight: 1000, endHeight: 38, slope: 115 },
  max: 20,
} as const;
/** Siphon bomb and its flight back (5.1, 5.3). */
export const SIPHON_BOMB = { start: 30, end: 120, back: 58, startHeight: 350, endHeight: 80, slope: 20 } as const;
export const BEAM = { start: 0, end: 90, startHeight: 400, endHeight: 20, slope: 0, every: 2 } as const;
export const TILE_FLIGHT = { start: 0, end: 90, startHeight: 0, endHeight: 800, slope: 20 } as const;

/** Floor-attack max hits roll from this share of the max up (recorded hits sit near the top, 4.5). UNVERIFIED. */
export const MIN_SHARE = 0.6;

export const MESSAGES = {
  complete: (ticks: number): string => `Challenge complete: The Wardens. Duration: ${Math.floor((ticks * 0.6) / 60)}:${String(Math.floor((ticks * 0.6) % 60)).padStart(2, '0')}`,
  p3Done: 'The Warden enrages: phase 3 complete.',
} as const;

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 9662 NPC_WARDENS_DEATH01). */
export const STAGE_SEQ = { despawn: 9662 } as const;
