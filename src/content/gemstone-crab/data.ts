// Gemstone Crab numbers (docs/bosses/gemstone-crab.md). Sources: [R242 t<n>] = replays/bosses/OSRS-GemstoneCrab
// (rev 242, three lives, transcript tick n), [R237 t<n>] = replays/community/sailing/main/OSRS-Sailing-1098-rev237-
// LeaguesVI (the recorder in melee at the north and east mines), [W] = the wiki page Gemstone Crab (fetched 2026-12-11),
// [CACHE] = cache dumps (npc 14779 / 14780, seqs, spotanims, loc 32740). UNVERIFIED = neither gives it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

export const NPC_ID = 14779;
export const SHELL_ID = 14780;
/** 5x5, def scale 128, cache hp 300 [CACHE]; W "Size 5x5", "Combat level 160". */
export const SIZE = 5;
export const COMBAT_LEVEL = 160;

/**
 * Seqs [CACHE names, R242]: stand 12480 (def), spawn 12481 (t802, t1918), burrow 12482 (t773, t1889), attack 12483
 * (every swing); the shell stands on 12485 (def of 14780). All five crab seqs are skeletal 2434 [CACHE].
 */
export const SEQ = { stand: 12480, spawn: 12481, burrow: 12482, attack: 12483 } as const;
export const SHELL_SEQ = { stand: 12485 } as const;

/** Spotanims [R242]: 3454 on the crab with the spawn seq (t802) and the burrow seq (t773); 3452 on the shell (t777). */
export const SPOT = { burst: 3454, shell: 3452 } as const;
/** Shell idle spot again 13 ticks after the first [R237 t8554 -> t8567], then every 14 [UNVERIFIED]. */
export const SHELL_SPOT_FIRST = 13;
export const SHELL_SPOT_EVERY = 14;

/** Invisible 5x5 blocking loc added on the crab's tile 2 ticks into the burrow [R237 t8550 -> t8552, shape 10]. */
export const BLOCKER_LOC = 32740;

/**
 * The three mines: crab SW tile [R242 npc adds t0, t802, t1918], its spawn facing (JAU11) [R242 spawnangle south
 * t802 east mine, east t1918 south mine; north mine south UNVERIFIED], the shell's facing [R242 t777 north mine
 * east, t1893 east mine north; south mine UNVERIFIED], where the player starts (a side tile the crab targeted
 * from: north mine (1275,3170) [R242 t0..t759], east mine (1352,3115) [R242 t805..]; south mine UNVERIFIED) and the
 * map squares drawn (crab region + the one beside it within view).
 */
export interface Site {
  readonly id: 'North' | 'East' | 'South';
  readonly crab: Tile;
  readonly crabFace: number;
  readonly shellFace: number;
  readonly start: Tile;
  readonly regions: readonly number[];
}
export const SITES: readonly Site[] = [
  { id: 'North', crab: t(1271, 3171), crabFace: 0, shellFace: 1536, start: t(1273, 3170), regions: [4913, 5169] },
  { id: 'East', crab: t(1351, 3110), crabFace: 0, shellFace: 1024, start: t(1353, 3115), regions: [5424, 5168] },
  { id: 'South', crab: t(1238, 3041), crabFace: 1536, shellFace: 0, start: t(1243, 3043), regions: [4911] },
];
export const siteOf = (id: unknown): Site => SITES.find((s) => s.id === id) ?? SITES[0]!;

/**
 * Lifetime = the HUD's base hp (varbit 6100), one tick per point: 936, 1084, 953 [R242 t1, t805, t1925], 918, 967
 * [R237]; W "approximately 10 minutes". The roll range 900..1100 is UNVERIFIED (it spans every recorded value).
 */
export const LIFETIME = { min: 900, max: 1100 } as const;
/** Practice length (a sim shortcut, not a game value). */
export const SHORT_LIFETIME = 100;

/**
 * The crab wakes 3 ticks after its spawn seq: it faces its first target then (t802 -> t805 [R242]; t8579 -> t8583
 * [R237]) and the HUD starts counting down (base - (age - 3): 1082 at t807, 949 of 953 at t1925 [R242]).
 */
export const WAKE = 3;
/** First swing 3 ticks after the crab picks a target [R242 t805 -> t808, t240 -> t243]. */
export const FIRST_ATTACK_DELAY = 3;
/** Crush, max hit 1, 7 ticks [W]; every recorded gap inside a life is 7 [R242 260 of 265, R237 234 of 238]. */
export const ATTACK_SPEED = 7;
export const MAX_HIT = 1;
/** The hit lands on the attack seq tick [R237: 28 of 28 splats on the recorder, 27 blocks and one 1]. */
export const HIT_DELAY = 0;

/**
 * Retarget roll: the face target changes 24 or 30 ticks apart [R242 face lines: 19 gaps of 24, 10 of 30, the rest
 * sums of them]; 3 in 5 is 24 (UNVERIFIED ratio). With one player it re-picks the same player.
 */
