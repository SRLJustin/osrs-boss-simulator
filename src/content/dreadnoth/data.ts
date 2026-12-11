// Dreadnoth the Jellied, the third boss of The Fractured Archive on its right-hand path (after Bork, before Xarth;
// docs/bosses/dreadnoth.md). Every id, tile, stat and timing with its source:
// C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim defs),
// W = the OSRS wiki ("Dreadnoth the Jellied" oldid 15419411, "Jelly (Dreadnoth)" oldid 15400501,
//     "The Fractured Archive/Strategies" oldid 15430133, section Dreadnoth the Jellied),
// R = replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-03 (one 5-player kill, ticks 1199..1642),
// P = replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-Practice (solo: a phase-1 run 6374..6785 and the
//     in-game enrage practice from 6813),
// A = all 38 recorded fights in the 34 replays/bosses/tfa/OSRS-TFA-*Dreadnoth* recordings (counts given as n of m).
// Numbers none of them give are marked UNVERIFIED.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export const PLANE = 0;
/** Map square 65,88 (R rebuild_region: the room is copied unrotated from (4160, 5632); npc lines read template tiles). */
export const REGION = 16728;
export const T = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** The 15x15 arena floor: every boss footprint in A lies in x 4184..4198, y 5656..5670 (his south-west tile 4184..4194). */
export const ARENA = { x0: 4184, y0: 5656, x1: 4198, y1: 5670 } as const;
/** R / A: he is added with his south-west tile here, facing west (spawnangle=west); the player is teleported to 4185,5663 on "Begin the challenge" (15 of 22 recorders' first tile). */
export const BOSS_START = T(4189, 5661);
export const BOSS_FACING = 512;
export const PLAYER_START = T(4185, 5663);

export const NPC = { boss: 16665, jelly: 16666 } as const;
/** C: 5x5 and 1x1. */
export const SIZE = { boss: 5, jelly: 1 } as const;

/** C: stand / walk from the npc defs; the rest are the seqs R plays on him (dreadnoth_melee01 / jump01 / jump02 / death01). */
export const SEQ = { stand: 14776, walk: 14778, melee: 14779, slam: 14777, hop: 14780, death: 14782 } as const;
/**
 * C: the jelly's stand / walk. A: 15162 on the tick a blob's jelly rises (every add), 1586 on every swing, 1587 as it
 * dies; 14774 (npc_jelly_jump_1) on each of his death jellies as it is added (266 of 266).
 */
export const JELLY_SEQ = { stand: 1583, walk: 1584, rise: 15162, attack: 1586, death: 1587, jump: 14774 } as const;

/**
 * R / P: hop landing (tfa_boss_jelly_5x5_jump, map anim on his landing middle), jelly spawning (jelly_spawning_idle on
 * each blob's tile), the ranged blob (vfx_dreadnoth_ranged_proj01), the blood throw (vfx_dreadnoth_ranged_proj02) and
 * the splat where a blob lands (tob_bloat_blood_splat).
 */
export const SPOT = { hopLanding: 4209, jellySpawn: 4210, blob: 4211, bloodThrow: 4212, splat: 1576, rockfall: 60 } as const;
/**
 * P / A: a blob whose landing tile already holds one hops to a free tile next to it: projectile 4210 (start 0, end 30, heights
 * 0) from the taken tile, its 4210 / 1576 graphics on the new tile 30 cycles late. P: 6 of 6 hops 1 tile; A (teams) 127 of
 * 193 within 1, the rest 2.
 */
export const BLOB_HOP = { start: 0, end: 30, delay: 30 } as const;
/** R: tfa_jelly_boss_damage_tile, shape 10, any of the four rotations. */
export const DAMAGE_TILE = 62609;
export const DAMAGE_TILE_SHAPE = 10;

/** R area sounds [id, range]: the slam at his middle (12361, range 20), each damage tile landing (12387, 10), the blood throw at its tile (12362, 15). */
export const SOUND = { slam: [12361, 20], tile: [12387, 10], bloodThrow: [12362, 15] } as const;
/**
 * A, synths to the player: 12388 with each slam's room-wide hit (225 of 228 slams; never on a hop's), 12385 as each
 * blob lands on them (933 of 1002 landings), 12386 at delay 30 on the tick a set's jellies rise (107 of 115), 12382 on a
 * tick a jelly hits them (one a tick however many swing; 692), 12383 with a jelly's death seq (207). Rockfall (60) plays
 * on the player with every room-wide hit, slam and hop alike (225 of 228 slams).
 */
