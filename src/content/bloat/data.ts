// The Pestilent Bloat (Theatre of Blood, room 2) numbers. Every value cites docs/bosses/bloat.md by section;
// [REC] = the 12 recorded rooms listed there, [CACHE] = npc / seq / spotanim defs and the map, [W] = the wiki
// (Pestilent Bloat page), UNVERIFIED = no recording or wiki source.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square 13125, plane 0, template coordinates (bloat.md 1). Plane 1 holds the wall tops and the chains. */
export const REGION = 13125;
export const PLANE = 0;
export const PLANES: readonly number[] = [0, 1];

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

export type Mode = 'Normal' | 'Hard';
export const MODES: readonly Mode[] = ['Normal', 'Hard'];
/** Party size labels of the setup choice, index + 1 = players. */
export const PARTY_LABELS = ['Solo', 'Duo', 'Trio', '4-man', '5-man'] as const;

/** Npc ids [CACHE]: one form per mode, size 5 (bloat.md 0). Entry mode (10812) is not built. */
export const NPC: Readonly<Record<Mode, number>> = { Normal: 8359, Hard: 10813 };
export const ENTRY_NPC = 10812;
export const SIZE = 5;
/** Combat levels [CACHE]: normal 870, hard 1044. */
export const COMBAT_LEVEL: Readonly<Record<Mode, number>> = { Normal: 870, Hard: 1044 };

/** Seqs [CACHE] (bloat.md 0): stand, walk, shut down (990 cycles = 33 ticks, the stomp inside), death. */
export const SEQ = { ready: 8080, walk: 8081, sleep: 8082, death: 8085 } as const;

/** Spotanims [CACHE] (bloat.md 0). */
export const SPOT = {
  fliesLarge: 1568,
  fliesSmall: 1569,
  /** Falling flesh, one of four models picked per tile (each about a quarter of 3,889 [REC]). */
  flesh: [1570, 1571, 1572, 1573] as const,
  stunned: 1575,
  splat: 1576,
} as const;

/** Area sounds [REC] (bloat.md 0): stomp range 16, splat range 6, one of six fly sounds on the target, range 8. */
export const SOUND = { stomp: 3752, splat: 3308, flies: [3983, 3544, 3951, 3945, 4016, 3954] as const } as const;
export const SOUND_RANGE = { stomp: 16, splat: 6, flies: 8 } as const;

/** Boss HUD varbits [REC]: type 1 from the entry, value permille, max 1000. */
export const VARBIT = { type: 6447, value: 6448, max: 6449 } as const;

export const MESSAGES = {
  complete: (mode: Mode): string => `Wave 'The Pestilent Bloat' (${mode} Mode) complete!`,
  /** On a flesh hit [REC 7/7]. */
  stunned: "You've been stunned!",
} as const;

// ---- room (bloat.md 1) ----

/** The walkable floor: a 16x16 square round the tank [CACHE map]. */
export const ROOM = { x0: 3288, x1: 3303, y0: 4440, y1: 4455 } as const;
/** The tank in the middle: 6x6, blocks movement and line of sight [CACHE map]. */
export const TANK = { x0: 3293, x1: 3298, y0: 4445, y1: 4450 } as const;
export const inRoom = (p: Tile): boolean => p.x >= ROOM.x0 && p.x <= ROOM.x1 && p.y >= ROOM.y0 && p.y <= ROOM.y1;
export const inTank = (p: Tile): boolean => p.x >= TANK.x0 && p.x <= TANK.x1 && p.y >= TANK.y0 && p.y <= TANK.y1;
/** The east barrier players pass through [REC TOB-1 t656 click, t659 inside]; solid in the map, freed at start. */
export const BARRIER_TILE = t(3304, 4446);
/** Outside the barrier, where the recorder waited for him to pass [REC TOB-1 t653 (3305,4447)]. */
export const PLAYER_START = t(3306, 4447);

/** Every floor tile off the tank: the 220 tiles flesh falls on [REC 3,889 flesh tiles, none on the tank]. */
export function ringTiles(): Tile[] {
  const out: Tile[] = [];
  for (let y = ROOM.y0; y <= ROOM.y1; y++) for (let x = ROOM.x0; x <= ROOM.x1; x++) if (!inTank(t(x, y))) out.push(t(x, y));
  return out;
}

/**
 * His fixed loop [REC]: the SW tile runs round x 3288..3299, y 4440..4451 (the 5x5 hugs the tank). Index 0 is the
 * SW corner and the list goes clockwise (north up the west side first); 44 tiles, corners every 11.
 */
