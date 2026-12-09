// Vardorvis, Desert Treasure II post-quest boss, Normal and Awakened (docs/bosses/vardorvis.md). Every id, tile,
// stat and timing with its source: R = recordings (replays/bosses/dt2/OSRS-Vardovis-normal.bin, seven normal kills;
// replays/community/vard/OSRS-Yama-3285-rev234-GridMaster.bin t18741-19022, two awakened fights), C = the cache
// (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim defs, region 4405 collision), W = the OSRS wiki ("Vardorvis",
// "Vardorvis/Strategies"; awakened values labelled W-awakened), P = the helper overlays. UNVERIFIED = no recording or wiki number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export type Mode = 'Awakened' | 'Normal';
export const MODES: readonly Mode[] = ['Awakened', 'Normal'];
export const MODE_OPTION = 'mode';
export const modeOf = (o: Readonly<Record<string, unknown>>): Mode => (o[MODE_OPTION] === 'Normal' ? 'Normal' : 'Awakened');

export const PLANE = 0;
/** Stranglewood ritual site (x 1088-1151, y 3392-3455); the fight is an instance of it (R rebuild_region). */
export const REGION = 4405;
const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/**
 * The 11x11 floor inside the tendril ring (C collision of 4405: open; R the ring locs at fight start; P
 * VardorvisOverlay.roomCuboid). Pillars stand at its edges (C: 1124/1134 x 3416/3420, 1127/1131 x 3413/3423).
 */
export const ROOM = { x0: 1124, x1: 1134, y0: 3413, y1: 3423 } as const;
export const inRoom = (p: Tile): boolean => p.x >= ROOM.x0 && p.x <= ROOM.x1 && p.y >= ROOM.y0 && p.y <= ROOM.y1;
/** The ring the tendrils rise on when he is first attacked: x 1123 / 1135, y 3412 / 3424 (R t51, 48 tiles). */
export const RING = { x0: 1123, x1: 1135, y0: 3412, y1: 3424 } as const;

/** Boss spawn (R npc add, every kill) and where the sim puts the player: two tiles north of him (R t40-50). */
export const BOSS_TILE = t(1128, 3417);
export const PLAYER_START = t(1129, 3420);

export const NPC = {
  boss: 12223, tendril: 12225, head: 12226, axe: 12227, staticAxe: 12229,
} as const;
/** Sizes and base anims (C npc defs). */
export const SIZE = { boss: 2, tendril: 3, head: 1, axe: 3 } as const;
export const BAS = { bossStand: 10337, bossWalk: 10338, tendril: 10363, head: 10348, axe: 10366, staticAxe: 10334 } as const;

export const SEQ = {
  melee: 10340, dash: 10341, entangleStart: 10342, entangleLoop: 10343, entangleEnd: 10344, spawn: 10345, death: 10346,
  tendrilRise: 10364, tendrilThrow: 10365, axeFly: 10366, staticAxeEnd: 10336,
  /** The player while entangled (R 10166 drunk_holditem_ready_merge every tick of the hold). */
  playerHeld: 10166,
} as const;

export const SPOT = {
  headRanged: 2550, headMagic: 2549, projRanged: 2521, projMagic: 2520, spikeWarn: 2510, spikeErupt: 2512,
  ringShort: 2516, ringMed: 2517,
} as const;

/** Ring locs (R t51 loc_add_change_v2, shape 10, rotation 0): 47599 on even ring steps, 47600 on 3 and 9, else 47601. */
export const RING_LOC = { even: 47599, mid: 47600, odd: 47601 } as const;
export const RING_SHAPE = 10;

/** Synths (R synth_sound on the tick of each event) and area sounds (R sound_area: [id, range, delay]). */
export const SOUND = {
  tendril: 7078, spikeErupt: 7145, entangle: 565, entangleLoop: 7099, escape: 2414, head: 3539, headLand: 4015,
} as const;
export const AREA_SOUND = {
  hurt: [7139, 9, 0], spikeWarn: [7154, 10, 0], spikeHit: [7109, 10, 30],
} as const satisfies Record<string, readonly [number, number, number]>;

export const MESSAGES = {
  gaze: "<col=ef0083>Vardorvis' head gazes upon you...</col>",
  entangle: '<col=e00a19>Vardorvis entangles you in some tendrils!</col>',
  escape: '<col=06600c>You manage to escape from the tendrils.</col>',
  bleed: '<col=e00a19>You have started bleeding!',
  injured: "You've been injured and can't use protection prayers!",
} as const;

// ---- stats (W infobox; W-awakened second column) ----

