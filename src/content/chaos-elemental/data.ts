// Chaos Elemental numbers (docs/bosses/chaos-elemental.md). Sources: [R] = recordings
// replays/community/misc/OSRS-Session-3889-rev235 (ticks 42-63: 5 attacks, 1 Madness) and
// replays/community/combat/OSRS-TzhaarKet-3886-rev235 (ticks 2552-2592: 5 attacks, 1 Madness); [W] = the wiki as
// fetched 2026-12-11 (Chaos_Elemental oldid 15346650, Chaos_Elemental/Strategies oldid 15417795); [CACHE] = the
// default cache via a SIM_NET dump (seq / spotanim names: RuneLite gameval). UNVERIFIED = neither recorded nor on the
// wiki: a value that plays the fight. Confusion (the teleport) is in no recording; collision = regions 12861 / 13117.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map squares [CACHE]: he roams x 3236..3270, y 3912..3937 [R], across the x 3264 square edge. */
export const REGION = 12861;
export const REGION_EAST = 13117;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

export const NPC = { boss: 2054 } as const;
/** Size 3, level 305, def scale 128 [CACHE] = [W] infobox. */
export const SIZE = 3;

/**
 * Seqs [CACHE def + names]: stand 3144 (ready), walk 3145, cast 3149 on every recorded attack [R, 11 of 11], death
 * 3147 (UNVERIFIED: no recorded death). 3146 (attack) and 3148 (discord) are on the same skeleton but never recorded.
 * No block seq is recorded when he is hit [R 3886 t2559-2562], so none is played.
 */
export const SEQ = { stand: 3144, walk: 3145, cast: 3149, attack: 3146, discord: 3148, death: 3147 } as const;

/** One attack's gfx [R, CACHE names]: cast on him (height 320), the travel, the impact on the player (height 128). */
export interface AttackGfx { readonly cast: number; readonly travel: number; readonly impact: number }
export const DISCORD: AttackGfx = { cast: 556, travel: 557, impact: 558 };
export const MADNESS: AttackGfx = { cast: 550, travel: 551, impact: 552 };
/** Confusion's three by cache name (confusion casting / travel / impact); their use is UNVERIFIED (unrecorded). */
export const CONFUSION: AttackGfx = { cast: 553, travel: 554, impact: 555 };
export const SPOT_HEIGHT = { cast: 320, impact: 128 } as const;

/**
 * Sounds [R]: a cast sound at his south-west tile (range 10) and an impact sound at the target tile (range 5, delayed
 * to the flight end) on every attack. Discord 349 / 350, Madness 352 / 353. Confusion 344 / 346 UNVERIFIED (unrecorded).
 */
export const SOUND = {
  discord: { cast: 349, impact: 350 },
  madness: { cast: 352, impact: 353 },
  confusion: { cast: 344, impact: 346 },
} as const;
export const SOUND_RANGE = { cast: 10, impact: 5 } as const;

/**
 * Levels [CACHE] = [W] infobox: 250 hp, 270 attack / strength / defence / ranged / magic. [W] aggressive bonuses all
 * +0; defence +70 stab / slash / crush / magic / ranged. The 50% air spell weakness (25 June 2025) is a shared
 * npcstats row, not set here.
 */
export const COMBAT: NpcCombat = {
  hitpoints: 250, attack: 270, strength: 270, defence: 270, ranged: 270, magic: 270,
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
  defenceBonus: { stab: 70, slash: 70, crush: 70, magic: 70, ranged: 70 },
  rangedDefence: { light: 70, standard: 70, heavy: 70 },
  attackSpeed: 4,
};

/** [W] 4 ticks; [R] casts at 42 / 46 / 50 and 2560 / 2564. */
export const ATTACK_SPEED = 4;
/** First cast 2 ticks after the player's first attack click [R 3886: click 2558, cast 2560]; from the start here. */
export const FIRST_ATTACK = 2;
/**
 * He casts with his footprint within 15 tiles of the player, edge to edge, and walks toward the player beyond it
 * [R 3886: casts at 2564 / 2569 / 2585 / 2592 all at 15, walking 2586-2591 while the player stood at 16-17].
 * He also needs line of sight from his footprint to the player over the cache collision: R 3889 t42-62, 17 of 17
 * ticks cast / wait with it and step toward the player without it (t57 / t61 / t62, past trees and walls).
 */
