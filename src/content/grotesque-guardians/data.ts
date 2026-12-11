// Grotesque Guardians numbers (docs/bosses/grotesque-guardians.md). Sources: [R1863] =
// replays/community/bosses/OSRS-GrotesqueGuardians-1863-rev227-LeaguesV.bin (46 kills, a boosted Leagues player),
// [R2189] / [R2219] = the -2189-rev228 / -2219-rev228-LeaguesV recordings beside it, [RL] = the 33 Leagues V recordings
// of the fight (docs/bosses/grotesque-guardians.md Sources: 86 P2s, 54 kills), [CACHE] = DEFAULT_CACHE_ID dumps, [MAP] = collision of region 6727, [W page oldid] = the wiki as
// fetched 2026-12-11 (Grotesque_Guardians 15413265, Dusk 15352439, Dawn 15422957, Grotesque_Guardians/Strategies
// 15418471). UNVERIFIED = neither a recording nor the wiki gives the number. Tick offsets are counted from the tick
// the named form appears.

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
/** The player's forced chat on a prison pull [RL: "Arghhh!" on the pull tick, 62 of 62]. */
export const PULL_SHOUT = 'Arghhh!';

/**
 * Spotanims [CACHE, R1863]: 1444 the ranged orb (Dawn and P4 Dusk), 1445 Dawn's stone ball, 1446 / 1447 / 1448 its
 * shadow by flight, 160 its impact (height 124, delay = flight end), 1312 trapped in stone (on the player), 1435 a
 * falling rock, 1449 / 1889 / 1890 / 1938 its shadow by flight, 245 knocked out (on the player, height 124), 1416 and
 * 1424 the two lightning sets, 1434 prison flame, 1432 and 1433 the flames on Dawn's and Dusk's corners when Dawn
 * dies, 318 on Dusk as he tramples [RL: 19 of 19]. Energy spheres [RL: sphere locs by age]: the flying sphere 1437 /
 * 1439 / 1441 (small, medium, large) and 1438 / 1440 / 1442 where it lands (on the player who absorbs it at height
 * 124 delay 30, on Dawn for a heal at height 200 delay = flight end).
 */
export const SPOT = {
  orb: 1444, stone: 1445, stoneHit: 160, trapped: 1312, rock: 1435, knockedOut: 245, lightningDusk: 1416,
  lightningDawn: 1424, prison: 1434, sphereSmall: 1437, sphereMed: 1439, sphereLarge: 1441, dawnFlame: 1432, duskFlame: 1433,
  trample: 318, absorbSmall: 1438, absorbMed: 1440, absorbLarge: 1442,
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
 * Max hits [W]: Dusk 15 melee (26 in P4), Dawn 15 kick. Dusk's slash goes through Protect from Melee at 20% [W Dusk
 * "Mechanics"]: the prayed range is 0..20% of the max. Stone ball 15 [W Dawn; RL: 0..13 in 17 traps].
 */
export const MAX_HIT = { dusk: 15, duskP4: 26, dawnKick: 15, stone: 15, prison: 65 } as const;
export const PRAYED_FRACTION = 0.2;

/**
 * The ranged attack [RL: 1444 x2 per 7770 / 7801]: launches at cycles 30 and 60 of the cast tick with the same
 * flight, heights 50 -> 31, slope 0; each lands on cast + floor(end / 30) [R1863: 7770 hits at +1..+3].
 */
export const ORB = { starts: [30, 60], startHeight: 50, endHeight: 31 } as const;
/**
 * Flight (cycles) by the gap from the caster's footprint to the player [RL: the modal flight of 600+ Dawn orbs per
 * gap: 0..2 -> 15, 3..4 -> 25, 5 -> 30, 6..7 -> 40, 8..9 -> 50, 10+ -> 60]. P4 Dusk in melee reach: 40 [RL: 102 of
 * 121 first orbs at gap 0..1]. The transcripts' target tile lags a moving player, so each gap also shows other flights.
 */
