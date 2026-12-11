// Duke Sucellus (Ghorrock Prison asylum) numbers. Every value cites docs/bosses/duke.md by section; [REC] values come
// from the recorded kills listed there, [CACHE] from the npc / seq / spotanim defs, [W] from the wiki (Duke Sucellus
// oldid 15385988, Duke Sucellus/Strategies oldid 15381755), "wiki (awakened)" from the wiki's Awakened infobox and
// strategy section, UNVERIFIED = no recording or wiki source.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square 12132, plane 0, real coordinates (duke.md 1). */
export const REGION = 12132;
const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

export type Mode = 'Awakened' | 'Normal';
export const MODES: readonly Mode[] = ['Awakened', 'Normal'];

/** Npc ids [CACHE] (duke.md 0): awake 12191 is both modes (recorded awakened kills show 12191). */
export const NPC = { awake: 12191, asleep: 12167, dead: 12192, vent: 12198, orb: 11708 } as const;

/** Seqs [CACHE] (duke.md 0). The flare and the bile share 10178. */
export const SEQ = {
  stand: 10175,
  melee: 10176,
  magic: 10177,
  spit: 10178,
  wake: 10179,
  gaze: 10180,
  death: 10181,
  deadStand: 10183,
  orbStand: 8652,
  orbWalk: 9542,
  /** Awake prison door eyes (loc anim). */
  eyeIdle: 10185,
} as const;

/** Spotanims [CACHE] (duke.md 0). */
export const SPOT = {
  meleeNpc: 2439,
  /** Icicle spikes on the front row, by distance from its middle: 0 = 2443 (x 3039) .. 3 = 2440 (x 3036 / 3042). */
  spikes: [2443, 2442, 2441, 2440] as const,
  ventSpawn: 2431,
  ventIdle: 2432,
  ventDespawn: 2433,
  magic: 2434,
  magicImpact: 2435,
  spit: 2436,
  bile: 1354,
  frozen: 369,
  orbWarn: 382,
  orbSpawn: 379,
} as const;

/** Area sounds [REC] (duke.md 0): range in tiles. */
export const SOUND = {
  melee: { id: 2707, range: 10 },
  hurt: { id: 7181, range: 9 },
  gas: { id: 3052, range: 3 },
  orb: { id: 6545, range: 4 },
} as const;
/** Synths [REC]: each spit's launch (34/34 Duke-normal spits), the magic impact at the landing (delay 120, 9/9 Duke-Damage). */
export const SYNTH = { spit: 5002, magicImpact: 7197 } as const;
/** Synth sounds of the gaze [REC]: the warning on its seq tick, the eye closing at the check (avoided or not). */
export const GAZE_SYNTH = { warn: 7215, end: 168 } as const;
/** Where the melee and hurt sounds play [REC]. */
export const MELEE_SOUND_TILE = t(3039, 6452);
export const HURT_SOUND_TILE = t(3039, 6455);

/** Bile pool loc, shape 10 rot 1 [REC] (duke.md 6). */
export const POOL_LOC = 30032;
export const POOL_SHAPE = 10;
/** Awake prison door eyes shown from the wake (loc id, tile, rotation) [REC t272]; shape 10. */
export const EYES: readonly { readonly id: number; readonly tile: Tile; readonly rotation: number }[] = [
  { id: 47549, tile: t(3049, 6445), rotation: 1 }, { id: 47547, tile: t(3049, 6441), rotation: 1 }, { id: 47548, tile: t(3049, 6449), rotation: 1 },
  { id: 47549, tile: t(3028, 6449), rotation: 3 }, { id: 47547, tile: t(3028, 6445), rotation: 3 }, { id: 47548, tile: t(3028, 6441), rotation: 3 },
];

export const MESSAGES = {
  awakens: 'Duke Sucellus awakens...',
  gaze: 'Duke Sucellus turns his gaze upon you...',
  avoided: "You manage to avoid Duke Sucellus' gaze.",
  failed: "You failed to avoid Duke Sucellus' gaze.",
  frozen: 'You have been frozen!',
  bile: 'Duke Sucellus covers you in bile. It slowly drips off your body and onto the floor.',
} as const;

// ---- arena (duke.md 1) ----

