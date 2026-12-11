// The Phantom Muspah, the Secrets of the North boss in the Ghorrock Dungeon (docs/bosses/phantom-muspah.md). Every
// id, tile, stat and timing with its source: W = the OSRS wiki ("Phantom Muspah" infobox per version,
// "Phantom Muspah/Strategies"), C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim / loc defs),
// R = the recordings: tick transcripts of three kills (replays/community/quests/OSRS-ThroneofMiscellania-91-rev227-
// LeaguesV t8109-8291, replays/community/bosses/OSRS-Hespori-3282-rev234-GridMaster t5395-5497 and t5526-5625,
// "agility" = replays/community/agility/Other/OSRS-Agility-Other-20241215T1327-rev227-Leagues, Melee spawns t735 and
// t1062) and
// the event index of replays/community/bosses/OSRS-Muspah-1762-rev227-LeaguesV (50 kills). UNVERIFIED = neither
// a recording tick nor a wiki number backs it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The arena, map square 44,66 (R: every kill in it): world tile = local + (2816, 4224). */
export const REGION = 11330;
export const BASE_X = 2816;
export const BASE_Y = 4224;
/** A tile from region-local coordinates. */
export const local = (x: number, y: number): Tile => ({ x: BASE_X + x, y: BASE_Y + y, plane: 0 });

/** Its south-west tile at spawn (R: npc add at 2844,4258 on every kill). */
export const BOSS_TILE = local(28, 34);
/** Where the player walks in (UNVERIFIED: the cave entrance tile, east of the boss). */
export const PLAYER_START = local(43, 35);
/** South-west tile of its jump to the middle before the shockwave (R: telejump to 2845,4256 in 5 of 5 kills). */
export const ARENA_CENTRE = local(29, 32);
export const BOSS_SIZE = 5;

/** Forms (C defs; R: the five ids of every kill, in this order of use). */
export const NPC = { ranged: 12077, melee: 12078, shielded: 12079, postShield: 12080, teleporting: 12082, orb: 12083 } as const;

/** Npc seqs (C: all on the boss skeleton but the orb's). */
export const SEQ = {
  stand: 9913, walk: 9914, magic: 9918, melee: 9920, ranged: 9922, summon: 9923, explosion: 9925, teleportOut: 9928,
  teleportJump: 9930, teleportIn: 9932, swapOut: 9936, swapIn: 9937, spawn: 9938, death: 9941,
  orb: 9947, orbExplode: 9948, playerKnocked: 1114,
} as const;

export const SPOT = {
  magicCharge: 2319, meleeSwing: 2320, summon: 2321, explosionCharge: 2322, explosionWave: 2323, spikeRise: 2324,
  spikeFall: 2325, spikeMove: 2326, magicShot: 2327, magicImpact: 2328, rangedShot: 2329, ringPurple: 2330, ringWhite: 2331,
  teleportOut: 2332, teleportJump: 2333, swap: 2334, spikeWarning: 2335, rangedImpact: 2293, soulSplit: 2009, splash: 85,
} as const;

/** Spike locs (C: 1x1, no collision). `rising` and `moving` carry their def anim. */
export const LOC = { rising: 46693, fallen: 46694, spike: 46695, moving: 46697 } as const;
export const SPIKE_SHAPE = 10;

/**
 * Sounds: [id, delay in cycles] (R 91: spawn t8109, spit t8116, melee t8175, magic t8208 / t8210, 9928 t8132 and
 * t8185, 9925 t8190, wave t8195, knockback t8127, orb pop t8161, spike rise t8112, moving spike t8175, shield down
 * t8270, Soul Split t8213).
 */
export const SOUND = {
  spawn: [6698, 2], melee: [6674, 30], rangedCast: [[6705, 2], [6787, 21], [6692, 22]], rangedLand: 6774,
  magicCast: [[6731, 2], [6680, 3], [6813, 11], [6662, 22], [6846, 80], [6843, 81], [6802, 83], [6753, 87], [6685, 88]],
  magicThrow: [6730, 24], magicLand: 6693, teleportOut: [[6717, 11], [6732, 12], [6759, 13], [6724, 14]],
  explosionCharge: [[6744, 2], [6828, 3], [6707, 19], [6796, 29], [6843, 126], [6753, 137], [6685, 140], [6807, 164]],
  teleportJump: 6820, spikes: 6780, rumble: 1678, spikeStep: [6723, 30], movingSpike: [[6686, 0], [6764, 30]], smash: 6817,
  soulSplit: 5237, shieldDown: 6805, orbExplode: [6677, 10],
} as const;

