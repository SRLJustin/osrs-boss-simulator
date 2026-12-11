// Zulrah (docs/bosses/zulrah.md): every id, tile, stat, timing and rotation with its source. Sources: R = the recording
// replays/bosses/OSRS-Zulrah.bin (ticks are its transcript ticks, seven kills from the first spawn), W = the OSRS wiki
// ("Zulrah" oldid 15423491, "Zulrah/Strategies" oldid 15420398, "Snakeling" oldid 15350411), C = the cache (OpenRS2
// DEFAULT_CACHE_ID npc / seq / spotanim / loc defs, regions 9007 and 9008 collision). UNVERIFIED = no recording or wiki
// number; each one is listed in docs/bosses/zulrah.md.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export const PLANE = 0;
/** The shrine spans two map squares: (35,47) and (35,48) (C collision: the island is x 2262-2274, y 3068-3078). */
export const REGIONS: readonly number[] = [9007, 9008];
const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

export type Form = 'serpentine' | 'magma' | 'tanzanite';
export type Spot = 'center' | 'west' | 'east' | 'south';

/** Npc ids per form (R transformation ids; C defs) and the snakelings. */
export const NPC = { serpentine: 2042, magma: 2043, tanzanite: 2044, snakelingMelee: 2045, snakelingMagic: 2046 } as const;
export const FORM_NPC: Readonly<Record<Form, number>> = { serpentine: NPC.serpentine, magma: NPC.magma, tanzanite: NPC.tanzanite };
export const SIZE = { zulrah: 5, snakeling: 1 } as const;
/** C npc defs: one stand/walk seq for all forms; the snakelings' stand and walk. */
export const BAS = { zulrah: 5070, snakelingStand: 1721, snakelingWalk: 2405 } as const;

/** Seqs: R sequence updates on the npcs; cycles from C (20 ms each). */
export const SEQ = {
  /** Spawn at the start of the fight (105 cycles). */
  spawn: 5071,
  /** Ranged, magic, venom cloud and snakeling spit (60 cycles). */
  spit: 5069,
  sink: 5072,
  emerge: 5073,
  tailLeft: 5806,
  tailRight: 5807,
  death: 5804,
  snakelingSpawn: 2413,
  snakelingAttack: 1741,
  snakelingDeath: 2408,
} as const;

/** Spotanims used as projectiles (R map_projanim ids). */
export const PROJ = {
  /** Ranged orb (R 1044: 40 -> 90 cycles, height 370 -> 50). */
  ranged: { spotAnimId: 1044, startCycle: 40, endCycle: 90, startHeight: 370, endHeight: 50, slope: 0, progress: 0 },
  magic: { spotAnimId: 1046, startCycle: 40, endCycle: 90, startHeight: 370, endHeight: 50, slope: 0, progress: 0 },
  /** Snakeling egg (R 1047: 40 -> 120). */
  egg: { spotAnimId: 1047, startCycle: 40, endCycle: 120, startHeight: 370, endHeight: 20, slope: 0, progress: 0 },
  /** Venom cloud orbs go out in pairs: the first lands 3 ticks later (40 -> 90), the second 4 (45 -> 120, slope 10). */
  cloudFast: { spotAnimId: 1045, startCycle: 40, endCycle: 90, startHeight: 370, endHeight: 20, slope: 0, progress: 0 },
  cloudSlow: { spotAnimId: 1045, startCycle: 45, endCycle: 120, startHeight: 370, endHeight: 20, slope: 10, progress: 0 },
  /** Magic snakeling bolt (R 1230: 10 -> 30, height 60 -> 65, progress 92). */
  snakeling: { spotAnimId: 1230, startCycle: 10, endCycle: 30, startHeight: 60, endHeight: 65, slope: 0, progress: 92 },
} as const;

