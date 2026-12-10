// Akkha (Tombs of Amascut, Path of Het) numbers. Sources, cited by tag and in docs/bosses/akkha.md:
//   [CACHE]  npc / seq / spotanim / loc defs and the region's collision (cache 2746)
//   [W]      OSRS wiki: Akkha (oldid 15414317), Akkha's Shadow (oldid 15258628), Unstable Orb (oldid 15323844),
//            Tombs of Amascut/Strategies "Akkha, Guardian of Het" (oldid 15427250)
//   [REC]    replays/community/bosses/toa/OSRS-ToA-3431-rev235-GridMaster, -3429-rev235-GridMaster, -844-rev234-GridMaster
//            (solo), replays/bosses/toa/OSRS-TOA-LEFT-JUSTIN, -RIGHT-JUSTIN, OSRS-toa-left-alex, -right-alex (team)
//   UNVERIFIED = neither the wiki nor a recording at hand confirms it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square (57, 84) [REC: Akkha spawns at 3673,5406,1; every recorded coordinate is in it]. */
export const REGION = 14676;
export const BASE_X = 3648;
export const BASE_Y = 5376;
/** Actors stand on plane 1 [REC]; plane 0 holds the floor under the arena [CACHE locs on plane 0]. */
export const PLANE = 1;
export const PLANES: readonly number[] = [0, 1];

export const tile = (x: number, y: number): Tile => ({ x, y, plane: PLANE });
export const key = (t: { readonly x: number; readonly y: number }): string => `${t.x},${t.y}`;

/** South-west quadrant's corner tile by the centre: west is x <= 3680, south is y <= 5407 [REC symbol locs and blast tiles]. */
export const CENTRE = { x: 3680, y: 5407 } as const;
/**
 * Walkable tiles of one quadrant: on row v (0 = by the centre) the tiles u = 0..ROW_REACH[v] out from the centre
 * [CACHE region 14676 plane 1 collision; REC every memory blast and slam covers exactly these 75 tiles a quadrant].
 */
export const ROW_REACH: readonly number[] = [9, 9, 8, 8, 8, 7, 6, 5, 4, 1];

/** Quadrants: bit 1 east, bit 2 north. Elements [W Strategies: fire NW, skull NE, lightning SE, ice SW; REC symbol ids]. */
export type Quadrant = 0 | 1 | 2 | 3;
export const SW: Quadrant = 0;
export const SE: Quadrant = 1;
export const NW: Quadrant = 2;
export const NE: Quadrant = 3;
export type Element = 'freeze' | 'lightning' | 'burn' | 'darkness';
export const ELEMENT: readonly Element[] = ['freeze', 'lightning', 'burn', 'darkness'];

export const quadrantOf = (t: { readonly x: number; readonly y: number }): Quadrant =>
  ((t.x > CENTRE.x ? 1 : 0) | (t.y > CENTRE.y ? 2 : 0)) as Quadrant;

/** The tile u tiles out east or west and v north or south from quadrant q's corner by the centre. */
export function quadrantTile(q: Quadrant, u: number, v: number): Tile {
  return tile((q & 1) ? CENTRE.x + 1 + u : CENTRE.x - u, (q & 2) ? CENTRE.y + 1 + v : CENTRE.y - v);
}

/** Every tile of a quadrant with its distance u + v from the centre corner. */
export function quadrantTiles(q: Quadrant): readonly { readonly tile: Tile; readonly d: number }[] {
  const out: { tile: Tile; d: number }[] = [];
  for (let v = 0; v < ROW_REACH.length; v++) for (let u = 0; u <= ROW_REACH[v]!; u++) out.push({ tile: quadrantTile(q, u, v), d: u + v });
  return out;
}

const ARENA = new Set<string>(([0, 1, 2, 3] as Quadrant[]).flatMap((q) => quadrantTiles(q).map((t) => key(t.tile))));
export const inArena = (t: { readonly x: number; readonly y: number }): boolean => ARENA.has(key(t));

