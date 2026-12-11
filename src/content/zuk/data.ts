// TzKal-Zuk (Inferno wave 69) numbers. Every value cites docs/bosses/zuk.md by section (jad.md for the
// wave-69 JalTok-Jad); UNVERIFIED marks what no recording measured.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export const REGION = 9043;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Npc ids (zuk.md 1). */
export const ZUK_ID = 7706;
export const GLYPH_ID = 7707;
export const MEJJAK_ID = 7708;
export const XIL_ID = 7702;
export const ZEK_ID = 7703;
export const JAD_ID = 7704;
export const HURKOT_ID = 7705;

/** Zuk and glyph seqs (zuk.md 2.1). */
export const SEQ = {
  spawn: 7563,
  stand: 7564,
  attack: 7566,
  defend: 7565,
  death: 7562,
  glyph: 7567,
  glyphHit: 7568,
  wallRight: 7559,
  wallLeft: 7560,
} as const;

/** Jal-MejJak seqs (zuk.md 2.1). */
export const MEJJAK_SEQ = { spawn: 2864, stand: 2867, walk: 2863, throw: 2868, block: 2869, death: 2866 } as const;
/** Jal-Xil / Jal-Zek seqs (seqtypes jalxil_* 7602-7607, jalakxil_* 7608-7613). */
export const XIL_SEQ = { stand: 7602, walk: 7603, melee: 7604, ranged: 7605, death: 7606, block: 7607 } as const;
export const ZEK_SEQ = { walk: 7608, stand: 7609, magic: 7610, resurrect: 7611, melee: 7612, death: 7613 } as const;
/** JalTok-Jad (jad.md 2) and Inferno Yt-HurKot (jad.md 6.3). */
export const JAD_SEQ = { stand: 7589, walk: 7588, melee: 7590, block: 7591, magic: 7592, ranged: 7593, death: 7594 } as const;
export const HURKOT_SEQ = { stand: 2636, walk: 2634, heal: 2639, attack: 2637, block: 2635, death: 2638 } as const;

/** Spotanims (zuk.md 2.1, jad.md 2). */
export const SPOT = {
  zukProjectile: 1375,
  meteor: 660,
  meteorBlast: 659,
  heal: 444,
  zekProjectile: 1376,
  xilProjectile: 1377,
  jadLaunch: 447,
  jadTravel: 448,
  jadFollow: 449,
  jadEnd: 450,
  jadRock: 451,
  impact: 157,
} as const;

/** Synths (zuk.md 2.2, 2.3; jad.md 2). 155/156 are area sounds in the game. */
export const SOUND = {
  zukAttack: 155,
  zukLand: 156,
  mejjakThrow: 155,
  lavaLand: 156,
  cutscenePlace: 1678,
  wallsFall: 1487,
  cutsceneEnd: 3686,
  death: 409,
  mejjakDie: 900,
  mejjakDeath: 899,
  jadCast: 159,
  jadLaunch: 162,
  jadLand: 163,
  jadMelee: 408,
  jadBlock: 2700,
} as const;

/** Messages (zuk.md 2.3). */
export const MSG = {
  shake: 'A great power is starting to shake the cavern...',
  keh: "No! TzKal-Zuk's prison is breaking down. There's nothing I can do for you now, JalYt!",
  /** As the game sends it (zuk.md); the chat box renders the tag. */
  wave: '<col=ef1020>Wave: 69</col>',
  enrage: 'TzKal-Zuk has become enraged and is fighting for his life.',
} as const;

// ---- Arena (zuk.md 9) ----

export const PLAYER_START = t(2271, 5356);
export const ZUK_TILE = t(2268, 5364);
/** Zuk's projectile source, the centre of the 7x7 (zuk.md 2.2). */
export const ZUK_CENTRE = t(2271, 5367);
export const GLYPH_SPAWN = t(2270, 5363);
export const GLYPH_ROW = 5360;
export const GLYPH_WEST = 2257;
export const GLYPH_EAST = 2283;
export const JAD_TILE = t(2270, 5347);
export const MEJJAK_TILES: readonly Tile[] = [t(2262, 5363), t(2266, 5363), t(2276, 5363), t(2280, 5363)];
/**
 * Wave-69 Yt-HurKot spawns, just north of Jad (jad.md 6.2): (2270,5352) and (2272,5352) in 2 of 2 recordings
 * (rsprox-1754 t18100, rsprox-199 t79), the third on (2271,5352) or (2271,5355).
 */
