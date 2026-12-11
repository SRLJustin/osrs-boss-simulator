// Chaos Fanatic numbers (docs/bosses/chaos-fanatic.md). No recording of the fight exists. Sources: [W] = the wiki as
// fetched 2026-12-11 (Chaos_Fanatic oldid 15418708, Chaos_Fanatic/Strategies oldid 15411795, Transcript:Chaos_Fanatic
// oldid 15284162, Ranged_magic oldid 14995366); [CACHE] = the default cache via a SIM_NET dump; [MAP] = collision built
// from regions 11836 / 11835; [REC] = replays/community/clues/OSRS-Clues-3930-rev236 t296-302 (he stands idle, no fight);
// [REC2] = replays/community/agility/DraynorVillage/OSRS-Agility-DraynorVillage-20261108T0851-rev242 t18693-18698,
// t21465-21468, t21940-21945 (passing by, no fight).
// UNVERIFIED = no recording and no wiki number: a value that plays the fight, to be measured from a recording.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map squares [CACHE]: his start (2979, 3844) is 4 tiles from the south edge of 11836, so 11835 is drawn too. */
export const REGION = 11836;
export const REGION_SOUTH = 11835;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

export const NPC = { boss: 6619 } as const;
/** Size 1, level 202, def scale 128 [CACHE] = [W] infobox. */
export const SIZE = 1;

/**
 * Seqs: stand 2770 and walk 2769 (the drunk player stand / walk) [CACHE def]. The cast 811 (human casting), the block
 * 424 (human unarmed block) and the death 836 (human death) are UNVERIFIED: same skeleton as the stand, no recording.
 */
export const SEQ = { stand: 2770, walk: 2769, cast: 811, defend: 424, death: 836 } as const;

/**
 * Spotanims [CACHE names]: 554 the red bolt (the chaos elemental's confusion travel), 551 the green orb of the explosion
 * and the disarm (madness travel), 552 the explosion on the centre tile (madness impact), 157 on the two outer tiles
 * (fire wave impact), 305 the red bolt hitting the player. Which gfx lands where is UNVERIFIED.
 */
export const SPOT = { bolt: 554, orb: 551, centreBurst: 552, outerBurst: 157, boltImpact: 305 } as const;

/**
 * Levels [CACHE] = [W] infobox: 225 hp, 1 attack, 1 strength, 220 defence, 1 ranged, 200 magic.
 * The wiki's attack style is "Ranged magic" [W Ranged_magic]: Protect from Magic blocks it, the player defends with
 * Defence + ranged defence bonus. The bolt rolls his Magic (200, +0 magic attack) against that (`defenceStyle`).
 */
export const COMBAT: NpcCombat = {
  hitpoints: 225, attack: 1, strength: 1, defence: 220, ranged: 1, magic: 200,
  // [W] Aggressive stats: +0 attack, +0 magic, +75 ranged.
  attackBonus: 0, attackBonuses: { melee: 0, ranged: 75, magic: 0 },
  // [W] Melee defence +260 / +260 / +250, magic +280; ranged +80 light, +50 standard (since 25 June 2025), +80 heavy.
  defenceBonus: { stab: 260, slash: 260, crush: 250, magic: 280, ranged: 50 },
  rangedDefence: { light: 80, standard: 50, heavy: 80 },
  attackSpeed: 2,
};

/** [W] attack speed 2 ticks, every attack alike. */
export const ATTACK_SPEED = 2;
/** He attacks on the tick after the fight starts (he is aggressive [W]). UNVERIFIED. */
export const FIRST_ATTACK = 1;
/** Tiles he casts from, edge to edge with line of sight. He never walks to the player. UNVERIFIED. */
export const RANGE = 10;
/**
 * [W] max hits 21 (the red bolt) and 31 (the explosion, the infobox's "Special attack"). The disarm deals no damage:
 * the wiki says a full inventory negates it "entirely", which a hit could not be.
 */
