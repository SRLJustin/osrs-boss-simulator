// Hespori numbers (docs/bosses/hespori.md). Sources: [OFF] = replays/bosses/OSRS-Hespori.bin (1 kill, wake t20),
// [GM] = replays/community/bosses/OSRS-Hespori-3282-rev234-GridMaster.bin (14 kills), [TP] =
// replays/community/quests/OSRS-TwilightsPromise-1695-rev226.bin (1 kill, 26 attacks), [CT] =
// replays/community/quests/OSRS-Contact-101-rev227-LeaguesV.bin (1 kill, 11 attacks), [CACHE] = cache dumps of the
// npc, seq and spotanim defs and region 5021, [W] = the wiki as fetched 2026-12-10 (Hespori oldid 15403580,
// Hespori/Strategies 15359177). Ticks are counted from the wake (the tick Hespori spawns). UNVERIFIED = neither
// recording nor wiki gives the number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The Hespori patch cave under the Farming Guild, map square (19 << 8 | 157) [CACHE]; plane 0. */
export const REGION = 5021;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Walkable floor round the patch [CACHE buildCollision]: about x 1241..1253, y 10081..10093; the patch is 3x3 at (1246, 10086). */
export const ROOM = { x0: 1240, x1: 1254, y0: 10080, y1: 10094 } as const;

export const NPC = { hespori: 8583, flower: 8584, flowerClosed: 8585 } as const;

/** Hespori seqs [CACHE names, OFF, GM]: stand (= walk), wake, magic and entangle cast, ranged, death. */
export const SEQ = { stand: 8222, spawn: 8221, magic: 8223, ranged: 8224, death: 8225 } as const;
/** Flower seqs [CACHE, OFF, GM]: open stand, closed stand, opening (wake and each reopen), closing (after the kill). */
export const FLOWER_SEQ = { stand: 8227, closedStand: 8230, open: 8229, close: 8228 } as const;

/**
 * Spotanims [OFF, GM]: 1639 the ranged spores (two per attack), 1640 the magic wave, 1641 its impact on the player
 * (sent at the cast with delay 120, on every magic attack: 67 of 67), 1642 the vine projectile, 1643 the vines on the
 * player when it lands.
 */
export const SPOT = { ranged: 1639, magic: 1640, magicImpact: 1641, vine: 1642, vineImpact: 1643 } as const;

/**
 * Synth sounds [OFF, GM]: 4059 the wake, 4060 on every hit Hespori takes (blocks too: 476 [GM]), 4063 the magic
 * landing (delay 120, 59 of 59 [GM]), 4062 the vine cast, 4065 the vine landing, 4064 the death. The ranged attack
 * plays no server sound.
 */
export const SOUND = { wake: 4059, hurt: 4060, vineCast: 4062, magicLand: 4063, death: 4064, vineLand: 4065 } as const;
export const MAGIC_SOUND_DELAY = 120;

/**
 * Locs [OFF t20, t115; GM]: on the wake the patch (map loc 34630, shape 10) becomes 26209, an invisible blocker under
 * the npc, and the cave exit 34436 is added at (1242, 10081) shape 9 rotation 1; when the npc is gone 34437 (the
 * dead plant) takes the patch tile.
 */
export const LOC = { blocker: 26209, exit: 34436, dead: 34437 } as const;
export const PATCH_TILE = t(1246, 10086);
export const EXIT_TILE = t(1242, 10081);

export const SIZE = { hespori: 3, flower: 1 } as const;

/** Levels [CACHE: att 1, def 120, str 1, hp 300, ranged 150, magic 126] = [W]; bonuses [W infobox]. */
export const HESPORI_COMBAT: NpcCombat = {
  hitpoints: 300, attack: 1, strength: 1, defence: 120, ranged: 150, magic: 126,
  // Wiki "Aggressive stats": +150 magic attack, +150 ranged attack.
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 150, magic: 150 },
  // Melee stab +60 slash +20 crush +60, magic +80, ranged +80 against light, standard and heavy.
  defenceBonus: { stab: 60, slash: 20, crush: 60, magic: 80, ranged: 80 },
  rangedDefence: { light: 80, standard: 80, heavy: 80 },
  attackSpeed: 6,
};

/** Flower [CACHE: hp 10, every other level 1, defence 0]; one hit of anything kills it [W, OFF 12 of 12 and GM 168 of 168 hits are 10]. */
export const FLOWER_COMBAT: NpcCombat = {
  hitpoints: 10, attack: 1, strength: 1, defence: 0, ranged: 1, magic: 1,
  attackBonus: 0, defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackSpeed: 6,
};

/** Flower tiles (one each round the patch) [OFF, GM, every kill]. */
export const FLOWER_TILES: readonly Tile[] = [t(1243, 10083), t(1251, 10083), t(1243, 10091), t(1251, 10091)];

/** Where the player wakes it from [OFF t20: (1247, 10085), the tile south of the patch's middle]. */
export const PLAYER_START = t(1247, 10085);

/** Attack speed 6 [W; OFF 14 of 14 gaps, GM 108 of 108]; first attack 3 ticks after the wake [OFF, GM 15 of 15]. */
export const ATTACK_SPEED = 6;
export const FIRST_ATTACK = 3;

/** Sent on the wake [OFF t20, GM 14 of 14]. */
export const WAKE_MESSAGE = "The Hespori doesn't take kindly to your attempt to harvest it.";

