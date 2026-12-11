// Xarth, the Fractured Archive's tormented demon (docs/bosses/xarth.md). Every id, tile, stat and timing with its source:
// C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim / loc defs, map square 65,86 = region 16726), W = the OSRS
// wiki ("Xarth" oldid 15424371, "Corpse (Xarth)" oldid 15429575, "The Fractured Archive/Strategies" oldid 15430133),
// S = the solo recording replays/bosses/tfa/OSRS-TFA-Played-Xarth-Practice.bin (one practice run, P1 and 9 phase 2
// cycles, transcript ticks), R = every other replays/bosses/tfa/*Xarth* recording (32 team fights, a raid seen from
// several clients counted once). Numbers none of them give are marked UNVERIFIED.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export const PLANE = 0;
/** Map square 65,86 (C); the raid room is an instance of it copied unrotated, so the transcripts' tiles are its own (R build_area). */
export const REGION = (65 << 8) | 86;
export const tile = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

export const NPC = { boss: 16684, rubbleFalling: 16686, corpse: 16687 } as const;
/** C: Xarth 3x3 (scale 165), the falling rubble 2x2, the corpse 1x1. */
export const SIZE = { boss: 3, rubble: 2, corpse: 1 } as const;

/** Seqs: stand / walk from the npc defs (C), the rest as R and S show them. */
export const SEQ = {
  stand: 14979, walk: 14980, melee: 14983, magic: 14984, ranged: 14985, blast: 14989, bind: 14992, death: 14995,
  rubbleCollapse: 14997, corpseStand: 14999, corpseWalk: 15000, corpseDeath: 15003, corpseAbsorbed: 15005,
} as const;

/** Spotanims and map anims (R): fireball 4034 + impact 2854, melee 2851, ranged spot / projectile / hit 4373-4375. */
export const SPOT = {
  fireball: 4034, fireballHit: 2854, melee: 2851, rangedCast: 4373, ranged: 4374, rangedHit: 4375,
  /** The bind: 4377 on every player, 4378 flies to each target tile, 1446 shadow (30 cycles) and 4379 impact (120 cycles) on it. */
  bindStun: 4377, bindProjectile: 4378, bindShadow: 1446, bindImpact: 4379,
  /** The blast's charge on him (slot 5, 30 cycles), the explosion over each tile it reaches (R: delay = ring - 1 cycles). */
  blastCharge: 4380, explosion: 3310,
  /** R: a killed corpse shows 4384 (its fire out) and 4385 on its death tick. */
  rubbleCollapse: 4382, corpseFire: 4383, corpseFireOut: 4384, corpseDeath: 4385, corpseAbsorbed: 4386, absorb: 4387,
  /** R: on him with his death seq 14995 (replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-Ocellus-01). */
  death: 4381,
} as const;
/** S, R: the fireball impact (height 124) and ranged hit spots land on the hit tick, not on a miss (2854: 17 of 26 zero hits, every damaging one; 4375: 302 of 366 zero hits). */
export const IMPACT_HEIGHT = { fireball: 124, ranged: 0 } as const;

/** R: synth 9229 90 cycles after a fireball at the player, 12687 120 cycles after a ranged shot; area sounds [id, range, delay]. */
export const SOUND = {
  fireball: 9229, ranged: 12687,
  bind: [[9221, 15, 33], [9335, 15, 3], [9215, 15, 36]],
  blast: [[9224, 15, 30], [9210, 15, 3], [9215, 15, 36], [9259, 15, 39]],
  bindImpact: 9240,
  /** S t171-173, R: synth 7099 to the bound player on the bind's tick, 154 on it and the next two. */
  bindSynth: 7099, bound: 154,
  /** R: at the pillar's collapse and at each phase 2 blast, range 15 from his middle. */
  explode: 10579,
} as const;

// ---- the room (C collision and map locs) ----

/** C: open floor x 4183..4199, y 5527..5543 (walls loc 85 on its outer edge). */
export const ARENA = { minX: 4183, maxX: 4199, minY: 5527, maxY: 5543 } as const;
/** R: Xarth stands on (4190,5534) and never moves; his middle (4191,5535). */
export const BOSS_TILE = tile(4190, 5534);
export const CENTRE = tile(4191, 5535);
/** R 3 of 3 raids: the player walks in from the west and stops on (4184,5535) as the challenge starts. */
export const PLAYER_START = tile(4184, 5535);
/** R: he spawns facing west (spawnangle west), JAU11. */
export const BOSS_FACING = 512;

