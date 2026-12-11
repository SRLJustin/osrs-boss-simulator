// Demonic gorilla numbers (docs/bosses/demonic-gorillas.md). Sources: [CACHE] = cache 2746 dumps; [W] = the wiki as
// fetched 2026-12-10 (Demonic_gorilla oldid 15373646, Demonic_gorilla/Strategies oldid 15404591); [R t] = the recording
// replays/bosses/OSRS-DemonicGorillas (rev 239, 800 ticks; four gorillas fought one at a time, 32 prayer switches from
// the player's hits, 85 attack turns at the recording player). Its -2..-5 parts (rev 242) decode no npc seqs or
// projectiles and are not used for timings.; [MAP] = collision built from region 8536. UNVERIFIED = no recording or wiki number.

import type { CombatStyle, NpcCombat, NpcSpawn, OverheadIcon, Tile } from '../../shared';

/** Crash Site Cavern, map square (33 << 8 | 88) [CACHE]. */
export const REGION = 8536;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** The styles it attacks with and prays against. */
export type GorillaStyle = 'melee' | 'ranged' | 'magic';
export const STYLES: readonly GorillaStyle[] = ['melee', 'ranged', 'magic'];

/**
 * One npc id per protection prayer [CACHE names mm2_demon_gorilla_1_melee / _ranged / _magic]. Every form has the same
 * model 31241, size 2, stats and seqs; the id is the prayer (R: the id changes on every prayer switch, 37 of 37).
 */
export const FORM: { readonly [S in GorillaStyle]: number } = { melee: 7144, ranged: 7145, magic: 7146 };
export const LOBBY_NPC = FORM.melee;
export const OVERHEAD: { readonly [S in GorillaStyle]: OverheadIcon } = { melee: 'melee', ranged: 'ranged', magic: 'magic' };

/**
 * Seqs [CACHE, framemap 1644 for all; R]: stand 7230 and walk 7233 from the npc def; defend 7224, magic 7225, punch
 * 7226 (melee), throw 7227 (ranged), chest beat 7228 (boulder toss and every prayer switch), death 7229.
 */
export const SEQ = { stand: 7230, walk: 7233, defend: 7224, magic: 7225, melee: 7226, ranged: 7227, chest: 7228, death: 7229 } as const;

/** Projectiles and impacts [R]: 1302 the thrown stone and 1303 its splat, 1304 the spell and 1305 its splat, 856 the boulder, 305 its landing. */
export const SPOT = { stone: 1302, stoneSplat: 1303, spell: 1304, spellSplat: 1305, boulder: 856, boulderLand: 305 } as const;

/**
 * Sounds [R synth_sound on the attack tick]: punch 3350 (35 of 35), stone 3191 at the flight end (29 of 30), spell 3529
 * on the cast (31 of 31) and 3528 at the flight end (27 of 31), death 3351 (7 of 7), hurt 3352 on the player's hits;
 * the boulder's landing is the area sound 1444, range 10 (30 of 30); the style-switch scream 6993 on the third miss's
 * attack tick with delay 30 (R 31 of 31; the rev 242 -2..-5 parts 33 of 33; W "bone-chilling scream").
 */
export const SOUND = { melee: 3350, stone: 3191, spellCast: 3529, spellLand: 3528, death: 3351, hurt: 3352, boulderLand: 1444, scream: 6993 } as const;
export const SCREAM_SOUND_DELAY = 30;
export const BOULDER_SOUND_RANGE = 10;

export const SIZE = 2;
export const COMBAT_LEVEL = 275;

/** Levels [CACHE stats 205 att, 200 def, 195 str, 380 hp, 195 rng, 195 mag = W]; bonuses [W infobox]. */
export const COMBAT: NpcCombat = {
  hitpoints: 380, attack: 205, strength: 195, defence: 200, ranged: 195, magic: 195,
  // W "Aggressive stats": +43 melee attack, +40 magic attack, +43 ranged attack.
  attackBonus: 43, attackBonuses: { melee: 43, ranged: 43, magic: 40 },
  // W: melee +0 each, magic +20, ranged +0 against light, standard and heavy.
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 20, ranged: 0 },
  rangedDefence: { light: 0, standard: 0, heavy: 0 },
  attackSpeed: 5,
};

/** Ticks between attacks [W 5; R 83 of 84 gaps with no prayer switch between]. A boulder toss takes an attack's turn [R]. */
export const ATTACK_SPEED = 5;
/** Max hit of each normal attack [W infobox "31 (normal)"]. UNVERIFIED: the recorded hits reach 25. */
export const MAX_HIT = 31;
/** Punch: crush [W "Attack style: Crush, Ranged, Magic"]. */
export const MELEE_TYPE = 'crush' as const;
/** Ranged / magic reach in tiles, edge to edge. UNVERIFIED (recorded attacks are 1..5 tiles out). */
export const ATTACK_RANGE = 10;

/**
 * Projectiles [R, 65 at the recording player]: both leave at cycle 46 with slope 5, progress 64, from height 80;
 * the stone ends at height 0 and cycle 46 + 5 per tile (51 at 1 tile 31 of 31, 56 at 2), the spell at height 70 and
 * cycle 46 + 4 per tile (50, 54, 66 at 5). Tiles = edge distance from the gorilla's 2x2 to the player.
 */