export const RETARGET = { short: 24, long: 30, shortChance: 3 / 5 } as const;

/**
 * Reach: a player within 1 tile of the footprint or under it is a target [R242: every face target stood on a side
 * tile; the one that stepped 2 tiles out (t231) got no swing until a new pick at t240], except on the centre
 * tile [W Mechanics: "safe from attacks from all sides"].
 */
export function inReach(p: Tile, crab: Tile): boolean {
  if (p.plane !== crab.plane) return false;
  const dx = p.x - crab.x, dy = p.y - crab.y;
  if (dx < -1 || dx > SIZE || dy < -1 || dy > SIZE) return false;
  return !(dx === (SIZE >> 1) && dy === (SIZE >> 1));
}

/** Under the footprint: shoved out at the burrow [W Mechanics]. */
export const isUnder = (p: Tile, crab: Tile): boolean =>
  p.plane === crab.plane && p.x - crab.x >= 0 && p.x - crab.x < SIZE && p.y - crab.y >= 0 && p.y - crab.y < SIZE;

/** The nearest tile just outside the footprint (ties west, then south, then east) [UNVERIFIED rule]. */
export function pushOutTile(p: Tile, crab: Tile): Tile {
  const lx = p.x - crab.x, ly = p.y - crab.y;
  const west = lx + 1, east = SIZE - lx, south = ly + 1, north = SIZE - ly;
  const best = Math.min(west, east, south, north);
  if (best === west) return { ...p, x: crab.x - 1 };
  if (best === south) return { ...p, y: crab.y - 1 };
  if (best === east) return { ...p, x: crab.x + SIZE };
  return { ...p, y: crab.y + SIZE };
}

/**
 * End of a life [R242 t764..t773, t1880..t1889]: at 9 the bar drops to 5 for 4 ticks, then 0 for 4 ticks while
 * the crab still swings (t771), then the burrow seq at age base + 3.
 */
export const HOLD_FROM = 9;
export const HOLD_AT = 5;
export const HOLD_TICKS = 4;
export const ZERO_TICKS = 4;

/**
 * Burrow timeline, ticks after the burrow seq: messages and the blocking loc at 2 [R242 t775, R237 t8552], the
 * crab gone and its shell up at 4 with the eligibility message [R242 t777, t1893; R237 t8554].
 */
export const BURROW_MESSAGES = 2;
export const SHELL_SPAWN = 4;

/** Wiki stats [W]: every level 1 and every bonus 0, "effectively infinite hitpoints" (hp is the lifetime here). */
export function combat(lifetime: number): NpcCombat {
  return {
    hitpoints: lifetime, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
    attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
    defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 },
    rangedDefence: { light: 0, standard: 0, heavy: 0 },
    attackSpeed: ATTACK_SPEED,
  };
}

export function crabSpawn(site: Site, lifetime: number): NpcSpawn {
  return {
    npcId: NPC_ID, name: 'Gemstone Crab', combatLevel: COMBAT_LEVEL, tile: site.crab, size: SIZE, standSeq: SEQ.stand, walkSeq: -1,
    orientation: site.crabFace, combat: combat(lifetime), boss: true,
    // W Immunities: freeze 100% resistance.
    freezable: false,
  };
}

export function shellSpawn(site: Site): NpcSpawn {
  return {
    npcId: SHELL_ID, name: 'Gemstone Crab Shell', combatLevel: 0, tile: site.crab, size: SIZE, standSeq: SHELL_SEQ.stand, walkSeq: -1,
    orientation: site.shellFace, combat: combat(1), attackable: false, freezable: false,
  };
}

/** Chat lines [R242 t775, t777; W Rewards]. */
export const MSG = {
  burrow: 'The gemstone crab burrows away, leaving a piece of its shell behind.',
  eligible: 'You gained enough understanding of the crab to mine from its remains.',
  notEligible: 'Your understanding of the gemstone crab is not great enough to mine its shell.',
  pushed: 'The burrowing crab forces you out of its way.',
} as const;

/** HUD hp `age` ticks after the spawn seq (see WAKE and HOLD_FROM). */
export function timerHp(age: number, lifetime: number): number {
  const hold = lifetime + WAKE - HOLD_FROM;
  if (age < WAKE) return lifetime;
  if (age <= hold) return lifetime - (age - WAKE);
  if (age <= hold + HOLD_TICKS) return HOLD_AT;
  return 0;
}

/** Age of the burrow seq: base + 3 [R242 spawn t802, base 1084, burrow t1889]. */
export const burrowAge = (lifetime: number): number => lifetime + WAKE - HOLD_FROM + 1 + HOLD_TICKS + ZERO_TICKS;

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 12482 CRAB_BOSS_DEATH). */
export const STAGE_SEQ = { despawn: 12482 } as const;