/** The three pillars of rubble (C map locs, shape 10; R pillar npc 16685 on the same south-west tiles), 2x2 each. */
export const PILLARS: readonly { readonly name: string; readonly tile: Tile; readonly loc: number }[] = [
  { name: 'east', tile: tile(4196, 5536), loc: 62711 },
  { name: 'north', tile: tile(4193, 5540), loc: 62712 },
  { name: 'south', tile: tile(4193, 5530), loc: 62712 },
];
export const LOC_SHAPE = 10;

/** Fire on the floor (C loc 62713 "Fire", walkable) and the burning corpse piles round the room (R: the same 8 tiles in -03 and -Ocellus-01). */
export const FIRE_LOC = 62713;
export const CORPSE_PILES: readonly { readonly loc: number; readonly tile: Tile }[] = [
  { loc: 62748, tile: tile(4191, 5546) }, { loc: 62750, tile: tile(4200, 5536) }, { loc: 62752, tile: tile(4191, 5525) },
  { loc: 62754, tile: tile(4180, 5536) }, { loc: 62756, tile: tile(4180, 5543) }, { loc: 62758, tile: tile(4200, 5543) },
  { loc: 62760, tile: tile(4200, 5523) }, { loc: 62762, tile: tile(4179, 5524) },
];

/** R + S: every corpse throw lands on the arena's edge ring, Chebyshev 8 from his middle, never a corner (185 throws). */
export const THROW_RING = 8;
/**
 * R + S: a fight throws its corpses in one of these fixed orders (x, y offsets from the arena's south-west tile
 * 4183,5527), whatever the team size: all 44 fights recorded from inside follow one from their first corpse (S follows
 * the second for its 17). The first holds all 60 ring tiles and starts over at the 61st corpse (R: 70 in one fight);
 * the others are as long as recorded, and starting over past their end is UNVERIFIED.
 */
const ORDERS: readonly string[] = [
  '0,14 10,0 12,0 9,16 15,0 7,16 6,16 16,6 9,0 16,8 16,13 16,15 16,9 16,4 1,16 5,16 8,16 0,5 16,14 16,7 16,2 3,16 ' +
    '0,8 14,0 14,16 15,16 6,0 0,4 0,13 11,0 13,0 13,16 16,11 4,0 10,16 12,16 0,3 11,16 4,16 7,0 0,11 2,16 16,12 ' +
    '0,15 0,7 16,5 2,0 1,0 5,0 3,0 16,10 0,10 0,12 0,6 16,3 8,0 0,9 0,2 0,1 16,1',
  '16,7 16,2 7,0 16,6 5,16 3,16 10,0 16,5 16,13 4,0 13,16 16,1 6,0 16,15 0,4 0,14 16,3 0,6 0,10 8,16 7,16 16,12 12,16 15,16',
  '16,2 6,16 5,16 0,15 8,16 1,0 0,1 12,16 10,0 8,0 16,4 4,16 0,6 5,0 0,14 7,0 16,8 10,16 4,0 12,0 2,0 6,0 14,0 ' +
    '0,3 0,7 11,0 16,7 0,10 15,16 16,9',
  '0,15 11,16 16,5 7,16 8,0 16,10 16,13 12,16 4,16 12,0 16,2 0,1 0,12 5,0 10,0 9,16 0,3 2,16 0,10 0,8',
  '16,8 10,16 16,5 0,13 16,13 3,16 11,16 16,12 4,0 8,16 2,0 0,6 3,16 16,4 0,12',
  '0,10 7,16 1,0 0,3 9,16 8,0 11,16 3,0 13,0 13,0 0,3 0,11 0,12 0,15 0,4 11,16 8,0 16,10',
  '16,10 6,0 16,2 0,13 0,4 10,0 0,9 0,15 0,12 8,0 12,0 16,2 5,16 7,0 16,1 3,16 16,15 0,2',
  '5,0 9,0 0,8 12,0 5,0 16,13 0,8 16,1 12,0 0,11 9,0 3,0 0,13 6,16 6,0 12,0 16,3 2,0 0,4 16,8',
  '0,14 9,0 0,4 5,16 16,2 8,0 16,10 0,3 16,7 16,9 0,8 8,0',
  '16,8 0,9 0,4 0,3 7,16 0,7 16,14 4,0 0,15 0,3 12,0 16,3 16,2 0,2 10,0 16,6 0,8 10,16',
  '16,7 16,3 14,0 11,16 1,16 0,9 10,16 0,8 3,16 11,0 0,11 0,12 4,0 0,4 16,6 16,7 11,0 0,14 16,15 13,16',
];
export const THROW_ORDERS: readonly (readonly Tile[])[] = ORDERS.map((s) =>
  s.split(' ').map((p) => {
    const [dx, dy] = p.split(',').map(Number);
    return tile(4183 + dx!, 5527 + dy!);
  }),
);
/** S, R (all corpses): a corpse fades in over 30 cycles as it rises (transparency 255 -> 0). */
export const CORPSE_FADE_IN = 30;

