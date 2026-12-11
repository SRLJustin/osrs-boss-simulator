// Thermonuclear smoke devil in its lair (docs/bosses/smoke-devil.md). Sources: [C] = the cache (OpenRS2
// DEFAULT_CACHE_ID npc / seq / spotanim / obj defs, map squares 9363 and 9619), [W page oldid] = the wiki as fetched
// 2026-12-11 (Thermonuclear_smoke_devil 15429703, Thermonuclear_smoke_devil/Strategies 15385004, Smoke_Devil_Dungeon
// 15252276, Dust_devil 15386431, Smoke_Dungeon), [MAP] = collision built from the cache's map squares, [K] = the
// recording transcript replays/_transcripts/poh/community_bosses_OSRS-Gauntlet-1158-rev237-LeaguesVI.txt t381-t2351
// (49 kills, 234 attacks on a recorder meleeing it in a slayer helmet (i); a Leagues world, so its damage numbers are
// not used), [S1510] = replays/_transcripts/poh/community_misc_OSRS-Session-1510-rev224.txt t175-t235 (the boss
// wandering, no fight), [SD] = replays/_transcripts/poh/community_agility_BrimhavenArena_OSRS-Agility-BrimhavenArena-20241209T1036-rev227-Leagues.txt
// t20034-t20470 (92 attacks of the regular smoke devil 498: its flights at range; same projectile as the boss).

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The lair is in map square 9363 (x 2304..2367); its east wall and the crevice are in 9619 [C, MAP]. */
export const REGION = 9363;
export const REGION_EAST = 9619;
export const REGIONS = [REGION, REGION_EAST] as const;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Walkable floor of the lair [MAP]: x 2350..2376, y 9438..9460 (ragged edges). The exit crevice is loc 536 at (2377, 9452) [C]. */
export const ROOM = { x0: 2350, x1: 2376, y0: 9438, y1: 9460 } as const;

/** Where the crevice sets the player down [S1510 t171 teleport to (2376,9452) after a tick elsewhere; K t380 runs from it]. */
export const PLAYER_START = t(2376, 9452);
/** South-west tile at spawn [K: 49 of 49 spawns on (2360, 9452)]. */
export const BOSS_TILE = t(2360, 9452);

export const NPC_ID = 499;
/** [C] def 499 size 4; [W] infobox "4x4". */
export const BOSS_SIZE = 4;

/**
 * Seqs [C]: def 499 stand 1829, walk 1828 (framemap 1619); attack 3847 (44 cycles), defend 3848, death 3849
 * (150 cycles). [K]: 3847 on each of its 234 attacks, 3848 on the tick a player attack on it launches (145
 * of 148 ticks it plays, the splat a tick later), 3849 on 49 of 49 deaths.
 */
export const SEQ = { stand: 1829, walk: 1828, attack: 3847, defend: 3848, death: 3849 } as const;

/** Spotanims [C]: 644 the smoke projectile, 643 the smoke on the player [K: 217 of 217 at height 92, delay = end cycle]. */
export const SPOT = { smoke: 644, impact: 643 } as const;
export const IMPACT_HEIGHT = 92;

/** Synth on the attack tick [K: with every attack; SD 92 of 92]. */
export const SOUND = { attack: 272 } as const;

// ---- stats [C def 499 levels: att 230, def 360, str 220, hp 240, ranged 310, magic 1 = W infobox] ----

/** [W] infobox; [K] the splats of each kill sum to 240. */
export const BOSS_HP = 240;
/** [W] infobox; [K] 2 ticks between attacks, 168 of 168 gaps inside a kill. */
export const ATTACK_SPEED = 2;
/** [W] Strategies: "The attack range is eight tiles" (player spells reach 9). */
export const ATTACK_RANGE = 8;
/** [W] infobox and Strategies: max hit 8; [K] its 210 splats on the recorder are 0..8. */
export const MAX_HIT = 8;

/** [W] infobox: aggressive stats all +0; melee defence stab +11, slash +4, crush +9; magic +800; ranged +900 x3. */
export const BOSS_COMBAT: NpcCombat = {
  hitpoints: BOSS_HP, attack: 230, strength: 220, defence: 360, ranged: 310, magic: 1,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  defenceBonus: { stab: 11, slash: 4, crush: 9, magic: 800, ranged: 900 },
  rangedDefence: { light: 900, standard: 900, heavy: 900 },
  attackSpeed: ATTACK_SPEED,
};

/**
 * Not aggressive [W infobox "Aggressive No"; S1510: 60 ticks in the room, never attacked]. Its first attack is 1 tick
 * after the player's first hit lands on it [K: 49 of 49 kills, whatever the player's walk before it].
 */