export const MESSAGES = {
  darkness: '<col=a53fff>The Phantom Muspah floods the room with darkness...</col>',
  // R 91 t8201.
  mitigate: "<col=ff3045>The Phantom Muspah's</col> <col=00e6e6>prayer shield</col> <col=ff3045>mitigates regular damage.</col>",
  // R 91 t8211 / t8242, 3282 t5452 / t5483.
  corrupted: '<col=ff289d>You have been corrupted!</col>',
  corruptionOver: '<col=ff289d>You are no longer afflicted with corruption.</col>',
} as const;

// ---- stats (W infobox; C levels att 280, def 200, str 280, hp 850, ranged 280, magic 150) ----

export const BOSS_HP = 850;
/** W: the shield has 75 hitpoints (C: 12079's hp level is 75). */
export const SHIELD_HP = 75;
/** W Strategies: Muspah's Defence resets to 200 when the shield goes up; drains stop at 125. */
export const DEFENCE = { reset: 200, floor: 125 } as const;

const RANGED_DEFENCE = { stab: 185, slash: 134, crush: 120, magic: 437, ranged: 56 } as const;
/** W Melee version: the same melee defence, magic +34, ranged +261. */
const MELEE_DEFENCE = { stab: 185, slash: 134, crush: 120, magic: 34, ranged: 261 } as const;

function combat(attackSpeed: number, defenceBonus: NpcCombat['defenceBonus'], ranged = 280, magic = 150): NpcCombat {
  return {
    hitpoints: BOSS_HP, attack: 280, strength: 280, defence: 200, defenceFloor: DEFENCE.floor, ranged, magic, defenceBonus, attackBonus: 393,
    // W Aggressive stats: melee +393, magic +280, ranged +64.
    attackBonuses: { melee: 393, magic: 280, ranged: 64 },
    attackSpeed,
  };
}

/** W attack speed: 6 in Ranged form, 5 in every other. */
export const ATTACK_SPEED = { ranged: 6, other: 5 } as const;

export const COMBAT = {
  ranged: combat(ATTACK_SPEED.ranged, RANGED_DEFENCE),
  melee: combat(ATTACK_SPEED.other, MELEE_DEFENCE),
  teleporting: combat(ATTACK_SPEED.other, RANGED_DEFENCE),
  // W Shielded / Post-shield versions: ranged 336 / 335, magic 180 / 179 (read off the infobox switch).
  shielded: combat(ATTACK_SPEED.other, RANGED_DEFENCE, 336, 180),
  postShield: combat(ATTACK_SPEED.other, RANGED_DEFENCE, 335, 179),
} as const;

export type Form = keyof typeof COMBAT;

/** W max hits per version. */
export const MAX_HIT = {
  ranged: 61, magic: 72, melee: 34, cloud: 20, shieldRanged: 72, shieldMagic: 79, shockwave: 80, finalRanged: 72, finalMagic: 79,
} as const;

/** The form's npc fields for spawnNpc / transformNpc. */
export function formFields(form: Form): Pick<NpcSpawn, 'npcId' | 'combat' | 'standSeq' | 'walkSeq'> {
  const npcId = form === 'postShield' ? NPC.postShield : NPC[form];
  // C: 12082 stands on 9932 and has no walk seq.
  const teleporting = form === 'teleporting';
  return { npcId, combat: COMBAT[form], standSeq: teleporting ? SEQ.teleportIn : SEQ.stand, walkSeq: teleporting ? -1 : SEQ.walk };
}

export function bossSpawn(form: 'ranged' | 'melee'): NpcSpawn {
  return { ...formFields(form), name: 'Phantom Muspah', combatLevel: 741, tile: BOSS_TILE, size: BOSS_SIZE, orientation: 0, boss: true };
}

const ORB_COMBAT: NpcCombat = {
  hitpoints: 1, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 1,
};