export function orbFlight(gap: number, duskP4 = false): number {
  if (duskP4 && gap <= 1) return 40;
  return gap <= 2 ? 15 : gap <= 4 ? 25 : gap === 5 ? 30 : gap <= 7 ? 40 : gap <= 9 ? 50 : 60;
}
/**
 * Orb damage [RL + W Dusk "Mechanics" (Mod Ash)]: on an accuracy hit the first orb deals a fixed value and the second
 * rolls 0..that value, then 0..the roll. Dawn: first 8 [RL: her commonest splat, 80 times; none above it but Dusk's
 * slashes on the same ticks], Protect from Missiles blocks both [RL: 118 of 152 prayed splats 0, 29 of 1 UNVERIFIED]. P4 Dusk: first 13, under Protect from Missiles 6 [RL: 31 and
 * 20 such splats, the only first-orb values]; the second up to 13 / 6 [RL: unprayed seconds 1..10, prayed 1..5]. The
 * wiki's "15 x 2" for Dusk and 9 for Dawn are the attacks' listed max hits.
 */
export const DAWN_ORB = { first: 8 } as const;
export const DUSK_ORB = { first: 13, prayed: 6 } as const;

/**
 * Dawn's stone ball (7771) [RL]: one attack in eight [RL: 85 of 701 Dawn attacks that were not sphere volleys; P1 71
 * of 568, P3 14 of 133], at a tile within 2 of the player, 1445 start 30, heights 50 -> 31, end 65..135 in steps of 10
 * (all eight recorded, no distance law; uniform UNVERIFIED), its shadow on the target (delay 0), 160 on the target
 * (height 124, delay = end); lands ceil(end / 30) ticks on: a player within one tile [RL: 17 of 17 balls within one
 * trapped, 0 of 96 farther] takes 0..15, 1312, "You have been trapped in stone!" and is frozen through +8 [RL: first
 * step on +9 in 5 of 17 traps, later in most of the rest].
 */
export const STONE = { oneIn: 8, spread: 2, start: 30, ends: [65, 75, 85, 95, 105, 115, 125, 135], freezeTicks: 8 } as const;
export const stoneLand = (end: number): number => Math.ceil(end / 30);
/** Shadow by landing tick [R1863 + R2189 + R2219: 27 of 27]: +3 (end 65..85) 1446, +4 (95..115) 1447, +5 (125, 135) 1448. */
export const stoneShadow = (end: number): number => STONE_SHADOW[Math.min(2, Math.max(0, stoneLand(end) - 3))]!;

/**
 * P1: Dawn's first attack on the add tick + 3 [RL: 41 of 43 starts]. Dusk steps from +3: five diagonal steps
 * from (1689, 4573) to (1694, 4578), slashing the tick after he arrives in reach, on +8 [RL: 61 of 100 first slashes
 * from (1694, 4578) on +8; 16 on +7].
 */
export const P1 = { dawnFirst: 3, duskFirstStep: 3 } as const;

/**
 * P1 -> P2 from Dawn's 7853 [R1863: 47 of 47]: she walks to (1699, 4573), 7773 on +3, she is removed and Dusk takes
 * 7882 on +5. Facing the room on +2 is UNVERIFIED.
 */
export const FLY_AWAY = { face: 2, anim: 3, gone: 5 } as const;

/**
 * P2 from Dusk's 7882 [RL: 86 P2s]: his first attack on +5 (78 of 86), the second the 7802 forcefield; then a
 * forcefield after every 7 other attacks [RL: 25 of 25 gaps, P2s of up to 825 ticks in 2198 / 2205]; the next attack
 * 10..17 after a forcefield [RL: 78 of 81 gaps, 10 and 12 the commonest] - the sim lets him attack from +10 and
 * walk from +12.
 * Rocks fall from +11 [RL: 82 of 82], again every 15..30 ticks [RL: 91 gaps, uniform UNVERIFIED].
 */
export const P2 = { firstAttack: 5, forcefieldAfter: 10, chaseAfter: 12, forcefieldEvery: 8, firstRocks: 11, rocksMin: 15, rocksMax: 30 } as const;

/**
 * The forcefield from its 7802 tick [RL: 42 blinds]: a player within one tile of his footprint on +3 is blinded
 * (7208), +4 knocked back (368, an exact move of 9 cycles a tile from cycle 0, up to 6 tiles, stopped by the roof
 * edge), +6 lands (785), +8 takes 16..33 (recorded 17..30, W max 33). Direction [RL: 37 of 37 knocks, each 9
 * cycles a tile] away from his centre (SW + 2), along the axis the player is farther out on; a tie goes west over north and south over
 * east (the north / east tie is unrecorded, UNVERIFIED).
 */