/** Synth / area sounds (R sound_area and synth_sound on the tick of each event). */
export const SOUND = {
  /** Area, range 9, at his tile when he surfaces (R t69). */
  emerge: [2496, 9],
  /** Area at his mouth, range 4; the hit sound is a synth 90 cycles later (R t72: 213 + 214, t145: 162 + 163). */
  rangedLaunch: [213, 4],
  magicLaunch: [162, 4],
  rangedHit: 214,
  magicHit: 163,
  hitDelay: 90,
  /** Venom spit, range 7 (R t53) and snakeling spit, range 7 (R t87). */
  cloudLaunch: [790, 7],
  eggLaunch: [788, 7],
  /** A snakeling hatching, range 3 (R t91). */
  eggLand: [797, 3],
  /** A cloud landing, range 4, at the middle tile of its 3x3 (R: 116 sounds, each on a cloud's add tick). */
  cloudLand: [1930, 4],
  /** A magic snakeling's spit, range 3, at its tile (R: 154 sounds, one per magic attack; melee ones send none). */
  snakelingSpit: [224, 3],
} as const;

/** The cloud loc (R loc_add_change shape 10, rotation random; C size 3x3 with its own anim). */
export const CLOUD_LOC = 11700;
export const CLOUD_SHAPE = 10;
/** Lifetime of a cloud once it lands: R t56 add -> t86 delete. */
export const CLOUD_TICKS = 30;
/** A cloud hurts every tick the player stands in its 3x3: 1-4, no venom (W "varying damage per tick"; the size is UNVERIFIED). */
export const CLOUD_DAMAGE = { min: 1, max: 4 } as const;

/** Where the sim puts the player (R teleport t38 to 2268,3068; the south arm of the horseshoe). */
export const PLAYER_START = t(2268, 3068);

/**
 * His SW tile per spot (R telejump newcoord for centre, west and east). The recording reports four different tiles for
 * the south spot (2273,3058, 2277,3057, 2274,3062, 2278,3061) while every shot leaves from 2267-2269,3065, so the south
 * is the 5x5 whose mouth that is: 2266,3062 (UNVERIFIED).
 */
export const SPOT_TILE: Readonly<Record<Spot, Tile>> = { center: t(2266, 3073), west: t(2256, 3071), east: t(2276, 3071), south: t(2266, 3062) };
/** Where his shots and orbs start, relative to the SW tile (R projectile source per spot: 2268,3074 / 2259,3073 / 2277,3073 / 2268,3065). */
export const MOUTH: Readonly<Record<Spot, { readonly dx: number; readonly dy: number }>> = {
  center: { dx: 2, dy: 1 }, west: { dx: 3, dy: 2 }, east: { dx: 1, dy: 2 }, south: { dx: 2, dy: 3 },
};
export const mouthTile = (spot: Spot): Tile => ({ x: SPOT_TILE[spot].x + MOUTH[spot].dx, y: SPOT_TILE[spot].y + MOUTH[spot].dy, plane: PLANE });

// ---- stats (W infobox; C npc def levels 500 hp, defence / magic / ranged 300, attack / strength 1) ----

const ZULRAH_BASE = { hitpoints: 500, attack: 1, strength: 1, defence: 300, ranged: 300, magic: 300, attackBonus: 0, attackSpeed: 3 } as const;
/** W "Aggressive stats": +50 magic and +50 ranged attack. */
const ZULRAH_ATTACK = { melee: 0, ranged: 50, magic: 50 } as const;
/** W "Magic defence" / "Ranged defence" per form: serpentine -45 / +50, magma 0 / +300, tanzanite +300 / 0; melee defence 0. */
const DEF: Readonly<Record<Form, NpcCombat['defenceBonus']>> = {
  serpentine: { stab: 0, slash: 0, crush: 0, magic: -45, ranged: 50 },
  magma: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 300 },
  tanzanite: { stab: 0, slash: 0, crush: 0, magic: 300, ranged: 0 },
};
export const ZULRAH_COMBAT: Readonly<Record<Form, NpcCombat>> = {
  serpentine: { ...ZULRAH_BASE, defenceBonus: DEF.serpentine, attackBonuses: ZULRAH_ATTACK },
  magma: { ...ZULRAH_BASE, defenceBonus: DEF.magma, attackBonuses: ZULRAH_ATTACK },
  tanzanite: { ...ZULRAH_BASE, defenceBonus: DEF.tanzanite, attackBonuses: ZULRAH_ATTACK },
};
/** W "Max hit 41" for ranged and magic. */
export const MAX_HIT = 41;
/** Every hit above this lands as 45-50 (W "Damage at Zulrah is capped at 50"). */
export const DAMAGE_CAP = 50;
export const CAP_REROLL = { min: 45, max: 50 } as const;
/** R: ranged and magic land 3 ticks after the spit (hitsplat t75 for the spit at t72); the damage is rolled at the spit (W). */
export const SHOT_HIT_DELAY = 3;
/** Blue form: 54 of 72 recorded shots were magic (R). */
export const TANZANITE_MAGIC_SHARE = 0.75;

