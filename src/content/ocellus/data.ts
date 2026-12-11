// Ocellus (The Fractured Archive) Phase 1 and Phase 4 numbers. Every value cites docs/bosses/ocellus.md by section.

import { npcStats, type NpcCombat, type NpcSpawn, type Tile } from '../../shared';

/** The room is on plane 1 of template region 16472 (x 4096-4159, y 5632-5695; ocellus.md 6). */
export const PLANE = 1;
export const REGION = 16472;

export const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** Npc ids (ocellus.md 1). */
export const NPC = { intro: 16671, p1: 16674, p2: 16675, p3: 16677, voidFloor: 16668, rift: 16678 } as const;

/** Seqs (ocellus.md 2). */
export const SEQ = {
  p1Stand: 14804,
  p1Walk: 14805,
  volley: 14806,
  volleyLast: 14807,
  charge: 14809,
  expend: 14810,
  explode: 14811,
  teleportOut: 14812,
  teleportIn: 14813,
  p1End: 14814,
  p2Start: 14837,
  p2Stand: 14839,
  p3Stand: 14840,
  p3Walk: 14849,
  quadrantAttack: 14844,
  windStart: 14855,
  windEnd: 14856,
  deflectIn: 14863,
  deflectLoop: 14864,
  deflectOut: 14865,
  death: 14872,
  riftSpawn: 14896,
  riftDeath: 14897,
  riftDetonate: 14898,
} as const;

/**
 * Teleport fade in client cycles from the seq start: he fades out over cycles 30-45 of teleportOut and back in
 * over 0-20 of teleportIn (ocellus.md 10.7). The end values (fully invisible, then opaque) are UNVERIFIED.
 */
export const TELEPORT_FADE = { outStart: 30, outCycles: 15, inStart: 0, inCycles: 20, invisible: 255 } as const;

/** Spotanims (ocellus.md 2). */
export const SPOT = {
  magicLaunch: 4228,
  magicProj: 4229,
  rangedLaunch: 4231,
  rangedProj: 4232,
  /** ocellus_proj_test: the expend's projectile, one per hit (ocellus.md 3.6). */
  expendProj: 4235,
  charge: 4260,
  explodeNpc: 4261,
  /** p1_explode_floor, +0..3 = rotations 0/90/180/270. */
  explodeFloor: 4262,
  teleportOut: 4266,
  teleportIn: 4267,
  toP2: 4268,
  /** vfx_human_ocellus_voidflare_heal: one on the player per expend hit. */
  expendHit: 4307,
  orbSpawn6: 4309,
  orbIdle: 4310,
  orbSpawn12: 4311,
  orbDespawn: 4312,
  windPlayer: 4313,
  orbRegain: 4314,
  windAfterAttack: 4315,
  windAfterDeflect: 4316,
  /** vfx_human_ocellus_voidflare_default: on a player a detonating rift hits (ocellus.md 4.7). */
  riftBlast: 4306,
  hybridMelee: 4328,
  hybridMagic: 4329,
  hybridRanged: 4330,
  voidExplosion: 4339,
  voidTelegraph: 4340,
  death: 4274,
  deathSkirt: 4275,
  deathCrack: 4276,
} as const;

/**
 * Crack mapanims (ocellus.md 2, 3.3; rotations read from the recordings: index 0 points south / south-west,
 * 1 west / north-west, 2 north / north-east, 3 east / south-east). crack 01 = straight lines, 02 = diagonals.
 */
export function crackIds(diagonal: boolean, rot: number): { start: number; plain: number; end: number } {
  const r = rot & 3;
  return diagonal ? { start: 4248 + r, plain: 4252 + 2 * r, end: 4253 + 2 * r } : { start: 4236 + r, plain: 4240 + 2 * r, end: 4241 + 2 * r };
}

/** P4 arena graphics by quadrant (ocellus.md 2, 4.2): range start/loop/end = base+0..2, melee = base+3..5. */
export const ARENA_SPOT: Readonly<Record<Quadrant, number>> = { SW: 4349, NW: 4355, NE: 4361, SE: 4367 };