/** Player start: the first arena tile after the entrance barrier [REC 3431 tick 626: 3696,5407 -> 3689,5408]. */
export const PLAYER_START = tile(3689, 5408);
/** Akkha's south-west tile at the start [REC 3673,5406 (5 kills) / 3673,5407 (5)]. */
export const BOSS_START = tile(3673, 5406);
export const BOSS_SIZE = 3;
/** He reappears from the memory blast with his south-west tile on one of these [REC 3679..3680, 5406..5407, 14 returns]. */
export const RETURN_TILES: readonly Tile[] = [tile(3679, 5406), tile(3679, 5407), tile(3680, 5406), tile(3680, 5407)];
/** Shadow south-west tiles by quadrant [REC: every shadow spawn of every recording]. */
export const SHADOW_TILES: readonly Tile[] = [tile(3674, 5401), tile(3685, 5401), tile(3674, 5412), tile(3685, 5412)];

export const NPC = {
  spawn: 11789,
  melee: 11790,
  ranged: 11791,
  magic: 11792,
  enrageSpawn: 11793,
  enrageInitial: 11794,
  enrage: 11795,
  shadow: 11797,
  shadowEnrage: 11798,
  /** Trail orbs by quadrant (SW, SE, NW, NE) [REC an orb's id follows the quadrant of its tile; CACHE names]. */
  trailOrbs: [11803, 11800, 11802, 11801] as readonly number[],
  unstableOrb: 11804,
} as const;

/** [CACHE] seqs; the client preloads these for the room [REC clientscript 1846 list at the room's load]. */
export const SEQ = {
  idle: 9760,
  walk: 9764,
  melee: 9770,
  ranged: 9772,
  magic: 9774,
  /** Detonate (team raids only) [REC]. */
  detonate: 9776,
  memory: 9777,
  trail: 9778,
  finalStand: 9779,
  disappear: 9784,
  appear: 9785,
  spawn: 9790,
  death: 9792,
  /** Orb stand / walk [CACHE npc 11800-11804]. */
  orb: 9794,
} as const;

export const SPOT = {
  magicTravel: 2253,
  magicImpact: 2254,
  rangedTravel: 2255,
  /** Blast graphics by element; the quadrant blasts and slams draw them per tile [REC map_anim ids]. */
  lightning: 2256,
  darkness: 2257,
  burn: 2258,
  freeze: 2259,
  orbImpact: 2260,
} as const;
export const ELEMENT_SPOT: Readonly<Record<Element, number>> = { freeze: SPOT.freeze, lightning: SPOT.lightning, burn: SPOT.burn, darkness: SPOT.darkness };

/** Glowing symbol locs (shape 10, rotation 0) and their tiles by quadrant [REC loc_add_change_v2 rows]. */
export const GLOW_LOCS: readonly number[] = [45870, 45869, 45868, 45871];
export const GLOW_TILES: readonly Tile[] = [tile(3679, 5406), tile(3682, 5406), tile(3679, 5409), tile(3682, 5409)];
export const GLOW_SHAPE = 10;

/** Server sounds [REC: special cast area sound 5585 range 14, symbol glow 5667, blast 5727, trail orb spawn area 5722 range 4]. */
export const SOUND = { special: 5585, glow: 5667, blast: 5727, trailOrb: 5722 } as const;
export const SOUND_RANGE = { special: 14, trailOrb: 4 } as const;

// ---- stats ----

/** [CACHE stats 100 / 80 / 140 / 400 / 100 / 100; W same] Akkha. Shadow [CACHE]: defence 30, hitpoints 70. */
export const STATS = { attack: 100, defence: 80, strength: 140, hp: 400, ranged: 100, magic: 100 } as const;
export const SHADOW_STATS = { defence: 30, hp: 70 } as const;
export const COMBAT_LEVEL = 337;
export const SHADOW_LEVEL = 108;
/** [W Strategies] "a minimum of level 70 from 80". */
export const DEFENCE_FLOOR = 70;