export interface ModeStats {
  readonly hp: number;
  readonly combatLevel: number;
  readonly attack: number;
  readonly strength: number;
  readonly defence: number;
  readonly magic: number;
  /** Melee max hit from full hp to 0 (W: rises as his hp falls, Strength 270-360 / 391-522). */
  readonly meleeMax: readonly [number, number];
  /** Axe max hit (W 35 / W-awakened 96). */
  readonly axeMax: number;
  /** Bleed damage per splat (W 3 / 5; R 3 x6 after t367, 5 at t18783). */
  readonly bleed: number;
  /** Spike max (W 25 / 40; R normal 22, 24, 25, 26, 26). */
  readonly spike: readonly [number, number];
  /** Strangle damage when the spores are not destroyed (W ~25 / ~40; UNVERIFIED range). */
  readonly strangle: readonly [number, number];
  /** Spore window after the overlay opens (W 5 / W-awakened 3 ticks). */
  readonly sporeTicks: number;
}

export const STATS: Readonly<Record<Mode, ModeStats>> = {
  Normal: {
    hp: 700, combatLevel: 784, attack: 280, strength: 270, defence: 215, magic: 215, meleeMax: [32, 43], axeMax: 35, bleed: 3,
    spike: [20, 26], strangle: [20, 30], sporeTicks: 5,
  },
  Awakened: {
    hp: 1400, combatLevel: 1136, attack: 420, strength: 391, defence: 268, magic: 215, meleeMax: [46, 61], axeMax: 96, bleed: 5,
    spike: [32, 40], strangle: [32, 45], sporeTicks: 3,
  },
};

/** Melee max at an hp (W: linear in his remaining hp, UNVERIFIED rounding). */
export const meleeMax = (m: Mode, hp: number): number => {
  const [lo, hi] = STATS[m].meleeMax;
  return lo + Math.floor(((hi - lo) * (STATS[m].hp - Math.max(0, hp))) / STATS[m].hp);
};
/** Protect from Melee cuts his melee by ~75% (W); R normal: prayed melee 0-9 over seven kills. */
export const prayedMelee = (max: number): number => Math.floor(max / 4);

export function bossCombat(m: Mode): NpcCombat {
  const s = STATS[m];
  return {
    hitpoints: s.hp, attack: s.attack, strength: s.strength, defence: s.defence, ranged: 0, magic: s.magic,
    defenceBonus: { stab: 215, slash: 65, crush: 85, magic: 580, ranged: 580 },
    attackBonus: 190, attackBonuses: { melee: 190, ranged: 0, magic: 0 }, attackSpeed: ATTACK_SPEED,
  };
}

export function bossSpawn(m: Mode): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'Vardorvis', combatLevel: STATS[m].combatLevel, tile: BOSS_TILE, size: SIZE.boss,
    standSeq: BAS.bossStand, walkSeq: BAS.bossWalk, orientation: 768, combat: bossCombat(m), boss: true, freezable: false,
  };
}

const NO_COMBAT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
};
/** An unattackable prop npc that never blocks (tendril, head, axe: C no Attack op). */
export function propSpawn(id: number, name: string, tile: Tile, size: number, seq: number, orientation = 0): NpcSpawn {
  return {
    npcId: id, name, combatLevel: 0, tile, size, standSeq: seq, walkSeq: seq, orientation, combat: NO_COMBAT,
    attackable: false, blocksNpcs: false, freezable: false,
  };
}

// ---- the fight's rhythm (R, docs/bosses/vardorvis.md 3) ----

/** An attack every 5 ticks (W, R 7/7 kills). */
export const ATTACK_SPEED = 5;
/** His first attack 2 ticks after the player's first attack anim (R t50 -> t52; not aggressive, W). */
export const FIRST_ATTACK_DELAY = 2;
/** The ring rises the tick after the first attack on him (R t50 -> t51). */
export const RING_DELAY = 1;
/** Melee splat the tick after his anim (R 300+ melee hits). */
export const MELEE_HIT_DELAY = 1;

/**
 * Axe sets: the first 13 ticks after his first attack, then every 13; every 8 once enraged and always in
 * awakened (R normal 52 -> 65, 78, 91, 104 in all seven kills; enraged 353, 361, 369; awakened 18965 -> 18973,
 * 18993, 19001, 19009, 19017).
 */
export const AXE_EVERY = { calm: 13, fast: 8 } as const;
/** Tendril rise -> throw anim next tick -> axe (and static axe) 3 ticks after the rise (R 170/170 tendrils). */
export const AXE_LAUNCH = 3;
/**
 * Tendril SW tiles (size 3) and the way each axe flies (R: the eight seen; corners fly diagonally, edges straight).
 * The axe's SW tile starts 2 steps in from the tendril.
 */