export const HURKOT_TILES: readonly Tile[] = [t(2270, 5352), t(2272, 5352)];
export const HURKOT_THIRD: readonly Tile[] = [t(2271, 5352), t(2271, 5355)];
/** Walkable floor rectangle (zuk.md 9). */
export const FLOOR = { x0: 2257, x1: 2285, y0: 5329, y1: 5358 } as const;
/** Player rows the glyph covers (zuk.md 4.2). */
export const COVER_Y0 = 5356;
export const COVER_Y1 = 5358;
/**
 * Set spawn tiles (SW), "behind you" [WIKI Inferno/Strategies 15380843]: the mager 6 tiles from the west corner
 * safespot (2260,5358), the ranger 5 from the east one (2282,5358), each straight south of it. Never recorded
 * (zuk.md 6.3): the distances are the wiki's, the exact tiles UNVERIFIED.
 */
export const ZEK_TILE = t(2257, 5349);
export const XIL_TILE = t(2282, 5351);

/** Locs that change on S (zuk.md 9): the dormant glyph removed, prison walls added. */
export const LOC_DEL = { id: 30338, tile: GLYPH_SPAWN, shape: 10, rot: 3 } as const;
export const LOC_ADD: readonly { readonly id: number; readonly tile: Tile; readonly shape: number; readonly rot: number }[] = [
  { id: 30340, tile: t(2267, 5364), shape: 10, rot: 1 },
  { id: 30342, tile: t(2267, 5366), shape: 10, rot: 1 },
  { id: 30344, tile: t(2268, 5364), shape: 10, rot: 3 },
  { id: 30339, tile: t(2275, 5364), shape: 10, rot: 3 },
  { id: 30341, tile: t(2275, 5366), shape: 10, rot: 3 },
  { id: 30343, tile: t(2273, 5364), shape: 10, rot: 3 },
];
export const LOC_ANIMS: readonly { readonly tile: Tile; readonly seq: number }[] = [
  { tile: t(2268, 5364), seq: SEQ.wallLeft },
  { tile: t(2273, 5364), seq: SEQ.wallRight },
];

// ---- Timing in ticks, relative to S = the tick Zuk is added (zuk.md 3, 4.1, 12) ----

export const FIRST_ATTACK = 21;
export const SPEED = 10;
export const ENRAGED_SPEED = 7;
/** Glyph: steps south on S+2..S+4, walks from S+9, stands 4 ticks after reaching a corner. */
export const GLYPH_FIRST_WALK = 9;
export const GLYPH_CORNER_STAND = 4;
/** Zuk, glyph and Jad despawn this long after Zuk's death seq (zuk.md 8). */
export const DESPAWN_AFTER_DEATH = 5;
/**
 * A MejJak is removed 2 ticks after its death seq [REC rsprox-1754: 4 of 4 player kills seq 2866 -> npc_del +2]. On
 * Zuk's death its seq is delayed to the next tick, so that is 3 after his death tick (3299 t13729 -> t13732).
 */
export const MEJJAK_DESPAWN_AFTER_SEQ = 2;
/** Xil, Zek and HurKot removal after Zuk's death tick (the MejJak's +1 seq +3; UNVERIFIED for them). */
export const ADD_DESPAWN_AFTER_ZUK_DEATH = 4;
/** Spot 444 height on Zuk and Jad [REC 1468 of 1516 spot 444 at h=256]. */
export const HEAL_SPOT_HEIGHT = 256;
/** Wave message (zuk.md 2.3). */
export const WAVE_MESSAGE = 8;

/** Phase thresholds, strictly below, one-shot (zuk.md 5). */
export const HP_SET_PAUSE = 600;
export const HP_JAD = 480;
export const HP_ENRAGE = 240;

/** Set timer (zuk.md 7.1): first set after one full shield rotation (wiki rule, UNVERIFIED 7.2). */
export const SET_FIRST = FIRST_ATTACK + 60;
export const SET_EVERY = 350;
export const SET_PAUSE_BONUS = 175;

/** Zuk's projectile (zuk.md 2.2): start 50, end 16 + 10d, heights 390/124, angle 0, progress 64 glyph / 128 player. */
export const ZUK_PROJ = { start: 50, endBase: 16, perTile: 10, startHeight: 390, endHeight: 124, slope: 0, progressGlyph: 64, progressPlayer: 128 } as const;
/** Hit tick offset for distance d from ZUK_CENTRE (zuk.md 3.2). */
export function zukHitDelay(d: number): number {
  return Math.floor((ZUK_PROJ.endBase + ZUK_PROJ.perTile * d) / 30);
}
/** One typeless roll 0..148 (zuk.md 3.3). */
export const ZUK_MAX_HIT = 148;