/** Raid scaling [W Tombs of Amascut]: +0.4% per raid level on hitpoints, defence and accuracy; damage too, capped at raid 375. */
export const RAID_DAMAGE_CAP = 375;
export const scaleStat = (v: number, raid: number): number => Math.floor((v * (250 + raid)) / 250);
export const scaleDamage = (v: number, raid: number): number => Math.floor((v * (250 + Math.min(RAID_DAMAGE_CAP, raid))) / 250);
/** Path level multiplier, percent [W: first level +8%, each further +5%]. */
export const pathPercent = (path: number): number => (path === 0 ? 100 : 103 + 5 * path);

/**
 * Solo hitpoints: base x (1 + 0.4% per raid level) x path percent, rounded to 10 [REC: the final stand heals 20% of
 * them - 308 at raid 500 path 5 (1540), 410 at raid 750 path 5 (2050); the shadow at raid 500 path 5 took 270].
 */
export function hitpoints(base: number, raid: number, path: number): number {
  const raidHp = Math.floor((base * (100 + Math.floor((raid * 4) / 10))) / 100);
  return Math.floor((Math.floor((raidHp * pathPercent(path)) / 100) + 5) / 10) * 10;
}

/**
 * Highest hits before scaling: melee 22 [W infobox max hit 55 = 22 x 2.5 at the damage cap; npc formula over strength
 * 140, +30 = 22], ranged and magic 18 [the same formula over level 100, +40: UNVERIFIED, no unprayed hit recorded].
 */
export const MAX_HIT = { melee: 22, ranged: 18, magic: 18 } as const;
export type Style = keyof typeof MAX_HIT;
export const STYLES: readonly Style[] = ['melee', 'ranged', 'magic'];
export function maxHit(style: Style, raid: number, path: number): number {
  return Math.floor((scaleDamage(MAX_HIT[style], raid) * pathPercent(path)) / 100);
}
/**
 * Share of a hit a protection prayer lets through, rolled 0..share x max [W Strategies: "~80-90% less" ranged and magic,
 * "~75% less" melee; REC prayed hits at raid 500 path 5: melee 8-9, ranged 1-4, magic 1-2]. Shares UNVERIFIED.
 */
export const PRAYED_SHARE = { melee: 0.25, ranged: 0.1, magic: 0.1 } as const;

export interface Settings {
  readonly raid: number;
  readonly path: number;
  readonly keepBack: boolean;
  readonly vigilant: boolean;
  readonly special: boolean;
  /** Autos between specials [W: a special every 7 attacks, every 6 with Stay Vigilant; REC 5 autos at the GridMaster solos]. */
  readonly autos: number;
  /** Memory blast symbols [W: one more every two path levels; REC 4 symbols at path 0, 6 at path 5]. */
  readonly symbols: number;
  /** Ticks between memory blasts [W: four, two with Feeling Special; REC 4 at the solos, 2 at the team raids]. */
  readonly blastGap: number;
}

/** Invocation points [W Tombs of Amascut/Strategies, Akkha's invocations]. */
export const INVOCATION_POINTS = { keepBack: 10, vigilant: 15, special: 20 } as const;

export function readSettings(o: Readonly<Record<string, boolean | string>>): Settings {
  const path = Math.max(0, Math.min(6, Number(o.path ?? 0) || 0));
  const other = Math.max(0, Number(o.other ?? 0) || 0);
  const keepBack = o.keepBack === true;
  const vigilant = o.vigilant === true;
  const special = o.special === true;
  const raid = other + (keepBack ? INVOCATION_POINTS.keepBack : 0) + (vigilant ? INVOCATION_POINTS.vigilant : 0) + (special ? INVOCATION_POINTS.special : 0);
  return { raid, path, keepBack, vigilant, special, autos: vigilant ? 5 : 6, symbols: 4 + Math.min(2, Math.floor(path / 2)), blastGap: special ? 2 : 4 };
}

const DEFENCE_BONUS = { stab: 60, slash: 120, crush: 120, magic: 10, ranged: 60 } as const;