/** Packet sounds (ocellus.md 7). */
export const SOUND = {
  expend: 6589,
  deflect: 12497,
  windEnd: 4424,
  /** Magic volley: 12519 at once and 12520 at delay 30; ranged volleys send none. */
  magicVolley: 12519,
  magicVolley2: 12520,
  /** One of the two per crack line at its charge, delay 60. */
  crackStart: 12514,
  crackStart2: 12515,
  /** Area sound per line end (one of the two, range 20). */
  crackEnd: 12512,
  crackEnd2: 12513,
  /** A line ending under the player. */
  crackBlocked: 6419,
  /** The player's own deflected attack. */
  deflected: 5196,
  riftDetonate: 7387,
} as const;
export const CRACK_END_RANGE = 20;

// ---- Stats (ocellus.md 1.1, 1-2 players) ----

/** P1: 2,500 hp, def 215, mag 350, rng 250, +150 magic/ranged attack. Ranged defence is light/standard/heavy
 * 50/135/50 but NpcCombat has one field: light/heavy (the wiki's weakness) is used. */
export const P1_COMBAT: NpcCombat = {
  hitpoints: 2500,
  attack: 1,
  strength: 1,
  defence: 215,
  ranged: 250,
  magic: 350,
  defenceBonus: { stab: 150, slash: 95, crush: 60, magic: 100, ranged: 50 },
  attackBonus: 150,
  attackSpeed: 5,
};

/** P2+P3+P4 pool 5,250 (1-2 players); att 325 str 250 def 250 mag 300 rng 300. */
export const P3_COMBAT: NpcCombat = {
  hitpoints: 5250,
  attack: 325,
  strength: 250,
  defence: 250,
  ranged: 300,
  magic: 300,
  defenceBonus: { stab: 150, slash: 100, crush: 30, magic: 200, ranged: 250 },
  attackBonus: 150,
  attackSpeed: 6,
};

/**
 * P4: Defence set to 166 on "End..." (drainable to 150) and ranged / magic defence +100
 * [WIKI The_Fractured_Archive/Strategies 15430133, Ocellus 15422202].
 */
export const P4_COMBAT: NpcCombat = {
  ...P3_COMBAT,
  defence: 166,
  defenceBonus: { ...P3_COMBAT.defenceBonus, magic: 100, ranged: 100 },
};

/** P4 starts at the third destroy, about 25% of the pool (ocellus.md 4.1: 0.231-0.260). */
export const P4_START_FRACTION = 0.25;

/** Void Rift (ocellus.md 4.7, wiki Void Rift: 44 hp, def 175, magic 300). */
export const RIFT_COMBAT: NpcCombat = {
  hitpoints: 44,
  attack: 1,
  strength: 1,
  defence: 175,
  ranged: 1,
  magic: 300,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 },
  attackBonus: 0,
  attackSpeed: 0,
};

// ---- Arena (ocellus.md 3.7, 4.1, 6) ----

export type Quadrant = 'SW' | 'NW' | 'NE' | 'SE';
export const QUADRANTS: readonly Quadrant[] = ['SW', 'NW', 'NE', 'SE'];

/** P1 corners and P4 boss tiles: the SW tile of his 3x3. */
export const CORNER: Readonly<Record<Quadrant, Tile>> = {
  SW: t(4120, 5666),
  NW: t(4120, 5678),
  SE: t(4132, 5666),
  NE: t(4132, 5678),
};
export const MIDDLE = t(4126, 5672);
/** Intro / P1 spawn (ocellus.md 3.1). */
export const P1_SPAWN = t(4126, 5669);
/** First corner weights (ocellus.md 3.7: 30 unique fights NW 12, SE 6, SW 6, NE 6). */
export const FIRST_CORNER_WEIGHTS: readonly [Quadrant, number][] = [['NW', 12], ['SE', 6], ['NE', 6], ['SW', 6]];

/**
 * The corner tour (ocellus.md 3.7): each corner once per 4 and the same order again. The 2nd corner follows from
 * the 1st (12/12, 6/6, 6/6, 6/6); the 3rd from the first two; NW,SW goes NE 7 / SE 5 (rule UNVERIFIED).
 */
