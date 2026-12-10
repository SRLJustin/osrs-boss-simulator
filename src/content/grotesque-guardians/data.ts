// Grotesque Guardians numbers (docs/bosses/grotesque-guardians.md). Sources: [R1863] =
// replays/community/bosses/OSRS-GrotesqueGuardians-1863-rev227-LeaguesV.bin (46 kills, a boosted Leagues player),
// [R2189] / [R2219] = the -2189-rev228 / -2219-rev228-LeaguesV recordings beside it, [CACHE] = DEFAULT_CACHE_ID dumps,
// [MAP] = collision of region 6727, [W page oldid] = the wiki as fetched 2026-12-11 (Grotesque_Guardians 15413265,
// Dusk 15352439, Dawn 15422957, Grotesque_Guardians/Strategies 15418471). UNVERIFIED = neither a recording nor the
// wiki gives the number. Tick offsets are counted from the tick the named form appears.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The Slayer Tower roof instance template, map square (26 << 8 | 71) [CACHE]; the roof is plane 0. */
export const REGION = 6727;
/** Plane 1 holds the bridge terrain round the roof [MAP: plane 1 rows outside the roof]. */
export const PLANES = [0, 1] as const;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/**
 * Walkable roof [MAP]: x 1689..1704, y 4567..4582, plus 4-tile bays north (y 4583) and south (y 4566) at x 1695..1698
 * and 1-tile bays west and east at y 4573..4576. Rocks, lightning, stone balls and spheres land on the 16 x 16 square
 * [R1863: every 1435 / 1416 / 1424 / 1437 target inside it].
 */
export const ROOM = { x0: 1689, x1: 1704, y0: 4567, y1: 4582 } as const;
/** Prison centres [R1863: 46 pulls, x 1691..1701, y 4569..4579; UNVERIFIED that the box is not wider]. */
export const PRISON_BOX = { x0: 1691, x1: 1701, y0: 4569, y1: 4579 } as const;

/** The player's tile after the Quick-start ring [R1863: (1696..1698, 4580) at the add tick, 5 of 5 read]. */
export const PLAYER_START = t(1697, 4580);

/** Npc forms [CACHE names, W Dusk / Dawn "Monster ID"]. */
export const NPC = {
  duskP1: 7851, dawnP1: 7852, dawnFly: 7853, duskFly: 7855, duskP2: 7882, duskP3: 7883, dawnP3: 7884,
  dawnDeath: 7885, duskDawnDies: 7886, duskP4Spawn: 7887, duskP4: 7888, duskDeath: 7889,
} as const;

/**
 * Quick-start spawns (SW tiles) [R1863 + R2189 + R2219: 56 of 56 adds each]: Dusk (1689, 4573), Dawn (1701, 4573).
 * Dawn walks to (1699, 4573) when she flies off and comes back there [53 of 53 7853 adds].
 */
export const SPAWN = { dusk: t(1689, 4573), dawn: t(1701, 4573), dawnBack: t(1699, 4573) } as const;
/** Dusk's glide to the west wall (size-6 7855 SW) [R1863: 47 of 47], his P3 tile after it [R1863: 40 of 47]. */
export const DUSK_WALL = t(1690, 4572);
export const DUSK_P3_TILE = t(1691, 4571);

/** Sizes [CACHE]: both 4x4; Dusk's 7855 / 7887 / 7888 / 7889 forms are 6x6. */
export const SIZE = { small: 4, big: 6 } as const;

/**
 * Seqs [CACHE, R1863]. Dawn (framemap 1743): stand / walk 7768, kick 7769, ranged 7770, stone ball 7771, lightning 7772,
 * fly up 7773, fly down 7774, defend 7775, death 7776, crumble 7777 (7885). Dusk (framemap 1744): P1 / P3 stand 7781
 * walk 7782, P2 stand 7779 walk 7780, 7855 (gliding) stand / walk 7791, P4 stand 7797 walk 7798, P1 / P3 slash 7785 (sweep 7787, 3 of 300), P2 slash 7786
 * and sweep 7788, defend 7794, glide 2851, lightning 7792, lightning end 8758, mourning 7795, prison spawn 7796,
 * later prisons 7799, P4 slash 7800, P4 ranged 7801, forcefield 7802, death 7803, crumble 7809 (7889). P4 Dusk's
 * defend is his stand 7797 [R1863: 7797 after each hit on 7888, never 7794].
 */