export const SYNTH = { slam: 12388, blobLand: 12385, rise: 12386, jellyHit: 12382, jellyDeath: 12383 } as const;
export const RISE_SYNTH_DELAY = 30;

export const LINES = { enrage: '*glub glub*' } as const;

// ---- stats ----

/**
 * W infobox: 2,100 hitpoints (a team of 1 or 2; 3,050 to 7,460 for 3 to 8), Attack 280, Strength 285, Defence 125,
 * Magic 220, Ranged 250, melee attack +185, strength +35, ranged +180, ranged strength +20; defence stab 15 / slash 20 /
 * crush 5, magic 20, ranged light 100 / standard 80 / heavy 80. C stats agree [280, 125, 285, 2100, 250, 220]. W
 * Strategies: his Defence can be drained to 0. W: attack speed 4.
 */
export const BOSS_COMBAT: NpcCombat = {
  hitpoints: 2100,
  attack: 280,
  strength: 285,
  defence: 125,
  ranged: 250,
  magic: 220,
  defenceBonus: { stab: 15, slash: 20, crush: 5, magic: 20, ranged: 80 },
  rangedDefence: { light: 100, standard: 80, heavy: 80 },
  attackBonus: 185,
  attackBonuses: { melee: 185, ranged: 180, magic: 0 },
  attackSpeed: 4,
  defenceFloor: 0,
};
/**
 * C: Attack 200, Strength 160, Defence 100, hitpoints 75, Magic 100, Ranged 1. A: 75 is right (W's infobox says 61): each
 * of 1279 risen jellies took exactly 75 damage before its health bar emptied. W: defence stab 4 / slash 5 / crush 0, magic 15, ranged light -45 / standard 18 / heavy -50; no
 * attack bonuses. A: a swing every 3 ticks (4647 of 5718 gaps; W says 5).
 */
export const JELLY_COMBAT: NpcCombat = {
  hitpoints: 75,
  attack: 200,
  strength: 160,
  defence: 100,
  ranged: 1,
  magic: 100,
  defenceBonus: { stab: 4, slash: 5, crush: 0, magic: 15, ranged: 18 },
  rangedDefence: { light: -45, standard: 18, heavy: -50 },
  attackBonus: 0,
  attackSpeed: 3,
};

// ---- phase 1: melee ----

/** W: he moves one tile every 2 ticks; R: steps on 1202, 1204, 1206, 1208. */
export const STEP_EVERY = 2;
/** A: his first swing 4 to 8 ticks after "Challenge started" (4 in 9, 8 in 13 of 38; he walks to the team first). Here 4 = the earliest. */
export const FIRST_ATTACK = 4;
/** W: up to 45 (infobox max hit); "up to 30 damage, even with Protect from Melee active" - A: 84 swings on a praying tank, 0 to 30 (0 in 37). */
export const MELEE_MAX = 45;
export const MELEE_PRAYED_MAX = 30;

// ---- the slam sets ----

/** W / A: a set starts once his health is below 85%, 65% and 45%: 1, 2, then 3 slams (114 of 114 sets). */
export const SET_BELOW = [0.85, 0.65, 0.45] as const;
/** A: the first slam 1 tick after the boss HUD's hp (varbit 6099) first reads under the line (36 of 36 fights, each line). */
export const SET_DELAY = 1;
/** A: slams of a set 6 ticks apart (114 of 114). */
export const SLAM_GAP = 6;
/**
 * R / A: each slam hits every player 1 tick later: 0 through Protect from Melee (240 of 242). It never misses: the 9
 * unprayed room-wide hits recorded (slams and hops) were 20, 20, 22, 23, 30, 37, 38, 43, 44 (44:
 * replays/bosses/tfa/OSRS-TFA-Played-Guardian-Bork-Dreadnoth-Xarth-Ocellus-3raids t2296), so 20 up to the W infobox 45.
 */
export const SLAM_HIT = 1;
export const SLAM_DAMAGE = { min: 20, max: 45 } as const;
/**
 * A: damage tiles a tick after each slam: 3 in 150 of 228 slams, 2 in 58, 1 in 12, 0 / 4 / 5 in 8; every one -1..+5 from his
 * south-west tile on each axis (on or 1 round the footprint). Here 3 random tiles there, a taken one dropped.
 */
export const SLAM_TILES = 3;
/**
 * R / A: three blobs at each player leave 1 tick after the slam (start / end cycles 10/90, 12/120, 14/150; 228 of 228),
 * heights 450 -> 30, angle 25, progress 200, from his middle: they land 4, 5 and 6 ticks after the slam.
 */