export const TOUR_SECOND: Readonly<Record<Quadrant, Quadrant>> = { NW: 'SW', SE: 'NE', SW: 'NE', NE: 'NW' };
export const TOUR_THIRD: Readonly<Record<string, readonly [Quadrant, number][]>> = {
  'NW,SW': [['NE', 7], ['SE', 5]],
  'SE,NE': [['SW', 1]],
  'SW,NE': [['NW', 1]],
  'NE,NW': [['SW', 1]],
};

/** Whether the empty 14807 plays on the slot before a corner's charge after leaving `from` for `to` (44/44). */
export function emptyVolleyAfter(from: Quadrant, to: Quadrant): boolean {
  return from === 'NW' || from === 'NE' || (from === 'SE' && to === 'NW');
}

/**
 * A middle's first set rotation by the quadrant he teleported from: r crosses that quadrant (59 of 59). Of the
 * two, his facing points nearer the player in 34 of 46.
 */
export const MIDDLE_FIRST_R: Readonly<Record<Quadrant, readonly [number, number]>> = { SW: [0, 1], NW: [1, 2], NE: [2, 3], SE: [3, 0] };
export const MIDDLE_TOWARD_PLAYER = 34 / 46;
/** Player start in P1: the south of the room, where the corridor comes in (our choice). */
export const P1_PLAYER_START = t(4127, 5663);
/** Centre of the P3 stepping-stone cross; arms are x 4126-4128 and y 5672-5674 (ocellus.md 6). */
export const CROSS_CENTRE = t(4127, 5673);
/** A quadrant's floor is 2+ tiles off both arms. */
export const QUADRANT_GAP = 2;
/** Room bounding box (ocellus.md 6 mask). */
export const ROOM = { x0: 4115, x1: 4139, y0: 5660, y1: 5685 } as const;
export const SIZE = 3;

export function quadrantSigns(q: Quadrant): { sx: number; sy: number } {
  return { sx: q === 'NE' || q === 'SE' ? 1 : -1, sy: q === 'NW' || q === 'NE' ? 1 : -1 };
}

export function inQuadrant(q: Quadrant, x: number, y: number): boolean {
  const { sx, sy } = quadrantSigns(q);
  return sx * (x - CROSS_CENTRE.x) >= QUADRANT_GAP && sy * (y - CROSS_CENTRE.y) >= QUADRANT_GAP;
}

/** P4 player start: 2 tiles diagonally off his footprint toward the room centre (out of the first void). */
export function p4PlayerStart(q: Quadrant): Tile {
  const c = CORNER[q];
  const { sx, sy } = quadrantSigns(q);
  return t(sx < 0 ? c.x + SIZE - 1 + 2 : c.x - 2, sy < 0 ? c.y + SIZE - 1 + 2 : c.y - 2);
}

// ---- Phase 1 timing (ocellus.md 3) ----

export const P1 = {
  firstVolley: 4,
  firstCharge: 15,
  volleyGap: 5,
  /**
   * Real volleys per run: start +4 +9 (30/30), corner explosion +3 +8 +13 (44/44), expend +7 +12; then one more
   * 5-tick slot right before the charge with no projectile (44 of 44 stationary 14807s), which still runs the
   * middle check. He starts walking with the run's first volley (30/30, every walk, 40 of 41).
   */
  startVolleys: 2,
  explosionVolleys: 3,
  expendVolleys: 2,
  cornerCharges: 7,
  chargeGap: 2,
  /** Corner explosion at first charge + 18 (468 of 468). */
  cornerExplosion: 18,
  /** Shout on the last charge + 3. */
  cornerShout: 15,
  /** Corner crack: decide at charge + 4, hit / meter at + 5. */
  crackDecide: 4,
  crackHit: 5,
  cornerLineTiles: 8,
  /** Crack mapanim delays: far tile 60, inward 61..; end ids at the hit tick, delays 0... */
  crackDelay: 60,
  explosionReach: 2,
  /** After a corner explosion: volley +3, next corner charge +19. */
  explosionToVolley: 3,
  explosionToCharge: 19,
  /** Middle: checked on the slot tick, teleport out in place of it, no shout (0 of 59); in at out + 4; charge in + 4. */
  teleportIn: 4,
  inToCharge: 4,
  middleSets: 4,
  middleSetGap: 8,
  middleExplosion: 6,
  /** Middle line A decides + 3 hits + 4, B decides + 5 hits + 6. */
  lineADecide: 3,
  lineBDecide: 5,
  middleLineTiles: 6,
  /** Expend: shout at the 4th middle explosion + 2, seq at + 4; next volley + 7 (then + 12), next charge + 18. */
  expendShout: 2,
  expend: 4,
  expendToVolley: 7,
  expendToCharge: 18,
  /**
   * Middle sets on the whole hp percent, floor(hp * 100 / max) <= 66 then <= 25, read on the slot tick: this splits
   * all 41 + 40 recorded teleports from every slot without one; 2/3 and 1/4 miss 4 and 6 of them (ocellus.md 3.5).
   */
  thresholds: [66, 25] as readonly number[],
  /**
   * End of P1 from the tick his hp hits 0 (D, the shout and the 0 headbar) [REC 35 of 35]: already in the middle,
   * 14814 at D+3 (17); else teleport out D+2, in D+5, 14814 D+7 (18). Then 14837 + 4268 at 14814 + 7.
   */
  endInMiddle: 3,
  endTeleportOut: 2,
  endTeleportIn: 5,
  endAfterTeleport: 7,
  endToP2: 7,
} as const;