export const DAWN_SEQ = {
  stand: 7768, kick: 7769, ranged: 7770, stone: 7771, lightning: 7772, flyUp: 7773, flyDown: 7774, defend: 7775,
  death: 7776, crumble: 7777,
} as const;
export const DUSK_SEQ = {
  stand: 7781, walk: 7782, p2Stand: 7779, p2Walk: 7780, p4Stand: 7797, p4Walk: 7798, slash: 7785, p2Slash: 7786,
  p2Sweep: 7788, defend: 7794, glide: 2851, flyStand: 7791, lightning: 7792, lightningEnd: 8758, mourn: 7795, prisonSpawn: 7796,
  prison: 7799, p4Slash: 7800, p4Ranged: 7801, forcefield: 7802, death: 7803, crumble: 7809,
} as const;
/** Player seqs [R2189 t261..269 forcefield; R1863 prison pulls]: blinded 7208, knocked back 368, landing 785, pulled 1157. */
export const PLAYER_SEQ = { blind: 7208, knockback: 368, land: 785, pulled: 1157 } as const;

/**
 * Spotanims [CACHE, R1863]: 1444 the ranged orb (Dawn and P4 Dusk), 1445 Dawn's stone ball, 1446 / 1447 / 1448 its
 * shadow by flight, 160 its impact (height 124, delay = flight end), 1312 trapped in stone (on the player), 1435 a
 * falling rock, 1449 / 1889 / 1890 / 1938 its shadow by flight, 245 knocked out (on the player, height 124), 1416 and
 * 1424 the two lightning sets, 1434 prison flame, 1437 / 1438 / 1439 the energy sphere (small, medium, large), 1432
 * and 1433 the flames on Dawn's and Dusk's corners when Dawn dies.
 */
export const SPOT = {
  orb: 1444, stone: 1445, stoneHit: 160, trapped: 1312, rock: 1435, knockedOut: 245, lightningDusk: 1416,
  lightningDawn: 1424, prison: 1434, sphereSmall: 1437, sphereMed: 1438, sphereLarge: 1439, dawnFlame: 1432, duskFlame: 1433,
} as const;
export const STONE_SHADOW = [1446, 1447, 1448] as const;
export const ROCK_SHADOW = [1449, 1889, 1890, 1938] as const;
export const PLAYER_GFX_HEIGHT = 124;

/**
 * Area sounds [R1863]: 1471 a lightning strike (range 6, delay = strike delay + 60) and the prison ring (range 15) and
 * cell (range 10), 1021 a rock (range 4, delay by flight), 429 a guardian crumbling (range 15), 227 an orb that missed
 * (range 10, delay = flight end + 6). 9959 the stone ball's landing UNVERIFIED (not in the index rows read).
 */
export const SOUND = { lightning: 1471, rock: 1021, crumble: 429, miss: 227, stone: 9959 } as const;

/** Energy sphere locs, one per sphere [CACHE: 31686..31688, 1x1, no collision]. */
export const SPHERE_LOCS = [31686, 31687, 31688] as const;
/** Invisible blockers on the prison ring [CACHE 26209: 1x1, blocks walking]. */
export const BLOCKER_LOC = 26209;

/** Ticks between attacks, every form [R1863: 45 P1, 85 P3, 102 P4 Dusk gaps of 6 and every P2 gap but the forcefield's] = W 6 ticks. */
export const ATTACK_SPEED = 6;

