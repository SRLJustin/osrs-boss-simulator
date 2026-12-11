// King Black Dragon in his lair (docs/bosses/kbd.md). Every id, tile, stat and timing with its source:
// R = the recording replays/bosses/OSRS-KBD.bin (12 kills, transcript replays/_transcripts/poh/bosses_OSRS-KBD.txt,
// ticks tN), C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim defs, map square 35,73),
// W = the OSRS wiki ("King Black Dragon" oldid 15385987, "King Black Dragon/Strategies" oldid 15430501,
// "Poison" oldid 15421204). UNVERIFIED = no recording or wiki number.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The lair, map square 35,73 (C): floor x 2256-2288, y 4680-4711. */
export const REGION = 9033;
const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Where the lever sets the player down (R t125 teleport) and his south-west tile on every respawn (R 12 of 12 adds, t223..t1013). */
export const PLAYER_START = t(2271, 4680);
export const BOSS_TILE = t(2269, 4697);
/** C npc 239 size, W infobox "5x5". */
export const BOSS_SIZE = 5;

export const NPC_ID = 239;

/** Npc seqs (C def 239: stand 90, walk 4635; R ids on each attack, all framemap 1080). */
export const SEQ = {
  stand: 90, walk: 4635, melee: 80, headbutt: 91, fire: 81, ice: 82, toxic: 83, shock: 84, block: 4638, death: 92,
} as const;

/** Breath projectiles (R map_projanim_v2 ids; C spotanims 393-396 share model 17550, recoloured). */
export const SPOT = { fire: 393, toxic: 394, ice: 395, shock: 396 } as const;

/** Synths on the attack tick (R: every one of 51 fire, 16 toxic, 14 shock, 17 ice, 51 melee, 12 deaths). */
export const SOUND = { fire: 585, toxic: 587, shock: 584, ice: 586, melee: 408, death: 409 } as const;

/** Effect lines on the landing tick (R t311 frozen, t142 shocked). */
export const MESSAGES = {
  frozen: "You've been frozen!",
  shock: "You're shocked and weakened!",
} as const;

/**
 * A breath that harms a player with no dragonfire protection at all (W Trivia). R t137: the toxic line with an
 * unprotected toxic breath (45 at t138), no poison after it (the player was venom-immune). UNVERIFIED: R sent it
 * on the breath tick, the sim on landing; the one unprotected shocking breath (t141, 27 at t142) sent none.
 */
export const UNPROTECTED = {
  fire: "You're horribly burnt by the dragon's fiery breath!",
  toxic: "You're badly scalded by the dragon's toxic breath!",
  shock: "You're zapped by the dragon's shocking breath!",
  ice: "You're chilled to the bone by the dragon's icy breath!",
} as const;

// ---- stats (W infobox; C def 239 levels att 240, def 240, str 240, hp 240, ranged 1, magic 240) ----

export const BOSS_HP = 240;
/** W "Attack speed 4 ticks"; R 136 of 137 gaps between attacks are 4 (the other 7). */
export const ATTACK_SPEED = 4;

/** W aggressive stats all +0; defence stab 40, slash 90, crush 90, magic 80, ranged light / standard / heavy 70 / 70 / 40. */
export const BOSS_COMBAT: NpcCombat = {
  hitpoints: BOSS_HP, attack: 240, strength: 240, defence: 240, ranged: 1, magic: 240,
  defenceBonus: { stab: 40, slash: 90, crush: 90, magic: 80, ranged: 70 },
  rangedDefence: { light: 70, standard: 70, heavy: 40 },
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 }, attackSpeed: ATTACK_SPEED,
};

/** W max hit 25 (Melee), attack style Stab. R: 51 melee swings, highest splat 19. */
export const MELEE_MAX = 25;

// ---- attack choice (W Strategies "Attack styles"; R counts are the 155 attacks made with the player in melee range) ----

/** Melee a third of the time when the player stands beside him (W 1/3; R 51 of 155). */
export const MELEE_CHANCE = [1, 3] as const;
/** Of the melee swings, the headbutt seq (R 11 of 51; the wiki gives one melee attack, so both hit the same). */
export const HEADBUTT_SHARE = [11, 51] as const;
/** Half the breaths are plain fire, the rest one of the three specials (W; R 50 fire of 94 breaths in melee range). */
export const FIRE_CHANCE = [1, 2] as const;
/** He breathes from up to 10 tiles away and walks in while farther (R t134-137: two steps, then a breath at 10). */
export const ATTACK_RANGE = 10;
/** First attack the tick after he is up with the player in range (R t223 -> t224, t309 -> t310). */
export const FIRST_ATTACK = 1;
/**
 * With the player under him he does not attack: he steps one tile a tick in a cardinal direction until the player
 * is out (R 13 steps: t390, t470, t620, t690, t750, t774-775, t817, t887, t953-954; west, east and south seen,
 * north never - the even odds are UNVERIFIED). His next attack comes no sooner than 4 ticks after the last step
 * (R 7 of 9: 390 -> 394, 470 -> 474, 620 -> 624, 750 -> 754, 817 -> 821, 887 -> 891, 954 -> 958; 690 -> 691 and
 * 775 -> 777 came sooner).
 */
export const STEP_OFF_DELAY = 4;

// ---- breaths ----

/**
 * Projectile: starts at cycle 51, ends 46 + 10 a tile (R 98 of 98 breaths, 1 to 10 tiles), 172 -> 124 high,
 * slope 15, progress 127.
 */
