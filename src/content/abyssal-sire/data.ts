// Abyssal Sire numbers (docs/bosses/abyssal-sire.md). Sources: [REC] = replays/community/agility/Other/
// OSRS-Agility-Other-20260420T2024-rev237-Leagues (4 kills, ticks 12-600; a Leagues VI world), [REC2] =
// replays/community/_short/OSRS-Short-1153-rev237-LeaguesVI (one wake and stun), [OLD] = the rev 227 / 228 Leagues V
// recordings replays/community/bosses/OSRS-AbyssalSire-{2123,2124,2126}-rev227-LeaguesV, -2188-rev228-LeaguesV,
// bosses/OSRS-Muspah-1762-rev227-LeaguesV, quests/OSRS-ShadowoftheStorm-572-rev227-LeaguesV,
// misc/OSRS-Session-{240,2125,2129}-rev227-LeaguesV (over 150 kills, 74 throne casts), [CACHE] = cache dumps
// (DEFAULT_CACHE_ID), [W page oldid] = the wiki as fetched 2026-12-11 (Abyssal_Sire 15392068, Abyssal_Sire/Strategies,
// Abyssal_spawn 15353539, Scion 15199802, Respiratory_system 15360664, Tentacle_(Abyssal_Sire) 15200349), [MAP] =
// collision built from the cache's region 12362 plane 0. UNVERIFIED = neither recording nor wiki gives the number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The Sire's chamber (the south-west one of the four in the Abyssal Nexus), map square (48 << 8 | 74) [CACHE]. */
export const REGION = 12362;
export const PLANE = 0;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/**
 * Npc forms [CACHE names, REC]: the Sire is one npc that changes form - asleep 5886, awake 5887, disoriented 5888, the
 * walking puppet 5889 (it walks and grabs in this form), phase 2 5890, phase 3 5891, after the explosion 5908.
 */
export const NPC = {
  asleep: 5886, awake: 5887, stunned: 5888, puppet: 5889, wandering: 5890, panicking: 5891, apocalypse: 5908,
  tentacleNorth: 5909, tentacleSouth: 5910, tentacleUpright: 5911, tentacleActive: 5912, tentacleStunned: 5913,
  lung: 5914, vent: 5915, spawn: 5916, scion: 5918,
} as const;

/** Stand seq of each Sire form [CACHE]; every Sire seq shares framemap 1614. */
export const SIRE_STAND: { readonly [id: number]: number } = {
  5886: 4527, 5887: 4529, 5888: 4527, 5889: 4533, 5890: 4533, 5891: 7097, 5908: 7099,
};

/**
 * Sire seqs [CACHE names, REC]: waking 4528 (asleep -> awake and every un-stun), throne casts 4530 (spawn) / 4531
 * (miasma), mobilise 4532 (off the throne), walk 4534, phase 2 right hook 5366 (jab), miasma 5367, teleport grab 5368,
 * single tendril flick 5369, the grab's follow-up 5751, double flick 5755, spawn throw 7095, panic 7096, explosion
 * 7098, death 7100.
 */
export const SIRE_SEQ = {
  waking: 4528, throneSpawn: 4530, throneMiasma: 4531, mobilise: 4532, walk: 4534,
  jab: 5366, miasma: 5367, grab: 5368, flick: 5369, grabFollow: 5751, doubleFlick: 5755,
  spawnThrow: 7095, panic: 7096, explode: 7098, death: 7100,
} as const;

/**
 * Tentacle seqs [CACHE, REC]: 7109 swing, 7112 stunned, 7114 un-stunned; waking from the sleeping forms: north 7111,
 * south 7108, upright 7114 [REC 4 of 4 wakes]. Stand: north 7110, south 7107, upright 7113, active 7106, stunned 7113.
 */
export const TENTACLE_SEQ = { attack: 7109, stun: 7112, unstun: 7114, wakeNorth: 7111, wakeSouth: 7108 } as const;
export const TENTACLE_STAND: { readonly [id: number]: number } = { 5909: 7110, 5910: 7107, 5911: 7113, 5912: 7106, 5913: 7113 };

/** Minion seqs [CACHE, REC]: spawn stand 4524, walk 4525, attack 4522 (melee and ranged), death 4521; scion stand 7125, walk 7124,
 * mature 7123, melee 7126, ranged 7127, death 7129. The dying vent (5915) plays 7102 on its add tick [REC 16 of 16]. */