/** Volley projectile (ocellus.md 3.2), packet units as recorded (progress 0 in every recording). */
export const VOLLEY_PROJ = { start: 30, endNear: 95, endFar: 125, nearReach: 4, slope: 40, startHeight: 578, endHeight: 124, progress: 0 } as const;
export const VOLLEY_MAX = 24;
/** Volley style (30 unique fights; exact rule UNVERIFIED): first magic 26 of 30, then keeps 209 of 272. */
export const VOLLEY_FIRST_MAGIC = 26 / 30;
export const VOLLEY_KEEP = 209 / 272;

/** Hit tick offset of a volley from his centre tile at Chebyshev distance d: floor(end / 30). */
export function volleyHitDelay(d: number): number {
  return Math.floor((d <= VOLLEY_PROJ.nearReach ? VOLLEY_PROJ.endNear : VOLLEY_PROJ.endFar) / 30);
}

/** Damage ranges (ocellus.md 5). Blocked cracks 3-5 (1242 hits: 396 / 427 / 419). */
export const DAMAGE = {
  crack: { min: 3, max: 5 },
  explosion: { min: 25, max: 35 },
  expend: { min: 17, max: 19 },
  p4Explosion: { min: 14, max: 16 },
  hybridPrayed: { min: 5, max: 11 },
  hybridUnprayed: { min: 20, max: 51 },
  /** A rift's detonation on a player within 2 tiles: 20 and 23 (the 8 / 9 the same tick were the prayed hybrid). */
  rift: { min: 20, max: 23 },
} as const;
/** Rift detonation reach (hits at 1 and 2 tiles, none at 28+; the edge between is UNVERIFIED). */
export const RIFT_REACH = 2;

/**
 * Meter (ocellus.md 3.6): each line nobody stands on adds `line` to it and heals him as much (643 of 655 rises
 * equal his heal splat that tick). Solo `line` is 8 (17 of 17 corner lines at the 1-2 player hp); middle lines
 * solo are UNVERIFIED, taken as 8 (team raids show them no larger than corner ones). Max 96.
 */
export const METER = { line: 8, max: 96, hitsPer: 16 } as const;

/** Expend hits by meter: max(1, floor(meter / 16)) (64 expends: 0-15 -> 1, 35-38 -> 2, 48-62 -> 3, 68 -> 4, 96 -> 6). */
export function expendHits(meter: number): number {
  return Math.max(1, Math.floor(meter / METER.hitsPer));
}

/** The meter after the expend shout: each hit spends 16, the rest stays (22 -> 6, 35 -> 3, 59 -> 11, 68 -> 4: 59 of 59). */
export function meterAfterExpend(meter: number): number {
  return Math.max(0, Math.min(METER.max, meter) - METER.hitsPer * expendHits(meter));
}

/**
 * Expend projectile 4235 per hit from his centre: leaves at 2 + 6k, lands at the 4307 delay; 500 -> 124 high.
 * The game flies it on curve scripts 10024 / 10018 / 10017; the slope here is UNVERIFIED.
 */
export const EXPEND_PROJ = { start: 2, startHeight: 500, endHeight: 124, slope: 16 } as const;

