// Tormented Demon numbers (docs/bosses/tormented-demons.md). Sources: [CACHE] = cache dumps (npc defs 13599..13604,
// seqs, spotanims); [W] = the wiki as fetched 2026-12-11 (Tormented_Demon oldid 15387439, Tormented_Demon/Strategies
// oldid 15403663); [R] = replays/community/slayer/OSRS-TormentedDemon2-3312-rev234-GridMaster (rev 234, 6161 ticks,
// two temple demons 13600 farmed ~236 kills; an event world with event damage, so its splat sizes are not used) and
// its -3308 part (14 kills); [Q] = replays/community/quests/OSRS-WhileGuthixSleeps-1696-rev226 (the quest's own pair
// 13601 / 13602, the only recording with the bind and fire bombs: t1913, 1974, 2034, 2092; rev 226 writes projectile
// heights in quarter units, multiplied by 4 here). UNVERIFIED = no recording or wiki number.

import type { NpcCombat, NpcSpawn, OverheadIcon, Prayer, Tile } from '../../shared';

/** Ancient Guthixian Temple, map square (63 << 8 | 69) [R: the farmed room's tiles 4070..4081, 4423..4434]. */
export const REGION = 16197;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

export type DemonStyle = 'melee' | 'ranged' | 'magic';
export const STYLES: readonly DemonStyle[] = ['melee', 'ranged', 'magic'];

/** The temple pair [CACHE: same size, stats and seqs; body model 53287 for 13599, 53285 for 13600]. */
export const NPC = { demon1: 13599, demon2: 13600 } as const;
export const LOBBY_NPC = NPC.demon1;

/** Head icons [R: npc headicon group 440, sprite index 0 melee / 1 ranged / 2 magic, the style its swaps follow]. */
export const OVERHEAD: { readonly [S in DemonStyle]: OverheadIcon } = { melee: 'melee', ranged: 'ranged', magic: 'magic' };

/**
 * Seqs [CACHE framemap 2278 for all; R]: ready 11391 and walk 11390 from the npc def; explosion 11387 (shield drop
 * and the bind), fire balls 11388 (magic), spare ribs 11389 (ranged), melee 11392, death 11394. The def's defend
 * seq 11393 is never played in R (0 of ~3000 player hits).
 */
export const SEQ = { stand: 11391, walk: 11390, explosion: 11387, magic: 11388, ranged: 11389, melee: 11392, death: 11394 } as const;

/**
 * Spotanims [R / Q, ids as recorded]: on the demon shield 2849 (every player attack while shielded, 2002 in R),
 * shield restore 2850, shield drop 2852, melee swipe 2851, rib shard cast 2858, death 2848, defenceless 3013, bind
 * cast 177 (height 240); projectiles magic 2853, ranged 2857, bind 178, fire bomb 2855; on the player magic impact
 * 2854 and bind 179 (height 124); on the bomb tiles the shadow 1446 and the explosion 2856.
 */
export const SPOT = {
  shield: 2849, restore: 2850, drop: 2852, melee: 2851, rangedCast: 2858, death: 2848, defenceless: 3013, bindCast: 177,
  magic: 2853, ranged: 2857, bind: 178, bomb: 2855, magicImpact: 2854, bindImpact: 179, bombShadow: 1446, bombBlast: 2856,
} as const;
export const BIND_CAST_HEIGHT = 240;
export const IMPACT_HEIGHT = 124;

/**
 * Sounds [R synth / area sounds, counts of 236 shield drops and ~480 attacks]: melee 9219 on the attack tick (232 of
 * 232), ranged 9253 and magic 9229 at cycle 118 (112 / 135 of all), shield drop 9224 +0, 9210 +3, 9215 +36, 9259 +39
 * (236 of 236); bind [Q 4 of 4] as the drop with 9224 at +30, plus 7099; the bombs' explosion 9240 four ticks
 * after the bind [Q 4 of 4].
 */
export const SOUND = { melee: 9219, ranged: 9253, magic: 9229, drop1: 9224, drop2: 9210, drop3: 9215, drop4: 9259, bind: 7099, bombs: 9240 } as const;
export const DROP_SOUNDS: readonly (readonly [number, number])[] = [[SOUND.drop1, 0], [SOUND.drop2, 3], [SOUND.drop3, 36], [SOUND.drop4, 39]];
export const BIND_SOUNDS: readonly (readonly [number, number])[] = [[SOUND.drop1, 30], [SOUND.drop2, 3], [SOUND.drop3, 36], [SOUND.drop4, 39], [SOUND.bind, 0]];

export const SIZE = 3;
export const COMBAT_LEVEL = 450;