export const BLOBS = [{ start: 10, end: 90 }, { start: 12, end: 120 }, { start: 14, end: 150 }] as const;
export const BLOB_FLIGHT = { startHeight: 450, endHeight: 30, slope: 25, progress: 200 } as const;
export const BLOB_LEAVES = 1;
/** A: 0 on Protect from Missiles (603 of 624 hits on the landing tick; the rest are jellies or damage tiles that tick); 2 to 34 on melee. W says up to 30; 34 is recorded (twice). */
export const BLOB_MAX = 34;
/**
 * A: one jelly rises on each blob's tile 8 ticks after the set's last slam (108 of 114, else 9). A set never holds more than
 * 12 blob tiles (A, teams: blobs past that land nowhere). P (solo): 3, 6 and 8 for the three sets - the set of 9 blobs
 * stopped at 8 and its ninth neither landed nor hit, so the solo cap is 8 (UNVERIFIED: that one set).
 */
export const JELLY_RISE = 8;
export const JELLIES_MAX = 8;
/** A: after a set's last slam he takes his first step 10 ticks on (92 sets, the earliest) and swings no sooner than 11 (96 sets). */
export const SET_STILL = 10;
export const SET_NEXT_ATTACK = 11;

// ---- jellies ----

/**
 * A: a jelly does nothing for 2 ticks after it rises: its first step 2 after (929 of 1054, never sooner) and its first
 * swing 2 after (815; later when it walks first). A death jelly waits 3 (first step 3 after its add, 260 of 266).
 */
export const JELLY_FIRST = 2;
export const DEATH_JELLY_FIRST = 3;
/**
 * A: an unprayed jelly hit is 5 to 10 (35 of 37 on the recorder, two 0s, none 1-4; W's max 17 never seen). Through
 * Protect from Melee it drains prayer instead (W); R: about 1 point a blocked hit (n blocked hits: n + 0.4).
 */
export const JELLY_HIT = { min: 5, max: 10 } as const;
export const JELLY_DRAIN = 1;
/**
 * A, from the tick its health bar empties (D): a damage tile on its own tile a tick later (348 of 348 deaths on a bare
 * tile) and one next to it (P 3 of 3; A lone deaths 1 or 2 tiles about evenly, the neighbour often already tiled); its
 * death seq at D + 1 (255 of 348; else 2 or 3) or at D when it dies on a damage tile (780 of 780); removed 3 ticks after
 * the seq (1542 of 1542).
 */
export const JELLY_DEATH_SEQ = 1;
export const JELLY_GONE = 3;

// ---- damage tiles ----

/**
 * A: 7 or 8 to a player who stood on one the tick before (169 of 175 hits; W: 6-8), then every 2 ticks while they stay:
 * the n-th tick of a stand on tiles hits for n = 1, 3, 5, 7 (134, 28, 6, 1) and never for n = 2, 4, 6, 8 (0 of 85).
 * They stay to the end of the fight (no delete in A).
 */
export const TILE_DAMAGE = { min: 7, max: 8 } as const;
export const TILE_EVERY = 2;

// ---- enrage: the hops ----

/** A: "*glub glub*" on the tick the boss HUD's hp first reads under 26% (37 of 37; at 22.7..25.97%; W says 25%). */
export const ENRAGE_BELOW = 0.26;
/** A: the first hop 5 ticks after the shout (38 of 38), then one every 8 (313 of 315). */
export const FIRST_HOP = 5;
export const HOP_EVERY = 8;
/**
 * W: at most 5 tiles; A: 5 in 266 of 353 hops. Aimed at the player's tile at the end of the tick before the hop: his
 * middle lands on it when that is at most 5 from where he stood on both axes, else he goes 5 tiles along the nearest of
 * the 8 compass directions toward it; clamped into the floor. A: 143 of 143 hops at the recorder (the per-axis cap fits
 * 111). exact_move over 90 cycles from his old tile (353 of 353 hops).
 */
export const HOP_REACH = 5;
export const HOP_MOVE_CYCLES = 90;
/**
 * R / P: his landing, the room-wide hit (SLAM_DAMAGE, 0 through Protect from Melee for anyone outside his landing,
 * 197 of 199) and up to 5 damage tiles on and round his footprint 3 ticks after the hop (P: 5 in 20 of 77 hops, fewer
 * where tiles already lie or the wall is). A player under him is crushed instead and no blob or throw follows: a roll
 * he heals in full as one splat that tick, and Protect from Melee lets 4/5 of it through (rounded down): every recorded
 * crush (49, all under Protect from Melee) fits taken = floor(heal * 4 / 5), e.g. 28 -> 36, 32 -> 40 and 41, 36 -> 45
 * and 46, 41 -> 52. Solo (P, 28 crushes) the heals were 36..45; teams reached 52.
 * Jellies under his landing go the same tick, no death seq (A 47 of 60), and he heals the hp they had left after it
 * (A: 64 = 40 + 24, 152 = five jellies; every multi-jelly landing).
 */