export function bossCombat(s: Settings): NpcCombat {
  return {
    hitpoints: hitpoints(STATS.hp, s.raid, s.path),
    attack: scaleStat(STATS.attack, s.raid),
    strength: STATS.strength,
    defence: scaleStat(STATS.defence, s.raid),
    ranged: scaleStat(STATS.ranged, s.raid),
    magic: scaleStat(STATS.magic, s.raid),
    // [W] defence stab 60 / slash 120 / crush 120, magic 10, ranged 60 each; attack +115 every style.
    defenceBonus: DEFENCE_BONUS,
    attackBonus: 115,
    attackBonuses: { melee: 115, ranged: 115, magic: 115 },
    rangedDefence: { light: 60, standard: 60, heavy: 60 },
    // [W] 6 ticks; [REC every auto in the solos 6 apart while in reach].
    attackSpeed: 6,
    defenceFloor: DEFENCE_FLOOR,
  };
}

export function bossSpawn(s: Settings, at: Tile = BOSS_START): NpcSpawn {
  return {
    npcId: NPC.melee, name: 'Akkha', combatLevel: COMBAT_LEVEL, tile: at, size: BOSS_SIZE,
    standSeq: SEQ.idle, walkSeq: SEQ.walk, orientation: 1536, combat: bossCombat(s), boss: true,
  };
}

export function shadowSpawn(s: Settings, q: Quadrant, enrage: boolean): NpcSpawn {
  return {
    npcId: enrage ? NPC.shadowEnrage : NPC.shadow, name: "Akkha's Shadow", combatLevel: SHADOW_LEVEL, tile: SHADOW_TILES[q]!, size: BOSS_SIZE,
    standSeq: SEQ.idle, walkSeq: SEQ.walk, orientation: (q & 2) ? 0 : 1024,
    combat: { ...bossCombat(s), hitpoints: hitpoints(SHADOW_STATS.hp, s.raid, s.path), defence: scaleStat(SHADOW_STATS.defence, s.raid), defenceFloor: 0 },
    attackable: !enrage,
  };
}

const UNIT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 1,
};
export const orbSpawn = (npcId: number, at: Tile): NpcSpawn => ({
  npcId, name: npcId === NPC.unstableOrb ? 'Unstable Orb' : 'Orb', combatLevel: 0, tile: at, size: 1, standSeq: SEQ.orb, walkSeq: SEQ.orb,
  orientation: 0, combat: UNIT, attackable: false, blocksNpcs: false,
});

// ---- auto attacks ----

/**
 * Ranged and magic: the projectile leaves 2 ticks after the animation (cycles 0..30, heights 404 -> 138, slope 12,
 * progress 32) and the hit lands on the third [REC 844 ticks 979 / 981 / 982 and 1053 / 1055 / 1056]. The wiki: "damage
 * is calculated once the projectile spawns", so the prayer is read on the second tick.
 */
export const PROJECTILE = { delay: 2, cycles: 30, startHeight: 404, endHeight: 138, slope: 12, progress: 32, impactHeight: 124 } as const;
/** Melee lands the tick after the animation [REC 3431 636 / 637, 844 943 / 944]; prayer read on the animation tick UNVERIFIED. */
export const MELEE_DELAY = 1;
/** He changes style after this many ticks without an attack [W "more than a minute"]. */
export const STALL_TICKS = 100;

// ---- specials ----

/** Special cast to form change [REC: 11790 -> 11791 one tick after the special's animation, 3431 667 / 668, 844 973 / 974]. */
export const FORM_DELAY = 1;
/** Memory blast [REC 3431 667..705, 844 1009..1047, LEFT-JUSTIN 1490..1508]: message +2, disappear seq +3, gone +4, first glow +4. */
export const MEMORY = { message: 2, disappear: 3, gone: 4, firstGlow: 4, glowGap: 2, blastAfterGlow: 2, reappear: 2, attackAfter: 6 } as const;
/** First blast: two ticks after the last glow, on it with Feeling Special [REC 3431 glow 681 / blast 683; LEFT-JUSTIN 1500 / 1500]. */
export const firstBlastAfterGlow = (s: Settings): number => (s.special ? 0 : MEMORY.blastAfterGlow);
/** Blast graphics per tile: delay 30 + 3 cycles per tile out from the centre [REC map_anim delays]; a shadow's slam runs inward: 66 - 3 per tile. */
export const blastDelay = (d: number): number => 30 + 3 * d;
export const slamDelay = (d: number): number => 66 - 3 * d;
/** A tile's blast hurts a player on it on the tick its graphic lands [UNVERIFIED: no blast hit recorded]. */
export const landTick = (delayCycles: number): number => Math.floor(delayCycles / 30);