export const MINION_SEQ = {
  spawnStand: 4524, spawnWalk: 4525, spawnAttack: 4522, spawnDeath: 4521,
  scionStand: 7125, scionWalk: 7124, mature: 7123, scionMelee: 7126, scionRanged: 7127, scionDeath: 7129, ventDeath: 7102, ventStand: 7103,
} as const;

/** Spotanims [CACHE, REC]: 1274 the thrown spawn, 1275 the miasma pool (map anim), 32 the minions' rock. */
export const SPOT = { spawnThrow: 1274, miasma: 1275, rock: 32 } as const;

/**
 * Area sounds [REC]: 1930 with every pool (delay 15, range 4, on the pool tile; 17 of 17), 2693 with every minion rock
 * (delay 18, range 5, on the minion; 85 of 85), 2720 with a tentacle swing (delay 15, range 10, on the player's tile),
 * 1021 on the explosion tick (range 10, at the Sire's centre; 4 of 4).
 */
export const SOUND = { pool: 1930, rock: 2693, tentacle: 2720, explosion: 1021 } as const;
export const SOUND_DELAY = { pool: 15, rock: 18, tentacle: 15 } as const;
export const SOUND_RANGE = { pool: 4, rock: 5, tentacle: 10, explosion: 10 } as const;

export const SIZE = { sire: 6, tentacle: 9, lung: 2, spawn: 1, scion: 2 } as const;

/** Spawns (SW tiles) on every kill [REC]: the throne, the four respiratory systems, the six tentacles (2 of each form). */
export const THRONE = t(3107, 4791);
export const LUNGS: readonly Tile[] = [t(3094, 4780), t(3122, 4779), t(3097, 4770), t(3125, 4769)];
export const TENTACLES: readonly { readonly tile: Tile; readonly id: number }[] = [
  { tile: t(3115, 4762), id: NPC.tentacleNorth }, { tile: t(3098, 4762), id: NPC.tentacleNorth },
  { tile: t(3112, 4771), id: NPC.tentacleUpright }, { tile: t(3100, 4771), id: NPC.tentacleUpright },
  { tile: t(3114, 4780), id: NPC.tentacleSouth }, { tile: t(3097, 4780), id: NPC.tentacleSouth },
];
/** Where the Sire fights phase 2 (10 south of the throne) and phase 3 (18 south) [REC 4 of 4]. */
export const P2_SPOT = t(3107, 4781);
export const CENTRE = t(3107, 4773);
/** The player's tile when the recording enters the room (rebuild at t0) [REC]. */
export const START = t(3110, 4756);

/** Levels and bonuses [W Abyssal_Sire 15392068 infobox] = [CACHE] levels; 5908 has lower defences (the infobox's Phase 3 stage 2). */
export const SIRE_COMBAT: NpcCombat = {
  hitpoints: 425, attack: 180, strength: 136, defence: 250, ranged: 1, magic: 200,
  attackBonus: 65, attackBonuses: { melee: 65, ranged: 0, magic: 0 },
  defenceBonus: { stab: 40, slash: 60, crush: 50, magic: 20, ranged: 60 },
  attackSpeed: 7,
};
export const SIRE_APOCALYPSE_COMBAT: NpcCombat = {
  ...SIRE_COMBAT, defence: 150, magic: 150,
  defenceBonus: { stab: 20, slash: 30, crush: 25, magic: -40, ranged: 30 },
};

/** Tentacles: levels [CACHE] (att 250, str 200, hp 255); no Attack op, never take damage. */
export const TENTACLE_COMBAT: NpcCombat = {
  hitpoints: 255, attack: 250, strength: 200, defence: 1, ranged: 1, magic: 1,
  attackBonus: 0, defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackSpeed: 4,
};
/** Respiratory system: 50 hp, defence 80, no bonuses [W Respiratory_system 15360664 = CACHE]. */
export const LUNG_COMBAT: NpcCombat = {
  hitpoints: 50, attack: 1, strength: 1, defence: 80, ranged: 1, magic: 1,
  attackBonus: 0, defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackSpeed: 4,
};
/** Spawn [W Abyssal_spawn 15353539 = CACHE]: 15 hp, att 120, str 30, def 10, ranged 50; magic defence -10. */
export const SPAWN_COMBAT: NpcCombat = {
  hitpoints: 15, attack: 120, strength: 30, defence: 10, ranged: 50, magic: 1,
  attackBonus: 0, defenceBonus: { stab: 0, slash: 0, crush: 0, magic: -10, ranged: 0 }, attackSpeed: 4,
};
/** Scion [W Scion 15199802 = CACHE]: 50 hp, att 120, str 90, def 50, ranged 100, +30 attack and ranged. */
export const SCION_COMBAT: NpcCombat = {
  hitpoints: 50, attack: 120, strength: 90, defence: 50, ranged: 100, magic: 1,
  attackBonus: 30, attackBonuses: { melee: 30, ranged: 30, magic: 0 },
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: -10, ranged: 0 }, attackSpeed: 4,
};