/**
 * Hit points [CACHE] = [W]: 450 each, carried through every form change. Phase thresholds: Dawn flies off and Dusk
 * glides away at 55% (248) [R1863: her head bar read 33..37 of 60 on 47 of 47 flights, his 32..40 of 60; W says
 * "around 50%"].
 */
export const HP = 450;
export const PHASE_HP = 248;

/** Stats [CACHE: att, def, str, hp, rng, mag] = [W]; every bonus is +0 [W]; Dawn +80 magic defence [W Dawn]. */
const NONE = { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 } as const;
export const DUSK_COMBAT: NpcCombat = {
  hitpoints: HP, attack: 200, strength: 140, defence: 100, ranged: 140, magic: 140,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 }, defenceBonus: NONE, attackSpeed: ATTACK_SPEED,
};
/** P4 Dusk (7887 / 7888) [CACHE]: attack 300, strength / ranged / magic 250, defence 150 = [W Dusk second form]. */
export const DUSK_P4_COMBAT: NpcCombat = {
  hitpoints: HP, attack: 300, strength: 250, defence: 150, ranged: 250, magic: 250,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 }, defenceBonus: NONE, attackSpeed: ATTACK_SPEED,
};
export const DAWN_COMBAT: NpcCombat = {
  hitpoints: HP, attack: 140, strength: 140, defence: 100, ranged: 140, magic: 100,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 }, defenceBonus: { ...NONE, magic: 80 }, attackSpeed: ATTACK_SPEED,
};

/**
 * Max hits [W]: Dusk 15 melee (26 in P4), Dawn 15 kick, 9 per ranged orb (two orbs), P4 Dusk 15 per orb. Dusk's slash
 * goes through Protect from Melee at 20% [W Dusk "Mechanics"]: the prayed range is 0..20% of the max.
 */
export const MAX_HIT = { dusk: 15, duskP4: 26, dawnKick: 15, dawnOrb: 9, duskOrb: 15, stone: 15, prison: 65 } as const;
export const PRAYED_FRACTION = 0.2;

/**
 * The ranged attack [R1863 + R2219: 1444 x2 per 7770 / 7801]: launches at cycles 30 and 60 of the cast tick with the
 * same flight, heights 50 -> 31, slope 0; each lands on cast + floor(end / 30) [R1863: 7770 hits at +1..+3].
 * Flight = 15 + 5 x edge distance: UNVERIFIED (recorded flights 15..55 do not fit a clean law; the transcript's
 * source coord of a 4x4 is not its SW tile).
 */
export const ORB = { starts: [30, 60], startHeight: 50, endHeight: 31, base: 15, perTile: 5 } as const;
export const orbFlight = (distance: number): number => ORB.base + ORB.perTile * distance;
/** P4 Dusk's orbs [W Dusk "Mechanics"]: the first hits 60% of the max on a hit (half that prayed); the second 0..(0..max). */
export const DUSK_ORB_FIRST = 0.6;

/**
 * Dawn's stone ball (7771) [R1863: 22 ball shadows]: one attack in eight UNVERIFIED (fitted on the few recorded Dawn
 * attacks), at a tile within 2 of the player, 1445 start 30, heights 50 -> 31, end 65..135 in steps of 10 (all eight
 * recorded, no distance law; uniform UNVERIFIED), its shadow on the
 * target (delay 0), 160 on the target (height 124, delay = end); lands ceil(end / 30) ticks on: a player within one
 * tile takes 0..15, 1312 and a 10-tick freeze (W: "Dawn's stun attack"; length UNVERIFIED).
 */
export const STONE = { oneIn: 8, spread: 2, start: 30, ends: [65, 75, 85, 95, 105, 115, 125, 135], freezeTicks: 10 } as const;
export const stoneLand = (end: number): number => Math.ceil(end / 30);
/** Shadow by landing tick [R1863 + R2189 + R2219: 27 of 27]: +3 (end 65..85) 1446, +4 (95..115) 1447, +5 (125, 135) 1448. */
export const stoneShadow = (end: number): number => STONE_SHADOW[Math.min(2, Math.max(0, stoneLand(end) - 3))]!;