/** Trailing orbs [REC 844: cast 973, message 975, first orb 977 for a step on 976, end message 995]. */
export const TRAIL = { message: 2, from: 3, until: 22, life: 7 } as const;

/**
 * Hazard hits before scaling (memory blast, slam, trail orb): "heavy damage" [W Strategies, no numbers]. All UNVERIFIED:
 * no recording has a player hit by one.
 */
export const BLAST_HIT = { min: 15, max: 25 } as const;
export const ORB_HIT = { min: 10, max: 20 } as const;
/** Element effects [W Strategies]: burn 5 a hit "for several hits" (5 hits, 4 apart UNVERIFIED); lightning disables protection prayers (8 ticks UNVERIFIED). */
export const BURN = { damage: 5, hits: 5, every: 4 } as const;
export const LIGHTNING_TICKS = 8;
/** Skull: "low, but rapid damage" (3 hits of 1-3 a tick apart UNVERIFIED); its stat drain and ice's slower attacks are not modelled. */
export const DARKNESS = { hits: 3, min: 1, max: 3 } as const;

// ---- shadows ----

/** Hitpoint thresholds, percent [W]. The shadows spawn the tick after the first is reached [REC 3431 634 / 635]. */
export const THRESHOLDS: readonly number[] = [80, 60, 40, 20];
export const SHADOW_SPAWN_DELAY = 1;
/** A dead shadow leaves 2 ticks after its death seq [REC 3431 646 / 648]. */
export const DESPAWN_DELAY = 2;
/** Charging ticks to a slam, paused through a memory blast [REC LEFT-JUSTIN: restored 1594, paused 1620..1636, slam 1670 = 60]. */
export const SHADOW_CHARGE = 60;
/** Slam graphics land the tick after the shadows' animation [REC LEFT-JUSTIN 1670 / 1671]. */
export const SLAM_DELAY = 1;

// ---- final stand ----

/**
 * [REC 844 / 3431 / 3429]: final stand seq and message on T, heal of 20% on T+2, disappear seq on T+4, the enrage
 * shadows appear on T+5, orbs from T+7 every 3 ticks, 3 to 6 a time, one tile a tick in one of eight directions.
 */
export const FINAL = { heal: 2, disappear: 4, appear: 5, orbsFrom: 7, orbEvery: 3, orbMin: 3, orbMax: 6, healPercent: 20, hitsToSwap: 3 } as const;
/** Unstable orb damage before scaling, capped at 25; Protect from Magic takes 25% off before the cap [W]. Base 15 UNVERIFIED (fits "PfM helps below raid 300"). */
export const UNSTABLE = { base: 15, cap: 25, prayed: 0.75 } as const;
export function unstableHit(raid: number, path: number, prayed: boolean): number {
  const full = Math.floor((scaleDamage(UNSTABLE.base, raid) * pathPercent(path)) / 100);
  return Math.min(UNSTABLE.cap, prayed ? Math.floor(full * UNSTABLE.prayed) : full);
}

export const ALL_NPCS: readonly number[] = [NPC.melee, NPC.shadow, NPC.shadowEnrage, ...NPC.trailOrbs, NPC.unstableOrb];
export const ALL_SEQS: readonly number[] = Object.values(SEQ);
export const ALL_SPOTS: readonly number[] = Object.values(SPOT);
export const ALL_SOUNDS: readonly number[] = Object.values(SOUND);