export const FIRST_ATTACK = 1;

/**
 * The smoke projectile: starts on cycle 32, ends 46 + 10 a tile [K: 217 of 217 at 1 tile end 56; SD for the 498 at
 * 1..6 tiles, x50 / x39 / x2 / x1], from the boss's centre, 246 -> 160 high, slope 5, progress 0 [K, map_projanim_v2
 * values = sim units]. The splat lands floor(end / 30) ticks after the attack, at least 1 [K: end 56 -> 1 tick, 202 of
 * 210 splats; SD: 66 -> 2 ticks 35 of 38, 76 -> 2 ticks 2 of 2]. The tile count is the edge distance from its
 * footprint.
 */
export const SMOKE_FLIGHT = { start: 32, base: 46, perTile: 10, startHeight: 246, endHeight: 160, slope: 5, progress: 0 } as const;
export const smokeEnd = (tiles: number): number => SMOKE_FLIGHT.base + SMOKE_FLIGHT.perTile * Math.max(1, tiles);
export const landTicks = (end: number): number => Math.max(1, Math.floor(end / 30));

/** Ticks from the death seq to removal [K: 49 of 49 kills]. Respawn 20 ticks after that [K: 48 of 48]; one kill a run here. */
export const DEATH_TICKS = 5;

/**
 * Wandering until hit [K + S1510: every tile it walked to idle is within 4 of its spawn in x and y (2356..2364,
 * 9448..9456); about one walk started per 10 idle ticks (8 starts in ~75 idle ticks)]: a walk to a random tile within
 * WANDER_RANGE of the spawn, picked with chance 1 in WANDER_ONE_IN each idle tick. The rule is a fit, UNVERIFIED.
 */
export const WANDER_RANGE = 4;
export const WANDER_ONE_IN = 10;

// ---- no face mask [W Smoke_Devil_Dungeon, Dust_devil, Smoke_Dungeon] ----

/**
 * Head slot items that keep the smoke out [W Smoke_Devil_Dungeon: facemask, slayer helmet, gas mask]: ids by the
 * cache names Facemask, Gas mask and every "(colour) slayer helmet" and its "(i)" [C].
 */
export const MASKS: ReadonlySet<number> = new Set([
  4164, 1506, 11864, 11865, 19639, 19641, 19643, 19645, 19647, 19649, 21264, 21266, 21888, 21890, 23073, 23075,
  24370, 24444, 25898, 25900, 25904, 25906, 25910, 25912, 29816, 29818, 33066, 33068,
]);

/**
 * Its hit on a player with no mask: a fixed hit through prayer (UNVERIFIED: the wiki gives no number for the boss; a
 * dust devil's is 16 [W Dust_devil]). It drains "all combat stats and agility to 1" [W Smoke_Devil_Dungeon]: Attack,
 * Strength, Defence, Ranged, Magic and Agility go to 1. Prayer: half the points (the dust devil's 50% [W Dust_devil];
 * UNVERIFIED for the boss).
 */
export const UNMASKED_HIT = 15;
export const UNMASKED_DRAIN_SKILLS = ['attack', 'strength', 'defence', 'ranged', 'magic', 'agility'] as const;
export const UNMASKED_DRAIN_TO = 1;
export const UNMASKED_PRAYER_DRAIN = 0.5;

/**
 * The dungeon's own smoke on a player with no mask: "periodic damage", never below 1 hp [W Smoke_Devil_Dungeon]. The
 * amount and period are the desert Smoke Dungeon's, 20 every 20 ticks [W Smoke_Dungeon]; UNVERIFIED for this one.
 */
export const SMOKE_DAMAGE = 20;
export const SMOKE_EVERY = 20;

export function bossSpawn(tile: Tile = BOSS_TILE): NpcSpawn {
  // [W] "always able to walk through other monsters/players".
  return {
    npcId: NPC_ID, name: 'Thermonuclear smoke devil', combatLevel: 301, tile, size: BOSS_SIZE, standSeq: SEQ.stand,
    walkSeq: SEQ.walk, orientation: 0, combat: BOSS_COMBAT, boss: true, blocksNpcs: false,
  };
}

/** Player tile inside the footprint (the walk-under method [W Strategies]). */
export function under(boss: Tile, p: Tile): boolean {
  return p.x >= boss.x && p.x < boss.x + BOSS_SIZE && p.y >= boss.y && p.y < boss.y + BOSS_SIZE;
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 3849 LORE_DUST_DEVIL_DEATH). */
export const STAGE_SEQ = { despawn: 3849 } as const;