/**
 * Poison [W infobox "Poisonous (4)"; OFF, GM]: every damaging ranged or magic attack sets severity 16 when the running
 * one is weaker - 5 of 5 such attacks did (OFF t25, t63, t105; GM t234, t1045); "You have been poisoned!" only when
 * none was running (OFF t25). A re-poison keeps the timer: severity 16 drops by one every 30 ticks from the first
 * poisoning, the splat of floor((severity + 4) / 5) = 4 shown a tick later (OFF set t25, splats t56 and t86, re-set
 * t63). UNVERIFIED: whether a hit cut by a protection prayer poisons (every recorded one was unprayed).
 */
export const POISON = { severity: 16, interval: 30, message: 'You have been poisoned!' } as const;
export const poisonDamage = (severity: number): number => Math.floor((severity + 4) / 5);

/** Ranged or magic is a coin flip: 67 / 67 over 15 kills, a repeat 62 of 119 times [OFF, GM]. */
export const MAGIC_CHANCE = 0.5;

/**
 * Max hits [W]: ranged 8 + 8 (2 + 2 through Protect from Missiles), magic 14 (3 through Protect from Magic).
 * Recorded: ranged hits up to 7, magic up to 14 [OFF, GM].
 */
export const MAX_HIT = { ranged: 8, rangedPrayed: 2, magic: 14, magicPrayed: 3 } as const;

/**
 * Flights [OFF 15, GM 134 spores / 67 waves], all from the patch to a player beside it (distance 1): spores launch
 * 30 and 55, land 60 and 85, heights 98 -> 58; wave and vines launch 90, land 120, heights 340 -> 158; slope 8,
 * progress 64. Both spore hits land 2 ticks after the attack, the wave and the vines 4 [OFF, GM every attack].
 * UNVERIFIED: the timings at other distances (no recording stands further off).
 */
export const RANGED_FLIGHTS = [{ start: 30, end: 60 }, { start: 55, end: 85 }] as const;
export const RANGED_HEIGHTS = { start: 98, end: 58 } as const;
export const MAGIC_FLIGHT = { start: 90, end: 120, startHeight: 340, endHeight: 158 } as const;
export const SLOPE = 8;
export const PROGRESS = 64;
export const RANGED_LAND = 2;
export const MAGIC_LAND = 4;

/**
 * Flowers: all four open on the wake, again when a hit takes Hespori to 200 hp or less, and again at 100 or less
 * [W "66% and 33%"; OFF, GM 30 reopens, each on the hit that crossed]. A flower plays its closing seq 1 tick after the
 * killing hit and turns into the closed flower 3 ticks after it [OFF 10 of 12, GM 146 of 168]. Hespori is immune while
 * any is open; the immunity ends with the last kill [W Changes, 7 July 2021].
 */
export const THRESHOLDS = [200, 100] as const;
export const FLOWER_CLOSE_SEQ_AFTER = 1;
export const FLOWER_CLOSED_AFTER = 3;

/**
 * Immunity is decided when the player attacks, not when the hit lands: hits fired before a reopen still land in full
 * (GM 14 of 15 reopens show a damaging hit the tick after), an attack fired while a flower is open is blocked, with
 * "The Hespori is currently immune to your attacks." [OFF t22, t57; GM].
 */
export const IMMUNE_MESSAGE = 'The Hespori is currently immune to your attacks.';

/**
 * Entangle [W Mechanics]: a vine cast (seq 8223, projectile 1642) that lands 4 ticks later [OFF t107 -> t111, GM
 * t553 -> t557] with "The Hespori entangles you in some vines!". The player is rooted (no moves, no attacks) for 10
 * ticks, then takes 40+ damage, unless they click a tile or Hespori: each of the first 5 clicks says "You feel the
 * vines loosen slightly as you try to move.", the 6th frees them [W]. Neither recording shows the end of one (both
 * kills ended first).
 * When: recorded at +57 [GM], +87 [OFF] and +87 [TP]; none in the 144 attacks before +57 over 17 kills, 3 in the 29
 * attacks at +57 or later [OFF, GM, TP, CT] (the wiki: after 30-40 s). UNVERIFIED: modelled as a 1 in 10 chance per
 * attack from +54 on.
 * UNVERIFIED: the damage range (40..50, uncapped, ignores prayer), one counted click per tick.
 */
export const ENTANGLE = {
  from: 54, chance: 0.1, land: 4, rootTicks: 10, clicksToFree: 6, minHit: 40, maxHit: 50,
  message: '<col=ef1020>The Hespori entangles you in some vines!</col>',
  loosen: 'You feel the vines loosen slightly as you try to move.',
} as const;

/** Death seq 8225 on the killing hit; the npc is removed 4 ticks later [OFF 1 of 1, GM 14 of 14]. */
export const DESPAWN_AFTER_DEATH = 4;

export function hesporiSpawn(): NpcSpawn {
  return {
    npcId: NPC.hespori, name: 'Hespori', combatLevel: 284, tile: PATCH_TILE, size: SIZE.hespori,
    standSeq: SEQ.stand, walkSeq: SEQ.stand, orientation: 0, combat: HESPORI_COMBAT, boss: true, freezable: false,
  };
}

export function flowerSpawn(tile: Tile, open: boolean): NpcSpawn {
  return {
    npcId: open ? NPC.flower : NPC.flowerClosed, name: 'Flower', combatLevel: 0, tile, size: SIZE.flower,
    standSeq: open ? FLOWER_SEQ.stand : FLOWER_SEQ.closedStand, walkSeq: -1, orientation: 0, combat: FLOWER_COMBAT,
    ...(open ? {} : { attackable: false }),
    freezable: false,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 8221 HESPORI_SPAWN, 8225 HESPORI_DEATH). */
export const STAGE_SEQ = { spawn: 8221, despawn: 8225 } as const;