/** Snakelings (C def levels; W "Snakeling": max hit 15, attack speed 3, 1 hitpoint, defence -40 everywhere, lives 40 s). */
const SNAKELING_DEF = { stab: -40, slash: -40, crush: -40, magic: -40, ranged: -40 } as const;
export const SNAKELING_COMBAT: Readonly<Record<'melee' | 'magic', NpcCombat>> = {
  melee: { hitpoints: 1, attack: 140, strength: 138, defence: 1, ranged: 1, magic: 1, defenceBonus: SNAKELING_DEF, attackBonus: 120, attackBonuses: { melee: 120, ranged: 0, magic: 0 }, attackSpeed: 3 },
  // W infobox, magic version: +80 magic attack.
  magic: { hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 185, defenceBonus: SNAKELING_DEF, attackBonus: 80, attackBonuses: { melee: 0, ranged: 0, magic: 80 }, attackSpeed: 3 },
};
/** W infobox: melee 15, magic 13. */
export const SNAKELING_MAX_HIT = { melee: 15, magic: 13 } as const;
export const SNAKELING_SPEED = 3;
/** First attack 3 ticks after it hatches when in reach (R: earliest attack +3 in 17 of 48 snakelings, none sooner). */
export const SNAKELING_FIRST_ATTACK = 3;
/** R: an untouched snakeling plays its death seq 50 ticks after it hatched (13 of 13) and is gone 2 ticks later (58 of 58 deaths). */
export const SNAKELING_LIFE = 50;
export const SNAKELING_DEATH_TICKS = 2;
/** At his death the snakelings play their death seq a tick later (R: 7 of 9). */
export const SNAKELING_DIE_AFTER_BOSS = 1;
/** Magic snakelings attack from up to 3 tiles (R: 154 attacks at 1-3 tiles; they walk from 4-11). */
export const SNAKELING_MAGIC_RANGE = 3;
/** R: a hatched snakeling is added 4 ticks after its egg left (t87 -> t91); one that would land as he sinks hatches 3 ticks after he surfaces (t93 -> t103). */
export const EGG_TICKS = 4;
export const HATCH_AFTER_RISE = 3;
/** Melee lands the tick it attacks, the magic bolt a tick later (R t124 attack / t125 splat for both). */
export const SNAKELING_MAGIC_DELAY = 1;

// ---- timings (R) ----

/** First action after the spawn (R t42 -> t53, all seven runs) and after every surfacing (R telejump t69 -> t72). */
export const OPENER_FIRST = 11;
export const RISE_FIRST = 3;
/** Ticks between his actions; some switches cost a tick more (R: rotation 2 phase 4 cloud -> egg 9 -> 13, rotation 4 phase 2 egg -> shot 12 -> 16). */
export const ACT_GAP = 3;
/** First tail swing 4 ticks after a spit (R t118 -> t122). */
export const AFTER_SPIT_TAIL = 4;
/**
 * The tail side is a coin flip (R: 11 left, 11 right, both seen from the same tile) and sets the clock: the next swing
 * comes 8 ticks after a left one and 7 after a right one (R 11 of 11), and whatever follows the last swing (the sink or
 * a volley) 9 after a left one and 8 after a right one (R 11 of 11: sinks t139 / t285, volleys t1275 / t1507).
 */
export const TAIL_NEXT = { left: 8, right: 7 } as const;
export const AFTER_TAIL = { left: 9, right: 8 } as const;
/** Ticks from his last shot or spit to surfacing again (R: shots t157 -> t163, spits t93 -> t100); after a tail it is AFTER_TAIL + SINK_BEFORE. */
export const RISE_AFTER = { shot: 6, spit: 7 } as const;
/** He sinks (seq 5072) 3 ticks before surfacing and is gone one tick before (R sink t66, emerge t69). */
export const SINK_BEFORE = 3;
export const GONE_BEFORE = 1;

