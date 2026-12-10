// Vespula (Chambers of Xeric): every id, tile and timing the fight uses, with its source (docs/bosses/vespula.md).
// Recordings (transcripts of): replays/bosses/cox/OSRS-COX-CM.bin, OSRS-COX-CM2.bin, OSRS-COX-CM3.bin (official,
// Challenge Mode trios), replays/bosses/cox/OSRS-COX-Solo.bin (official, normal solo) and
// replays/community/bosses/cox/OSRS-CoX-820-rev234-GridMaster.bin / -843- (normal, Grid Master world). Ticks are
// relative to the event named; "n/N" = held on n of N recorded cases. Wiki: Vespula oldid 15387648, Abyssal_portal
// oldid 15363203, Vespine_soldier oldid 15315334, Lux_grub oldid 15381302, Chambers_of_Xeric/Strategies.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/**
 * Template region of the room: CM, CM2 and CM3 build it from (3328..3359, 5280..5311, plane 2) at rotation 0, so
 * their coordinates are template coordinates as they stand ((3328 >> 6) << 8 | (5280 >> 6)).
 */
export const REGION = 13394;
export const PLANE = 2;

/** Corridor the players stand in (cache collision of region 13394 plane 2), and its north edge row in front of the portal. */
export const FLOOR = { minX: 3337, maxX: 3354, minY: 5288, maxY: 5292 } as const;
/** Player start: the entrance corridor (CM2: players walk in from 3343,5280). */
export const PLAYER_START = t(3342, 5284);

/** Npc ids (cache names / wiki). */
export const NPC = {
  flying: 7530, enraged: 7531, walking: 7532, portal: 7533,
  grubHealthy: 7534, grubSickly: 7535, grubInfected: 7536, grubDead: 7537,
  soldierFlying: 7538, soldierWalking: 7539,
} as const;

/** Seqs (cache gameval names). Enraged Vespula's stand seq is the sting itself (cache npc 7531). */
export const SEQ = {
  walk: 7448, idle: 7449, rangedWalking: 7450, defendWalking: 7451, takeoff: 7452, fly: 7453, sting: 7454, rangedFlying: 7455,
  defendFlying: 7456, landing: 7457, deathWalking: 7458, deathFlying: 7459,
  soldierHatch: 7460, soldierWalk: 7461, soldierExplode: 7462,
  grubHealthy: 7463, grubSickly: 7464, grubInfected: 7465, grubDeath: 7466, grubDead: 7468,
  portalClosing: 7500,
} as const;

/** Spotanims: 1364 her ranged projectile (cache name "raids_vespula_poison"; never recorded), 1365 hatch, 1366 portal drain, 1367 soldier heal, 1368 soldier explosion. */
export const SPOT = { poison: 1364, hatch: 1365, portalDrain: 1366, heal: 1367, explode: 1368, burst: 240 } as const;

/** Area sounds (recorded sound_area ids and ranges). */
export const SOUND = {
  /** Vespula stings a grub: at the grub, delay 15, range 8 (CM2 t2655, CM3 t1742, 820 t4526). */
  grubSting: 570,
  /** Enraged sting: at the target, range 5 (820: 40 sounds with the 40 sting seqs). */
  sting: 819,
  /** Portal drain lands: at the target, range 3 (820: 59 drains). */
  drain: 2885,
  /** Soldier heals the portal: at the soldier, range 6 (820: 9/9). */
  heal: 808,
  /** Portal closes: range 10 (CM t3000, CM2 t2740, Solo t1095). */
  closing: 2744,
  /** Boils and book burst (CM t3003, CM2 t2741). */
  burst: 1457,
} as const;

