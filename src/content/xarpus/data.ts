// Xarpus (Theatre of Blood, room 5) numbers. Every value cites docs/bosses/xarpus.md by section; [REC] values come
// from the 44 recorded kills listed there, [CACHE] from the npc / seq / loc defs, [W] from the wiki (Xarpus oldid
// 15315550), UNVERIFIED = no recording or wiki source.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square 12612, plane 1, real coordinates (xarpus.md 1). */
export const REGION = 12612;
export const PLANE = 1;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

export type Mode = 'Normal' | 'Hard' | 'Entry';
export const MODES: readonly Mode[] = ['Normal', 'Hard', 'Entry'];
/** Party size labels of the setup choice, index + 1 = players. */
export const PARTY_LABELS = ['Solo', 'Duo', 'Trio', '4-man', '5-man'] as const;

/** Npc ids per mode (xarpus.md 0): static (before the fight), feeding (P1), combat (P2 + P3), death. */
export const NPC = {
  Normal: { static: 8338, feeding: 8339, combat: 8340, death: 8341 },
  Entry: { static: 10766, feeding: 10767, combat: 10768, death: 10769 },
  Hard: { static: 10770, feeding: 10771, combat: 10772, death: 10773 },
} as const;
export const ALL_NPCS: readonly number[] = MODES.flatMap((m) => Object.values(NPC[m]));
/** Combat levels: normal 960, hard 1160, entry 331 [CACHE]. */
export const COMBAT_LEVEL: Readonly<Record<Mode, number>> = { Normal: 960, Hard: 1160, Entry: 331 };

/** Seqs [CACHE] (xarpus.md 0). stand: 8060 P0/P1 forms, 8058 combat form. */
export const SEQ = {
  standFeeding: 8060,
  standCombat: 8058,
  flyUp: 8061,
  spit: 8059,
  deathA: 8062,
  deathB: 8063,
  exhumeLoop: 8065,
  poolLoop: 8068,
} as const;

/** Spotanims (xarpus.md 0). */
export const SPOT = {
  orb: 1550,
  exhumeEnd: 1549,
  spit: 1555,
  splash: 1556,
  /** Pool end by pool rotation 0..3. */
  poolEnd: [1551, 1552, 1553, 1554] as const,
  guano: 1557,
} as const;

/** Locs (xarpus.md 0): exhume and pool are shape 22. */
export const LOC = { exhume: 32743, pool: 32744 } as const;
export const LOC_SHAPE = 22;

/** Area sounds (xarpus.md 0). */
export const SOUND = {
  exhume: 3230,
  exhumeEnd: 3995,
  orb: 3231,
  heal: 3956,
  pool: 4005,
  splashOnPool: 3944,
  screech: 4007,
  retaliate: 604,
  guano: 2285,
  death: 3549,
} as const;
/** Area sound ranges as recorded (xarpus.md 0): floor sounds 7, heal 12, screech 15, retaliation 8, guano 4, death 10. */
export const SOUND_RANGE: Readonly<Record<keyof typeof SOUND, number>> = {
  exhume: 7, exhumeEnd: 7, orb: 7, heal: 12, pool: 7, splashOnPool: 7, screech: 15, retaliate: 8, guano: 4, death: 10,
};
/** Guano sound delay in cycles (xarpus.md 3.5). */
export const GUANO_SOUND_DELAY = 20;

/** Boss HUD varbits (xarpus.md 0). */
export const VARBIT = { type: 6447, value: 6448, max: 6449 } as const;

export const MESSAGES = {
  screechSay: 'Screeeeech!',
  screech: 'Xarpus begins to stare intently.',
  retaliate: '<col=bf0000>Xarpus is staring in your direction and retaliates with a powerful attack!</col>',
  poisoned: 'You have been poisoned!',
  overheal: 'An Exhumed healed Xarpus more than twice.',
  complete: (mode: Mode): string => `Wave 'Xarpus' (${mode === 'Entry' ? 'Entry' : mode === 'Hard' ? 'Hard' : 'Normal'} Mode) complete!`,
} as const;

// ---- arena (xarpus.md 1) ----