/** A lightning cloud (C 12083: size 1, no ops). */
export function orbSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.orb, name: 'Lightning cloud', combatLevel: 0, tile, size: 1, standSeq: SEQ.orb, walkSeq: SEQ.orb, orientation: 0,
    combat: ORB_COMBAT, attackable: false, blocksNpcs: false,
  };
}

// ---- form swaps (W: 100 damage in Ranged form, 80 in Melee, at least 4 hits after the first switch) ----

export const SWAP_DAMAGE = { ranged: 100, melee: 80 } as const;
export const MIN_HITS_AFTER_FIRST_SWAP = 4;

export function shouldSwap(form: 'ranged' | 'melee', damage: number, hits: number, swappedBefore: boolean): boolean {
  return damage >= SWAP_DAMAGE[form] && (!swappedBefore || hits >= MIN_HITS_AFTER_FIRST_SWAP);
}

/**
 * A swap: 9936 on the splat of the hit that crosses the line, the form change (9937 + 2334) a tick later (R 91 t8123,
 * t8129, t8168, t8183: +1 each); the Melee form's first step 4 ticks after it (R 91 t8169 -> t8173); a special 2 ticks
 * after it (R 91 t8130 -> 9928 t8132); the Ranged form's first attack 6 ticks after it (R agility t748 -> 9922
 * t754). UNVERIFIED: the Melee form's first attack 5 ticks after it.
 */
export const SWAP = { transformAfter: 1, firstAttack: { ranged: 6, melee: 5 }, meleeMoveAfter: 4, settle: 2 } as const;

// ---- attacks ----

/** Spawn seq to the first attack (R 91: 9938 t8109, 9922 t8116) and to the Melee form's first step (R agility: t735 -> t741). */
export const FIRST_ATTACK = 7;
export const SPAWN_MOVE_AFTER = 6;

/** W: magic about one turn in five (one in four after the shield); UNVERIFIED: never twice running. */
export const MAGIC_CHANCE = { normal: 5, postShield: 4 } as const;

/**
 * Attack seq to hitsplat: ranged 2 ticks (R 91 9922 t8116 -> t8118), magic 4 (9918 t8208 -> t8212, its prayer read
 * at 3), melee 1 (9920 t8175 -> t8176).
 */
export const HIT_TICKS = { ranged: 2, magic: 4, magicPrayer: 3, melee: 1 } as const;
/** The magic orb leaves 2 ticks after the charge seq (R 91 t8208 -> 2327 t8210, t8218 -> t8220). */
export const MAGIC_LAUNCH = 2;

/**
 * W: Protect from Missiles, read as the shot starts, reduces the ranged hit instead of blocking it. R: prayed spits
 * split 0-2 (7 of 7), unprayed up to 29. UNVERIFIED: to a fifth.
 */
export const RANGED_PRAYED_FRACTION = 0.2;

/**
 * Flights, wire values (R 3282 map_projanim_v2: 2329 26 -> 60, heights 130 / 100, angle 5, progress 244 in 10 of 10;
 * 2327 24 -> 54, 400 / 96, progress 0 in 3 of 3; 2009 0 -> 60, 120 / 190 in 6 of 6). End cycle by distance from its
 * centre: 60 / 54 near (R 91 every launch), +2 a tile further out (UNVERIFIED past ~9 tiles: one 68 seen).
 */
export const FLIGHT = {
  ranged: { start: 26, startHeight: 130, endHeight: 100, slope: 5, progress: 244 },
  magic: { start: 24, startHeight: 400, endHeight: 96, slope: 5, progress: 0 },
  soulSplit: { start: 0, end: 60, startHeight: 120, endHeight: 190, slope: 5, progress: 0 },
} as const;
export const rangedEnd = (tiles: number): number => Math.max(60, 42 + 2 * tiles);
export const magicEnd = (tiles: number): number => Math.max(54, 36 + 2 * tiles);
/** Magic impact spot height on the player (R 91 t8212: 2328 height 124). */
export const IMPACT_HEIGHT = 124;

