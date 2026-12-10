// The Phantom Muspah, the Secrets of the North boss in the Ghorrock Dungeon (docs/bosses/phantom-muspah.md). Every
// id, tile, stat and timing with its source: W = the OSRS wiki ("Phantom Muspah" infobox per version,
// "Phantom Muspah/Strategies"), C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim / loc defs),
// R = the recordings' kill index (replays/community/bosses/OSRS-Muspah-1762-rev227-LeaguesV, 50 kills; no tick
// transcript of them yet). UNVERIFIED = no recording tick or wiki number backs it: every timing below is one.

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
/** South-west tile of its jump to the middle before the shockwave (UNVERIFIED). */
export const ARENA_CENTRE = local(29, 31);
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

/** Synths: [id, delay in cycles] (UNVERIFIED: no recorded tick checked yet). */
export const SOUND = {
  melee: 6674, rangedCast: [[6705, 2], [6787, 21], [6692, 22]], rangedLand: 6774,
  magicCast: [[6731, 2], [6680, 3], [6813, 11], [6662, 22], [6846, 80], [6843, 81], [6802, 83], [6753, 87], [6685, 88]],
  magicThrow: [6730, 24], teleportJump: 6820, spikes: 6780, rumble: 1678, spikeStep: 6723, smash: 6817, soulSplit: 5237,
  shieldDown: 6805, orbExplode: 6815,
} as const;

export const MESSAGES = {
  darkness: '<col=a53fff>The Phantom Muspah floods the room with darkness...</col>',
  mitigate: "<col=e00a19>The Phantom Muspah's</col> <col=00ffff>prayer shield</col> <col=e00a19>mitigates regular damage.</col>",
  // R: the line on both recorded deaths; its colour is UNVERIFIED (left plain).
  corrupted: 'You have been corrupted!',
} as const;

// ---- stats (W infobox; C levels att 280, def 200, str 280, hp 850, ranged 280, magic 150) ----

export const BOSS_HP = 850;
/** W: the shield has 75 hitpoints (C: 12079's hp level is 75). */
export const SHIELD_HP = 75;

const RANGED_DEFENCE = { stab: 185, slash: 134, crush: 120, magic: 437, ranged: 56 } as const;
/** W Melee version: the same melee defence, magic +34, ranged +261. */
const MELEE_DEFENCE = { stab: 185, slash: 134, crush: 120, magic: 34, ranged: 261 } as const;