/** Levels [CACHE att 255, def 150, str 255, hp 600, rng 255, mag 255 = W]; bonuses [W infobox]. */
export const COMBAT: NpcCombat = {
  hitpoints: 600, attack: 255, strength: 255, defence: 150, ranged: 255, magic: 255,
  // W "Aggressive stats": +400 melee attack, +300 magic attack, +300 ranged attack.
  attackBonus: 400, attackBonuses: { melee: 400, ranged: 300, magic: 300 },
  // W: stab +75, slash +175, crush +68, magic +5; ranged light +140, standard +150, heavy +90.
  defenceBonus: { stab: 75, slash: 175, crush: 68, magic: 5, ranged: 150 },
  rangedDefence: { light: 140, standard: 150, heavy: 90 },
  attackSpeed: 6,
};

/** Ticks between attacks [W 6; R 13 of 15 gaps with no prayer swap inside are 6; a gap holding a swap ends 5 after it]. */
export const ATTACK_SPEED = 6;
/** Max hit of each normal attack [W "31 (auto)"]. UNVERIFIED in R (event world). */
export const MAX_HIT = 31;
/** Melee type. UNVERIFIED: W says only "All"; slash is a guess. */
export const MELEE_TYPE = 'slash' as const;
/** Ranged / magic reach in tiles, edge to edge. UNVERIFIED (W: it holds back; R attacks came from 1..5 tiles). */
export const ATTACK_RANGE = 8;

/**
 * Projectiles [R 112 of 112 ranged, 135 of 135 magic]: fixed cycles at any distance. Ranged 2857 start 60 end 118
 * slope 10 progress 200 height 400 -> 120; magic 2853 start 30 end 118 slope 0 progress 160 height 345 -> 120.
 */
export const RANGED_FLIGHT = { start: 60, end: 118, slope: 10, progress: 200, startHeight: 400, endHeight: 120 } as const;
export const MAGIC_FLIGHT = { start: 30, end: 118, slope: 0, progress: 160, startHeight: 345, endHeight: 120 } as const;
/** Ticks from a ranged / magic attack to the player's hitsplat [R 112 of 112 ranged, 133 of 133 magic]; melee lands on the attack tick [R 225 of 229]. */
export const PROJECTILE_HIT_DELAY = 4;

/**
 * Opening style [R first attack of 227 kills: melee 107, magic 65, ranged 55; W does not say]: melee half the time,
 * ranged or magic a quarter each. It keeps that style until a bind [R: no style change between two attacks in 232
 * kills with no bind].
 */
export const OPENING_MELEE_ONE_IN = 2;

/**
 * Its first protection prayer [R the head icon at the summon: melee 88, ranged 83, magic 79 of 250]: uniform random.
 */
export const FIRST_PRAYER_RANDOM = true;

/**
 * Prayer swap [W "Every 150 health lost since their last prayer swap ... the last combat style they were damaged
 * with"]. R resends the head icon on every swap, also to the style it already prays: the damage landing from 3 ticks
 * after one swap to 3 ticks after the next reaches 150 with its last hit in 656 of 723 swaps (3 = the recording
 * bow's hit delay, so the swap comes on the tick the deciding attack fired; the counter starts again at 0). Its next
 * attack comes exactly 5 ticks after the swap [R 237 of 244 swaps between two attacks, whatever the gap: 5..12],
 * sooner than its 6-tick clock when it swaps on an attack tick.
 */
export const PRAYER_SWAP_DAMAGE = 150;
export const SWAP_ATTACK_DELAY = 5;

/**
 * Shield [W]: drops the tick after the player's first attack [R 211 of 235: first player projectile -> drop + 1] with
 * seq 11387 and spot 2852, and after every bind. The next player attack is the unshielded one (spot 2849 on it, 227
 * of 232); the first attack after that one's hit has landed restores it (spot 2850; R 219 of 232 on the third
 * 2-tick shot after the drop). While shielded, weapons that are neither demonbane nor abyssal deal 80% [W].
 */
export const SHIELD_PERCENT = 80;
/** Its first attack after the drop [R 91 of 91 kills with no swap or second demon in between: drop + 6]. */
export const FIRST_ATTACK_AFTER_DROP = 6;

/**
 * Unshielded attack [W Strategies "Shield"]: crush melee, crossbows and ballistae, and spells (not a powered staff)
 * add X^2 - 16 for a weapon of speed X > 4, and that attack's speed becomes 4. A prayed style deals only the bonus
 * divided by 3, rounded down ("a 7 tick weapon (+33) will always hit 11 on prayer").
 */
export const UNSHIELDED_SPEED = 4;
export const unshieldedBonus = (speed: number): number => (speed > UNSHIELDED_SPEED ? speed * speed - 16 : 0);