/**
 * Corruption: a damaging magic hit drains 3, 6 and 9 prayer points (W), 10, 20 and 30 ticks after its splat (R 91
 * splat t8212, drains t8222 / t8232 / t8242; 3282 t5590 / t5600 / t5610). The shockwave drains more (W): 4, 8 and 12,
 * 11, 21 and 31 ticks after the wave (R 3282 wave t5452, drains t5463 / t5473 / t5483). The last drain comes with the
 * "no longer afflicted" line.
 */
export const CORRUPTION = {
  magic: { at: [10, 20, 30], drains: [3, 6, 9] },
  shockwave: { at: [11, 21, 31], drains: [4, 8, 12] },
} as const;

// ---- specials (W: at 75% and 50% health, by the form it spawned in) ----

export const SPECIAL_HP = [650, 450] as const;
/** W: "less than 127" starts the shockwave; UNVERIFIED: at 127 or below. */
export const SHIELD_TRIGGER_HP = 127;

/**
 * Lightning clouds, ticks from the 9928 seq: its form change at 3, 19 jumps from 4, back in its form (9932) at 23
 * (R 91 t8132: 12082 t8135, telejumps t8136-8154, back t8155; 3282 t5410-5429). UNVERIFIED: the special over at 25
 * with the next attack 3 ticks on; attacks every 5 ticks through the jumps.
 */
export const TELEPORT = { transform: 3, firstJump: 4, jumps: 19, back: 23, over: 25, attackSpeed: 5, nextAttack: 3 } as const;
/** Its 19 jump tiles (south-west tile, region-local; R 91 and 3282, the same cycle every special) and where it lands at the end. */
export const TELEPORT_TILES: readonly Tile[] = [
  [38, 33], [24, 39], [29, 25], [36, 39], [22, 33], [35, 27], [30, 38], [23, 26],
  [38, 33], [24, 39], [29, 25], [36, 39], [22, 33], [35, 27], [30, 38], [23, 26],
  [38, 33], [24, 39], [29, 25],
].map(([x, y]) => local(x!, y!));
export const TELEPORT_END = local(36, 39);

/**
 * Clouds a jump can spawn, by the jump's tile: [x, y, dx, dy, percent] = region-local spawn tile, its step direction
 * and the share of jumps to that tile that spawned it. Each is rolled on its own. Tiles and shares: the 1762 index
 * (2196 clouds over about 1200 jumps); directions: the first step of each cloud in the 91 and 3282 transcripts (3
 * specials). Marked `i` = direction inferred from the row it sits in (no first step seen). Left out: 9 rarer spawn
 * tiles whose direction no transcript shows (about 1 cloud in 9).
 */