/**
 * Expend graphics 4307 on the player, one per hit: the first at delay 39 within 3 tiles of his footprint (51/51),
 * else 54 (7/7), each next +6; each hit lands at expend + floor((delay + 18) / 30) (87 hits).
 */
export const EXPEND_GFX = { near: 39, far: 54, step: 6, nearReach: 3, land: 18 } as const;
export function expendDelays(n: number, near: boolean): number[] {
  const d0 = near ? EXPEND_GFX.near : EXPEND_GFX.far;
  return Array.from({ length: n }, (_, i) => d0 + EXPEND_GFX.step * i);
}

/** Expend shout by meter (ocellus.md 3.6). */
export function expendShout(meter: number): string {
  if (meter >= METER.max) return 'Embrace... annihilation...';
  if (meter >= 48) return 'Eradicate...';
  return 'Death... awaits...';
}

export const SHOUT = {
  corner: ['You... fail...', 'Unworthy...', 'Pointless...'],
  disappear: 'You... will disappear...',
  end: 'End...',
  /** The intro npc's line on the transform, with the game message (every fight). */
  start: 'Now... ascension...',
} as const;
export const START_MESSAGE = 'Challenge started: Ocellus.';

// ---- Phase 4 timing (ocellus.md 4) ----

export const P4 = {
  /** First deflect X0 = "End..." + 3. */
  endToDeflect: 3,
  cycle: 60,
  deflectLoop: 2,
  winds: [3, 34] as readonly number[],
  deflectOut: 21,
  attacks: [24, 52] as readonly number[],
  hybridHit: 5,
  meleeArena: 31,
  windEnd: 50,
  arenaLoopEvery: 3,
  riftSpawn: 59,
  maxRifts: 5,
  riftDetonate: 30,
  riftDespawnAfterDetonate: 3,
  riftDespawnAfterDeath: 2,
  /** Void under him + 1 ring for o in [0, 21); the rest of the quadrant for o in [31, 50). */
  voidUnder: [0, 21] as readonly number[],
  voidAround: [31, 50] as readonly number[],
  /** Wind F: damage at F + 1, telegraph spot at F + 3, explosions at F + 6 .. F + 16 step 2. */
  windHit: 1,
  telegraph: 3,
  explosionFirst: 6,
  explosionGap: 2,
  explosions: 6,
  /** Orb: spawn graphic at F (delay 30) 3-8 tiles from the player; idle from F + 13 (12-tick) / F + 7 (6-tick); 12 idle ticks. */
  orbMin: 3,
  orbMax: 8,
  orbIdle12: 13,
  orbIdle6: 7,
  orbTicks: 12,
  /** An orb left alone: he heals the wind damage the tick after it despawns (o 29 / 54, 52 heal splats). */
  orbHealAfter: 1,
  /** Soul split: an unprayed quadrant attack heals him its damage 2 ticks after it lands (o 31 / 59). */
  soulSplitAfter: 2,
  /**
   * Deflects by the cycle offset of the player's attack tick: Deflect Melee (headicon 15) o 0-24, Deflect Missiles
   * (headicon 16) o 31-52 (icons: 73 / 64 cycles). A deflected attack does 0 to him and its damage to the player,
   * with the message and synth 5196 (recorded: a scythe swing at o 24, bow shots at o 31 and 37).
   */
  deflectMelee: [0, 24] as readonly number[],
  deflectRanged: [31, 52] as readonly number[],
  /** Killed while floating (o 0-20): the deflect-out seq on the kill tick, the death seq 3 later (6 of 6; grounded kills die at once). */
  deathAfterLanding: 3,
} as const;

export const DEFLECT_MESSAGE = 'Ocellus deflects your damage back at you!';

/** Void floor damage per tick on it: UNVERIFIED (ocellus.md 4.3, no hit recorded); our value. */
export const VOID_DAMAGE = 10;

export const MESSAGE = { wind: 'Ocellus manipulates your lifeforce!' } as const;

// ---- Spawns ----

/** The intro npc he turns from is added facing north (40 of 40) and gets no face block before the first volley. */
export function p1Spawn(tile: Tile): NpcSpawn {
  return { npcId: NPC.p1, name: 'Ocellus', combatLevel: 1121, tile, size: SIZE, standSeq: SEQ.p1Stand, walkSeq: SEQ.p1Walk, orientation: 1024, combat: P1_COMBAT, boss: true };
}