/** Crossbow and ballista ids for the unshielded bonus [W "Heavy ranged weapons"; cache names]. */
export const HEAVY_RANGED = [
  767, 837, 4734, 4934, 4935, 4936, 4937, 8880, 9174, 9176, 9177, 9179, 9181, 9183, 9185, 10156, 11785, 21012, 21902,
  25916, 25918, 26374, 26486, 28053, 28869, 34681, 19478, 19481, 26712, 33800,
] as const;
/**
 * Weapons that pierce the shield [W "demonbane weapons/spells and ... abyssal weapons"; cache names]: Silverlight,
 * Darklight, Arclight, Emberlight, Scorching bow, Purging staff, Burning claws; abyssal whip (and its colours),
 * tentacle, bludgeon, dagger.
 */
export const SHIELD_PIERCING = [
  2402, 6746, 19675, 29589, 29591, 33184, 29577,
  4151, 12773, 12774, 26482, 34619, 26484, 13263, 13265, 13267, 13269, 13271, 27861, 27863, 27865, 27867,
] as const;
/** Demonbane spells [cache spell objs]: Inferior, Superior, Dark Demonbane. */
export const DEMONBANE_SPELLS = [20398, 20399, 20400] as const;

/**
 * Its first ranged or magic attack deals a quarter unless a slow (5+ tick) unshielded hit has landed [W Strategies
 * "~75% less"]. UNVERIFIED: modelled as a max hit of a quarter.
 */
export const FIRST_ATTACK_MAX = Math.floor(MAX_HIT / 4);
export const SLOW_WEAPON_TICKS = 5;

/**
 * Defenceless [W "approximately 30 ticks"; R 8 of 8: spot 3013 thirty ticks after the drop; Q 4 of 4: 30 ticks after
 * the fight's drop and after each bind]: 100% player accuracy [W] until the player's first hit after the next bind.
 * The body loses its flames (model 53287 -> 55475, 53285 -> 55474 [R body_customisation]; not drawn here).
 */
export const DEFENCELESS_TICKS = 30;

/**
 * Bind [W "roughly every 60 ticks (36s; 10 attacks)"; Q binds 61, 60 and 58 ticks apart with 5, 8 and 8 attacks between,
 * so a clock rather than an attack count]: it takes the first attack turn 60 ticks after the fight's drop or the last
 * bind. UNVERIFIED for the temple pair (R has no bind: every kill ended sooner).
 */
export const BIND_EVERY = 60;
/**
 * The bind [Q t1913]: seq 11387, spots 177 (height 240) and 2852 on the demon, projectile 178 to the player (start 46
 * end 76 slope 16 progress 64 height 180 -> 0), spot 179 on the player, run turned off (varp 173 -> 0, back at +5) and
 * "The demon's spell binds you!". The player steps again 2 ticks later [Q t2092: a step on bind + 2; the other three
 * stepped on + 3]; W: "players have 2 ticks to move".
 */
export const BIND = { start: 46, end: 76, slope: 16, progress: 64, startHeight: 180, endHeight: 0, holdTicks: 1 } as const;
export const BIND_MESSAGE = "The demon's spell binds you!";
/** Next attack after a bind [Q 2 of 4 at + 6, the others later]. */
export const AFTER_BIND_DELAY = 6;

/**
 * Fire bombs [Q t1913: two per demon, on the player's tile or its neighbours; W "one on the player's position as of
 * the start of the attack, and a second on a random one of the 8 adjacent squares, assuming that it is a walkable
 * tile"]: projectile 2855 start 45 end 115 slope 30 progress 128 height 344 -> 0, shadow 1446 at cycle 30, explosion
 * 2856 at 115 on each tile; they land 4 ticks after the bind (sound 9240 on + 4, Q 4 of 4), read the tile the player
 * stood on after the tick before. Damage [W "40+", infobox max 45].
 */
export const BOMB = { start: 45, end: 115, slope: 30, progress: 128, startHeight: 344, endHeight: 0, shadowDelay: 30, blastDelay: 115, ticks: 4 } as const;
export const BOMB_MIN = 40;
export const BOMB_MAX = 45;

/** Death: seq 11394 and spot 2848 [R 236 of 236], removed 6 ticks later [R 236 of 236, -3308 14 of 14]. */
export const DESPAWN_AFTER_DEATH = 6;

/**
 * Start tiles [R: the demon's most used spawn 4071,4426 (101 of 236 respawns) and a tile the recording player stood on
 * most (4076,4428 .. 4429)]. UNVERIFIED as a start: the player walks in from the temple in game.
 */
export const DEMON_START = t(4071, 4426);
export const PLAYER_START = t(4076, 4430);

export const protectionFor = (style: DemonStyle): Prayer =>
  style === 'melee' ? 'protect_from_melee' : style === 'ranged' ? 'protect_from_missiles' : 'protect_from_magic';

export function demonSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.demon1, name: 'Tormented Demon', combatLevel: COMBAT_LEVEL, tile, size: SIZE,
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 0, combat: COMBAT, boss: true,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 11394 LUC2_UNDEAD_DEMON_DEATH). */
export const STAGE_SEQ = { despawn: 11394 } as const;