/**
 * Max hits [W]: jab and single flick 15, double flick 66, through Protect from Melee 6 / 6 / 26 (40%) [W Strategies];
 * explosion 96 [W infobox]; tentacle 31 typeless [W Tentacle infobox]; spawn 9 ranged / 4 melee, scion 16 / 10 [W].
 */
export const MAX_HIT = { jab: 15, flick: 15, doubleFlick: 66, explosion: 96, tentacle: 31, spawnRanged: 9, spawnMelee: 4, scionRanged: 16, scionMelee: 10 } as const;
/** Protect from Melee keeps 40% of the Sire's melee [W Strategies: 15 -> 6, 66 -> 26]. */
export const prayedMax = (max: number): number => Math.floor(max * 0.4);
/** Protect from Melee halves a tentacle hit, rounding up (UNVERIFIED: the wiki says "slightly reduced"). */
export const TENTACLE_PRAYED_MAX = Math.ceil(MAX_HIT.tentacle / 2);

/** Ticks [REC unless noted]. */
export const TIMING = {
  /** An attack on the sleeping Sire: 4528 and the awake form on the next tick (22 -> 23 in 5 of 5 wakes). */
  wake: 1,
  /** Tentacles wake (5912 + wake seq) 0..2 ticks after the Sire's 4528 (2, 1, 0, 2, 1 in 5 wakes): 1. */
  tentacleWake: 1,
  /** Throne casts 7 apart (32 of 74 gaps, none shorter; the rest 8-11), the first 9 after the wake (4 of 5, 10 once) [OLD]. */
  throneSpeed: 7, throneFirst: 9,
  /** Disoriented for 46 ticks: 5888 -> 5887 in 46 in 5 of 5 stuns that were not renewed [OLD 2123 t91, 2126 t387, 1762]. */
  stun: 46,
  /** Tentacles flop (7112) after the Sire's stun form: +4, +3, +2, +4, +3 in 5 stuns; the two upright ones a tick later. */
  tentacleStun: 3,
  /** A shadow spell on the sleeping Sire stuns it 10 ticks after the cast [W Strategies]. */
  stunAsleep: 10,
  /** A respiratory system leaves 1 tick after its death; the vent (5915, seq 7102) comes the next tick and stays 7 [REC 16 of 16]. */
  lungGone: 1, ventAfter: 1, ventLife: 7,
  /** First step off the throne 13 ticks after the last system leaves (4 of 4); the flip to 5889 + 4532 is 11 before the first step
   * [OLD 1762: 14 of 14], so 2 after the system leaves. */
  firstStep: 13, flip: 2,
  /** The walk: 2 tiles south a tick, 5 ticks to the phase 2 spot (4 of 4); 5890 two ticks after the last step (4 of 4). */
  stepTiles: 2, p2Form: 2,
  /** Phase 2 attacks 7 apart (10 of 10 gaps), the first on the 5890 tick (3 of 4); the melee splat a tick later. */
  p2Speed: 7, meleeDelay: 1,
  /** Teleport grab: 5889 + 5368, player moved at +3 and back to 5890, follow-up 5751 at +6 (11 of 11 grabs [OLD 1762, 2126, 2188,
   * dt2/OSRS-Leviathan-100-rev227-LeaguesV]); the next attack 7 after the 5368 (2188 t5937 -> t5944). */
  grabMove: 3, grabFollow: 6,
  /** Phase 2 -> 3: first step a tick after the flip to 5889 (4 of 4), 4 ticks of 2 tiles to the centre, panic a tick after the
   * last step (4 of 4), 5891 six ticks after the panic (4 of 4), with 4 spawns that tick (4 of 4). */
  p3FirstStep: 1, panicAfter: 1, panicking: 6,
  /** Phase 3 pools: the first under the player 2 ticks after 5891 (2 of 2 that lived that long), then every 6 (UNVERIFIED in phase 3; 10 of 10 gaps after the explosion). */
  p3PoolFirst: 2, poolEvery: 6,
  /** Explosion: player pulled at +3 (3 of 4, +2 once), 5908 and the blast at +6 (4 of 4). */
  pull: 3, blast: 6,
  /** After the explosion: pools at 5908 +1 then every 6 (3 of 4; +2 once); one spawn at +4, +6, +10, +12... (4 of 4). */
  p4PoolFirst: 1,
  /** Pool: gfx a tick after the cast (P2 5367 -> 1275 +1), splats at gfx +2, +3, +4 (3 pools) [REC]. */
  poolGfx: 1, poolFirstHit: 2, poolPulses: 3,
  /** Death 7100 -> despawn 2 (4 of 4); minion death -> despawn 2. */
  despawn: 2, minionDespawn: 2,
  /** Minions: attack on their add tick (36 of 73), then every 4 (8 of 12 gaps); rock lands +2. Mature (5918 + 7123) 20 ticks after
   * the add in 51 of 51 [OLD 2123, 240, 2126]. */
  minionSpeed: 4, rockDelay: 2, mature: 20,
  /** A system regains 1 hp every 8 ticks (UNVERIFIED). */
  lungRegen: 8,
} as const;