export const FORCEFIELD = { check: 3, knock: 4, land: 6, hit: 8, min: 16, max: 33, knockTiles: 6, cyclesPerTile: 9 } as const;

/**
 * Rocks [RL: 82 P2s]: 11 a volley on distinct roof tiles, 1435 from the target -1, -1, start 90..106, end 185 / 215 /
 * 245 / 275, heights 200 -> 2; the shadow (by end) with delay start - 90; sound 1021 at delay 170 / 200 / 230 / 255 by
 * end. A rock lands floor(end / 30) ticks on [RL: 37 of 46 standing players within one tile hit that tick]: a player
 * within one tile takes 9..17 [RL: 45 hits]. Only a direct hit stuns since 25 June 2025 [W change log]: 245,
 * "You have been knocked out!" and a stun through +10 [RL: first step on +11 in 14 of 45 knock-outs, later in 28;
 * the recordings predate the change and stun the whole 3x3].
 */
export const ROCK = {
  count: 11, startMin: 90, startMax: 106, ends: [185, 215, 245, 275], startHeight: 200, endHeight: 2,
  soundDelay: [170, 200, 230, 255], min: 9, max: 17, stunTicks: 10,
} as const;
export const rockLand = (end: number): number => Math.floor(end / 30);

/**
 * P2 -> P3 from Dusk's 7855 [R1863: 47 of 47]: Dusk glides to the west wall (2851), Dawn is added in 7853 (7774);
 * the lightning on +4 (34 of 47; +5 / +6 the rest), Dusk 8758 on +13, both take their P3 forms on +15; the sphere
 * volley 5 later (+20).
 */
export const RETURN = { lightning: 4, lightningEnd: 13, forms: 15, glideCycles: 60 } as const;

/**
 * Lightning [RL: 16 strikes a cast]: 8 of 1416 and 8 of 1424, two of each at delays 0 / 30 / 60 / 90 cycles, on
 * distinct roof tiles. A strike hurts a player within one tile (W: "AoE of 3x3") 5..9 a tick from 3 + delay / 30
 * ticks after the cast through +9 [RL: player hits next to a strike per delay: 0 -> +3..+9, 30 -> +4..+9, 60 ->
 * +5..+9, 90 -> +6..+9, none from +10; 89 hits of 5..9].
 */
export const LIGHTNING = { delays: [0, 30, 60, 90], perDelay: 2, from: 3, to: 9, min: 5, max: 9 } as const;

/**
 * P3 from the 7883 / 7884 forms [RL]: Dusk's first attack on +5 (43 of 47 in R1863). Dawn's attack clock starts on
 * +5 and its slot 0, 16, 32... is the sphere volley (7771) [RL: volleys on +5 in 7 rev 228 P3s, again on +101,
 * +197, +293 in the long ones; 3 P3s show no volley and a first attack on +23], her next attack 6 later. A volley: three 1437 from her SW + (0, 1), start 30, end 45 +
 * 10 per tile, heights 50 -> 0 [RL]; each sphere loc lands ceil(end / 30) ticks on. A sphere is small for 10 ticks,
 * medium for 10, large for 10 [RL: the absorbed sphere's spot by age: 1437 at 5..9, 1439 at 11..19, 1441 at 21..25];
 * at 30 it flies to Dawn and heals her 90 [W; RL: 8 of 8 at age 30, heal 90 each].
 */
export const P3 = { duskFirst: 5, spheres: 5, sphereEvery: 16, sphereCount: 3, sphereGrow: 10, sphereLife: 30, sphereHeal: 90 } as const;
export const sphereEnd = (distance: number): number => 45 + 10 * distance;
/**
 * The heal flight [RL: 1441 from the sphere to Dawn, start 0, heights 0 -> 50, ends 75..165 over 8 heals; the heal
 * lands ceil(end / 30) ticks on, 8 of 8]. The end by distance has no clean law: 15 + 15 x tiles clamped to 75..165
 * UNVERIFIED.
 */
export const sphereHealEnd = (distance: number): number => Math.max(75, Math.min(165, 15 + 15 * distance));
/** The absorb [RL: oploc1 "Absorb", "You absorb the energy sphere."; the sphere flies to the player, start 0, end 30, heights 0 -> 31]. */
export const ABSORB = { op: 1, end: 30, height: 124 } as const;