export const BREATH_FLIGHT = { start: 51, startHeight: 172, endHeight: 124, slope: 15, progress: 127 } as const;
export const breathEnd = (tiles: number): number => 46 + 10 * tiles;

/** The fire's splat shows on the breath tick, a special's on the next (R 51 of 51 fire, 47 of 47 specials). */
export const LAND = { fire: 0, special: 1 } as const;

export type ShieldKind = 'none' | 'shield' | 'wyvern';
export type Antifire = 'none' | 'antifire' | 'super';

/**
 * Highest breath roll by protection, all 18 rows of the W Strategies "Dragonfire" table: fire 65 and specials 50
 * unprotected. Antifire potions do not touch the specials; Protect from Magic adds nothing to a shield; the
 * ancient wyvern shield protects less than the others.
 */
export function breathMax(special: boolean, shield: ShieldKind, prayer: boolean, antifire: Antifire): number {
  if (special) return shield === 'shield' ? 10 : shield === 'wyvern' ? 12 : prayer ? 15 : 50;
  if (antifire === 'super') return 0;
  const potion = antifire === 'antifire';
  if (shield === 'shield') return potion ? 0 : 15;
  if (shield === 'wyvern') return potion ? 3 : 18;
  if (prayer) return potion ? 5 : 20;
  return potion ? 50 : 65;
}

/** Worn shields that hold off dragonfire (C names): anti-dragon shield 1540 / 8282, dragonfire shield 11283 / 11284, dragonfire ward 22002 / 22003. */
export const ANTI_DRAGON_SHIELDS: ReadonlySet<number> = new Set([1540, 8282, 11283, 11284, 22002, 22003]);
/** Ancient wyvern shield 21633 / 21634 (C names): its own, weaker row (W). */
export const WYVERN_SHIELDS: ReadonlySet<number> = new Set([21633, 21634]);

/** Antifire option: the potion running (the sim has no antifire potions to drink). */
export const ANTIFIRE_OPTION = 'antifire';
export const ANTIFIRE_CHOICES = ['Super antifire', 'Antifire', 'None'] as const;
/** Antipoison option: an antipoison running keeps the toxic breath's poison off (R: the player sipped extended antivenom+, no poison splat after any of the 16 toxic breaths). */
export const ANTIPOISON_OPTION = 'antipoison';

/**
 * A special breath's effect: half of its hits unprotected, 1 in 8 with a shield or Protect from Magic (W).
 * R: 2 of 46 prayed specials froze; the 1 unprayed icy breath froze (t310). "Hit" = damage above 0 (UNVERIFIED reading of W "upon a successful hit").
 */
export const EFFECT_CHANCE = { open: [1, 2], protected: [1, 8] } as const;
/** Icy breath: rooted 10 ticks, refused moves through the 10th tick after the landing (W; R t190-200, t311-321, t904-914). */
export const FREEZE_TICKS = 10;
/** Toxic breath: poison starting at 8 (W) = severity 40; a hit every 30 ticks, damage floor((severity + 4) / 5), severity down 1 a hit (W Poison). */
export const POISON_SEVERITY = 40;
export const POISON_INTERVAL = 30;
export const poisonDamage = (severity: number): number => Math.floor((severity + 4) / 5);
/** Shocking breath drains every stat by 2 (W); the encounter API cannot drain player stats (kbd.md "Needs from the engine"). */
export const SHOCK_DRAIN = 2;

/** Ticks from his death seq to removal (R t202 -> t208, t288 -> t294, t368 -> t374; C seq 92 is 349 cycles). */
export const DEATH_TICKS = 6;

export function bossSpawn(tile: Tile = BOSS_TILE): NpcSpawn {
  return {
    npcId: NPC_ID, name: 'King Black Dragon', combatLevel: 276, tile, size: BOSS_SIZE, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    orientation: 0, combat: BOSS_COMBAT, boss: true,
  };
}

// ---- geometry ----

/** Edge to edge Chebyshev distance of a tile from his footprint (0 = under him). */
export function edgeDistance(boss: Tile, tile: Tile): number {
  const dx = Math.max(boss.x - tile.x, 0, tile.x - (boss.x + BOSS_SIZE - 1));
  const dy = Math.max(boss.y - tile.y, 0, tile.y - (boss.y + BOSS_SIZE - 1));
  return Math.max(dx, dy);
}

/** Beside a side of his footprint, not a corner (R: all 51 melee swings from such a tile). */
export function besideSide(boss: Tile, tile: Tile): boolean {
  const dx = Math.max(boss.x - tile.x, 0, tile.x - (boss.x + BOSS_SIZE - 1));
  const dy = Math.max(boss.y - tile.y, 0, tile.y - (boss.y + BOSS_SIZE - 1));
  return dx + dy === 1;
}

/** The breath leaves from his middle tile plus 2 toward the target on each axis (R 98 of 98 projectile sources). */
export function headTile(boss: Tile, target: Tile): Tile {
  const cx = boss.x + (BOSS_SIZE >> 1);
  const cy = boss.y + (BOSS_SIZE >> 1);
  return t(cx + 2 * Math.sign(target.x - cx), cy + 2 * Math.sign(target.y - cy));
}

export const chebyshev = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 7872 DRAGON_FLIGHT_APPEAR, 92 DRAGON_DEATH). */
export const STAGE_SEQ = { spawn: 7872, despawn: 92 } as const;