/** The 15x15 floor. */
export const ARENA = { x0: 3163, x1: 3177, y0: 4380, y1: 4394 } as const;
export const inArena = (x: number, y: number): boolean => x >= ARENA.x0 && x <= ARENA.x1 && y >= ARENA.y0 && y <= ARENA.y1;
/** The fight starts when a player stands on this row (xarpus.md 1). */
export const ENTRANCE_ROW = 4380;
/** HM pre-pools leave these six entrance tiles (xarpus.md 2.4). */
export const ENTRANCE: readonly Tile[] = [3169, 3170, 3171].flatMap((x) => [t(x, 4380), t(x, 4381)]);
/** Corridor start; (3170,4379) is a solid tile in the map we load (the room barrier) and is freed at start. */
export const PLAYER_START = t(3170, 4377);
export const BARRIER_TILE = t(3170, 4379);

/** P0/P1 form: size 3 [CACHE] at (3169,4386); P2/P3 form: size 5 at (3168,4385) after the telejump. */
export const FEEDING_TILE = t(3169, 4386);
export const COMBAT_TILE = t(3168, 4385);
export const FEEDING_SIZE = 3;
export const COMBAT_SIZE = 5;
/** Every projectile starts here; quadrants split here. */
export const CENTRE = t(3170, 4387);

export const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Inside the combat 5x5 (centre +-2). */
export const underBoss = (p: Tile): boolean => Math.abs(p.x - CENTRE.x) <= 2 && Math.abs(p.y - CENTRE.y) <= 2;
/** Exhumes and pools never land on the 5x5 except its corners (xarpus.md 1). */
export const offBoss = (p: Tile): boolean => !underBoss(p) || (Math.abs(p.x - CENTRE.x) === 2 && Math.abs(p.y - CENTRE.y) === 2);

export function arenaTiles(): Tile[] {
  const out: Tile[] = [];
  for (let y = ARENA.y0; y <= ARENA.y1; y++) for (let x = ARENA.x0; x <= ARENA.x1; x++) out.push(t(x, y));
  return out;
}

/** HM opening pools: the outer two rings minus the six entrance tiles = 98 tiles (xarpus.md 2.4). */
export function hardPrePools(): Tile[] {
  return arenaTiles().filter((p) => {
    const ring = Math.min(p.x - ARENA.x0, ARENA.x1 - p.x, p.y - ARENA.y0, ARENA.y1 - p.y);
    return ring <= 1 && !ENTRANCE.some((e) => e.x === p.x && e.y === p.y);
  });
}

/** Pool loc rotation = quadrant round the centre: 0 SE, 1 SW, 2 NW, 3 NE (east = x >= 3170, north = y > 4387). */
export function poolRotation(p: Tile): number {
  const east = p.x >= CENTRE.x;
  const north = p.y > CENTRE.y;
  return north ? (east ? 3 : 2) : east ? 0 : 1;
}

// ---- scaling (xarpus.md 2.1, 2.2) ----

/**
 * Start hp by mode and party 1..5 [REC]. UNVERIFIED: normal 5 (wiki 5,000), hard 1/2/4 (6000 x scale),
 * entry 3-5 (extended from 520 / 988).
 */
export const START_HP: Readonly<Record<Mode, readonly number[]>> = {
  Normal: [3752, 3751, 3751, 4376, 5001],
  Hard: [4502, 4502, 4502, 5252, 6002],
  Entry: [520, 988, 1456, 1924, 2392],
};
/** Heal per orb by party 1..5 [REC]; entry 6 at 1 and 2 (3-5 UNVERIFIED). Normal 5 = HM 5 (UNVERIFIED). */
export const HEAL: Readonly<Record<Mode, readonly number[]>> = {
  Normal: [20, 16, 12, 9, 8],
  Hard: [20, 16, 12, 9, 8],
  Entry: [6, 6, 6, 6, 6],
};
/** Exhumes by party 1..5 [REC]; normal 5 and hard 1/2 from a client plugin's table (UNVERIFIED). */
export const EXHUMES: Readonly<Record<Mode, readonly number[]>> = {
  Normal: [7, 9, 12, 15, 18],
  Hard: [9, 13, 16, 20, 24],
  Entry: [7, 9, 12, 15, 18],
};
/** Ticks between exhumes by party 1..5 [REC]; normal 5 UNVERIFIED (4). Hard is 4 at every size. */
export const EXHUME_INTERVAL: Readonly<Record<Mode, readonly number[]>> = {
  Normal: [12, 8, 8, 4, 4],
  Hard: [4, 4, 4, 4, 4],
  Entry: [12, 8, 8, 4, 4],
};

/**
 * Heal orbs landed before P2, median of the recorded kills by party 1..5 [REC 2 / 21 / 13 / 5 / 3 kills]: "Start
 * at phase 2" begins at the start hp plus these heals (xarpus.md 3.0).
 */