export const TENDRILS: readonly { readonly tile: Tile; readonly dx: number; readonly dy: number }[] = [
  { tile: t(1123, 3422), dx: 1, dy: -1 }, { tile: t(1128, 3422), dx: 0, dy: -1 }, { tile: t(1133, 3422), dx: -1, dy: -1 },
  { tile: t(1123, 3417), dx: 1, dy: 0 }, { tile: t(1133, 3417), dx: -1, dy: 0 },
  { tile: t(1123, 3412), dx: 1, dy: 1 }, { tile: t(1128, 3412), dx: 0, dy: 1 }, { tile: t(1133, 3412), dx: -1, dy: 1 },
];
/** Steps along its way per tick from the launch tick S: S 0, S+1 2, S+2 4, S+3 6, S+4 7, gone S+5 (R). */
export const AXE_PATH = [0, 2, 4, 6, 7] as const;
/**
 * An axe hits whoever stood in its 3x3 at the end of a tick, on the next tick (R t367: both axes of t366 hit the
 * t366 tile; R t18777 awakened). Normal skips the launch footprint (W: safe beside the tendrils as they appear);
 * awakened hits on it too (W-awakened "deal damage upon appearing", R t18776 -> t18777).
 */
export const AXE_FIRST_HIT_STEP: Readonly<Record<Mode, number>> = { Normal: 1, Awakened: 0 };

/**
 * Axes per set by his hp. Normal: two above 525, two or three from 525 to 350 (three 51 times in 93), three below
 * (R 432 sets from 36 kills: the highest three at 522, 12 of 12 from 525 to 549 had two, three in 272 of 272 below
 * 350). Awakened (R 450 sets from 14 fights): two above 1380 [W], three above 1050, four 58 times in 121 from 1050
 * to 700 and 185 times in 213 below 700.
 */
export function axeCount(m: Mode, hp: number, roll: number): number {
  if (m === 'Normal') return hp > 525 ? 2 : hp >= 350 ? 2 + (roll < 51 / 93 ? 1 : 0) : 3;
  if (hp > 1380) return 2;
  if (hp > 1050) return 3;
  return 3 + (roll < (hp >= 700 ? 58 / 121 : 185 / 213) ? 1 : 0);
}

/** Axe sets thrown after a strangle before the next may come (R 44 of 44 gaps were 2 sets or more). */
export const STRANGLE_MIN_SETS = 2;

/** Bleed (W: 5 splats; R t369, 373, 378 then every tick while running): every 4 ticks, the next tick after a move. */
export const BLEED = { first: 2, every: 4, splats: 5 } as const;

/** Enrage below 33% (W 231 of 700; the awakened 4-axe line 462 of 1400). */
export const ENRAGE_SHARE = 0.33;
/** Head gazes and the strangle start below 570 of 700 (W); the awakened line is scaled (UNVERIFIED 1140). */
export const SPECIAL_SHARE = 570 / 700;
/** Awakened heads fire in pairs below 50% (W-awakened), the second a tick after the first (R t18773/74, 18785/86). */
export const PAIR_SHARE = 0.5;

/** A head gaze on an attack tick: 1/3 calm, 1/2 enraged (UNVERIFIED; R normal ~5 of 14 attacks below 570). */
export const HEAD_CHANCE = { calm: 1 / 3, enraged: 1 / 2 } as const;
/** Head projectile (R map_projanim 2520 / 2521): start 15, end 90 cycles, heights 124 -> 96, angle 8. */
export const HEAD_PROJ = { start: 15, end: 90, startHeight: 124, endHeight: 96, slope: 8, progress: 0 } as const;
/** It lands 3 ticks after the head rises (90 cycles; R gaze messages vs the injured messages t18773 -> t18776). */
export const HEAD_LAND = 3;
/** The head sinks 3 ticks after it rose (R npc del). */
export const HEAD_LIFE = 3;
/** Not prayed: 10 prayer points and protection prayers off for 3 ticks (W). */
export const HEAD_DRAIN = 10;
export const HEAD_DISABLE_TICKS = 3;

/** Normal: chance a slot past the gap below is a dash (UNVERIFIED; R ~1 per 2 axe sets). Awakened has no roll. */
export const DASH_CHANCE = 1 / 4;
/**
 * Ticks from the start of one dash to the next (R normal: none closer than 31 in 36 kills; awakened: on his first
 * slot 24 or more after the last, every time in 14 fights).
 */