/**
 * Tail swing: hits only the tile the player stood on at the swing, read after their move on swing + 5 (R: 8 one-tile
 * steps off it, the latest on swing + 5, took no hit), so it lands on swing + 6; 20-30 typeless (W Strategies, infobox
 * max 30) and a stun ("several seconds", W). The damage tick and the stun length are UNVERIFIED (no recorded hit).
 */
export const TAIL = { windup: 6, min: 20, max: 30, stun: 5 } as const;
/** Tiles beside the pillars the tail never hits (W Strategies safespot; R: 10 swings with the player standing on them, no hit). */
export const TAIL_SAFE: readonly Tile[] = [t(2264, 3072), t(2272, 3072)];
/** Death seq 5804 is 150 cycles = 5 ticks. */
export const DEATH_TICKS = 5;

// ---- rotations (WS "All rotations" / "Rotation 1-4"; positions, order and tiles from R where recorded) ----

export type Style = 'ranged' | 'magic' | 'mixed';
export type Act =
  | { readonly k: 'shot'; readonly style: Style; readonly gap?: number }
  | { readonly k: 'cloud'; readonly fast: Tile; readonly slow: Tile; readonly gap?: number }
  | { readonly k: 'egg'; readonly tile: Tile; readonly gap?: number }
  | { readonly k: 'tail' };

export interface Phase {
  readonly form: Form;
  readonly spot: Spot;
  readonly acts: readonly Act[];
  /** The alternating ranged / magic phase. */
  readonly jad?: boolean;
  /** Tiles, order or gaps not seen in a recording (the shape is the wiki's). */
  readonly unverified?: boolean;
}

const shots = (n: number, style: Style, gap?: number): Act[] => Array.from({ length: n }, (_, i) => ({ k: 'shot', style, ...(i === 0 && gap ? { gap } : {}) }));
/** Alternating ranged / magic, starting with `first`. */
const alternate = (n: number, first: 'ranged' | 'magic'): Act[] =>
  Array.from({ length: n }, (_, i) => ({ k: 'shot', style: (i % 2 === 0) === (first === 'ranged') ? 'ranged' : 'magic' }));
const cloud = (a: readonly [number, number], b: readonly [number, number], gap?: number): Act => ({ k: 'cloud', fast: t(a[0], a[1]), slow: t(b[0], b[1]), ...(gap ? { gap } : {}) });
const egg = (x: number, y: number, gap?: number): Act => ({ k: 'egg', tile: t(x, y), ...(gap ? { gap } : {}) });
const tails = (): Act[] => [{ k: 'tail' }, { k: 'tail' }];

/** The four volleys that fill the shrine and leave the east and west tips clear (R t53-62; W "4 venom cloud barrages"). */
const FILL = (): Act[] => [
  cloud([2268, 3068], [2271, 3068]), cloud([2262, 3069], [2265, 3068]), cloud([2272, 3071], [2272, 3074]), cloud([2262, 3075], [2262, 3072]),
];
/** Volleys seen at the south spot (R t201-t222 and t1201): two, then the other two of the lower row. */
const LOWER = (): Act[] => [cloud([2262, 3069], [2268, 3068]), cloud([2265, 3068], [2271, 3068])];

/** First phase of every rotation, and the first phase of the next one (WS: ranged five times, then the 4 volleys). */
const OPENER: Phase = { form: 'serpentine', spot: 'center', acts: FILL() };
const RETURN: Phase = { form: 'serpentine', spot: 'center', acts: [...shots(5, 'ranged'), ...FILL()], unverified: true };
const CRIMSON: Phase = { form: 'magma', spot: 'center', acts: tails() };
const BLUE_CENTER_4: Phase = { form: 'tanzanite', spot: 'center', acts: shots(4, 'mixed') };