/** Locs (cache gameval names; tiles from CM / CM2 loc_add lines and the region's map locs). */
export const LOC = {
  tendrils: 30024, book: 30025, root: 30068, rootEmpty: 30069, boil: 30070, boilBurst: 30071,
  portal: 30072, portalClosed: 30073, invisible: 29733,
} as const;
/** Septic tendrils over the entrance (CM t2923, CM2 t2657). */
export const TENDRILS: readonly { tile: Tile; rotation: number }[] = [{ tile: t(3343, 5281), rotation: 0 }, { tile: t(3344, 5281), rotation: 1 }];
/** Boils over the exit passage (CM2 t2649): one wall-corner (shape 11) and one centrepiece. */
export const BOILS: readonly { tile: Tile; shape: number; rotation: number }[] = [
  { tile: t(3356, 5295), shape: 11, rotation: 1 }, { tile: t(3356, 5296), shape: 10, rotation: 0 },
];
/** Medivaemia roots: map locs 30069 (empty) the room fills with 30068 at the start (CM2 t2660-2663, 6/6 tiles). */
export const ROOTS: readonly { tile: Tile; rotation: number }[] = [
  { tile: t(3352, 5295), rotation: 3 }, { tile: t(3352, 5297), rotation: 2 }, { tile: t(3353, 5283), rotation: 0 },
  { tile: t(3353, 5299), rotation: 3 }, { tile: t(3355, 5289), rotation: 1 }, { tile: t(3356, 5286), rotation: 2 },
];
/** The portal's pillars: map loc 30072 4x4 at its south-west tile (cache), animated closing on the kill. */
export const PORTAL_LOC = t(3339, 5301);
/** Book and the potions after the kill (CM t3003, CM2 t2741). */
export const BOOK_TILE = t(3341, 5293);

/** Vespula's spawn (CM t2921, CM2 t2649) and the flying box her south-west tile keeps to (UNVERIFIED box; recorded x 3336..3341, y 5288). */
export const VESPULA_START = t(3339, 5288);
export const FLY_BOX = { minX: 3333, maxX: 3350, y: 5288 } as const;
/**
 * Portal npc south-west tile: projectiles aim at the centre (3341,5302) (CM2, 30/30), a size-4 centre is SW + 2.
 * The nearest floor tiles (3340..3341, 5293) are then 7 away, the wiki's "seven tiles".
 */
export const PORTAL_TILE = t(3339, 5300);
/** Lux grubs (CM2 adds t2649 / t2663, size 3). */
export const GRUB_TILES: readonly Tile[] = [t(3336, 5285), t(3333, 5289), t(3336, 5293), t(3343, 5293)];

// ---- stats (wiki, normal mode, scaled for a maxed solo player) ----

/** Vespula: hp 200, att/str/rng 150, def/mag 88; magic def +70, ranged +20 / +60 / +60; speed 3 (wiki infobox). */
export const VESPULA_COMBAT: NpcCombat = {
  hitpoints: 200, attack: 150, strength: 150, defence: 88, ranged: 150, magic: 88,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 70, ranged: 60 },
  rangedDefence: { light: 20, standard: 60, heavy: 60 },
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 }, attackSpeed: 3,
};
/** Abyssal portal: hp 250 (wiki; Solo t1033-1092 took 251 to kill, headbar steps fit 250), def/mag 176, magic +60, ranged +140 / +140 / +110. */
export const PORTAL_COMBAT: NpcCombat = {
  hitpoints: 250, attack: 1, strength: 1, defence: 176, ranged: 1, magic: 176,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 60, ranged: 140 },
  rangedDefence: { light: 140, standard: 140, heavy: 110 },
  attackBonus: 0, attackSpeed: 2,
};
/** Vespine soldier: hp 100, att/str 150, def/mag 40, magic +30; crush max 14 every 4 ticks (wiki). */
export const SOLDIER_COMBAT: NpcCombat = {
  hitpoints: 100, attack: 150, strength: 150, defence: 40, ranged: 1, magic: 40,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 30, ranged: 0 },
  attackBonus: 0, attackSpeed: 4,
};
/** Lux grub: hp 125 (cache stats; strategy page "spawn with 125 hitpoints"). Not attackable. */
export const GRUB_COMBAT: NpcCombat = {
  hitpoints: 125, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
};