/**
 * Face coordinate of a middle set's direction r (0 south, 1 west, 2 north, 3 east): 10 tiles from the room centre.
 * Teleport-in faces the first set's direction (79 of 79); each set is the face angle r * 512 (312 of 312).
 */
export function middleFaceTile(r: number): Tile {
  const d = [[0, -10], [-10, 0], [0, 10], [10, 0]][r & 3]!;
  return t(CROSS_CENTRE.x + d[0]!, CROSS_CENTRE.y + d[1]!);
}

/**
 * The spawn with his Defence at the drain cap (NPC_STATS defenceFloor: 60% of base) when the team-drain option
 * is on. Own twisted bow splats on P1 in the official files run 3-37% zeros per file (inv 94 slot 3 =
 * 20997); undrained Defence 215 gives about 50%, the cap about 25%, so teams play him drained.
 */
export function withTeamDrain(spawn: NpcSpawn, on: boolean): NpcSpawn {
  const floor = npcStats(spawn.npcId)?.defenceFloor;
  return on && floor !== undefined ? { ...spawn, defence: floor } : spawn;
}

/** P2 (16675) after the transform: the shared P2-P4 pool, full; P1 practice ends here. */
export function p2Spawn(tile: Tile, orientation: number): NpcSpawn {
  return { npcId: NPC.p2, name: 'Ocellus', combatLevel: 1121, tile, size: SIZE, standSeq: SEQ.p2Stand, walkSeq: SEQ.p2Stand, orientation, combat: P3_COMBAT, boss: true, attackable: false };
}

export function p4Spawn(tile: Tile): NpcSpawn {
  return { npcId: NPC.p3, name: 'Ocellus', combatLevel: 1601, tile, size: SIZE, standSeq: SEQ.p3Stand, walkSeq: SEQ.p3Walk, orientation: 0, combat: P4_COMBAT, boss: true };
}

/** The rift idles on its cache def's stand seq (no stand-seq packets in the recordings); spawn seq 14896 is an action. */
export function riftSpawn(tile: Tile, standSeq: number): NpcSpawn {
  return { npcId: NPC.rift, name: 'Void Rift', combatLevel: 0, tile, size: 1, standSeq, walkSeq: standSeq, orientation: 0, combat: RIFT_COMBAT };
}

// ---- Crack line geometry (ocellus.md 3.3, 3.5) ----

/** A crack line: tiles from the far tile inward, and the mapanim ids. */
export interface CrackLine {
  readonly tiles: readonly Tile[];
  readonly diagonal: boolean;
  readonly rot: number;
}

/**
 * The seven corner lines for his SW tile in a corner, as (a, b) offsets in the SW corner's frame (east, north):
 * rows y+1 / y+2 east, columns x+1 / x+2 north, and the three north-east diagonals; far tile first. Other
 * corners mirror the offsets about his 3x3 (ocellus.md 3.3).
 */
const CORNER_LINE_SHAPES: readonly { readonly far: readonly [number, number]; readonly step: readonly [number, number] }[] = [
  { far: [10, 1], step: [-1, 0] },
  { far: [10, 2], step: [-1, 0] },
  { far: [1, 10], step: [0, -1] },
  { far: [2, 10], step: [0, -1] },
  { far: [10, 10], step: [-1, -1] },
  { far: [9, 10], step: [-1, -1] },
  { far: [10, 9], step: [-1, -1] },
];
export const CORNER_LINE_COUNT = CORNER_LINE_SHAPES.length;

/** How often each shape shows, by far tile (1137 corner charges): (10,1) 148, (10,2) 57, (1,10) 157, ... */
export const CORNER_LINE_WEIGHTS: readonly number[] = [148, 57, 157, 61, 87, 106, 103];
/**
 * Lines go as 3 tendrils fired in turn: each keeps its line (the one 3 back) 211 of 408 times, else takes one
 * none of the last 5 lines used (k-1, k-2: 0 of 614 / 511 repeats; k-4, k-5: 0 of 305 / 203).
 */
