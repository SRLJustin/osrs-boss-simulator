// Thermonuclear smoke devil in its lair (docs/bosses/smoke-devil.md). Sources: [C] = the cache (OpenRS2
// DEFAULT_CACHE_ID npc / seq / spotanim / obj defs, map squares 9363 and 9619), [W page oldid] = the wiki as fetched
// 2026-12-11 (Thermonuclear_smoke_devil 15429703, Thermonuclear_smoke_devil/Strategies 15385004, Smoke_Devil_Dungeon
// 15252276, Dust_devil 15386431), [MAP] = collision built from the cache's map squares, [S1510] = the recording
// transcript replays/_transcripts/poh/community_misc_OSRS-Session-1510-rev224.txt (a visit to the lair, no fight),
// [SD] = replays/_transcripts/poh/community_agility_BrimhavenArena_OSRS-Agility-BrimhavenArena-20241209T1036-rev227-Leagues.txt
// t20034-t20470 (92 attacks of the regular smoke devil 498 on the recorder; same seqs and projectile, assumed shared
// by the boss). No recording has the boss fighting, so its own timings are UNVERIFIED.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The lair is in map square 9363 (x 2304..2367); its east wall and the crevice are in 9619 [C, MAP]. */
export const REGION = 9363;
export const REGION_EAST = 9619;
export const REGIONS = [REGION, REGION_EAST] as const;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Walkable floor of the lair [MAP]: x 2350..2376, y 9438..9460 (ragged edges). The exit crevice is loc 536 at (2377, 9452) [C]. */
export const ROOM = { x0: 2350, x1: 2376, y0: 9438, y1: 9460 } as const;

/** Where the crevice sets the player down [S1510 t171 teleport to (2376,9452) after a tick elsewhere]. */
export const PLAYER_START = t(2376, 9452);
/** South-west tile: the wiki's spawn pin (2359, 9451) read as the south-west corner; UNVERIFIED (no recording). */
export const BOSS_TILE = t(2359, 9451);

export const NPC_ID = 499;
/** [C] def 499 size 4; [W] infobox "4x4". */
export const BOSS_SIZE = 4;

/**
 * Seqs [C]: def 499 stand 1829, walk 1828 (framemap 1619); the same framemap's attack 3847 (44 cycles), defend 3848
 * (50 cycles) and death 3849 (150 cycles). [SD]: the 498 (same stand / walk) plays 3847 on every attack, 3848 when
 * hit and 3849 on death; the boss using them alike is UNVERIFIED.
 */
export const SEQ = { stand: 1829, walk: 1828, attack: 3847, defend: 3848, death: 3849 } as const;

/**
 * Spotanims [C]: 644 the smoke projectile ("smoke devil smoke proj"), 643 the smoke on the player. [SD]: 643 on the
 * player at height 92 with delay = the projectile's end cycle on 91 of 92 attacks.
 */
export const SPOT = { smoke: 644, impact: 643 } as const;
export const IMPACT_HEIGHT = 92;

/** Synth on the attack tick [SD 92 of 92 attacks]. */
export const SOUND = { attack: 272 } as const;

// ---- stats [C def 499 levels: att 230, def 360, str 220, hp 240, ranged 310, magic 1 = W infobox] ----

export const BOSS_HP = 240;
/** [W] infobox and Strategies "Attack styles": attack speed 2 ticks. */
export const ATTACK_SPEED = 2;
/** [W] Strategies: "The attack range is eight tiles" (player spells reach 9). */
export const ATTACK_RANGE = 8;
/** [W] infobox and Strategies: max hit 8. */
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
 * Not aggressive [W infobox "Aggressive No"; S1510 t171-t231: the player in the room 60 ticks, never attacked]: it
 * starts when the player attacks it. Ticks from the player's first attack to its first attack: UNVERIFIED.
 */
export const FIRST_ATTACK = 1;

/**
 * The smoke projectile [SD, 92 of 92 498 attacks]: starts on cycle 32, ends 46 + 10 a tile (1 -> 56 x50, 2 -> 66
 * x39, 3 -> 76 x2, 6 -> 106 x1), 61 -> 40 high, slope 5, progress 0. The splat lands floor(end / 30) ticks after
 * the attack, at least 1 [SD: end 56 -> 1 tick 50 of 50, 66 -> 2 ticks 35 of 38, 76 -> 2 ticks 2 of 2]. For the
 * 4x4 boss the tile count is the edge distance from its footprint (UNVERIFIED) and the heights may differ (UNVERIFIED).
 */
export const SMOKE_FLIGHT = { start: 32, base: 46, perTile: 10, startHeight: 61, endHeight: 40, slope: 5, progress: 0 } as const;
export const smokeEnd = (tiles: number): number => SMOKE_FLIGHT.base + SMOKE_FLIGHT.perTile * Math.max(1, tiles);
export const landTicks = (end: number): number => Math.max(1, Math.floor(end / 30));

/** Ticks from the death seq to removal: seq 3849 is 150 cycles = 5 ticks [C]; that the game removes it then is UNVERIFIED. */
export const DEATH_TICKS = 5;

// ---- no face mask [W Smoke_Devil_Dungeon, Dust_devil] ----

/**
 * Head slot items that keep the smoke out [W Smoke_Devil_Dungeon: facemask, slayer helmet, gas mask]: ids by the
 * cache names Facemask, Gas mask and every "(colour) slayer helmet" and its "(i)" [C].
 */
export const MASKS: ReadonlySet<number> = new Set([
  4164, 1506, 11864, 11865, 19639, 19641, 19643, 19645, 19647, 19649, 21264, 21266, 21888, 21890, 23073, 23075,
  24370, 24444, 25898, 25900, 25904, 25906, 25910, 25912, 29816, 29818, 33066, 33068,
]);

/**
 * Its hit on a player with no mask: a fixed hit (UNVERIFIED: the wiki gives no number for the boss; a dust devil's is
 * 16 [W Dust_devil]) that drains stats [W Smoke_Devil_Dungeon]. Prayer: half the points (the dust devil's 50% [W
 * Dust_devil]; UNVERIFIED for the boss).
 */
export const UNMASKED_HIT = 15;
export const UNMASKED_PRAYER_DRAIN = 0.5;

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
