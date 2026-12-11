// Revenant maledictus numbers (docs/bosses/revenant-maledictus.md). Sources: [R] = seven recordings
// replays/community/slayer/OSRS-WildCave{Dragon-3387,Superior-3388,Superior-3391,Dragon-3393,Superior-3394,Dragon-3395,
// Dragon-3396}-rev235-GridMaster (418 attacks, 6 kills; spawns seen at 3387 t232, 3394 t24, 3396 t568); [W] = the
// wiki page Revenant_maledictus as fetched 2026-12-11; [CACHE] = the default cache via a SIM_NET dump (seq / spotanim
// names: RuneLite gameval). UNVERIFIED = neither recorded nor on the wiki: a value that plays the fight.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** The revenant dragons' chamber, north of the Revenant Caves [R 3394: it spawned on (3237, 10202)]. Plane 0. */
export const REGION = 12959;

export const NPC = { boss: 11246 } as const;
/** Size 5, level 397, def scale 112 [CACHE] = [W] infobox. */
export const SIZE = 5;

/**
 * Seqs [CACHE def + names], all on framemap 1996: walk 9275, stand 9276 (also sent as its block on each player hit,
 * delayed to the hit [R 3388 t463..851]), standard 9282, air surge 9277 (sent with delay 30 [R]), ice 9278, blood
 * 9279, death 9280 (on the tick its hp reaches 0, gone 2 ticks later [R, 6 of 6 kills]), spawn 9281 (on the add tick
 * [R, 3 of 3 spawns]).
 */
export const SEQ = { walk: 9275, stand: 9276, standard: 9282, air: 9277, ice: 9278, blood: 9279, death: 9280, spawn: 9281 } as const;
export const AIR_SEQ_DELAY = 30;

/**
 * Spotanims [R, CACHE names]: standard projectile 2033 and its impact 474 (sent on the player with the cast, delay 90,
 * height 16, hit or miss); air surge travel 1456, its centre blast 134 and ring blasts 2034 (map anims, height 30);
 * the ice / blood telegraph 382 on the target tile at the cast; the ice impact 2035 and the blood impact 375 on the
 * player when it hits; 1221 on the maledictus with the blood heal.
 */
export const SPOT = {
  standard: 2033, standardImpact: 474, air: 1456, airCentre: 134, airRing: 2034, telegraph: 382, iceImpact: 2035, bloodImpact: 375, heal: 1221,
} as const;
export const STANDARD_IMPACT = { height: 16, delay: 90 } as const;
export const AIR_BLAST_HEIGHT = 30;

/**
 * Sounds [R]: standard cast 488, air cast 483 (delay 58), ice / blood cast 487, all at its centre, range 10; the
 * ice / blood telegraph 177 at the target tile, range 1; air blast 223 at the landing tile, range 10, delays 0 / 15 / 30;
 * on the hit tick the ice 168 (delay 10) and the blood 104.
 */
export const SOUND = { standard: 488, air: 483, spell: 487, telegraph: 177, airBlast: 223, ice: 168, blood: 104 } as const;
export const SOUND_RANGE = { cast: 10, telegraph: 1, airBlast: 10 } as const;
export const AIR_SOUND_DELAY = 58;
export const ICE_SOUND_DELAY = 10;

/**
 * Levels [CACHE] (att, def, str, hp, rng, mag = 106, 90, 126, 1200, 130, 130). Hitpoints 1200, not the wiki's 1250:
 * the two solo kills dealt 1201 (R 3387) and 1246 - 42 healed = 1204 (R 3388). [W] aggressive +72 melee, +60 magic,
 * +265 ranged; defence +201 stab / +206 slash / +188 crush / +101 magic / +231 ranged (all three ammo classes).
 */
export const COMBAT: NpcCombat = {
  hitpoints: 1200, attack: 106, strength: 126, defence: 90, ranged: 130, magic: 130,
  attackBonus: 72, attackBonuses: { melee: 72, ranged: 265, magic: 60 },
  defenceBonus: { stab: 201, slash: 206, crush: 188, magic: 101, ranged: 231 },
  rangedDefence: { light: 231, standard: 231, heavy: 231 },
  attackSpeed: 5,
};

/** First attack 4 ticks after the spawn [R, 3 of 3]; the awoken message on the same tick [R]. */
export const FIRST_ATTACK = 4;
export const AWOKEN_MESSAGE = '<col=ef1020>A superior revenant has been awoken in the north of the caves..';

/** Ticks to its next attack [R]: after a standard 5 (295 of 305), after the air surge 7 (52 of 56), after ice or blood 6 (50 of 51). */
export const NEXT_AFTER = { standard: 5, air: 7, ice: 6, blood: 6 } as const;

/**
 * Attack order [R, 95 special pairs]: 2, 3 or 4 standards (41 / 35 / 19 times), then a special; the specials
 * alternate the air surge with the ice spell (88 of 88 pairs), the blood spell taking the ice spell's turn at low hp
 * (7 of 7 pairs). The weights 2 : 2 : 1 fit the counts. The first special was the air surge in 6 of 7 fights: it
 * always is here.
 */