export const CORNER_LINE_KEEP = 211 / 408;
export const CORNER_LINE_MEMORY = 5;

/** Rotation index of an outward direction (dx, dy), 0 = south / south-west clockwise. */
function rotOf(dx: number, dy: number): number {
  if (dx !== 0 && dy !== 0) return dx < 0 ? (dy < 0 ? 0 : 1) : dy > 0 ? 2 : 3;
  if (dy < 0) return 0;
  if (dx < 0) return 1;
  if (dy > 0) return 2;
  return 3;
}

export function cornerLine(q: Quadrant, shape: number): CrackLine {
  const c = CORNER[q];
  const s = CORNER_LINE_SHAPES[shape]!;
  // SW-frame corner points into the room east/north; mirror for the others (index 0..2 -> 2..0).
  const mx = q === 'SE' || q === 'NE';
  const my = q === 'NW' || q === 'NE';
  const map = (a: number, b: number): Tile => t(c.x + (mx ? SIZE - 1 - a : a), c.y + (my ? SIZE - 1 - b : b));
  const tiles: Tile[] = [];
  for (let i = 0; i < P1.cornerLineTiles; i++) tiles.push(map(s.far[0] + s.step[0] * i, s.far[1] + s.step[1] * i));
  const out = [-s.step[0] * (mx ? -1 : 1), -s.step[1] * (my ? -1 : 1)] as const;
  return { tiles, diagonal: s.step[0] !== 0 && s.step[1] !== 0, rot: rotOf(out[0], out[1]) };
}

/**
 * The middle set's two lines for rotation r (0..3, each a 90 degree clockwise turn about his centre tile):
 * at r = 0 line A runs south-east from (2,-1) to far (7,-6) and line B south-west from (0,-1) to far (-5,-6),
 * offsets from his SW tile (4126,5672) - read from the recordings; the four B far tiles of ocellus.md 3.5 are
 * these turned.
 */
export function middleLines(r: number): { readonly a: CrackLine; readonly b: CrackLine } {
  const cx = MIDDLE.x + 1;
  const cy = MIDDLE.y + 1;
  const turn = (x: number, y: number): Tile => {
    let dx = x - cx;
    let dy = y - cy;
    for (let i = 0; i < (r & 3); i++) [dx, dy] = [dy, -dx];
    return t(cx + dx, cy + dy);
  };
  const line = (far: readonly [number, number], step: readonly [number, number], rot0: number): CrackLine => {
    const tiles: Tile[] = [];
    for (let i = 0; i < P1.middleLineTiles; i++) tiles.push(turn(MIDDLE.x + far[0] + step[0] * i, MIDDLE.y + far[1] + step[1] * i));
    return { tiles, diagonal: true, rot: (rot0 + r) & 3 };
  };
  return { a: line([7, -6], [-1, 1], 3), b: line([-5, -6], [1, 1], 0) };
}

/** Chebyshev distance from a tile to a size-3 footprint at sw (0 = under him). */
export function fromFootprint(sw: Tile, tile: Tile): number {
  const dx = tile.x < sw.x ? sw.x - tile.x : tile.x > sw.x + SIZE - 1 ? tile.x - (sw.x + SIZE - 1) : 0;
  const dy = tile.y < sw.y ? sw.y - tile.y : tile.y > sw.y + SIZE - 1 ? tile.y - (sw.y + SIZE - 1) : 0;
  return Math.max(dx, dy);
}

/** Tiles of the ring 1..reach out around his footprint. */
export function ringTiles(sw: Tile, reach: number, from = 1): Tile[] {
  const out: Tile[] = [];
  for (let x = sw.x - reach; x <= sw.x + SIZE - 1 + reach; x++) {
    for (let y = sw.y - reach; y <= sw.y + SIZE - 1 + reach; y++) {
      const tile = t(x, y);
      const d = fromFootprint(sw, tile);
      if (d >= from && d <= reach) out.push(tile);
    }
  }
  return out;
}

export const sameTile = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y && a.plane === b.plane;
export const chebyshev = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 14813 NPC_OCELLUS_PHASE1_TELEPORT_IN, 14812 NPC_OCELLUS_PHASE1_TELEPORT_OUT). */
export const STAGE_SEQ = { spawn: 14813, despawn: 14812 } as const;