/** Rotation 1 "Crimson A" (R t1020-1095 and t100-163, t954-1083 for phases 1-6; later phases W order, tiles UNVERIFIED). */
const ROT1: readonly Phase[] = [
  OPENER, CRIMSON, BLUE_CENTER_4,
  { form: 'serpentine', spot: 'south', acts: [...shots(5, 'ranged'), egg(2263, 3076), egg(2263, 3073), cloud([2262, 3069], [2265, 3068]), cloud([2271, 3068], [2272, 3071]), egg(2273, 3075), egg(2273, 3078)] },
  CRIMSON,
  { form: 'tanzanite', spot: 'west', acts: shots(5, 'mixed') },
  { form: 'serpentine', spot: 'south', acts: [cloud([2272, 3071], [2271, 3068]), cloud([2272, 3074], [2272, 3077]), cloud([2268, 3068], [2265, 3068]), egg(2266, 3069, 4), egg(2263, 3070), egg(2263, 3073), egg(2263, 3076)], unverified: true },
  { form: 'tanzanite', spot: 'south', acts: [...shots(5, 'mixed'), egg(2263, 3070), cloud([2265, 3068], [2268, 3068]), egg(2263, 3076), cloud([2271, 3068], [2272, 3071]), egg(2263, 3073)], unverified: true },
  { form: 'serpentine', spot: 'west', jad: true, acts: [...alternate(10, 'ranged'), ...FILL()], unverified: true },
  CRIMSON,
  RETURN,
];

/** Rotation 2 "Crimson B" (R t434-643 and t679-914 through phase 8; the Jad phase's 7 recorded shots alternate from ranged). */
const ROT2: readonly Phase[] = [
  OPENER, CRIMSON, BLUE_CENTER_4,
  { form: 'serpentine', spot: 'west', acts: [cloud([2272, 3071], [2271, 3068]), cloud([2272, 3074], [2272, 3077]), cloud([2268, 3068], [2265, 3068]), egg(2266, 3069, 4), egg(2263, 3070), egg(2263, 3073), egg(2263, 3076)] },
  { form: 'tanzanite', spot: 'south', acts: [...shots(5, 'mixed'), egg(2263, 3076), egg(2263, 3073), cloud([2262, 3069], [2265, 3068]), cloud([2271, 3068], [2272, 3071]), egg(2273, 3075), egg(2273, 3078)] },
  CRIMSON,
  { form: 'serpentine', spot: 'east', acts: shots(5, 'ranged') },
  { form: 'tanzanite', spot: 'south', acts: [...shots(5, 'mixed'), egg(2263, 3070), cloud([2265, 3068], [2268, 3068]), egg(2263, 3076), cloud([2271, 3068], [2272, 3071]), egg(2263, 3073)] },
  { form: 'serpentine', spot: 'west', jad: true, acts: [...alternate(10, 'ranged'), ...FILL()], unverified: true },
  CRIMSON,
  RETURN,
];

/** Rotation 3 "Serp" (R t42-193 for phases 1-6; phase 7 on W order, tiles UNVERIFIED). */
const ROT3: readonly Phase[] = [
  OPENER,
  { form: 'serpentine', spot: 'east', acts: [...shots(5, 'ranged'), egg(2273, 3078), egg(2273, 3075), egg(2273, 3072)] },
  { form: 'magma', spot: 'center', acts: [cloud([2272, 3077], [2272, 3074]), egg(2273, 3072), cloud([2271, 3068], [2268, 3068]), egg(2266, 3069), cloud([2262, 3072], [2262, 3069]), egg(2263, 3076), ...tails()] },
  { form: 'tanzanite', spot: 'west', acts: shots(5, 'mixed') },
  { form: 'serpentine', spot: 'south', acts: shots(5, 'ranged') },
  { form: 'tanzanite', spot: 'east', acts: shots(5, 'mixed') },
  { form: 'serpentine', spot: 'center', acts: [cloud([2272, 3071], [2271, 3068]), cloud([2272, 3074], [2272, 3077]), cloud([2268, 3068], [2265, 3068]), egg(2263, 3076, 4), egg(2263, 3073), egg(2273, 3075)], unverified: true },
  { form: 'serpentine', spot: 'west', acts: shots(5, 'ranged') },
  { form: 'tanzanite', spot: 'center', acts: [...shots(5, 'mixed'), ...LOWER(), egg(2263, 3076, 4), egg(2263, 3073), egg(2273, 3075)], unverified: true },
  { form: 'serpentine', spot: 'east', jad: true, acts: alternate(10, 'magic'), unverified: true },
  { form: 'tanzanite', spot: 'center', acts: [egg(2263, 3076), egg(2263, 3073), egg(2273, 3075), egg(2273, 3072)], unverified: true },
  RETURN,
];