// ---- Vespula ----

/** Her ranged attack while flying or landed: max 14 (wiki); seq 7455 flying / 7450 walking; never recorded (UNVERIFIED flight). */
export const RANGED = { maxHit: 14, startCycle: 30, startHeight: 90, endHeight: 31, slope: 16, progress: 64 } as const;
/** Ranged hit delay in ticks for a distance (UNVERIFIED: the usual ranged 1 + floor((3 + d) / 6)). */
export const rangedDelay = (d: number): number => 1 + Math.floor((3 + d) / 6);
/** Poison her ranged hits start (wiki "Poisonous: Yes (20)"); a soldier's 15. Damage every 30 ticks, -1 every 5 hits. */
export const POISON = { vespula: 20, soldier: 15, interval: 30, hitsPerStep: 5 } as const;

/** Enrage: portal attacked while she flies -> enraged form the next tick (Solo t1035 -> t1036). */
export const ENRAGE = {
  /** Ticks from the enraged form to the flying form (20/20 across Solo, CM2, CM3: e.g. CM2 2655 -> 2675 -> 2696 -> 2717). */
  lasts: 20,
  /** Back in the air, she enrages again the next tick if the portal was attacked this recently (6/6 flips re-enraged 1 tick later; window UNVERIFIED). */
  recentAttack: 6,
  /**
   * Enraged she flies back to her spawn tile this many tiles a tick and holds it (CM2 t2656-2658 3336 -> 3339, then
   * there to t2739; 820 back to her spawn t4529, there to t4632): she does not chase the player.
   */
  speed: 1,
} as const;
/** Sting on a player in melee reach: every 3 ticks (820: 38 of 39 seq gaps), splat the next tick (5/5), 5-20 typeless (wiki). */
export const STING = { every: 3, delay: 1, min: 5, max: 20 } as const;
/** Stomp on a player under her while enraged: 2-8 typeless every tick (wiki; Solo: 30 of 30 enraged hits 2..8). */
export const STOMP = { min: 2, max: 8 } as const;

/** Grub stings while she flies: first 5 ticks in (CM2 +5, CM3 +5, 820 +4), then every `every` ticks (UNVERIFIED). */
export const GRUB_STING = { first: 5, every: 30 } as const;
/** Healthy grubs turn sickly (Feed op) 10 ticks after the start (3/3: Solo, 820, CM2). */
export const SICKLY_AFTER = 10;
/** A stung grub is left on 70 of 125 hp (headbar 17/30 the tick after the sting, 3/3) and loses 1 a tick (820: 17/30 -> 0 in 69 ticks). */
export const INFECT = { hp: 70, drain: 1 } as const;
/** A blossom feeds a grub 30 hp (strategy page); one blossom per root (UNVERIFIED). */
export const FEED = 30;
/** Grub death D (hp 0, seq 7466): dead form and soldier at D+2, grub back healthy D+39, sickly D+49 (820, 1/1). */
export const HATCH = { soldier: 2, regrow: 39, sickly: 49 } as const;

/** Landing: from 20% hp each hit has this chance (UNVERIFIED), certain at 1 hp; on the ground ~20 s (wiki). */
export const LAND = { below: 0.2, chance: 0.25, ticks: 33 } as const;

// ---- soldier ----

/** Soldier S: still for 3 ticks, then flies 1 tile a tick (820 t4597-4603); attacks every 4 from S+6; heals from S+9 every 5 (9/9). */
export const SOLDIER = { moveAfter: 3, firstAttack: 6, firstHeal: 9, healEvery: 5, maxHit: 14 } as const;
/** Heal per pulse: 3% of the portal's max (820: 211-212 of ~7,000, 9/9; solo amount UNVERIFIED). */
export const HEAL_SHARE = 0.03;
/** Drops to the ground below this share of its hp and explodes after 20 s unless killed (wiki; threshold and damage UNVERIFIED). */
export const SOLDIER_LAND = { below: 0.25, explodeAfter: 33, damage: [10, 20] as const, radius: 1 } as const;