export const FLIGHT = { start: 46, slope: 5, progress: 64, startHeight: 80 } as const;
export const STONE = { perTile: 5, endHeight: 0 } as const;
export const SPELL = { perTile: 4, endHeight: 70, splatHeight: 70 } as const;
export const flightEnd = (style: 'ranged' | 'magic', tiles: number): number =>
  FLIGHT.start + (style === 'ranged' ? STONE.perTile : SPELL.perTile) * Math.max(1, tiles);
/** Ticks from the attack to the player's hitsplat: 1 for ends 50..56 (62 of 62), 2 for 66 (2 of 2) [R]. */
/**
 * The protection prayer that counts is the one on at the attack tick [R: 11 ranged / magic attacks with the right
 * prayer turned on only on the hitsplat tick dealt 18, 5, 23, 25, 5 and six 0s; 0 damage every time it was on at
 * the attack tick]. So prayerTick = the attack tick.
 */
export const hitDelay = (end: number): number => Math.max(1, Math.floor(end / 30));

/**
 * Style switch [W Strategies "Attack style switching"; R 27 switches, 26 read so and the 27th had its
 * third melee under a prayer switch's chest beat]: after the third attack of the current
 * style that dealt 0 (prayed or missed) it picks one of the other two styles; a hit that damages does not count and
 * does not reset the count, and the boulder is not counted. It says SCREAM on the third miss's attack tick + 2 [R 31 of 31].
 */
export const MISSES_TO_SWITCH = 3;
export const SCREAM = 'Rhaaaaaaa!';
export const SCREAM_DELAY = 2;

/**
 * Prayer switch [R 29 of 32 switches; W]: damage from hits its prayer did not block adds up from the last switch; the
 * player's attack that brings it to 70 or more, on the fourth or later damaging hit, switches it to that attack's
 * style, and that hit still lands. The hit count is the game update of 22 July 2026 [W "Changes": "four separate
 * instances of damage ... in addition to the existing 70"]; R (file dated 21 July 2026) predates it and still switches
 * after 2 and 3 hits. The 3 other R switches came on the killing blow.
 */
export const PRAYER_SWITCH_DAMAGE = 70;
export const PRAYER_SWITCH_HITS = 4;
/** A prayer switch beats its chest and its next attack comes 5 ticks later, whenever the last one was [R 29 of 30]. */
export const SWITCH_ATTACK_DELAY = 5;

/**
 * Boulder toss [W Strategies "Boulder attack"; R 20 at the recording player]: only in the ranged and magic styles, chest
 * beat 7228 and boulder 856 dropped from a tile next to the player's tile (start 15, end 150, height 600 -> 10, slope 10,
 * progress 64); it lands 5 ticks later with map anim 305 (height 10) on the tile; a player on that tile before
 * moving that tick takes floor(hitpoints / 3) [W "33% of their current health"; R t351: 40 at 121 hitpoints].
 * Chance per attack in the ranged and magic styles: 20 of 81 recorded attack turns (0 of 35 in melee); 1 in 4 is UNVERIFIED as the rule.
 */
export const BOULDER = { start: 15, end: 150, startHeight: 600, endHeight: 10, slope: 10, progress: 64, landHeight: 10, ticks: 5 } as const;
export const BOULDER_ONE_IN = 4;
export const boulderDamage = (hp: number): number => Math.floor(hp / 3);

/** Death: seq 7229 [R t118], removed 2 ticks later [R t120, 7 of 7]. */
export const DESPAWN_AFTER_DEATH = 2;

/**
 * A respawned gorilla stands in its melee form and beats its chest into its first prayer 1 tick later [R 6 of 6 respawns:
 * t219 -> t220, t323 -> t324 ...]. First attack: 5 ticks after that switch, as after any switch. UNVERIFIED for a fresh spawn.
 */
export const FIRST_SWITCH = 1;

/**
 * Arena: the west chamber of region 8536 [MAP: open floor x 2140..2158, y 5675..5681], where the -2 recording's
 * boulders land (2149..2154, 5674..5680). Start tiles UNVERIFIED: the player south-west of the gorilla, 2 tiles out.
 */
export const PLAYER_START = t(2150, 5677);
export const GORILLA_START = t(2152, 5679);
export const ROOM = { x0: 2140, x1: 2158, y0: 5675, y1: 5681 } as const;

export const protectionFor = (style: GorillaStyle) =>
  style === 'melee' ? 'protect_from_melee' : style === 'ranged' ? 'protect_from_missiles' : 'protect_from_magic';

/** The gorilla style a player hit of `style` is, null for typeless (never prayed against). */
export const styleOf = (style: CombatStyle): GorillaStyle | null => (style === 'typeless' ? null : style);

export function gorillaSpawn(tile: Tile, prayer: GorillaStyle): NpcSpawn {
  return {
    npcId: FORM[prayer], name: 'Demonic gorilla', combatLevel: COMBAT_LEVEL, tile, size: SIZE,
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 0, combat: COMBAT, boss: true,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 7229 DEMONIC_GORILLA_DEATH). */
export const STAGE_SEQ = { despawn: 7229 } as const;