/**
 * P3 -> P4 from Dawn's 7776 [R1863: 46 of 46]: Dusk takes 7886 then; +2 Dawn 7885 + 7777, Dusk 7795, crumble 429 and
 * the flames (1432 on Dawn's corners, 1433 on Dusk's: SW + 0 / 3 each way); +6 Dawn is removed and Dusk steps one tile
 * south-west into 7887 (7796); +10 the first prison pull; Dusk takes 7888 on +21 and attacks 5 later (46 of 46).
 */
export const DAWN_DIES = { smash: 2, jump: 6, firstPull: 10, enraged: 21, firstAttack: 5 } as const;

/**
 * The prison, from the pull [RL: 62 pulls]: the player is pulled to a random centre (1157 and an exact move of 59
 * cycles from cycle 0, 62 of 62) at least 3 tiles out from his footprint (3..8 recorded), shouts "Arghhh!" and is
 * held through +2 [RL: first step on +3 in 48 of 59]; +2 a ring of 15 flames (1434) on the 5x5 ring with one
 * non-corner gap, blockers there; +6 the 3x3 cell burns: a player still in it takes 0..65 [W; RL: 28..52 in 8]
 * and Dusk heals as much [W]. Later prisons [RL: 8 in 2215 / 2216 / 2217]: 7799 on an attack slot, the pull 3 later
 * (8 of 8), his next attack 15 after the pull (6 of 8); the second after 8..10 attacks (8, 9, 10 recorded), every
 * later one after 15 (5 of 5).
 */
export const PRISON = { ring: 2, cell: 6, hold: 2, minGap: 3, pullCycles: 59, animToPull: 3, pullToAttack: 15, before2ndMin: 8, before2ndMax: 10, between: 15 } as const;

/**
 * P4 style [W Dusk "Mechanics"]: he switches between melee and ranged with 1/6 each attack, 1/3 while the player prays
 * against his current style; his first attack is the style the player does not pray against 2 in 3. Out of melee reach
 * he uses ranged [RL: 66 of 66 attacks from 2+ tiles out were ranged, 78 of 78 melee from reach] and walks toward
 * the player [RL: 2215 / 2216 / 2217]. Standing under him in P2 / P4 tramples [W Dusk]: 318 on him, "You get
 * trampled under Dusk's massive body." and 17..34 damage [RL: 19 tramples; W says 30..40]; it comes when he is due to
 * act (his next attack tick - 1 or later), at most once a 6-tick cycle, and his attack then waits for a tick
 * with the player out from under him [RL: the attack 1..4 ticks after].
 */
export const P4 = { switchOneIn: 6, switchPrayedOneIn: 3, trampleMin: 17, trampleMax: 34 } as const;

/** Dusk's death [R1863: 46 of 46]: 7803, then 7889 + 7809 + crumble 3 later, removed 4 after that. */
export const DUSK_DIES = { crumble: 3, gone: 4 } as const;

const spawn = (npcId: number, name: string, combatLevel: number, tile: Tile, standSeq: number, walkSeq: number, combat: NpcCombat, extra: Partial<NpcSpawn> = {}): NpcSpawn => ({
  npcId, name, combatLevel, tile, size: SIZE.small, standSeq, walkSeq, orientation: 0, combat, boss: true, freezable: false, ...extra,
});

/** Levels [CACHE]: Dusk 248 (328 in P4), Dawn 228. Dawn is flying [W Dawn "Attribute"]. */
export const duskSpawn = (): NpcSpawn => spawn(NPC.duskP1, 'Dusk', 248, SPAWN.dusk, DUSK_SEQ.stand, DUSK_SEQ.walk, DUSK_COMBAT);
export const dawnSpawn = (tile: Tile = SPAWN.dawn): NpcSpawn => spawn(NPC.dawnP1, 'Dawn', 228, tile, DAWN_SEQ.stand, DAWN_SEQ.stand, DAWN_COMBAT, { flying: true });

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 7789 GG_DUSK_SPAWN_JUMP, 7803 GG_DUSK_DEATH). */
export const STAGE_SEQ = { spawn: 7789, despawn: 7803 } as const;