/** Duke's 7x7 SW tile [REC]. */
export const DUKE_TILE = t(3036, 6452);
export const DUKE_SIZE = 7;
/** The floor in front of him (map collision, region 12132): x 3034..3044, y 6436..6451. */
export const FLOOR = { x0: 3034, x1: 3044, y0: 6436, y1: 6451 } as const;
export const onFloor = (p: Tile): boolean => p.x >= FLOOR.x0 && p.x <= FLOOR.x1 && p.y >= FLOOR.y0 && p.y <= FLOOR.y1;
/** Player start: the recorded tile at the wake, the east end of the spike row [REC t271]. */
export const PLAYER_START = t(3042, 6451);
/** Front row: the 9 tiles touching him on the south side and its diagonals (x 3035..3043, y 6451). */
export const FRONT_ROW_Y = 6451;
export const onFrontRow = (p: Tile): boolean => p.y === FRONT_ROW_Y && p.x >= 3035 && p.x <= 3043;
/** Spike tiles: the 7 tiles under his south edge (x 3036..3042, y 6451) [REC 108/108 melee attacks]. */
export const SPIKE_TILES: readonly Tile[] = [3036, 3037, 3038, 3039, 3040, 3041, 3042].map((x) => t(x, FRONT_ROW_Y));
export const onSpikes = (p: Tile): boolean => p.y === FRONT_ROW_Y && p.x >= 3036 && p.x <= 3042;
export const spikeSpot = (x: number): number => SPOT.spikes[Math.min(3, Math.abs(x - 3039))]!;
/** Icicle reach: the front row only; off it a melee deals no icicle damage [REC 16/16 off-row melees] (duke.md 3.1). */
export const inIcicles = onFrontRow;
/** Off the front row he still swings his melee (a whiff) on this share of standard attacks [REC 16 of 52]; the rule behind it UNVERIFIED. */
export const OFF_ROW_MELEE = 0.3;
/**
 * Gaze-safe tiles: directly south of the pillars either side of him (x 3034..3035 and 3043..3044, y 6451) [REC 24/24
 * avoided on 3035 / 3043 / 3044, 3/3 failed elsewhere]; 3034 is the mirror of 3044 (UNVERIFIED, never recorded).
 */
export const GAZE_SAFE: readonly Tile[] = [3034, 3035, 3043, 3044].map((x) => t(x, FRONT_ROW_Y));
export const gazeSafe = (p: Tile): boolean => GAZE_SAFE.some((s) => s.x === p.x && s.y === p.y);

/** The 9 vents, 3x3 each: SW tiles x 3035/3038/3041, y 6441/6445/6449 [REC] (npc 12198 size 3 [CACHE]). */
export const VENTS: readonly Tile[] = [6449, 6445, 6441].flatMap((y) => [3035, 3038, 3041].map((x) => t(x, y)));
export const ventCentre = (v: Tile): Tile => t(v.x + 1, v.y + 1);
export const inVent = (v: Tile, p: Tile): boolean => p.x >= v.x && p.x <= v.x + 2 && p.y >= v.y && p.y <= v.y + 2;
/**
 * The vent a flare aims at: the one whose centre is nearest the player, skipping vents already erupting (risen before
 * this tick) [REC 25/25 normal second spits, 4/4 awakened volleys] (duke.md 4.2; ties: first in VENTS).
 */
export function nearestVent(p: Tile, skip: readonly Tile[] = []): Tile {
  let best = VENTS[0]!;
  let bd = Infinity;
  for (const v of VENTS) {
    if (skip.some((k) => k.x === v.x && k.y === v.y)) continue;
    const c = ventCentre(v);
    const d = (c.x - p.x) ** 2 + (c.y - p.y) ** 2;
    if (d < bd) [best, bd] = [v, d];
  }
  return best;
}

/** The orb's row and ends (duke.md 7) [REC]. */
export const ORB_ROW = { y: FRONT_ROW_Y, east: 3044, west: 3034 } as const;

// ---- attack cycle (duke.md 2) [REC 10 normal + 4 awakened kills] ----