// ---- stats ----

/**
 * W infobox: 2,450 hitpoints (team of 1 or 2; 2,600 before 11 Nov 2026, the cache still has 2,600), levels 250 attack /
 * 225 strength / 170 defence / 350 magic / 220 ranged, attack +150 melee / +250 magic / +250 ranged, defence +60 stab /
 * +105 slash / +20 crush / +205 magic, ranged +125 light / +230 standard / +155 heavy, speed 4, combat 912.
 * S: an absorbed corpse healed 124 (5% of 2,450 on his health bar).
 */
export const BOSS_COMBAT: NpcCombat = {
  hitpoints: 2450,
  attack: 250,
  strength: 225,
  defence: 170,
  ranged: 220,
  magic: 350,
  defenceBonus: { stab: 60, slash: 105, crush: 20, magic: 205, ranged: 230 },
  rangedDefence: { light: 125, standard: 230, heavy: 155 },
  attackBonus: 150,
  attackBonuses: { melee: 150, ranged: 250, magic: 250 },
  attackSpeed: 4,
  /** W: a 60% cap on Defence reduction (hotfix 21 Oct 2026): 170 x 0.6. */
  defenceFloor: 102,
};
/** W Xarth "Hitpoints": by team size 1..8 (the sim fights solo). */
export const HP_BY_TEAM = [2450, 2450, 3550, 4580, 5610, 6640, 7670, 8700] as const;

/** W Corpse: 62 hitpoints, levels 50 / 40 / 100 / 100 magic / 1 ranged, +100 melee defence, ranged -20 light / +80 / +80, combat 89. */
export const CORPSE_COMBAT: NpcCombat = {
  hitpoints: 62, attack: 50, strength: 40, defence: 100, ranged: 1, magic: 100,
  defenceBonus: { stab: 100, slash: 100, crush: 100, magic: 0, ranged: 80 },
  rangedDefence: { light: -20, standard: 80, heavy: 80 },
  attackBonus: 0, attackSpeed: 4,
};

// ---- timings (ticks) ----

/**
 * Phase 1 is the same in every recording (S and 32 raid kills, tick for tick: magic at 6, 10, 14, 18, 22, bind 26,
 * blast 29, magic 37 ... bind 88, blast 91, ranged 101, 105): his first magic 6 ticks after the challenge starts.
 */
export const FIRST_ATTACK = 6;
/** W, R, S: 4 ticks between attacks. */
export const ATTACK_SPEED = 4;
/** R (99 cycles), S (3): five magic attacks (a melee may take a slot), the bind 4 after the fifth, the blast 3 after the bind. */
export const MAGIC_PER_BIND = 5;
export const BIND_TO_BLAST = 3;
/** R, S: the next magic 8 ticks after a blast while a pillar stands; 10 after the third, then ranged (2379 -> 2387, 2441 -> 2451). */
export const AFTER_BLAST = 8;
export const AFTER_LAST_PILLAR = 10;
/** R, S: the blast hits 3 ticks after its animation, by the tile the player stood on the tick before (every exposed recorder hit, 113 of 113 sheltered missed, 31 recordings). */
export const BLAST_HIT = 3;
/** R, S: the sheltering pillar collapses as the blast hits; the falling rubble is gone 3 ticks later. */
export const RUBBLE_GONE = 3;
/** R + S: rooted from the bind's tick, the first step on bind + 3 (87 of 99 binds); its projectiles land on bind + 4 on the tile stood on at bind + 3. */
export const BIND_ROOT = 2;
export const BIND_LAND = 4;
/**
 * W: two projectiles a player, one on his tile, one on a random tile of the 3x3 round him. S: the 3x3 includes his own
 * tile - one of the three solo binds sent a single projectile (both on the player's tile).
 */