export const P2_START_ORBS: readonly number[] = [16, 21, 11, 32, 16];
export const p2StartHp = (mode: Mode, party: number): number => START_HP[mode][party - 1]! + P2_START_ORBS[party - 1]! * HEAL[mode][party - 1]!;
/**
 * A scythe player's tile as he flies up: beside his west side, middle row; on each spit they step 2 west by the
 * pick tick and back in after it (xarpus.md 3.0).
 */
export const P2_MELEE_TILE = t(3167, 4387);

/** Per-mode exhume timings (xarpus.md 2.2, 2.3): first at start + [first0, first1], fires +3..+fireEnd, life. */
export const EXHUME = {
  Normal: { first0: 8, first1: 11, fireFrom: 3, fireTo: 10, life: 11, p2After: 20 },
  Entry: { first0: 8, first1: 11, fireFrom: 3, fireTo: 10, life: 11, p2After: 20 },
  Hard: { first0: 8, first1: 12, fireFrom: 3, fireTo: 8, life: 9, p2After: 16 },
} as const;
export const maxFires = (m: Mode): number => EXHUME[m].fireTo - EXHUME[m].fireFrom + 1;

/** Heal orb flight (xarpus.md 2.3): endtime 10 x distance; heal lands at fire + floor(end/30) + 1. */
export const ORB = { start: 0, perTile: 10, startHeight: 0, endHeight: 270, slope: 50, progress: 0 } as const;
export const orbHealDelay = (d: number): number => Math.floor((ORB.perTile * d) / 30) + 1;
/** Exhume loop anim starts 1 tick after the loc appears. */
export const LOC_ANIM_DELAY = 30;

// ---- P2 (xarpus.md 3) ----

/** First spit at P2 + 9, then every 4 [REC 44/44]; the target is picked the tick before. */
export const FIRST_SPIT = 9;
export const SPIT_EVERY = 4;
/** Spit flight: start 30, end 30 x max(2, d - 1) [REC 584/584]. */
export const SPIT = { start: 30, startHeight: 400, endHeight: 0, slope: 16, progress: 32 } as const;
export const spitTicks = (d: number): number => Math.max(2, d - 1);
/** Bounce flight: start 15, end 30 x (d + 1) [REC 1163/1163]. */
export const BOUNCE = { start: 15, startHeight: 0, endHeight: 0, slope: 45, progress: 0 } as const;
export const bounceTicks = (d: number): number => Math.max(1, d) + 1;
/** Two bounces on 46% of landings, else one [REC 264/575]; entry: never two (solo none). */
export const TWO_BOUNCE_CHANCE = 0.46;
/** HM opening spits: start 30, end 90 for every tile, land 3 ticks after the start [REC] (xarpus.md 2.4). */
export const PRE_POOL_TICKS = 3;
/** Guano pair from the centre at the player under him [REC] (xarpus.md 3.5). */
export const GUANO = [
  { start: 0, end: 20, startHeight: 160, endHeight: 96 },
  { start: 10, end: 30, startHeight: 150, endHeight: 96 },
] as const;

/** Damage ranges seen (xarpus.md 3.2, 3.4, 3.5, 4.3); hard and entry pool and splash values UNVERIFIED. */
export const DAMAGE: Readonly<Record<Mode, { splash: readonly [number, number]; pool: readonly [number, number]; retaliate: readonly [number, number]; guano: readonly [number, number]; poison: number }>> = {
  Normal: { splash: [3, 8], pool: [3, 9], retaliate: [37, 72], guano: [0, 3], poison: 3 },
  Hard: { splash: [3, 8], pool: [3, 9], retaliate: [28, 74], guano: [0, 3], poison: 3 },
  Entry: { splash: [1, 4], pool: [1, 4], retaliate: [25, 40], guano: [0, 2], poison: 2 },
};
/** Pool hit lands 2 ticks after the tick a player ended on it [REC 11/13]. */
export const POOL_HIT_DELAY = 2;
/** Poison: a hit every 30 ticks after the first (xarpus.md 3.4); its damage is UNVERIFIED. */
export const POISON_INTERVAL = 30;

/**
 * A virtual teammate's hit: 0..max every `every` ticks, about 5.6 a tick, so a team clears P2 + P3 in about the
 * recorded time (OSRS-TOB-1 4-man: xform 1881 to death 2082 on ~4500 hp). UNVERIFIED per player.
 */