/** Rotation 4 "Tanz" (R t1137-1331 and t1368-1541 for phases 1-7; phase 8 on W order, tiles UNVERIFIED). */
const ROT4: readonly Phase[] = [
  OPENER,
  { form: 'tanzanite', spot: 'east', acts: [egg(2272, 3069), egg(2273, 3078), egg(2273, 3075), egg(2273, 3072), ...shots(6, 'mixed', 4)] },
  { form: 'serpentine', spot: 'south', acts: [...shots(4, 'ranged'), ...LOWER()] },
  { form: 'tanzanite', spot: 'west', acts: [egg(2263, 3076), egg(2263, 3073), egg(2266, 3069), egg(2269, 3069), ...shots(4, 'mixed', 4)] },
  { form: 'magma', spot: 'center', acts: [...tails(), ...LOWER()] },
  { form: 'serpentine', spot: 'east', acts: shots(4, 'ranged') },
  {
    form: 'serpentine', spot: 'south',
    acts: [egg(2263, 3076), egg(2263, 3073), egg(2263, 3070), egg(2273, 3072), egg(2273, 3075), egg(2273, 3078), cloud([2272, 3074], [2272, 3077], 4), cloud([2271, 3068], [2272, 3071]), cloud([2268, 3068], [2265, 3068])],
  },
  { form: 'tanzanite', spot: 'west', acts: [...shots(5, 'mixed'), egg(2263, 3076), egg(2263, 3073), egg(2266, 3069), egg(2269, 3069)], unverified: true },
  { form: 'serpentine', spot: 'center', acts: shots(4, 'ranged'), unverified: true },
  { form: 'tanzanite', spot: 'center', acts: [...shots(4, 'mixed'), cloud([2272, 3074], [2272, 3077]), cloud([2271, 3068], [2272, 3071]), cloud([2268, 3068], [2265, 3068])], unverified: true },
  { form: 'serpentine', spot: 'east', jad: true, acts: alternate(8, 'magic'), unverified: true },
  { form: 'tanzanite', spot: 'center', acts: [egg(2263, 3076), egg(2263, 3073), egg(2273, 3075), egg(2273, 3072)], unverified: true },
  RETURN,
];

export const ROTATIONS: readonly (readonly Phase[])[] = [ROT1, ROT2, ROT3, ROT4];
export const ROTATION_NAMES = ['Crimson A', 'Crimson B', 'Serp', 'Tanz'] as const;
export const ROTATION_OPTION = 'rotation';
export const ROTATION_CHOICES = ['Random', ...ROTATION_NAMES.map((n, i) => `${i + 1}: ${n}`)] as const;
/** Index into ROTATIONS of the chosen rotation, -1 = random (W: "chosen at random"). */
export const rotationOf = (o: Readonly<Record<string, unknown>>): number => {
  const m = /^(\d)/.exec(String(o[ROTATION_OPTION] ?? ''));
  return m ? Number(m[1]) - 1 : -1;
};

export function zulrahSpawn(form: Form, spot: Spot, hp?: number, defence?: number): NpcSpawn {
  return {
    npcId: FORM_NPC[form], name: 'Zulrah', combatLevel: 725, tile: SPOT_TILE[spot], size: SIZE.zulrah, standSeq: BAS.zulrah, walkSeq: BAS.zulrah,
    orientation: 0, combat: ZULRAH_COMBAT[form], boss: true, ...(hp !== undefined ? { hp } : {}), ...(defence !== undefined ? { defence } : {}), freezable: false,
  };
}

export function snakelingSpawn(kind: 'melee' | 'magic', tile: Tile): NpcSpawn {
  return {
    npcId: kind === 'melee' ? NPC.snakelingMelee : NPC.snakelingMagic, name: 'Snakeling', combatLevel: 90, tile, size: SIZE.snakeling,
    standSeq: BAS.snakelingStand, walkSeq: BAS.snakelingWalk, orientation: 0, combat: SNAKELING_COMBAT[kind],
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 5073 SNAKEBOSS_EMERGEFAST, 5072 SNAKEBOSS_SINKFAST). */
export const STAGE_SEQ = { spawn: 5073, despawn: 5072 } as const;