export const MAX_HIT = { bolt: 21, explosion: 31 } as const;

/**
 * Attack choice [W Fight overview]: 10/15 red bolt, 4/15 explosion, 1/15 disarm; after an explosion the next 12
 * attacks are red bolts (24 ticks). The fight starts with no cooldown.
 */
export const CHOICE = { of: 15, bolt: 10, explosion: 4, disarm: 1 } as const;
export const EXPLOSION_COOLDOWN = 12;

/**
 * Flights, all UNVERIFIED: the bolt leaves at cycle 55 and lands at 84 + 5 per tile, the orbs leave at 55 and land at
 * 115 + 5 per tile (the wiki calls them slow); heights 168 -> 120, slope 11 (bolt) / 39 (orbs), progress 32.
 */
export const BOLT = { start: 55, base: 84, perTile: 5, startHeight: 168, endHeight: 120, slope: 11, progress: 32 } as const;
export const ORB = { start: 55, base: 115, perTile: 5, startHeight: 168, endHeight: 120, slope: 39, progress: 32 } as const;
export const boltEnd = (d: number): number => BOLT.base + BOLT.perTile * d;
export const orbEnd = (d: number): number => ORB.base + ORB.perTile * d;
/** Ticks from the cast to the hit: floor(end / 30), the rule recorded for other npcs' flights. UNVERIFIED for him. */
export const landTicks = (end: number): number => Math.max(1, Math.floor(end / 30));

/**
 * The explosion [W]: three orbs, one always on the player's tile at the cast. The other two land on two tiles next to
 * it, in an L (one of four turns, chosen at random). UNVERIFIED: the L, and a hit of 0..31 that ignores prayer and
 * accuracy when the player is on any of the three tiles as they land.
 */
export const L_SHAPES: readonly (readonly [readonly [number, number], readonly [number, number]])[] = [
  [[1, 0], [0, 1]],
  [[0, -1], [1, 0]],
  [[-1, 0], [0, -1]],
  [[-1, 0], [0, 1]],
];

/** [W Transcript]: one of these on every attack, at random. */
export const SHOUTS = [
  'BURN!',
  'WEUGH!',
  'Devilish Oxen Roll!!',
  'All your wilderness are belong to them!',
  'AhehHeheuhHhahueHuUEehEahAH!',
  'I shall call him squidgy and he shall be my squidgy!!',
] as const;

/**
 * [W Fight overview, Strategies] the disarm takes the weapon off into the inventory; a full inventory stops it. The
 * chat line is UNVERIFIED.
 */
export const DISARM_MESSAGE = 'The Chaos Fanatic disarms you!';

/** Gone 2 ticks after the death seq starts (UNVERIFIED); [W] respawn 15 ticks after (the sim ends the fight). */
export const DESPAWN = 2;

/**
 * West of the Lava Maze [W]. Out of combat he wanders x 2976..2982, y 3844..3845 [REC, REC2]; the sim starts him on
 * (2979, 3844), the middle of that range, where he stood facing east [REC2 t21940] (the wiki's map pin is (2979, 3848)).
 * Open ground all round [MAP]; the player starts 6 tiles north with a clear line of sight [MAP].
 */
export const BOSS_START = t(2979, 3844);
export const PLAYER_START = t(2979, 3850);

export function bossSpawn(): NpcSpawn {
  return {
    npcId: NPC.boss, name: 'Chaos Fanatic', combatLevel: 202, tile: BOSS_START, size: SIZE,
    // [REC2] spawnangle=east on that tile.
    standSeq: SEQ.stand, walkSeq: SEQ.walk, orientation: 1536, combat: COMBAT, boss: true,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 803 HUMAN_SMOKEPUFF_TELE_APPEAR, 804 HUMAN_SMOKEPUFF_TELE_DISAPPEAR). */
export const STAGE_SEQ = { spawn: 803, despawn: 804 } as const;