export const BIND_TILES = 2;

/** S (solo): one throw a cycle; R: 2 in the -03 raid, 3 in -Ocellus-05 (5 players) (W Corpse binding: 1 / 2 / 3 / 4 by team size). */
export const THROWS_SOLO = 1;
/** R: throws 2 apart, ranged 3 after the last throw, then every 4; four ranged a cycle (S 9 cycles, R 23 cycles in 3 raids). */
export const THROW_GAP = 2;
export const THROW_TO_RANGED = 3;
export const RANGED_PER_CYCLE = 4;
/** R, S: phase 2 opens with two ranged before the first throw. */
export const OPENING_RANGED = 2;
/** S 6 of 6, R 6 of 6: the blast replaces his next attack after a second corpse was absorbed since the last blast; his next attack 10 after it. */
export const ABSORBS_FOR_BLAST = 2;
export const AFTER_P2_BLAST = 10;

/**
 * S, R (689 corpses): a corpse rises 3 ticks after its throw and walks a tile a tick from the next; all 74 that
 * reached him unbound were absorbed 2 ticks after they first stood beside him, and are gone 2 later.
 */
export const CORPSE_RISE = 3;
export const ABSORB_AFTER = 2;
export const CORPSE_GONE = 2;
/**
 * Freezes the fight tracks on a corpse (spell obj id -> ticks): W Ice Rush 8 / Burst 16 / Blitz 24 / Barrage 32; W Corpse:
 * the Ice ancient sceptre 28262 makes the barrage 35 (+10%, floored). R: the two corpses barraged as they reached him
 * were absorbed 34 and 37 ticks later (cast + 32 or 35, + 2); two barraged on their walk stepped again cast + 36.
 * Undead Grasp and water binds are not modelled.
 */
export const FREEZE_TICKS: ReadonlyMap<number, number> = new Map([[4633, 8], [4639, 16], [4645, 24], [4651, 32]]);
export const ICE_SCEPTRE = 28262;
/** R: a killed corpse's death seq, gone 4 ticks later (3060 -> 3064). */
export const CORPSE_DEATH_TICKS = 4;
/** W Corpse, S (124 from a full 62): an absorbed corpse heals him twice its hitpoints. */
export const HEAL_PER_HP = 2;
/** R: "Challenge complete" 6 ticks after his death seq. */
export const DEATH_TICKS = 6;

// ---- damage ----

/** W max hits: magic 36, ranged 34, melee 34. */
export const MAGIC_MAX = 36;
export const RANGED_MAX = 34;
export const MELEE_MAX = 34;
/** S (15 fireballs at a player praying Protect from Magic): 0 to 8. W: "pierce prayers, though the damage is moderately reduced". */
export const MAGIC_PRAYED_MAX = 8;
/** UNVERIFIED: melee through Protect from Melee, taken as the magic's (W: both pierce prayer); never recorded on a recorder. */
export const MELEE_PRAYED_MAX = 8;
/** R, S: a fireball lands 3 ticks on (projectile 30-90 cycles), a ranged shot 4 (60-120); melee on its own tick (UNVERIFIED). */
export const MAGIC_DELAY = 3;
export const RANGED_DELAY = 4;
/**
 * R + S: 21 bind hits on recorders praying Protect from Magic were 14 to 19, the same at 0 and at 5 burn stacks (the
 * burn does not raise it); the one unprayed hit was 20 (W: "up to 20 damage each"). The unprayed low end is UNVERIFIED
 * (taken as 14).
 */
export const BIND_DAMAGE = { min: 14, max: 20 } as const;
export const BIND_PRAYED = { minHit: 14, maxHit: 19 } as const;
/**
 * R + S: 16 blast hits at 0 burn stacks were 42 to 48 (one more of 28 in a team); with stacks it rises 8% a stack
 * (52-63 at 4-5). W: 45. The phase 1 blast on an exposed player is the same blast.
 */