/** Shadow spell obj ids (src/shared/spells.ts) -> stun chance [W Strategies: 25 / 50 / 75 / 100%]. */
export const SHADOW_STUN: { readonly [spell: number]: number } = { 4630: 0.25, 4636: 0.5, 4642: 0.75, 4648: 1 };
/** 75 ranged or magic damage on the awake Sire disorients it [W Strategies], counted when the attack is launched. */
export const STUN_DAMAGE = 75;
/** An attack on the disoriented Sire other than a shadow spell is refused with this line [OLD: 17 lines, 1762 and 572]. */
export const MSG_DISORIENTED = "The Sire is disoriented. Maybe you can do something useful while it's unable to control the tentacles.";
/** Demonbane spells (src/shared/spells.ts): Inferior, Superior, Dark Demonbane; they destroy a system on a hit [W Strategies]. */
export const DEMONBANE_SPELLS: readonly number[] = [20398, 20399, 20400];
/** While the Sire is awake (5887) every hit on a system is 0-3 [W Strategies]; otherwise a landed hit deals at least half the
 * attack's max hit [W Respiratory_system 15360664] (rounding down UNVERIFIED). */
export const LUNG_CAP = 3;
export const lungFloor = (maxHit: number): number => Math.floor(maxHit / 2);
/** Demonbane weapons (not holy water) destroy a system in one hit [W Strategies]: Silverlight, Darklight, Arclight, Emberlight, Scorching bow. */
export const DEMONBANE_WEAPONS: readonly number[] = [2402, 6746, 19675, 29589, 29591];

/** Phase thresholds [W]: below 210 to phase 3, below 140 the explosion; floors while it walks: 40% (P1 -> 2, damage halved), 20% (P2 -> 3). */
export const P3_HP = 210;
export const EXPLODE_HP = 140;
export const P2_FLOOR = Math.floor(SIRE_COMBAT.hitpoints * 0.4);
export const P3_FLOOR = Math.floor(SIRE_COMBAT.hitpoints * 0.2);

/** Phase 2: melee within 2 tiles of its footprint [W: "standing more than two tiles away ... spawns or fumes"]. */
export const P2_MELEE_RANGE = 2;
/**
 * Phase 2 attacks within reach, rolled 0..99 [OLD: 330 attacks within 2 tiles - jab 207, double flick 42, flick 37, pool 39,
 * spawn 12, grab 1]: double flick < 13, flick < 24, spawn / pool < 40, else jab. Out of reach: the grab on a player attacking it
 * from there, else spawn / pool [W; OLD: 10 of 11 grabs from out of reach]. A spawn / pool roll is a pool 3 in 4 [OLD 65 : 22].
 */
export const P2_ROLL = { doubleFlick: 13, flick: 24, summon: 40 } as const;
export const P2_POOL_SHARE = 0.75;

/** Spawns: at most 8 from casts (UNVERIFIED); throne casts are spawn or pool alike (33 : 41 [OLD]); the explosion tops the minions
 * up to 10 (4 of 4: 6 adds with 4 alive, 10 with none); after it the Sire stops while 15 are alive [W Strategies]. */
export const MAX_SPAWNS = 8;
export const EXPLOSION_MINIONS = 10;
export const P4_MINION_CAP = 15;
/** A cast spawn lands 1-3 tiles from the player's cast-tick tile, never on it [OLD 240: 15 of 15]. */
export const SPAWN_LAND_RADIUS = 3;