export const LOOP = { x0: 3288, x1: 3299, y0: 4440, y1: 4451 } as const;
export const SIDE = LOOP.x1 - LOOP.x0;
export const LOOP_LENGTH = 4 * SIDE;
export function loopTile(i: number): Tile {
  const k = ((i % LOOP_LENGTH) + LOOP_LENGTH) % LOOP_LENGTH;
  if (k <= SIDE) return t(LOOP.x0, LOOP.y0 + k);
  if (k <= 2 * SIDE) return t(LOOP.x0 + (k - SIDE), LOOP.y1);
  if (k <= 3 * SIDE) return t(LOOP.x1, LOOP.y1 - (k - 2 * SIDE));
  return t(LOOP.x1 - (k - 3 * SIDE), LOOP.y0);
}
export const loopIndex = (p: Tile): number => {
  for (let i = 0; i < LOOP_LENGTH; i++) { const q = loopTile(i); if (q.x === p.x && q.y === p.y) return i; }
  return -1;
};
export const isCorner = (i: number): boolean => ((i % SIDE) + SIDE) % SIDE === 0;
/** Fresh rooms start him at (3299,4445) heading north or south [REC 7 of 12; the rest loaded him mid-walk]. */
export const SPAWN_TILE = t(3299, 4445);

export const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Chebyshev distance from a tile to his 5x5 (0 = under him). */
export function distToBloat(sw: Tile, p: Tile): number {
  const dx = Math.max(sw.x - p.x, 0, p.x - (sw.x + SIZE - 1));
  const dy = Math.max(sw.y - p.y, 0, p.y - (sw.y + SIZE - 1));
  return Math.max(dx, dy);
}

/** Tiles of his side(s) facing a target (bloat.md 3: the flies' line of sight is checked from each). */
export function facingSide(sw: Tile, p: Tile): Tile[] {
  const out: Tile[] = [];
  const x1 = sw.x + SIZE - 1;
  const y1 = sw.y + SIZE - 1;
  const add = (x: number, y: number): void => { if (!out.some((q) => q.x === x && q.y === y)) out.push(t(x, y)); };
  if (p.x < sw.x) for (let y = sw.y; y <= y1; y++) add(sw.x, y);
  if (p.x > x1) for (let y = sw.y; y <= y1; y++) add(x1, y);
  if (p.y < sw.y) for (let x = sw.x; x <= x1; x++) add(x, sw.y);
  if (p.y > y1) for (let x = sw.x; x <= x1; x++) add(x, y1);
  return out.sort((a, b) => cheb(a, p) - cheb(b, p));
}

// ---- hit points (bloat.md 6) ----

/** Full hp [CACHE]: normal 2000, hard 2400. */
export const BASE_HP: Readonly<Record<Mode, number>> = { Normal: 2000, Hard: 2400 };
/**
 * Party scaling by size 1..5: 1500 in 8 normal rooms, 1750 in the 4-man, 2400 in two hard 5-mans, 1800 in two
 * hard trios [REC]. Solo and duo at 75% as the raid's other rooms (UNVERIFIED for this room).
 */
export const PARTY_SCALE: readonly number[] = [0.75, 0.75, 0.75, 0.875, 1];
export const hpFor = (mode: Mode, party: number): number => Math.round(BASE_HP[mode] * PARTY_SCALE[party - 1]!);

// ---- walk and shut down (bloat.md 2) ----

/** First shut down 37..44 ticks after the first player passes the barrier [REC 12/12]. */
export const FIRST_DOWN = [37, 44] as const;
/** Later shut downs 35..43 ticks after he wakes [REC 11 walks with no late turn]. */
export const NEXT_DOWN = [35, 43] as const;
/** He never shuts down within 5 ticks of a turn [W; REC 6 walks ended 5..6 ticks after one]. */
export const TURN_LOCK = 5;
/** Asleep 33 ticks (seq 8082's length [CACHE]); he moves again on the 33rd tick [REC 13/13]. */
export const SLEEP_TICKS = 33;
/** The stomp: 30 ticks into the shut down [REC 13/13 sound 3752], damage on the next tick [REC 5/5]. */
export const STOMP_AT = 30;
export const STOMP_HIT_DELAY = 1;
/**
 * Players within 3 tiles of his 5x5 on the stomp tick are hit [REC 5 hits at 1..3, misses at 4..8]. Every recorded
 * miss inside the room was also behind the tank, so a line-of-sight rule fits as well (UNVERIFIED).
 */