/** First attack 5 ticks after the wake [REC 10/10]. */
export const FIRST_ATTACK = 5;
/** Attack speed, enraged speed [REC; W 5 / 4]. */
export const SPEED = 5;
export const ENRAGED_SPEED = 4;
/** The attack after a gaze comes 6 ticks after it, enraged too [REC 22/22]. */
export const AFTER_GAZE = 6;
/** Standard attacks between gazes [REC; W "every fifth"]. */
export const GAZE_EVERY = 5;
/** First flare volley after this many standard attacks from the first gaze [REC; W]. */
export const FIRST_FLARE_AFTER = 3;
/** Standard attacks to the next volley, from his hp FLARE_BAND_READ ticks after a volley starts: > 75% 5, > 25% 4, else 3 [REC; W]. */
export function flareEvery(hpShare: number): number {
  return hpShare > 0.75 ? 5 : hpShare > 0.25 ? 4 : 3;
}
/** Volley spits: normal 1 above 50% hp else 2 [REC; W]; awakened 1 at >= 76% else 4 (wiki (awakened); REC 2 volleys of 4). */
export function volleySize(mode: Mode, hpShare: number): number {
  if (mode === 'Normal') return hpShare > 0.5 ? 1 : 2;
  return hpShare >= 0.76 ? 1 : 4;
}
/** Ticks from a spit to the next in a volley: normal 3 [REC]; awakened 3, 2, 2 [REC 2/2 volleys]. */
export const SPIT_GAPS: Readonly<Record<Mode, readonly number[]>> = { Normal: [3], Awakened: [3, 2, 2] };
/**
 * The hp band for the next volley is read 2 ticks after the volley's first spit, so a hit landing just after it counts
 * [REC 1703 t11022: 75.3% on the spit, 68.6% a tick later, the next volley after 4] (duke.md 2).
 */
export const FLARE_BAND_READ = 2;
/** The vent rises 2 ticks after its spit [REC]. */
export const VENT_RISE = 2;
/**
 * Vent: `puffs` gas every 2 ticks from rise + 2, the despawn spot 2 after the last, gone 4 after that [REC t324..344:
 * 7 puffs, +16, +20]. Normal: each later spit of a volley and the enrage take one puff off [REC 12/12 doubles 7 + 6,
 * 7/7 enraged doubles 6 + 5]; awakened volleys keep 7 [REC 4/4 vents of 2 full volleys] (duke.md 4.3).
 */
export const VENT = { firstGas: 2, gasEvery: 2, puffs: 7, despawnAfter: 2, goneAfter: 4 } as const;
export function ventPuffs(mode: Mode, spitIndex: number, enraged: boolean): number {
  return mode === 'Normal' ? VENT.puffs - spitIndex - (enraged ? 1 : 0) : VENT.puffs;
}
/**
 * After the last spit of a volley of 2 or more (or the bile) the next attack comes speed - 1 later; after a single
 * spit a full speed later [REC: Duke-normal kills 5 and 7, 1703 x3 "F5 M5"].
 */
export const AFTER_VOLLEY = -1;
/** Enrage at <= 25% hp: normal 121 [W], awakened 440 (wiki (awakened)). */
export const ENRAGE_HP: Readonly<Record<Mode, number>> = { Normal: 121, Awakened: 440 };

/** Melee: icicles hit at the seq tick, the slam 2 ticks later on the spike tiles of the tick before [REC 148/148]. */
export const SLAM_DELAY = 2;
/**
 * Magic: projectile st 50 et 120, heights 350 > 100, angle 5, progress 32 [REC 9/9 rev 239; rev 226/227 print the
 * heights / 4], the hit 4 ticks after the seq [REC 10/10].
 */
export const MAGIC = { start: 50, end: 120, startHeight: 350, endHeight: 100, slope: 5, progress: 32, hitDelay: 4 } as const;
/** Flare spit: st 20 et 90, heights 350 > 0 from (3039,6453) [REC rev 239]. */
export const SPIT = { start: 20, end: 90, startHeight: 350, endHeight: 0, slope: 5, progress: 32 } as const;
export const SPIT_FROM = t(3039, 6453);
/** Gaze: the safe-tile check and the message at +4 (the tile the tick before), damage and frozen at +5 [REC 27/27]. */
export const GAZE_CHECK = 4;
export const GAZE_HIT = 5;
/** Frozen after a failed gaze: UNVERIFIED (wiki gives 5 ticks for the extremities' gaze). */
export const GAZE_FREEZE = 5;

// ---- bile and orb (awakened only, duke.md 6 and 7) ----

/** Bile: after a 4-spit volley at <= 65% hp (W), the chance it follows is UNVERIFIED (2 of 4 recorded volleys). */
export const BILE = { maxShare: 0.65, chance: 0.5, afterSpit: 3, poolsFrom: 1, poolsUntil: 8, clearAt: 9 } as const;
/** Bile 1354: st 32, heights 128 > 160 (rev 227 prints 32 > 40), et 46 + 5 a tile from his footprint [REC 2/2: 51 at 1, 91 at 9]. */
export const BILE_PROJ = { start: 32, endBase: 46, endPerTile: 5, startHeight: 128, endHeight: 160, slope: 0, progress: 32 } as const;
/** Orb: from <= 32% hp (W; REC first at 30% / 29%); warning 3 ticks before each pass, one tile a tick, 11 ticks a pass. */
export const ORB = { fromShare: 0.32, warn: 3, passTicks: 11 } as const;