/** P1: Dawn's first attack on the add tick + 3 [R1863: 3 of 3 quick starts]; Dusk may step from +4 UNVERIFIED. */
export const P1 = { dawnFirst: 3, duskFirstStep: 4 } as const;

/**
 * P1 -> P2 from Dawn's 7853 [R1863: 47 of 47]: she walks to (1699, 4573), 7773 on +3, she is removed and Dusk takes
 * 7882 on +5. Facing the room on +2 is UNVERIFIED.
 */
export const FLY_AWAY = { face: 2, anim: 3, gone: 5 } as const;

/**
 * P2 from Dusk's 7882 [R1863: 47 P2s]: his first attack on +5 (47 of 47), the second is the 7802 forcefield (46 of 47);
 * the next attack 10..15 after it (mode 12, the player is knocked out of reach); he walks again from 7802 + 12
 * UNVERIFIED. A later forcefield every 4th attack after it is UNVERIFIED (no recorded P2 lasted that long).
 * Rocks fall from +11 [R1863 47 of 47], again every 15..25 ticks UNVERIFIED.
 */
export const P2 = { firstAttack: 5, forcefieldAfter: 10, chaseAfter: 12, forcefieldEvery: 4, firstRocks: 11, rocksMin: 15, rocksMax: 25 } as const;

/**
 * The forcefield from its 7802 tick [R2189 t261..269, R1863 / R2219 hits on +8]: a player within one tile of his
 * footprint on +3 is blinded (7208), +4 knocked back up to 6 tiles (368), +6 lands (785), +8 takes 16..33 (recorded
 * 16..29, W max 33). The knock direction (north of him north, west of him west, else south) is UNVERIFIED.
 */
export const FORCEFIELD = { check: 3, knock: 4, land: 6, hit: 8, min: 16, max: 33, knockTiles: 6 } as const;

/**
 * Rocks [R1863: 636 rocks in 59 volleys]: 11 a volley on distinct roof tiles, 1435 from the target -1, -1, start
 * 90..106, end 185 / 215 / 245 / 275, heights 200 -> 2; the shadow (by end) with delay start - 90; sound 1021 at delay
 * 170 / 200 / 230 / 255 by end. A rock lands floor(end / 30) ticks on: a player within one tile takes 10..17 [R1863 +
 * R2219: 16 knock-outs, every one with 245 and "You have been knocked out!"; max 17 seen, W gives no current max]
 * and is stunned for 10 ticks UNVERIFIED.
 */
export const ROCK = {
  count: 11, startMin: 90, startMax: 106, ends: [185, 215, 245, 275], startHeight: 200, endHeight: 2,
  soundDelay: [170, 200, 230, 255], min: 10, max: 17, stunTicks: 10,
} as const;
export const rockLand = (end: number): number => Math.floor(end / 30);

/**
 * P2 -> P3 from Dusk's 7855 [R1863: 47 of 47]: Dusk glides to the west wall (2851), Dawn is added in 7853 (7774);
 * the lightning on +4 (34 of 47; +5 / +6 the rest), Dusk 8758 on +13, both take their P3 forms on +15; the sphere
 * volley 5 later (+20).
 */
export const RETURN = { lightning: 4, lightningEnd: 13, forms: 15, glideCycles: 60 } as const;

/**
 * Lightning [R1863: 16 strikes a cast]: 8 of 1416 and 8 of 1424, two of each at delays 0 / 30 / 60 / 90 cycles, on
 * distinct roof tiles. A strike hurts a player within one tile (W: "AoE of 3x3") 5..9 a tick from its delay + 3 to
 * delay + 7 ticks after the cast UNVERIFIED (W: "up to 5-10 damage per tick").
 */
export const LIGHTNING = { delays: [0, 30, 60, 90], perDelay: 2, from: 3, to: 7, min: 5, max: 9 } as const;