export const STOMP_RADIUS = 3;

/** Turns: eligible this many ticks after the entry or the last turn [W: 32 normal, 16 hard; REC min 16 in hard]. */
export const TURN_ELIGIBLE: Readonly<Record<Mode, number>> = { Normal: 32, Hard: 16 };
/**
 * Chance per eligible walking tick that he turns round, fitted (UNVERIFIED): normal 10 turns in 329 eligible
 * walking ticks, hard 19 in 194 [REC].
 */
export const TURN_CHANCE: Readonly<Record<Mode, number>> = { Normal: 1 / 33, Hard: 1 / 10 };
/** After a turn he walks this many ticks before running again [REC 10 of 12 turns; 4 in 2]. */
export const WALK_AFTER_TURN = 3;
/** Speed by hp permille [W]: above 600 walk, 400..600 run, below 400 each attack on him swaps walk / run. */
export const RUN_BELOW = 600;
export const SWAP_BELOW = 400;

// ---- flies (bloat.md 3) ----

/** Every tick he moves and sees you: one hit, landing that tick [REC 119 of 137 same tick, 17 a tick later]. */
export const FLIES = { start: 0, end: 30, startHeight: 0, endHeight: 0, slope: 0, progress: 12 } as const;
/** Fly damage [W: 10-20; protect from missiles takes 25% off]. */
export const FLIES_DAMAGE = [10, 20] as const;
export const FLIES_PRAYED = [7, 15] as const;

// ---- falling flesh (bloat.md 4) ----

/**
 * Tiles per volley: 16 different tiles, none from the previous volley [REC 0 shared in 232 of 235 volleys; 16 tiles
 * in 187 of 247, 15 in 57, 14 in 3, the short ones unexplained]. Normal mode forgets the last volley over a shut
 * down (the 3 that shared tiles came after one).
 */
export const FLESH_COUNT = 16;
/** Splat (and the hit) 3 ticks after the fall starts [REC 247/247]. */
export const FLESH_FALL = 3;
/** Volley interval [REC]: 6 ticks, 4 below 40% hp. */
export const FLESH_EVERY = 6;
export const FLESH_EVERY_LOW = 4;
export const FLESH_LOW_BELOW = 400;
/** Normal mode: flesh only while he walks, from his first drop below 90% hp [W; REC]. */
export const FLESH_FROM = 900;
/** Flesh damage [W: 30-50]; recorded 23..40 on league worlds (bloat.md 4). */
export const FLESH_DAMAGE = [30, 50] as const;
/** Stunned through the splat tick + 3: the recorder's next step came 4 ticks later [REC 3 of 6]. */
export const STUN_TICKS = 3;

// ---- stomp, death (bloat.md 2.3, 5) ----

/** Stomp damage [W: 40-80]; recorded 35..66 on league worlds. Can be tick-eaten [W]. */
export const STOMP_DAMAGE = [40, 80] as const;
/** Death: seq 8085, gone 3 ticks later [REC TOB-1 t811 -> t814]. */
export const DESPAWN_AFTER_DEATH = 3;

/**
 * A virtual teammate's hit while he is down: 0..50 every 5 ticks, about 5 a tick, so a 4-man takes about the
 * recorded 590..730 hp per shut down (TOB-1). UNVERIFIED per player.
 */
export const TEAM_HIT = { every: 5, max: 50 } as const;

// ---- stats [CACHE] levels, [W] bonuses ----

function combat(hitpoints: number): NpcCombat {
  return {
    hitpoints, attack: 250, strength: 340, defence: 100, ranged: 180, magic: 150,
    defenceBonus: { stab: 40, slash: 20, crush: 40, magic: 600, ranged: 800 }, attackBonus: 180, attackSpeed: 1,
  };
}

export function bloatSpawn(mode: Mode, hitpoints: number, tile: Tile): NpcSpawn {
  return {
    npcId: NPC[mode], name: 'Pestilent Bloat', combatLevel: COMBAT_LEVEL[mode], tile, size: SIZE,
    standSeq: SEQ.ready, walkSeq: SEQ.walk, orientation: 0, combat: combat(hitpoints), boss: true, freezable: false,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 8085 TOB_BLOAT_DEATH). */
export const STAGE_SEQ = { despawn: 8085 } as const;