type CloudSpot = readonly [number, number, number, number, number];
const W = [-1, 0] as const;
const E = [1, 0] as const;
const N = [0, 1] as const;
const S = [0, -1] as const;
const spot = (x: number, y: number, d: readonly [number, number], pct: number): CloudSpot => [x, y, d[0], d[1], pct];
export const CLOUD_SPOTS: Readonly<Record<string, readonly CloudSpot[]>> = {
  '38,33': [
    spot(36, 31, [-1, -1], 13), spot(36, 32, W, 25), spot(36, 33, W, 3), spot(36, 34, W, 3), spot(36, 35, W, 2), spot(36, 36, W, 4),
    spot(36, 37, W, 2), spot(36, 38, W, 3),
  ],
  '24,39': [spot(30, 37, [1, -1], 63), spot(30, 38, [1, -1], 62), spot(29, 37, [1, -1], 62)],
  '29,25': [
    spot(34, 27, E, 19), spot(34, 26, E, 19), spot(34, 25, E, 16), spot(33, 24, E, 12), spot(32, 24, E, 12), spot(31, 24, E, 13) /* i */,
    spot(33, 29, N, 18), spot(32, 30, N, 16), spot(30, 30, N, 15), spot(29, 30, N, 15), spot(31, 30, N, 13), spot(28, 29, N, 11),
    spot(28, 28, N, 9), spot(33, 31, N, 3), spot(32, 31, N, 2), spot(31, 31, N, 1), spot(27, 26, W, 11), spot(27, 25, W, 9),
    spot(27, 31, [-1, 1], 2),
  ],
  '36,39': [spot(35, 37, [-1, -1], 50), spot(34, 38, [-1, -1], 50), spot(34, 37, [-1, -1], 50)],
  '22,33': [
    spot(28, 32, E, 26), spot(26, 32, E, 22), spot(25, 32, E, 25) /* i */, spot(24, 32, E, 19), spot(27, 35, E, 14), spot(27, 33, E, 11),
    spot(28, 37, E, 9), spot(28, 34, E, 5), spot(21, 36, N, 20), spot(22, 31, S, 17),
    // These three spawn against the wall and burst at once (R: 0 steps in every sample).
    spot(20, 34, W, 28), spot(20, 33, W, 23), spot(21, 37, N, 22),
  ],
  '35,27': [spot(34, 33, [-1, 1], 41), spot(33, 32, [-1, 1], 37), spot(33, 33, [-1, 1], 29) /* i */],
  '30,38': [
    spot(32, 36, S, 5), spot(31, 36, S, 4), spot(28, 36, [-1, -1], 5), spot(35, 36, S, 16) /* i */, spot(30, 36, S, 12) /* i */,
    spot(29, 36, S, 10) /* i */, spot(34, 36, S, 8) /* i */, spot(33, 36, S, 5) /* i */,
  ],
  '23,26': [spot(28, 32, [1, 1], 44), spot(29, 32, [1, 1], 42), spot(29, 31, [1, 1], 34)],
};
/** The clouds one jump to `tile` may spawn. */
export const cloudSpots = (tile: Tile): readonly CloudSpot[] => CLOUD_SPOTS[`${tile.x - BASE_X},${tile.y - BASE_Y}`] ?? [];
/**
 * A cloud steps a tile a tick from the tick after its spawn (R index: 2000 of 2000 first steps), at most 13 steps
 * (855 of 2196 clouds; the rest ran into a wall); after its 13th it is removed the next tick, a blocked one bursts
 * (9948) the tick after its last step and goes the tick after that (R 91 t8136-8154). A cloud stepping onto the
 * player bursts and hits the next tick (R 91 t8144 -> burst and 14 at t8145). W: up to 20; UNVERIFIED: at least 12.
 */
export const CLOUD = { wait: 1, steps: 13, minHit: 12, maxHit: 20 } as const;

/**
 * Homing spikes (W): 1 tile per 2 ticks, never diagonally, stopped by idle spikes, harden after 34 ticks; 2-4 of them,
 * never one next to the player or under the boss. The chosen spikes fall (46694 + 2325) one a tick from the tick after
 * the 9923, and each moves its first tile 2 ticks after its fall (R 91 t8161: falls t8162-8165, first steps t8164-8167).
 * UNVERIFIED: the next attack 3 ticks after the 9923.
 */
export const HOMING = { interval: 2, duration: 34, max: 4, minDistance: 1, firstStep: 2, nextAttack: 3 } as const;

/**
 * The shockwave, ticks from the 9928 seq: jump to the middle (9932) at 3, the charge (9925 + 2322) at 5, the wave
 * (2323 + rings, the hit) at 10, the shield (12079) at 13 (R 91 t8185, 3282 t5442 and t5583, agility t842: 4 of 4).
 * W: 40-80 unless a spike stands between it and the player; UNVERIFIED: the 40 minimum and the line rule.
 */
export const SHOCKWAVE = { jump: 3, charge: 5, wave: 10, shield: 13, minHit: 40, maxRadius: 14 } as const;

/**
 * The shield loses 2 every 6 ticks, the first 9 ticks after the shield goes up (R 91 shield t8198, shield splats of 2
 * t8207 / 8213 / 8219 / 8225 / 8231 / 8237 / 8243 / 8249, not with its attacks at t8203 / 8208 / ...; 3282 t5455 ->
 * t5464, t5470). W reads "2 after each attack". W: Smite takes a quarter of a hit (UNVERIFIED in the recordings).
 */
export const SHIELD_DRAIN = { amount: 2, every: 6, first: 9, smiteFraction: 0.25 } as const;
/** W: Soul Split heals it for half the damage it deals, rounded down. */
export const SOUL_SPLIT = 0.5;
/** W: after the shield, spikes every four attacks. */
export const POST_SHIELD_SPIKES_EVERY = 4;

// ---- spikes ----

