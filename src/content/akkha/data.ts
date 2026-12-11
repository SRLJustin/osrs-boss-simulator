// Akkha (Tombs of Amascut, Path of Het) numbers. Sources, cited by tag and in docs/bosses/akkha.md:
//   [CACHE]  npc / seq / spotanim / loc defs and the region's collision (cache 2746)
//   [W]      OSRS wiki: Akkha (oldid 15414317), Akkha's Shadow (oldid 15258628), Unstable Orb (oldid 15323844),
//            Tombs of Amascut/Strategies "Akkha, Guardian of Het" (oldid 15427250)
//   [REC]    replays/community/bosses/toa/OSRS-ToA-3431-rev235-GridMaster, -3429-rev235-GridMaster, -844-rev234-GridMaster
//            (solo), replays/bosses/toa/OSRS-TOA-LEFT-JUSTIN, -RIGHT-JUSTIN, OSRS-toa-left-alex, -right-alex (team),
//            replays/bosses/toa/OSRS-ZebakLVL4-1 (official world, raid 380, Het path 5: the only hazard hits recorded),
//            replays/community/bosses/toa/OSRS-ToA-581-rev227-LeaguesV (team, burn timings)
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
/**
 * Facing by quadrant (SW, SE, NW, NE): shadows face out of their corner [REC 3431 and 844, every shadow add: 256 /
 * 1792 / 768 / 1280]; in the final stand Akkha and his enrage shadows face in [REC 3431 t761: 1280 / 768 / 1792 / 256].
 */
export const OUTWARD: readonly number[] = [256, 1792, 768, 1280];
export const INWARD: readonly number[] = [1280, 768, 1792, 256];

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
  /** On a burning player each burn tick: delay 30, height 124 [REC 581 t5208 ... t5220, ZebakLVL4-1 t2252 / t2255]. */
  burning: 128,
} as const;
export const ELEMENT_SPOT: Readonly<Record<Element, number>> = { freeze: SPOT.freeze, lightning: SPOT.lightning, burn: SPOT.burn, darkness: SPOT.darkness };

/** Glowing symbol locs (shape 10, rotation 0) and their tiles by quadrant [REC loc_add_change_v2 rows]. */
export const GLOW_LOCS: readonly number[] = [45870, 45869, 45868, 45871];
export const GLOW_TILES: readonly Tile[] = [tile(3679, 5406), tile(3682, 5406), tile(3679, 5409), tile(3682, 5409)];
export const GLOW_SHAPE = 10;

/**
 * Server sounds [REC: special cast area sound 5585 range 14, symbol glow 5667, blast 5727, trail orb spawn area 5722
 * range 4; with each ranged / magic projectile a synth 5640 / 5774 delayed by its flight, 3431 t713 ... t755].
 */
export const SOUND = {
  special: 5585, glow: 5667, blast: 5727, trailOrb: 5722, rangedImpact: 5640, magicImpact: 5774,
  // Burn tick synth (delay 30) [REC 581 t5208 ... t5220]; darkness synth on its hit and each rapid hit [REC ZebakLVL4-1 t2579 ... t2583].
  burn: 4827, darkness: 5675,
} as const;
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
  /** Double Trouble: two specials at once, in solos always the memory blast with the trailing orbs [W]. */
  readonly doubleTrouble: boolean;
  /** Autos between specials [W: a special every 7 attacks, every 6 with Stay Vigilant; REC 5 autos at the GridMaster solos]. */
  readonly autos: number;
  /** Memory blast symbols [W: one more every two path levels; REC 4 symbols at path 0, 6 at path 5]. */
  readonly symbols: number;
  /** Ticks between memory blasts [W: four, two with Feeling Special; REC 4 at the solos, 2 at the team raids]. */
  readonly blastGap: number;
}

/** Invocation points [W Tombs of Amascut/Strategies, Akkha's invocations]. */
export const INVOCATION_POINTS = { keepBack: 10, vigilant: 15, special: 20, doubleTrouble: 20 } as const;