function combat(attackSpeed: number, defenceBonus: NpcCombat['defenceBonus'], ranged = 280, magic = 150): NpcCombat {
  return {
    hitpoints: BOSS_HP, attack: 280, strength: 280, defence: 200, ranged, magic, defenceBonus, attackBonus: 393,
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

/** UNVERIFIED timings of a swap: 9936 on the splat of the hit that crosses the line, the form change a tick later. */
export const SWAP = { transformAfter: 1, firstAttack: { ranged: 6, melee: 5 }, meleeMoveAfter: 4, settle: 2 } as const;

// ---- attacks ----

/** UNVERIFIED: spawn seq to the first attack; spawn seq to the Melee form's first step. */
export const FIRST_ATTACK = 7;
export const SPAWN_MOVE_AFTER = 6;

/** W: magic about one turn in five (one in four after the shield); UNVERIFIED: never twice running. */
export const MAGIC_CHANCE = { normal: 5, postShield: 4 } as const;

/** Attack seq to hitsplat (UNVERIFIED): ranged 2 ticks, magic 4 (its prayer read 3), melee 1. */
export const HIT_TICKS = { ranged: 2, magic: 4, magicPrayer: 3, melee: 1 } as const;
/** UNVERIFIED: the magic orb leaves 2 ticks after the charge seq. */
export const MAGIC_LAUNCH = 2;

/**
 * W: Protect from Missiles, read as the shot starts, reduces the ranged hit instead of blocking it.
 * UNVERIFIED: to a fifth.
 */
export const RANGED_PRAYED_FRACTION = 0.2;

/** Flights (UNVERIFIED): start cycle, heights (wire units), slope, progress; end cycle by distance from its centre. */
export const FLIGHT = {
  ranged: { start: 26, startHeight: 128, endHeight: 100, slope: 5, progress: 34 },
  magic: { start: 24, startHeight: 400, endHeight: 96, slope: 5, progress: 30 },
  soulSplit: { start: 0, end: 60, startHeight: 120, endHeight: 190, slope: 5, progress: 0 },
} as const;
export const rangedEnd = (tiles: number): number => Math.max(60, 42 + 2 * tiles);
export const magicEnd = (tiles: number): number => Math.max(54, 36 + 2 * tiles);
/** Impact spot height on the player (UNVERIFIED). */
export const IMPACT_HEIGHT = 124;

/**
 * W: corruption from a damaging magic hit drains 3, 6 and 9 prayer points every 6 seconds (10 ticks).
 * UNVERIFIED: the first drain 10 ticks after the splat.
 */
export const CORRUPTION = { interval: 10, drains: [3, 6, 9] } as const;

// ---- specials (W: at 75% and 50% health, by the form it spawned in) ----

export const SPECIAL_HP = [650, 450] as const;
/** W: "less than 127" starts the shockwave; UNVERIFIED: at 127 or below. */
export const SHIELD_TRIGGER_HP = 127;

/** Lightning clouds, ticks from the 9928 seq (UNVERIFIED): its form change, 19 jumps, back, the special over. */
export const TELEPORT = { transform: 3, firstJump: 4, jumps: 19, back: 23, over: 25, attackSpeed: 5, nextAttack: 3 } as const;
/** Its 19 jump tiles (south-west tile, region-local; UNVERIFIED) and where it lands at the end. */
export const TELEPORT_TILES: readonly Tile[] = [
  [38, 33], [24, 39], [29, 25], [36, 39], [22, 33], [35, 27], [30, 38], [23, 26],
  [38, 33], [24, 39], [29, 25], [36, 39], [22, 33], [35, 27], [30, 38], [23, 26],
  [38, 33], [24, 39], [29, 25],
].map(([x, y]) => local(x!, y!));
export const TELEPORT_END = local(36, 39);

/** Clouds spawned on each jump (region-local; UNVERIFIED). */
export const CLOUD_TILES: readonly (readonly Tile[])[] = [
  [[36, 32]], [[30, 37], [30, 38]], [[34, 26], [32, 24]], [[34, 38], [35, 37], [34, 37]], [[23, 38], [21, 36], [25, 32]],
  [[33, 33], [34, 33], [33, 32]], [[29, 36]], [], [[36, 32]], [[29, 37], [30, 37]], [[33, 29], [32, 24]], [[35, 37], [34, 37]],
  [[21, 36], [25, 38], [24, 32]], [[34, 33], [33, 33]], [[29, 36]], [], [[36, 32]], [[30, 38], [29, 37], [30, 37]], [[27, 25], [34, 26]],
].map((list) => list.map(([x, y]) => local(x!, y!)));
/** Cloud step direction on jump i (UNVERIFIED): W, NE, NW, SE, SW, S, N, E, then round again. */
const CLOUD_DIRS: readonly (readonly [number, number])[] = [[-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, -1], [0, 1], [1, 0]];
export const cloudDir = (jump: number): readonly [number, number] => CLOUD_DIRS[jump % CLOUD_DIRS.length]!;
/** A cloud waits a tick, then moves a tile a tick for 20 ticks (UNVERIFIED); W: up to 20 damage on contact. */
export const CLOUD = { wait: 2, steps: 20, minHit: 12, maxHit: 20 } as const;

/** Homing spikes (W): 1 tile per 2 ticks, never diagonally, stopped by idle spikes, harden after 34 ticks; 2-4 of them. */
export const HOMING = { interval: 2, duration: 34, max: 4, minDistance: 4, nextAttack: 3 } as const;

/** The shockwave, ticks from the 9928 seq (UNVERIFIED): jump to the middle, charge, the wave, the shield. */
export const SHOCKWAVE = { jump: 2, charge: 4, wave: 9, shield: 12, minHit: 40, maxRadius: 14 } as const;

/** W: the shield loses 2 after each attack (UNVERIFIED: after each of the boss's attacks); Smite takes a quarter of a hit. */
export const SHIELD_DRAIN = { perAttack: 2, smiteFraction: 0.25 } as const;
/** W: Soul Split heals it for half the damage it deals, rounded down. */
export const SOUL_SPLIT = 0.5;
/** W: after the shield, spikes every four attacks. */
export const POST_SHIELD_SPIKES_EVERY = 4;

// ---- spikes ----

/** Spawn-time spikes: two of these tiles (region-local; UNVERIFIED). */
export const INITIAL_SPIKES: readonly Tile[] = [
  [22, 44], [21, 43], [36, 44], [36, 23], [38, 42], [40, 44], [41, 43], [41, 30], [20, 41], [38, 24], [20, 25],
  [40, 26], [19, 26], [42, 41], [25, 24], [40, 25], [20, 38], [20, 29], [22, 23], [24, 43], [19, 28],
].map(([x, y]) => local(x!, y!));
/** W: each batch puts one on the player's tile; UNVERIFIED: and one beside each spike (first free of S, N, E, W). */
export const SPIKE_GROWTH: readonly (readonly [number, number])[] = [[0, -1], [0, 1], [1, 0], [-1, 0]];
/** Warning to rising loc to spike (UNVERIFIED, ticks). */
export const SPIKE_RISE = { loc: 1, spike: 2 } as const;
/** W: a spike knocks the player back and heals it ~75% of the damage; UNVERIFIED: 10-15 damage, heal (4d + 4) / 5. */
export const SPIKE_HIT = { minHit: 10, maxHit: 15 } as const;
export const spikeHeal = (damage: number): number => Math.floor((damage * 4 + 4) / 5);
/** Knockback: first clear tile of SW, W, S, N, E, NW, SE, NE (UNVERIFIED). */
export const KNOCKBACK: readonly (readonly [number, number])[] = [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, 0], [-1, 1], [1, -1], [1, 1]];

/** UNVERIFIED: death seq to despawn. W: respawn 50 ticks (the sim ends the fight at the despawn). */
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