// ---- portal ----

/** Drain: every 2 ticks while attacked, on a player within 7 tiles (wiki); flight start 0 end 60, angle 2, progress 128, height 140 -> 120 (820, 59/59). */
export const DRAIN = { every: 2, range: 7, points: 3, damage: 3, startCycle: 0, endCycle: 60, slope: 2, progress: 128, startHeight: 140, endHeight: 120, activeFor: 10 } as const;
/** Regeneration (wiki, Mod Ash): Vespula 1 hp per 10 ticks, the portal 1 per 45. */
export const REGEN = { vespula: 10, portal: 45 } as const;
/** Kill K: portal closing anim + herbs empty K+3 (2/2), Vespula gone +2, message +3, closed pillars +4 (CM / CM2). */
export const END = { closing: 3, vespulaGone: 5, message: 6, closed: 7 } as const;
export const END_MESSAGE = 'As the link to the Abyss disintegrates, the abyssal creatures perish.';

export const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const inside = (p: Tile, sw: Tile, size: number): boolean => p.x >= sw.x && p.x < sw.x + size && p.y >= sw.y && p.y < sw.y + size;

const spawn = (npcId: number, name: string, tile: Tile, size: number, stand: number, walk: number, combat: NpcCombat, extra: Partial<NpcSpawn> = {}): NpcSpawn =>
  ({ npcId, name, combatLevel: 0, tile, size, standSeq: stand, walkSeq: walk, orientation: 0, combat, ...extra });

export type Form = 'flying' | 'enraged' | 'walking';
const FORM_NPC: Record<Form, [number, number, number]> = {
  flying: [NPC.flying, SEQ.fly, SEQ.fly], enraged: [NPC.enraged, SEQ.sting, SEQ.sting], walking: [NPC.walking, SEQ.idle, SEQ.walk],
};
export function vespulaSpawn(form: Form, tile: Tile, hp: number): NpcSpawn {
  const [id, stand, walk] = FORM_NPC[form];
  return spawn(id, 'Vespula', tile, 5, stand, walk, VESPULA_COMBAT, { boss: true, hp, blocksNpcs: false });
}
export const portalSpawn = (hp: number): NpcSpawn => spawn(NPC.portal, 'Abyssal portal', PORTAL_TILE, 4, -1, -1, PORTAL_COMBAT, { boss: true, hp });

export type GrubForm = 'healthy' | 'sickly' | 'infected' | 'dead';
const GRUB_NPC: Record<GrubForm, [number, number]> = {
  healthy: [NPC.grubHealthy, SEQ.grubHealthy], sickly: [NPC.grubSickly, SEQ.grubSickly],
  infected: [NPC.grubInfected, SEQ.grubInfected], dead: [NPC.grubDead, SEQ.grubDead],
};
export function grubSpawn(form: GrubForm, tile: Tile, hp: number): NpcSpawn {
  const [id, stand] = GRUB_NPC[form];
  return spawn(id, 'Lux grub', tile, 3, stand, stand, GRUB_COMBAT, { attackable: false, hp, blocksNpcs: false });
}
export function soldierSpawn(walking: boolean, tile: Tile, hp: number): NpcSpawn {
  return walking
    ? spawn(NPC.soldierWalking, 'Vespine soldier', tile, 3, SEQ.idle, SEQ.soldierWalk, SOLDIER_COMBAT, { hp })
    : spawn(NPC.soldierFlying, 'Vespine soldier', tile, 3, SEQ.fly, SEQ.fly, SOLDIER_COMBAT, { hp, blocksNpcs: false });
}