// ---- damage (duke.md 3-7) ----

export interface Damage {
  readonly icicle: readonly [number, number];
  readonly iciclePrayed: number;
  readonly slam: number;
  readonly slamPrayed: readonly [number, number];
  readonly magic: number;
  readonly magicPrayed: number;
  readonly gaze: readonly [number, number];
  readonly gas: readonly [number, number];
  readonly pool: readonly [number, number];
  readonly orb: number;
}
/**
 * Normal: icicle 11 [W] / 5 prayed [REC 141 prayed hits, uniform 0..5; W], slam 56 [W] / 13..42 prayed [REC min of 10, W max], magic 48
 * [W] / prayed 24 UNVERIFIED (awakened ratio 36/71), gaze 80 [REC min of 4]..101 [W], gas 10..12 [REC 11/11].
 * Awakened (wiki (awakened)): icicle 12 [REC max of 26 unprayed], slam 81, magic 71 / 36 prayed [W], gaze 80..121,
 * gas 24..27 [W ~26-27; REC 11-12 under a slayer helmet, 6 hits], icicle prayed 5 and slam prayed 13..61 UNVERIFIED (the
 * normal value / ratio); pool 8..12 [REC 8-11, W 9-12]; orb 27 [W].
 */
export const DAMAGE: Readonly<Record<Mode, Damage>> = {
  Normal: { icicle: [0, 11], iciclePrayed: 5, slam: 56, slamPrayed: [13, 42], magic: 48, magicPrayed: 24, gaze: [80, 101], gas: [10, 12], pool: [8, 12], orb: 27 },
  Awakened: { icicle: [0, 12], iciclePrayed: 5, slam: 81, slamPrayed: [13, 61], magic: 71, magicPrayed: 36, gaze: [80, 121], gas: [24, 27], pool: [8, 12], orb: 27 },
};

// ---- stats (duke.md 8) ----

/** Levels and bonuses [W; wiki (awakened)]: hp, att, str, def, mag; slash defence 45 / 65. */
const STATS: Readonly<Record<Mode, { hp: number; att: number; str: number; def: number; mag: number; slash: number; level: number }>> = {
  Normal: { hp: 485, att: 300, str: 345, def: 275, mag: 310, slash: 45, level: 758 },
  Awakened: { hp: 1697, att: 435, str: 500, def: 316, mag: 465, slash: 65, level: 1099 },
};
export const maxHp = (mode: Mode): number => STATS[mode].hp;

function combat(mode: Mode): NpcCombat {
  const s = STATS[mode];
  return {
    hitpoints: s.hp, attack: s.att, strength: s.str, defence: s.def, ranged: 0, magic: s.mag,
    defenceBonus: { stab: 255, slash: s.slash, crush: 190, magic: 440, ranged: 320 },
    attackBonus: 200, attackBonuses: { melee: 200, ranged: 0, magic: 150 }, attackSpeed: SPEED,
  };
}

export function dukeSpawn(mode: Mode, dead = false): NpcSpawn {
  return {
    npcId: dead ? NPC.dead : NPC.awake, name: 'Duke Sucellus', combatLevel: STATS[mode].level, tile: DUKE_TILE, size: DUKE_SIZE,
    standSeq: dead ? SEQ.deadStand : SEQ.stand, walkSeq: dead ? SEQ.deadStand : SEQ.stand, orientation: 0, combat: combat(mode),
    boss: !dead, attackable: !dead, freezable: false, ...(dead ? { hp: 0 } : {}),
  };
}

const PROP: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
};
export function ventSpawn(tile: Tile): NpcSpawn {
  return { npcId: NPC.vent, name: 'Vent', combatLevel: 0, tile, size: 3, standSeq: -1, walkSeq: -1, orientation: 0, combat: PROP, attackable: false, blocksNpcs: false };
}
export function orbSpawn(tile: Tile): NpcSpawn {
  return { npcId: NPC.orb, name: 'Orb of Darkness', combatLevel: 0, tile, size: 1, standSeq: SEQ.orbStand, walkSeq: SEQ.orbWalk, orientation: 0, combat: PROP, attackable: false, blocksNpcs: false };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 10179 NPC_DUKE_SUCELLUS01_WAKE_UP_01, 10181 NPC_DUKE_SUCELLUS01_DEATH_01). */
export const STAGE_SEQ = { spawn: 10179, despawn: 10181 } as const;