/** Explosion: hits within 2 tiles of the footprint (recorded 54 at 2 tiles; escapes at 4 and 5); damage 96 x (1 - d / 8), half to full
 * (UNVERIFIED falloff). The pull tile is 2 east and 1 south of its SW tile, the wiki's "western tile of Row 2" (4 of 4). */
export const EXPLOSION_RADIUS = 2;
export const explosionMax = (d: number): number => Math.floor(MAX_HIT.explosion * (1 - d / 8));
export const pullTile = (sire: Tile): Tile => t(sire.x + 2, sire.y - 1);

/** Pool splats per pulse on the centre tile, the recorded extremes [OLD: 155 / 107 / 83 splats: 8-26, 6-17, 1-14] and 1-8 on the
 * ring [W "2-8 per tick on the outer tiles"; OLD 1-9, the player's recorded tile lags]. */
export const POOL_CENTRE: readonly (readonly [number, number])[] = [[8, 26], [6, 17], [1, 14]];
export const POOL_RING: readonly [number, number] = [1, 8];
/** A pool splat poisons, starting at 8 [W Strategies]; recorded poison varp 36 on the first splat [OLD 7 of 7]. */
export const POOL_POISON = 8;

/** Spawn throw (1274) from the Sire's centre to the landing tile: start 108, end 120 + 30 x ceil(d / 2), heights 91 -> 0, angle 5
 * [OLD 54 of 54 throws]. The spawn is added on the tick the flight ends (cast + floor(end / 30), 15 of 15 [OLD 240]). */
export const THROW_FLIGHT = { start: 108, base: 120, startHeight: 91, endHeight: 0, slope: 5, progress: 0 } as const;
export const throwEnd = (d: number): number => THROW_FLIGHT.base + 30 * Math.ceil(d / 2);
/** Minion rock (32) [REC 85 of 85]: start 20, end 60 at every distance, heights 25 -> 65, angle 10, progress 64 (spawn; scion 128 UNVERIFIED). */
export const ROCK_FLIGHT = { start: 20, end: 60, startHeight: 25, endHeight: 65, slope: 10 } as const;
export const ROCK_PROGRESS = { spawn: 64, scion: 128 } as const;
/** Minions throw from up to 6 tiles (UNVERIFIED), melee a touching player half the time. */
export const MINION_RANGE = 6;

export function sireSpawn(): NpcSpawn {
  return {
    npcId: NPC.asleep, name: 'Abyssal Sire', combatLevel: 350, tile: THRONE, size: SIZE.sire,
    standSeq: SIRE_STAND[NPC.asleep]!, walkSeq: SIRE_SEQ.walk, orientation: 0, combat: SIRE_COMBAT, boss: true,
  };
}

/** Tentacles: unattackable, and nothing collides with them (players and spawns walk through their 9x9 [REC]). */
export function tentacleSpawn(tile: Tile, id: number): NpcSpawn {
  return {
    npcId: id, name: 'Tentacle', combatLevel: 0, tile, size: SIZE.tentacle, standSeq: TENTACLE_STAND[id]!, walkSeq: TENTACLE_STAND[id]!,
    orientation: 0, combat: TENTACLE_COMBAT, attackable: false, blocksNpcs: false, freezable: false,
  };
}

/** A system takes only magic, ranged or a halberd [W]: the engine's flying rule, plus a salamander's melee refused by the fight. */
export function lungSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.lung, name: 'Respiratory system', combatLevel: 0, tile, size: SIZE.lung, standSeq: -1, walkSeq: -1,
    orientation: 0, combat: LUNG_COMBAT, flying: true, freezable: false,
  };
}

export function ventSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.vent, name: 'Vent', combatLevel: 0, tile, size: SIZE.lung, standSeq: MINION_SEQ.ventStand, walkSeq: MINION_SEQ.ventStand,
    orientation: 0, combat: LUNG_COMBAT, attackable: false, blocksNpcs: false,
  };
}

export function minionSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.spawn, name: 'Spawn', combatLevel: 55, tile, size: SIZE.spawn, standSeq: MINION_SEQ.spawnStand, walkSeq: MINION_SEQ.spawnWalk,
    orientation: 0, combat: SPAWN_COMBAT, blocksNpcs: false,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 7100 SIRE_DEATH). */
export const STAGE_SEQ = { despawn: 7100 } as const;