export const RANGE = 15;
/** [W] max hit 28 (the largest recorded Discord was 25). */
export const MAX_HIT = 28;

/**
 * Flight [R, 11 of 11]: start cycle 40, end 30 + 10 per tile from his centre tile to the target tile (Chebyshev),
 * heights 320 -> 128, angle 16, progress 64. The target is the player's tile at the cast.
 */
export const FLIGHT = { start: 40, base: 30, perTile: 10, startHeight: 320, endHeight: 128, slope: 16, progress: 64 } as const;
export const flightEnd = (d: number): number => FLIGHT.base + FLIGHT.perTile * d;
/** Ticks from the cast to the landing: floor(end / 30) [R: 120 -> 4, 160 -> 5, 110 -> 3, 60 -> 2, 140 -> 4, 190 -> 6]. */
export const landTicks = (end: number): number => Math.max(1, Math.floor(end / 30));

/**
 * Attack choice. [R] 9 Discord, 2 Madness, 0 Confusion in 11 attacks; [W Changes, 8 February 2018] Confusion is used
 * "less frequently than before". The weights are UNVERIFIED: Discord 6, Madness 2, Confusion 1 of 9. Madness is never
 * picked with no free inventory slot [W Strategies]; a Discord comes instead.
 */
export const CHOICE = { of: 9, discord: 6, madness: 2, confusion: 1 } as const;

/**
 * Discord's style [W]: Magic, Ranged or Melee (crush), "magic damage most frequently" [W Strategies]. Weights
 * UNVERIFIED: magic 2, ranged 1, melee 1 of 4.
 */
export const STYLE_CHOICE = { of: 4, magic: 2, ranged: 1, melee: 1 } as const;

/**
 * Madness deals no damage [W Strategies; R: no hitsplat on either landing, 3889 t64 and 3886 t2575] and takes the
 * weapon off into the first free inventory slot on the landing tick, with no chat line [R, both times: the bow, the
 * only worn item, to slot 0 with 6 and 1 slots free]. Up to four worn items, the weapon always first, one free slot
 * each; a full inventory on landing negates it [W Strategies]. Which other slots go, and in what order, is
 * UNVERIFIED (the sim takes random worn slots after the weapon).
 */
export const MADNESS_ITEMS = 4;

/**
 * Confusion [W]: teleports the player "somewhere nearby, away from it" / "a short space or several spaces away from
 * it" [W Strategies]; the wiki lists no damage for it (Madness, the other special, recorded none). UNVERIFIED: no
 * damage, and on the landing tick the player goes to a random free tile up to 6 tiles from where they stand that is
 * further from his footprint than they were, with the impact gfx on the player.
 */
export const CONFUSION_RADIUS = 6;

/** Gone 3 ticks after the death seq starts (UNVERIFIED); [W] respawn 14 ticks (the sim ends the fight). */
export const DESPAWN = 3;

/**
 * West of the Rogues' Castle [W]; the wiki's map pin is (3261, 3929), taken as his centre: south-west tile (3260, 3928),
 * UNVERIFIED (another boss's wiki pins sat 2 tiles off its recorded spawns). The player starts 9 tiles south.
 */
export const BOSS_START = t(3260, 3928);
export const PLAYER_START = t(3261, 3919);

export function bossSpawn(): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'Chaos Elemental', combatLevel: 305, tile: BOSS_START, size: SIZE,
    // UNVERIFIED: facing south, toward the player's start.
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 0, combat: COMBAT, boss: true,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 3147 CHAOSELEMENTAL_DEATH). */
export const STAGE_SEQ = { despawn: 3147 } as const;