export const BLAST_DAMAGE = { min: 42, max: 48 } as const;

// ---- burn (W: 8% more damage taken a stack, at most 8; S for the rest) ----

// S (solo): this model gives every one of the run's 62 burn hitsplats its recorded value. In a team a fireball can add 2.
export const BURN_AMP = 0.08;
export const BURN_CAP = 8;
/** S: a fireball that deals damage adds a stack (154 -> burn 1, 162 -> 2, 166 -> 3), never past 5 (189 -> 5 and stays through 5 more). */
export const ATTACK_BURN_CAP = 5;
/** R: an exposed phase 1 blast leaves 3 (3 of 3); S: the phase 2 blast leaves 3 (burn 3 x5 after 291, 339, 387, 473). */
export const BLAST_BURN = 3;
/**
 * S, R: a burn hit every 4 ticks, its damage the stacks held. Setting him alight restarts that clock: the next burn is
 * 1 tick after a damaging fireball (81 of 81, 44 of them off the old 4-tick beat) and 4 after a blast (20 of 20, 4 with
 * a burn already running).
 */
export const BURN_EVERY = 4;
export const BURN_FIRST = { fireball: 1, blast: 4 } as const;
/** S: stacks from attacks last 20 ticks from the last one added (232 -> gone by 255); each fire stack 20 ticks of its own (241-243 -> 1 left at 263). */
export const BURN_TICKS = 20;

// ---- fire (phase 2) ----

/**
 * S + R: 7 fires light on the tick the last pillar collapses, always one of these three sets (46 of 46 kills: 18 / 18 /
 * 10; S the second), whichever pillar fell last and whatever the team size.
 */
export const START_FIRES = 7;
export const FIRE_LAYOUTS: readonly (readonly Tile[])[] = [
  [tile(4187, 5539), tile(4189, 5531), tile(4189, 5538), tile(4192, 5530), tile(4193, 5540), tile(4194, 5531), tile(4196, 5535)],
  [tile(4187, 5534), tile(4189, 5530), tile(4192, 5540), tile(4195, 5531), tile(4195, 5536), tile(4195, 5539), tile(4197, 5539)],
  [tile(4185, 5537), tile(4186, 5533), tile(4188, 5538), tile(4191, 5530), tile(4196, 5531), tile(4196, 5533), tile(4196, 5540)],
];
/**
 * S + R (267 cycles): once a cycle, 3 fires spread (2 or 1 in 48) 6, 7 or 8 ticks after the cycle's last corpse rose
 * (110 / 80 / 77), every one beside a burning fire (874 of 874); one more as a phase 2 blast hits (S 4 of 6). Teams
 * that let corpses reach him saw extra batches - not modelled.
 */
export const SPREAD_FIRES = 3;
export const SPREAD_AFTER = { min: 6, max: 8 } as const;

export function bossSpawn(): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'Xarth', combatLevel: 912, tile: BOSS_TILE, size: SIZE.boss, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: BOSS_FACING, combat: BOSS_COMBAT, boss: true, freezable: false,
  };
}

export function corpseSpawn(at: Tile): NpcSpawn {
  return {
    npcId: NPC.corpse, name: 'Corpse', combatLevel: 89, tile: at, size: SIZE.corpse, standSeq: SEQ.corpseStand, walkSeq: SEQ.corpseWalk,
    // R: corpses walk through each other (two on one tile on 209 of 5713 corpse ticks).
    orientation: 0, combat: CORPSE_COMBAT, blocksNpcs: false,
  };
}

export function rubbleSpawn(at: Tile): NpcSpawn {
  return {
    npcId: NPC.rubbleFalling, name: '', combatLevel: 0, tile: at, size: SIZE.rubble, standSeq: SEQ.rubbleCollapse, walkSeq: SEQ.rubbleCollapse,
    orientation: 0, combat: { ...CORPSE_COMBAT, hitpoints: 1 }, attackable: false, blocksNpcs: false, freezable: false,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 14995 XARTH_DEATH_01). */
export const STAGE_SEQ = { despawn: 14995 } as const;