/** MejJak (zuk.md 6.2). */
export const MEJJAK = {
  firstThrow: 4,
  every: 3,
  healDelay: 4,
  healMin: 15,
  healMax: 24,
  lavaDelay: 3,
  /**
   * Lava tiles (zuk.md 6.2, rsprox-1754 35 of 35 volleys): side = +1 / -1 with the player 3+ tiles east / west of
   * the healer at the start of the throw tick, else 0; one tile per lane (east, middle, west) at
   * x = own x + 2*side + 2*lane + (-1..1), y = own y - max(5, 4 + (0..4)) (40 of 105 on -5, 20..23 on each other row).
   */
  lavaSideAt: 3,
  lavaRowNear: 5,
  lavaRowRoll: 4,
  /** 659 and sound 156 (range 8) on each landing tile, both delayed 0..5 cycles (105 of 105). */
  lavaBlastDelayMax: 5,
  lavaSoundRange: 8,
  lavaMin: 5,
  lavaMax: 10,
  /** Heal projectile to Zuk's SW, rev234 units. */
  healProj: { start: 0, end: 90, slope: 16, progress: 64, startHeight: 70, endHeight: 128 },
  /** Lava projectile: v1 units x4 (zuk.md 2.2 note). Angle 40..50 random. */
  lavaProj: { start: 0, end: 90, slope0: 40, slope1: 50, progress: 0, startHeight: 68, endHeight: 0 },
} as const;

/** Wave-69 JalTok-Jad (jad.md 2, 3, 6, 10). */
export const JAD = {
  speed: 8,
  meleeSpeed: 4,
  firstAttack: 6,
  readOffset: 3,
  rangedHit: 5,
  maxHit: 113,
  range: 15,
  despawnAfterDeath: 6,
  healersBelow: 175,
  healerCount: 3,
} as const;
export const JAD_PROJ = { slope: 16, progress: 32, startHeight: 512, endHeight: 124 } as const;
export const JAD_MAGIC: readonly { readonly id: number; readonly start: number; readonly endBase: number }[] = [
  { id: SPOT.jadTravel, start: 2, endBase: 2 },
  { id: SPOT.jadFollow, start: 6, endBase: 6 },
  { id: SPOT.jadEnd, start: 10, endBase: 12 },
];
export function jadMagicDelay(d: number): number {
  return Math.floor((2 + 8 * d) / 30);
}
/**
 * Inferno Yt-HurKot: heal adjacent 15..24 every 4, crush max 18, attack 2 ticks after the first hit, back to Jad
 * 4 ticks out of the player's reach (jad.md 6.3; measured on Fight Caves healers, the wiki gives both the rule).
 */
export const HURKOT = { every: 4, healMin: 15, healMax: 24, maxHit: 18, firstAttack: 2, giveUp: 4, despawnAfterDeath: 4 } as const;

/** The set (zuk.md 6.3, wiki): 4-tick attackers. Projectile timing and hit delay UNVERIFIED. */
export const SET = {
  speed: 4,
  range: 15,
  xil: { rangedMax: 46, meleeMax: 19 },
  zek: { magicMax: 70, meleeMax: 52 },
  proj: { start: 30, endBase: 30, perTile: 5, startHeight: 260, endHeight: 124, slope: 16, progress: 64 },
  firstAttack: 4,
  despawnAfterDeath: 3,
} as const;
export function setHitDelay(d: number): number {
  return Math.floor((SET.proj.endBase + SET.proj.perTile * d) / 30);
}

// ---- Combat stats (zuk.md 1; wiki) ----

const noDef = { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 };

/** The typeless roll averages the ranged and magic rolls (HitSpec.accuracyStyles); attackBonus is the +550
 * both styles share. Zuk never melees; `attack` is the wiki's 350. */