export function readSettings(o: Readonly<Record<string, boolean | string>>): Settings {
  const path = Math.max(0, Math.min(6, Number(o.path ?? 0) || 0));
  const other = Math.max(0, Number(o.other ?? 0) || 0);
  const keepBack = o.keepBack === true;
  const vigilant = o.vigilant === true;
  const special = o.special === true;
  const doubleTrouble = o.doubleTrouble === true;
  const P = INVOCATION_POINTS;
  const raid = other + (keepBack ? P.keepBack : 0) + (vigilant ? P.vigilant : 0) + (special ? P.special : 0) + (doubleTrouble ? P.doubleTrouble : 0);
  return { raid, path, keepBack, vigilant, special, doubleTrouble, autos: vigilant ? 5 : 6, symbols: 4 + Math.min(2, Math.floor(path / 2)), blastGap: special ? 2 : 4 };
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
    standSeq: SEQ.idle, walkSeq: SEQ.walk, orientation: (enrage ? INWARD : OUTWARD)[q]!,
    combat: { ...bossCombat(s), hitpoints: hitpoints(SHADOW_STATS.hp, s.raid, s.path), defence: scaleStat(SHADOW_STATS.defence, s.raid), defenceFloor: 0 },
    attackable: !enrage,
    // Akkha walks over a live shadow [REC LEFT-JUSTIN t1446: his 3x3 on 3684,5412 overlaps the NE shadow].
    blocksNpcs: false,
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
 * Ranged and magic: the projectile leaves 2 ticks after the animation (heights 404 -> 138, slope 12, progress 32) and
 * the hit lands on the third at close range [REC 844 ticks 979 / 981 / 982 and 1053 / 1055 / 1056]. The wiki: "damage
 * is calculated once the projectile spawns", so the prayer is read on the second tick.
 */
export const PROJECTILE = { delay: 2, cycles: 30, startHeight: 404, endHeight: 138, slope: 12, progress: 32, impactHeight: 124 } as const;
/**
 * Flight cycles by Chebyshev distance d from his centre tile to the player: ranged max(30, 6d), magic max(30, 10d)
 * [REC 158 flights in the ToA recordings, d 2..15: every one fits]. The hit lands floor((cycles + 18) / 30) ticks after
 * the projectile tick [REC 121 hits on the recorder: 30-36 -> 1, 42-70 -> 2, 72-100 -> 3, 120 -> 4, 150 -> 5; 3 of
 * them one tick early].
 */
export const flightCycles = (style: 'ranged' | 'magic', d: number): number => Math.max(PROJECTILE.cycles, (style === 'ranged' ? 6 : 10) * d);
export const flightTicks = (cycles: number): number => Math.floor((cycles + 18) / 30);
/** Melee lands the tick after the animation [REC 3431 636 / 637, 844 943 / 944]; prayer read on the animation tick UNVERIFIED. */
export const MELEE_DELAY = 1;
/** He changes style after this many ticks without an attack [W "more than a minute"]. */
export const STALL_TICKS = 100;

// ---- specials ----

/** Special cast to form change [REC: the transformation comes on the special's own tick, 3431 t667 / t741, LEFT-JUSTIN 9 of 9]. */
export const FORM_DELAY = 0;
/** Memory blast [REC 3431 667..705, 844 1009..1047, LEFT-JUSTIN 1490..1508]: message +2, disappear seq +3, gone +4, first glow +4. */
export const MEMORY = { message: 2, disappear: 3, gone: 4, firstGlow: 4, glowGap: 2, blastAfterGlow: 2, reappear: 2, attackAfter: 6 } as const;
/** First blast: two ticks after the last glow, on it with Feeling Special [REC 3431 glow 681 / blast 683; LEFT-JUSTIN 1500 / 1500]. */
export const firstBlastAfterGlow = (s: Settings): number => (s.special ? 0 : MEMORY.blastAfterGlow);
/** Blast graphics per tile: delay 30 + 3 cycles per tile out from the centre [REC map_anim delays]; a shadow's slam runs inward: 66 - 3 per tile. */
export const blastDelay = (d: number): number => 30 + 3 * d;
export const slamDelay = (d: number): number => 66 - 3 * d;
/**
 * A blast hurts on the tick after it, reading the quadrant the player ended the blast tick on, whatever the tile's
 * graphic delay [REC ZebakLVL4-1: blasts t2246 / 2248 / 2250 / 2576 / 2578, hits t2247 / 2249 / 2251 / 2577 / 2579, each
 * in the quadrant of the tile held at the end of the blast tick, the player having stepped on since; the blasts on
 * the ticks they stood in the safe quadrant hit nothing]. Slams are read the same way (UNVERIFIED: no slam hit recorded).
 */
export const BLAST_READ = 1;

/** Trailing orbs [REC 844: cast 973, message 975, first orb 977 for a step on 976, end message 995]. */
export const TRAIL = { message: 2, from: 3, until: 22, life: 7 } as const;

/**
 * Memory blast hit before scaling, no prayer: base 9..14 under the raid and path scaling [REC ZebakLVL4-1, official
 * world, raid 380 Het path 5 (x3.2): 33, 36, 30, 41, 38 (t2247 ... t2579); 9..14 is the narrowest whole base range
 * holding all five (28..44 there). The true spread is UNVERIFIED]. Slams and trail orbs use it too: "heavy damage" [W],
 * no hit of either recorded (UNVERIFIED).
 */
export const BLAST_HIT = { min: 9, max: 14 } as const;
export const ORB_HIT = BLAST_HIT;
/**
 * Burn [REC ZebakLVL4-1 t2251: "You have been set alight!" and "Argh! It burns!" with the hit; 581 t5207 ... t5222: spot
 * 128 and synth 4827 (delay 30) on T+1 and every 3 ticks, a 5 the tick after each, five burns, "The fire around you
 * goes out." on T+15; W "5 damage for several hits"]. A second 581 burn went out after two (t5142 ... t5149, one spread
 * from a teammate): the count in solos is UNVERIFIED.
 */
export const BURN = { damage: 5, hits: 5, every: 3, first: 1, out: 15 } as const;
/** Lightning: protection prayers off [W; REC ZebakLVL4-1 t2247 / t2577 message]; the 8 ticks are UNVERIFIED. */
export const LIGHTNING_TICKS = 8;
/**
 * Darkness: every combat stat drained by 3 with the hit [W; REC ZebakLVL4-1 t2579: 99 -> 96], then a 5 and 1 more off
 * each stat on each of the next ticks [REC t2580 ... t2583, four ticks; the player died on the fourth, so a longer run
 * is not ruled out (UNVERIFIED)].
 */
export const DARKNESS = { drain: 3, hits: 4, damage: 5, drainEach: 1 } as const;
export const COMBAT_SKILLS = ['attack', 'strength', 'defence', 'ranged', 'magic'] as const;
/**
 * Ice: every player attack 1 tick slower until "The ice around you melts away." [W; REC ZebakLVL4-1 t2249 message];
 * the length is UNVERIFIED (no thaw recorded).
 */
export const ICE = { slow: 1, ticks: 25 } as const;
export const ELEMENT_MESSAGE = {
  burn: 'You have been set alight!',
  burnOut: 'The fire around you goes out.',
  lightning: "You have been struck by lightning and can't use protection prayers!",
  darkness: 'You have been consumed by darkness!',
  freeze: 'Your attacks have been slowed by some ice!',
  thaw: 'The ice around you melts away.',
} as const;
export const BURN_SAY = 'Argh! It burns!';

// ---- shadows ----

/** Hitpoint thresholds, percent [W]. The shadows spawn the tick after the first is reached [REC 3431 634 / 635]. */
export const THRESHOLDS: readonly number[] = [80, 60, 40, 20];
export const SHADOW_SPAWN_DELAY = 1;
/** A dead shadow leaves 2 ticks after its death seq [REC 3431 646 / 648]. */
export const DESPAWN_DELAY = 2;
/**
 * Charging ticks to a slam, the spawn tick counted, paused while he is away in a memory blast (gone tick through the
 * reappear tick) [REC LEFT-JUSTIN: restored 1594, the posts' bar (+2 a tick, 0..100) holds 44 from 1621 (cast 1617 + 4)
 * through 1635 (reappear), 100 and the slam seq at 1670 = 27 + 35 = 62].
 */
export const SHADOW_CHARGE = 62;
/** Slam graphics land the tick after the shadows' animation [REC LEFT-JUSTIN 1670 / 1671]. */
export const SLAM_DELAY = 1;

// ---- final stand ----

/**
 * [REC 844 / 3431 / 3429]: final stand seq and message on T, heal of 20% on T+2, disappear seq on T+4, the enrage
 * shadows appear on T+5, orbs from T+7 every 3 ticks, 3 to 6 a time, one tile a tick in one of eight directions.
 */
export const FINAL = { heal: 2, disappear: 4, appear: 5, orbsFrom: 7, orbEvery: 3, orbMin: 3, orbMax: 6, healPercent: 20, hitsToSwap: 3 } as const;

/**
 * Unstable orb paths [REC 844, 3431, 3429, LEFT-JUSTIN, RIGHT-JUSTIN]: each is added on the rim of an octagon over the
 * box x 3670..3691, y 5397..5418 with 7-tile corner cuts (195 of 195), the tick after starts flying one tile a tick in a
 * straight line in one of the directions that point inward from its edge(s) (196 of 196 that moved), and stops where
 * its next tile would leave the same box with 6-tile cuts (103 of 105 full flights); it is gone 2 ticks after its last
 * move. Map collision plays no part (they start outside the walkable arena).
 */
export const ORB_BOX = { minX: 3670, maxX: 3691, minY: 5397, maxY: 5418, rimCut: 7, flightCut: 6, goneAfterStop: 1 } as const;
export function inOrbOctagon(x: number, y: number, cut: number): boolean {
  const b = ORB_BOX;
  if (x < b.minX || x > b.maxX || y < b.minY || y > b.maxY) return false;
  const w = x - b.minX, e = b.maxX - x, s = y - b.minY, n = b.maxY - y;
  return w + s >= cut && w + n >= cut && e + s >= cut && e + n >= cut;
}
/** The inward normals of the rim edges a tile lies on. */
function rimEdges(x: number, y: number): readonly (readonly [number, number])[] {
  const b = ORB_BOX;
  const w = x - b.minX, e = b.maxX - x, s = y - b.minY, n = b.maxY - y;
  const out: [number, number][] = [];
  if (w === 0) out.push([1, 0]);
  if (e === 0) out.push([-1, 0]);
  if (s === 0) out.push([0, 1]);
  if (n === 0) out.push([0, -1]);
  if (w + s === b.rimCut) out.push([1, 1]);
  if (w + n === b.rimCut) out.push([1, -1]);
  if (e + s === b.rimCut) out.push([-1, 1]);
  if (e + n === b.rimCut) out.push([-1, -1]);
  return out;
}
const DIRS: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** Directions an orb added on (x, y) may fly: every one pointing inward from all its edges. */
export function orbDirections(x: number, y: number): readonly (readonly [number, number])[] {
  const edges = rimEdges(x, y);
  return DIRS.filter(([dx, dy]) => edges.every(([a, b]) => a * dx + b * dy > 0));
}
/** The rim tiles orbs are added on. */
export const ORB_SPAWNS: readonly Tile[] = (() => {
  const out: Tile[] = [];
  for (let x = ORB_BOX.minX; x <= ORB_BOX.maxX; x++)
    for (let y = ORB_BOX.minY; y <= ORB_BOX.maxY; y++) if (inOrbOctagon(x, y, ORB_BOX.rimCut) && rimEdges(x, y).length > 0) out.push(tile(x, y));
  return out;
})();
/**
 * Unstable orb damage before scaling, capped at 25; Protect from Magic takes 25% off before the cap [W]. A fixed hit,
 * no roll [REC every recorded orb hit is exactly the cap: 3431 t769 (raid 500), RIGHT-JUSTIN t1722 (raid 340), 581
 * t2343 / t2348 / t5247 / t5307]. Base 15 UNVERIFIED (it fits "PfM helps below raid 300").
 */
export const UNSTABLE = { base: 15, cap: 25, prayed: 0.75 } as const;
export function unstableHit(raid: number, path: number, prayed: boolean): number {
  const full = Math.floor((scaleDamage(UNSTABLE.base, raid) * pathPercent(path)) / 100);
  return Math.min(UNSTABLE.cap, prayed ? Math.floor(full * UNSTABLE.prayed) : full);
}

export const ALL_NPCS: readonly number[] = [NPC.melee, NPC.shadow, NPC.shadowEnrage, ...NPC.trailOrbs, NPC.unstableOrb];
export const ALL_SEQS: readonly number[] = Object.values(SEQ);
export const ALL_SPOTS: readonly number[] = Object.values(SPOT);
export const ALL_SOUNDS: readonly number[] = Object.values(SOUND);

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 9790 NPC_AKKHA_SPAWN_SPEAR, 9792 NPC_AKKHA_DEATH_SPEAR). */
export const STAGE_SEQ = { spawn: 9790, despawn: 9792 } as const;