export const TEAM_HIT = { every: 5, max: 56 } as const;

// ---- P3 (xarpus.md 4) ----

/** P3 when hp <= this share of the P2-start hp on a pick slot [REC 44/44]. */
export const P3_SHARE = 1 / 3;
/** First stare 8 ticks after the screech, then a new direction every 8 [REC 9/9]. */
export const STARE_FIRST = 8;
export const STARE_EVERY = 8;

export type Quadrant = 'NW' | 'NE' | 'SW' | 'SE';
export const QUADRANTS: readonly Quadrant[] = ['NW', 'NE', 'SW', 'SE'];
/** Face points: the SW tile +-20 (xarpus.md 4.2). */
export const STARE_FACE: Readonly<Record<Quadrant, Tile>> = {
  NW: t(3148, 4405), NE: t(3188, 4405), SW: t(3148, 4365), SE: t(3188, 4365),
};
/** Quadrant 8x8 boxes; the centre row and column belong to both neighbours. */
export function inQuadrant(q: Quadrant, p: Tile): boolean {
  const west = q === 'NW' || q === 'SW';
  const north = q === 'NW' || q === 'NE';
  const xOk = west ? p.x >= ARENA.x0 && p.x <= CENTRE.x : p.x >= CENTRE.x && p.x <= ARENA.x1;
  const yOk = north ? p.y >= CENTRE.y && p.y <= ARENA.y1 : p.y >= ARENA.y0 && p.y <= CENTRE.y;
  return xOk && yOk;
}
export function quadrantOf(p: Tile): Quadrant {
  const west = p.x < CENTRE.x;
  const north = p.y > CENTRE.y;
  return north ? (west ? 'NW' : 'NE') : west ? 'SW' : 'SE';
}

/** Retaliation flight end by distance: d <= 3 25, 4 30, 5 60, 6 90, 7 120 [REC]; hit at seq + floor(end/30) + 1. */
export function retaliateEnd(d: number): number {
  if (d <= 3) return 25;
  if (d === 4) return 30;
  return 30 * (d - 3);
}
export const retaliateHitDelay = (d: number): number => Math.floor(retaliateEnd(d) / 30) + 1;
/**
 * Retaliation seq, spit start and sound share one delay: 1 cycle at d <= 4, 2 beyond [REC 12/12, d 4-7; d <= 3
 * UNVERIFIED]. Spit heights 350 -> 80; spot 1556 at height 80 on the player on the cast tick (xarpus.md 4.3).
 */
export const retaliateDelay = (d: number): number => (d <= 4 ? 1 : 2);
export const RETALIATE = { startHeight: 350, endHeight: 80, splashHeight: 80 } as const;

/** Death: 8062 at T-1 (the killing hit), 8063 + death form at T, removed at T+3 (xarpus.md 5). */
export const DEATH_FORM_DELAY = 1;
export const DESPAWN_AFTER_DEATH = 3;

// ---- stats (xarpus.md 8): levels [CACHE], bonuses [W] ----

function combat(mode: Mode, hitpoints: number): NpcCombat {
  const lv = mode === 'Hard' ? { defence: 200, magic: 220, ranged: 100 } : mode === 'Entry' ? { defence: 100, magic: 80, ranged: 50 } : { defence: 250, magic: 220, ranged: 100 };
  const rangedDef = mode === 'Entry' ? 100 : 160;
  return {
    hitpoints, attack: 1, strength: 1, ...lv,
    defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: rangedDef }, attackBonus: 0, attackSpeed: SPIT_EVERY,
  };
}

export function xarpusSpawn(mode: Mode, form: 'static' | 'feeding' | 'combat' | 'death', hitpoints: number, hp: number): NpcSpawn {
  const p2 = form === 'combat' || form === 'death';
  return {
    npcId: NPC[mode][form], name: 'Xarpus', combatLevel: COMBAT_LEVEL[mode], tile: p2 ? COMBAT_TILE : FEEDING_TILE,
    size: p2 ? COMBAT_SIZE : FEEDING_SIZE, standSeq: p2 ? SEQ.standCombat : SEQ.standFeeding, walkSeq: p2 ? SEQ.standCombat : SEQ.standFeeding,
    orientation: 0, combat: combat(mode, Math.max(1, hitpoints)), boss: form !== 'death', attackable: form === 'combat', hp: Math.max(0, hp),
    freezable: false,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 8062 TOB_XARPUS_DEATH_A). */
export const STAGE_SEQ = { despawn: 8062 } as const;