export const HOP_HIT = 3;
export const HOP_TILES = 5;
export const CRUSH_ROLL = { min: 36, max: 45 } as const;
export const crushPrayed = (roll: number): number => Math.floor((roll * 4) / 5);
/**
 * R / P: with no one under him, a blob (start 10, end 90: lands 6 after the hop) and a blood throw (4212, start 10, end
 * 180, heights 650 -> 60, angle 30, progress 0: lands 9 after the hop) leave with the room-wide hit, the throw at the
 * player's tile. A: the throw hits whoever stood on that tile the tick before it lands, 15 to 22 (13 of 15), and leaves
 * a damage tile there.
 */
export const HOP_BLOB = { start: 10, end: 90 } as const;
export const THROW = { start: 10, end: 180, startHeight: 650, endHeight: 60, slope: 30, progress: 0 } as const;
export const THROW_DAMAGE = { min: 15, max: 22 } as const;
// ---- death ----

/**
 * A: 7 jellies on 7 different tiles of his footprint 3 ticks after death01 (38 of 38) at half health (W), facing north
 * (266 of 266); he is removed a tick later (41 of 41).
 */
export const DEATH_JELLIES = 7;
export const DEATH_RISE = 3;
export const DEATH_GONE = 4;
/** W: "seven jellies with 50% health"; A: each of 263 took exactly 37 before its bar emptied. */
export const DEATH_JELLY_HP = 37;

/** In-game practice (P from 6813): he starts at 25% (525 of 2100) and shouts 3 ticks in (2 of 3 runs; 2 in the third). */
export const PRACTICE_ENRAGE = { hp: 0.25, shout: 3 } as const;

export function bossSpawn(): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'Dreadnoth the Jellied', combatLevel: 888, tile: BOSS_START, size: SIZE.boss, standSeq: SEQ.stand, walkSeq: SEQ.walk,
    // W Strategies: ice spells and the scorching bow's special bind him. A: an Ice Barrage holds him 20 ticks (40% freeze
    // resistance); the engine gives the full duration (docs/bosses/dreadnoth.md 12).
    orientation: BOSS_FACING, combat: BOSS_COMBAT, boss: true, freezable: true,
  };
}

export function jellySpawn(tile: Tile, hp?: number): NpcSpawn {
  return {
    npcId: NPC.jelly, name: 'Jelly', combatLevel: 101, tile, size: SIZE.jelly, standSeq: JELLY_SEQ.stand, walkSeq: JELLY_SEQ.walk,
    // A: up to 9 jellies swing from one tile on one tick, so they stack: no entity clip.
    orientation: 0, combat: JELLY_COMBAT, blocksNpcs: false, ...(hp === undefined ? {} : { hp }),
  };
}

export const inArena = (t: Tile): boolean => t.x >= ARENA.x0 && t.x <= ARENA.x1 && t.y >= ARENA.y0 && t.y <= ARENA.y1;
/** A: a hopping blob never goes to one of the floor's four corners (0 of 710 hops; 261 went to other edge tiles). */
export const blobFloor = (t: Tile): boolean => inArena(t) && !((t.x === ARENA.x0 || t.x === ARENA.x1) && (t.y === ARENA.y0 || t.y === ARENA.y1));

/** His south-west tile after a hop aimed at `p` from `sw` (HOP_REACH; A 143 of 143). */
export function hopTo(sw: Tile, p: Tile): Tile {
  const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
  const half = Math.floor(SIZE.boss / 2);
  const dx = p.x - half - sw.x, dy = p.y - half - sw.y;
  let sx = dx, sy = dy;
  if (Math.max(Math.abs(dx), Math.abs(dy)) > HOP_REACH) {
    const o = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    sx = HOP_REACH * Math.round(Math.cos(o));
    sy = HOP_REACH * Math.round(Math.sin(o));
  }
  return T(clamp(sw.x + sx, ARENA.x0, ARENA.x1 - SIZE.boss + 1), clamp(sw.y + sy, ARENA.y0, ARENA.y1 - SIZE.boss + 1));
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 14782 DREADNOTH_DEATH01). */
export const STAGE_SEQ = { despawn: 14782 } as const;