export const ZUK_COMBAT: NpcCombat = {
  hitpoints: 1200, attack: 350, strength: 600, defence: 260, ranged: 400, magic: 150,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 350, ranged: 100 }, attackBonus: 550, attackSpeed: SPEED,
};
export const GLYPH_COMBAT: NpcCombat = {
  hitpoints: 600, attack: 1, strength: 1, defence: 50, ranged: 1, magic: 0, defenceBonus: noDef, attackBonus: 0, attackSpeed: 0,
};
export const MEJJAK_COMBAT: NpcCombat = {
  hitpoints: 75, attack: 1, strength: 1, defence: 100, ranged: 1, magic: 1, defenceBonus: noDef, attackBonus: 0, attackSpeed: MEJJAK.every,
};
/** Defence bonuses of the set and Jad are not in the spec: 0 (UNVERIFIED). */
export const XIL_COMBAT: NpcCombat = {
  hitpoints: 125, attack: 140, strength: 180, defence: 60, ranged: 250, magic: 90, defenceBonus: noDef, attackBonus: 0, attackSpeed: SET.speed,
};
export const ZEK_COMBAT: NpcCombat = {
  hitpoints: 220, attack: 370, strength: 510, defence: 260, ranged: 510, magic: 300, defenceBonus: noDef, attackBonus: 0, attackSpeed: SET.speed,
};
export const JAD_COMBAT: NpcCombat = {
  hitpoints: 350, attack: 750, strength: 1020, defence: 480, ranged: 1020, magic: 510, defenceBonus: noDef, attackBonus: 0, attackSpeed: JAD.speed,
};
/** [W Yt-HurKot, level 141]: magic and ranged defence +130 (light, standard and heavy alike), melee 0. */
export const HURKOT_COMBAT: NpcCombat = {
  hitpoints: 90, attack: 165, strength: 125, defence: 100, ranged: 150, magic: 150,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 130, ranged: 130 }, attackBonus: 0, attackSpeed: HURKOT.every,
};

/** Orientation JAU11: 0 south, 512 west, 1024 north, 1536 east; NW = 768. */
const SOUTH = 0;
const NORTH_WEST = 768;

export const zukSpawn = (): NpcSpawn => ({
  npcId: ZUK_ID, name: 'TzKal-Zuk', combatLevel: 1400, tile: ZUK_TILE, size: 7, standSeq: SEQ.stand, walkSeq: SEQ.stand,
  orientation: SOUTH, combat: ZUK_COMBAT, boss: true,
});
export const glyphSpawn = (): NpcSpawn => ({
  npcId: GLYPH_ID, name: 'Ancestral Glyph', combatLevel: 0, tile: GLYPH_SPAWN, size: 3, standSeq: SEQ.glyph, walkSeq: SEQ.glyph,
  orientation: SOUTH, combat: GLYPH_COMBAT, attackable: false, blocksNpcs: false, // walks through, never in the way
});
export const mejjakSpawn = (tile: Tile): NpcSpawn => ({
  npcId: MEJJAK_ID, name: 'Jal-MejJak', combatLevel: 250, tile, size: 1, standSeq: MEJJAK_SEQ.stand, walkSeq: MEJJAK_SEQ.walk,
  orientation: SOUTH, combat: MEJJAK_COMBAT,
});
export const xilSpawn = (tile: Tile): NpcSpawn => ({
  npcId: XIL_ID, name: 'Jal-Xil', combatLevel: 370, tile, size: 3, standSeq: XIL_SEQ.stand, walkSeq: XIL_SEQ.walk,
  orientation: 1024, combat: XIL_COMBAT,
});
export const zekSpawn = (tile: Tile): NpcSpawn => ({
  npcId: ZEK_ID, name: 'Jal-Zek', combatLevel: 490, tile, size: 4, standSeq: ZEK_SEQ.stand, walkSeq: ZEK_SEQ.walk,
  orientation: 1024, combat: ZEK_COMBAT,
});
export const jadSpawn = (): NpcSpawn => ({
  npcId: JAD_ID, name: 'JalTok-Jad', combatLevel: 900, tile: JAD_TILE, size: 5, standSeq: JAD_SEQ.stand, walkSeq: JAD_SEQ.walk,
  orientation: NORTH_WEST, combat: JAD_COMBAT,
});
export const hurkotSpawn = (tile: Tile): NpcSpawn => ({
  npcId: HURKOT_ID, name: 'Yt-HurKot', combatLevel: 141, tile, size: 1, standSeq: HURKOT_SEQ.stand, walkSeq: HURKOT_SEQ.walk,
  orientation: SOUTH, combat: HURKOT_COMBAT,
});

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 7562 ZUK_DEATH). */
export const STAGE_SEQ = { despawn: 7562 } as const;