/**
 * P3 from the 7883 / 7884 forms [R1863]: Dusk's first attack on +5 (43 of 47); three spheres from Dawn on +5 (137 of 137
 * flights): 1437 from her SW + (0, 1), start 30, end 45 + 10 per tile, heights 50 -> 0; each sphere loc lands ceil(end /
 * 30) ticks on. Dawn's first attack on +17 (27 of 39; +11 9, +5 2, +23 1). Spheres grow every 10 ticks (W: "grow larger over
 * time"; the period UNVERIFIED) and a large one heals Dawn 90 [W] 10 ticks after it grew UNVERIFIED.
 */
export const P3 = { duskFirst: 5, spheres: 5, dawnFirst: 17, sphereCount: 3, sphereGrow: 10, sphereHeal: 90 } as const;
export const sphereEnd = (distance: number): number => 45 + 10 * distance;

/**
 * P3 -> P4 from Dawn's 7776 [R1863: 46 of 46]: Dusk takes 7886 then; +2 Dawn 7885 + 7777, Dusk 7795, crumble 429 and
 * the flames (1432 on Dawn's corners, 1433 on Dusk's: SW + 0 / 3 each way); +6 Dawn is removed and Dusk steps one tile
 * south-west into 7887 (7796); +10 the first prison pull; Dusk takes 7888 on +21 and attacks 5 later (46 of 46).
 */
export const DAWN_DIES = { smash: 2, jump: 6, firstPull: 10, enraged: 21, firstAttack: 5 } as const;

/**
 * The prison, from the pull [R1863: 46 first prisons]: the player is pulled to a random centre (1157, held 2 ticks
 * UNVERIFIED); +2 a ring of 15 flames (1434) on the 5x5 ring with one non-corner gap, blockers there; +6 the 3x3 cell
 * burns: a player still in it takes 0..65 [W] (46 seen) and Dusk heals as much [W]. Later prisons: 7799 on an attack
 * slot, the pull 3 later, the next attack 15 after the pull, after 9 attacks for the second and 15 for the rest
 * UNVERIFIED (no later prison recorded).
 */
export const PRISON = { ring: 2, cell: 6, hold: 2, animToPull: 3, pullToAttack: 15, before2nd: 9, between: 15 } as const;

/**
 * P4 style [W Dusk "Mechanics"]: he switches between melee and ranged with 1/6 each attack, 1/3 while the player prays
 * against his current style; his first attack is the style the player does not pray against 2 in 3. Out of melee reach
 * he uses ranged. Standing under him in P2 / P4 tramples for 30..40 [W Dusk] on his attack slot UNVERIFIED.
 */
export const P4 = { switchOneIn: 6, switchPrayedOneIn: 3, trampleMin: 30, trampleMax: 40 } as const;

/** Dusk's death [R1863: 46 of 46]: 7803, then 7889 + 7809 + crumble 3 later, removed 4 after that. */
export const DUSK_DIES = { crumble: 3, gone: 4 } as const;

const spawn = (npcId: number, name: string, combatLevel: number, tile: Tile, standSeq: number, walkSeq: number, combat: NpcCombat, extra: Partial<NpcSpawn> = {}): NpcSpawn => ({
  npcId, name, combatLevel, tile, size: SIZE.small, standSeq, walkSeq, orientation: 0, combat, boss: true, freezable: false, ...extra,
});

/** Levels [CACHE]: Dusk 248 (328 in P4), Dawn 228. Dawn is flying [W Dawn "Attribute"]. */
export const duskSpawn = (): NpcSpawn => spawn(NPC.duskP1, 'Dusk', 248, SPAWN.dusk, DUSK_SEQ.stand, DUSK_SEQ.walk, DUSK_COMBAT);
export const dawnSpawn = (tile: Tile = SPAWN.dawn): NpcSpawn => spawn(NPC.dawnP1, 'Dawn', 228, tile, DAWN_SEQ.stand, DAWN_SEQ.stand, DAWN_COMBAT, { flying: true });