/** Spawn-time spikes: two of these tiles (region-local; R 91 t8109 (22,23) and (20,38); UNVERIFIED the rest of the list). */
export const INITIAL_SPIKES: readonly Tile[] = [
  [22, 44], [21, 43], [36, 44], [36, 23], [38, 42], [40, 44], [41, 43], [41, 30], [20, 41], [38, 24], [20, 25],
  [40, 26], [19, 26], [42, 41], [25, 24], [40, 25], [20, 38], [20, 29], [22, 23], [24, 43], [19, 28],
].map(([x, y]) => local(x!, y!));
/**
 * W: each batch puts one on the player's tile; and one beside each spike, the first free of S, N, E, W (R 91 t8130:
 * 6 of 6 new tiles, t8124 3 of 3).
 */
export const SPIKE_GROWTH: readonly (readonly [number, number])[] = [[0, -1], [0, 1], [1, 0], [-1, 0]];
/** Warning (2335) to rising loc (46693 + 2324) to spike (46695 + sounds): 2 and 3 ticks (R 91 t8109, t8124, t8130, t8184, t8270). */
export const SPIKE_RISE = { loc: 2, spike: 3 } as const;
/**
 * A spike underfoot: the boss heals and the player is knocked back on the spike tick, the hit splats a tick later
 * (R 91 t8127 heal 12 / t8128 hit 15, t8199 / t8200, t8273 / t8274). W: ~75% heal; UNVERIFIED: 10-15 damage (seen 12-15).
 */
export const SPIKE_HIT = { minHit: 10, maxHit: 15 } as const;
/** The heal splat: 15 -> 12 (R 91 t8127); UNVERIFIED for the other values. */
export const spikeHeal = (damage: number): number => Math.floor((damage * 4 + 4) / 5);
/** Knockback: first clear tile of SW, W, S, N, E, NW, SE, NE (R: SW in 4 of 4 knockbacks seen; UNVERIFIED the rest of the order). */
export const KNOCKBACK: readonly (readonly [number, number])[] = [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, 0], [-1, 1], [1, -1], [1, 1]];
/** The knockback slide: exact move, delay 0, 29 cycles, seq 1114 (R 91 t8127, t8199, t8203, t8273; 3282 t5427, t5452). */
export const KNOCK_SLIDE = 29;

/** Death seq to despawn (R 91: 9941 t8286, kill message t8291). W: respawn 50 ticks (the sim ends the fight at the despawn). */
export const DESPAWN_AFTER_DEATH = 5;

// ---- geometry ----

export const chebyshev = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const sameTile = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
export const key = (t: Tile): string => `${t.x},${t.y}`;
export const centreOf = (sw: Tile): Tile => ({ x: sw.x + (BOSS_SIZE >> 1), y: sw.y + (BOSS_SIZE >> 1), plane: sw.plane });
export function underBoss(sw: Tile, t: Tile): boolean {
  return t.x >= sw.x && t.x < sw.x + BOSS_SIZE && t.y >= sw.y && t.y < sw.y + BOSS_SIZE;
}
export const inRegion = (t: Tile): boolean => t.x >= BASE_X && t.x < BASE_X + 64 && t.y >= BASE_Y && t.y < BASE_Y + 64;

/** Tiles on the straight line from a to b, both ends left out (Bresenham). */
export function lineBetween(a: Tile, b: Tile): Tile[] {
  const out: Tile[] = [];
  let x = a.x;
  let y = a.y;
  const dx = Math.abs(b.x - a.x);
  const dy = -Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1;
  const sy = a.y < b.y ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    if (x === b.x && y === b.y) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
    if (x === b.x && y === b.y) break;
    out.push({ x, y, plane: a.plane });
  }
  return out;
}

/** A homing spike's step: along the longer axis (W: never diagonally), x on a tie. */
export function homingStep(from: Tile, to: Tile): Tile {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return from;
  if (Math.abs(dx) >= Math.abs(dy)) return { ...from, x: from.x + Math.sign(dx) };
  return { ...from, y: from.y + Math.sign(dy) };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 9938 NPC_MUSPAH_SPAWN_01, 9939 NPC_MUSPAH_DEATH_01). */
export const STAGE_SEQ = { spawn: 9938, despawn: 9939 } as const;