export const DASH_GAP: Readonly<Record<Mode, number>> = { Normal: 31, Awakened: 24 };
/** Awakened: the first dash is on his first slot this many ticks after the fight starts (R 13 of 14 fights). */
export const AWAKENED_FIRST_DASH = 26;
/**
 * Darts per dash by hp: one above two thirds of his hp, two below, three at 130 or less normal [W] / 200 or less
 * awakened (R normal: single from 500 to 467, no pair above 466, 74 pairs from 466 to 131; awakened: one at 1400 to
 * 939, two at 779 to 419, three at 193 and in 6 of 7 sets at 13% and below, none of 15 from 15% to 25%).
 */
export function dashCount(m: Mode, hp: number): number {
  return hp <= (m === 'Normal' ? 130 : 200) ? 3 : hp <= (STATS[m].hp * 2) / 3 ? 2 : 1;
}
/** Each dart is a tick; his attack follows the last dart (R D 113, 114 -> M 115; W "delays his next attack"). */
export const SPIKE_ERUPT = 3;
/**
 * Spike cracks per dart, relative to the player for a north-south dart, with the map anim delay in cycles (R t113,
 * t114: the two halves of the X; t82 the same turned east-west). The third dart: 5 random tiles of the 5x5 (W).
 */
export const SPIKES: readonly (readonly { readonly dx: number; readonly dy: number; readonly delay: number }[])[] = [
  [{ dx: 1, dy: 2, delay: 3 }, { dx: -1, dy: 1, delay: 3 }, { dx: 0, dy: 0, delay: 6 }, { dx: 1, dy: -1, delay: 9 }, { dx: -1, dy: -2, delay: 12 }],
  [{ dx: 1, dy: -2, delay: 3 }, { dx: -1, dy: -1, delay: 3 }, { dx: 0, dy: 1, delay: 9 }, { dx: 1, dy: 1, delay: 9 }, { dx: -1, dy: 2, delay: 12 }],
];
export const THIRD_DART_DELAYS = [3, 3, 6, 9, 12] as const;

/**
 * Strangle: in place of an axe set (it comes on his next attack slot; the next set 8 ticks later). R: sets 104 ->
 * E 120 -> set 128; 141 -> 157 -> 165. Chance per due set once below SPECIAL_SHARE with STRANGLE_MIN_SETS behind it: 79 of 323 (R 36 kills).
 */
export const STRANGLE_CHANCE = 79 / 323;
export const STRANGLE_NEXT_SET = 8;
/** The spore overlay opens 2 ticks after his anim (R E+2 every time). */
export const SPORES_OPEN = 2;
/** Blood captcha (Auto) escapes this many ticks after the overlay opens (R one-click: 2 or 3). */
export const ESCAPE_AFTER = [2, 3] as const;
/** His next attack: E+5 if you escaped by E+4, else E+10 (R 9/9 normal); awakened E+3 (R 2/2). */
export const AFTER_STRANGLE = { quick: 5, slow: 10, awakened: 3 } as const;

/** Death anim 120 cycles (C); the kill message and drop 4-5 ticks later (R). */
export const DEATH_TICKS = 4;

/** P VardorvisOverlay safeInAwakenedCuboid + safeTileList: the middle 5x5 and the cross through the pillars. */
export function awakenedSafe(p: Tile): boolean {
  if (p.x >= 1127 && p.x <= 1131 && p.y >= 3416 && p.y <= 3420) return true;
  return ((p.y === 3416 || p.y === 3420) && inRoom(p)) || ((p.x === 1127 || p.x === 1131) && inRoom(p));
}

export const roomTiles = (): Tile[] => {
  const out: Tile[] = [];
  for (let y = ROOM.y0; y <= ROOM.y1; y++) for (let x = ROOM.x0; x <= ROOM.x1; x++) out.push(t(x, y));
  return out;
};

/** The 48 ring tiles in order round each side, with their loc id. */
export function ringLocs(): { tile: Tile; id: number }[] {
  const out: { tile: Tile; id: number }[] = [];
  const idAt = (i: number): number => (i % 2 === 0 ? RING_LOC.even : i === 3 || i === 9 ? RING_LOC.mid : RING_LOC.odd);
  const seen = new Set<string>();
  const add = (x: number, y: number, i: number): void => {
    const k = `${x},${y}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ tile: t(x, y), id: idAt(i) });
  };
  for (let i = 0; i <= 12; i++) {
    add(RING.x0, RING.y0 + i, i);
    add(RING.x1, RING.y0 + i, i);
    add(RING.x0 + i, RING.y0, i);
    add(RING.x0 + i, RING.y1, i);
  }
  return out;
}