export const STANDARDS = { two: 2, three: 2, four: 1, of: 5 } as const;

/**
 * Blood instead of ice at or below this share of its hp. Recorded: ice at headbar 61 of 160 (38%), blood at 28-31
 * (19%) [R 3388]; the 25% in between is UNVERIFIED.
 */
export const BLOOD_BELOW = 0.25;

/**
 * Attack range: it attacked from up to 12 tiles centre to target [R, 418 attacks]; it attacks a player within 15
 * tiles of its south-west tile in line of sight (UNVERIFIED). It stood or stepped a tile or two at random [R]; the sim
 * keeps it still (UNVERIFIED).
 */
export const RANGE = 15;

/**
 * Standard attack [R]: projectile start 30, end 90 at every distance (379 of 379), heights 400 -> 50, angle 10,
 * progress 32; the splat 3 ticks after the cast (309 of 315). It rolls accuracy (118 of 173 unprayed splats were 0);
 * [W] max hit 30 (the highest recorded 23); Protect from Missiles halves it [W; R: 135 prayed splats, max 15].
 */
export const STANDARD = { start: 30, end: 90, startHeight: 400, endHeight: 50, slope: 10, progress: 32, hitTicks: 3, maxHit: 30, prayedMax: 15 } as const;

/**
 * Air surge [R, 57 casts]: at one player, a projectile to the tile it stood on (start 58, end 150, heights 500 -> 32,
 * angle 16, progress 208). Typeless, no prayer [W; R: 24 prayed hits whole]. Five ticks after the cast a player on
 * the landing tile takes 17 (26 of 26); one tick later a player 1 tile from it takes 13, 2 tiles 9 (16 of 16, by the
 * tile at the start of that tick). [W] "up to 25" is never seen.
 */
export const AIR = { start: 58, end: 150, startHeight: 500, endHeight: 32, slope: 16, progress: 208, centreTicks: 5, ringTicks: 6 } as const;
export const AIR_DAMAGE = [17, 13, 9] as const;

/**
 * The air surge's blasts [R, the same 18 on 57 of 57 landings], offsets from the landing tile with their cycle delay:
 * 134 on the tile at 0 and 30, 2034 on the four diagonals at 15 and on the twelve 2-tile ring tiles that are not
 * corners at 30.
 */
export const AIR_BLASTS: readonly (readonly [dx: number, dy: number, delay: number])[] = [
  [-1, -1, 15], [-1, 1, 15], [1, -1, 15], [1, 1, 15],
  [-2, -1, 30], [-2, 0, 30], [-2, 1, 30], [2, -1, 30], [2, 0, 30], [2, 1, 30],
  [-1, -2, 30], [0, -2, 30], [1, -2, 30], [-1, 2, 30], [0, 2, 30], [1, 2, 30],
];
export const AIR_CENTRE_DELAYS = [0, 30] as const;

/**
 * Ice and blood spells [R]: the target is the player's tile at the cast (telegraph 382 there); 3 ticks later a player
 * still on it is hit (ice 42 of 42, blood 2 of 2; 5 ice casts dodged by a step). Ice: 4..6 (42 of 42, Protect from
 * Missiles or none) and frozen 12 ticks: clicks to move on the next 11 ticks were refused, the player moved again 13
 * ticks after the hit (6 of 6). Blood: 26 both times. Protect from Magic halving both is [W], unrecorded (UNVERIFIED).
 */
export const SPELL_TICKS = 3;
export const ICE = { minHit: 4, maxHit: 6, prayedMin: 2, prayedMax: 3, freeze: 12 } as const;
/** The blood spell's damage: 26 on both recorded hits; a fixed 26 is UNVERIFIED. */
export const BLOOD = { minHit: 26, maxHit: 26, prayedMin: 13, prayedMax: 13 } as const;
export const FROZEN_MESSAGE = "You have been frozen in place by the Revenant Maledictus' attack!";

/**
 * The blood heal: 21 for a 26 both times, 2 ticks after the player's splat, with 1221 on it [R 3388 t778 / t828].
 * [W] says half; 4/5 of the damage, rounded up, is UNVERIFIED past those two.
 */
export const HEAL_TICKS = 2;
export const healFor = (damage: number): number => Math.ceil((damage * 4) / 5);

/** Gone 2 ticks after the death seq [R, 6 of 6]. */
export const DESPAWN = 2;

/** Its spawn [R 3394 t24], facing south; the recorded player's tile 3 ticks later [R 3394 t27]. */
export const BOSS_START = t(3237, 10202);
export const PLAYER_START = t(3239, 10199);

export function bossSpawn(): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'Revenant maledictus', combatLevel: 397, tile: BOSS_START, size: SIZE,
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 0, combat: COMBAT, boss: true,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 9281 NPC_REVENANT_SUPERIOR_SPAWN, 9280 NPC_REVENANT_SUPERIOR_DEATH). */
export const STAGE_SEQ = { spawn: 9281, despawn: 9280 } as const;
