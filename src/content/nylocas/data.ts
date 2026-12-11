// The Nylocas (Theatre of Blood, room 3) numbers. Every value cites docs/bosses/nylocas.md by section; [REC] values
// come from the recorded normal-mode rooms listed there, [CACHE] from the npc / seq / loc defs, [W] from the wiki
// (Nylocas Vasilias oldid 15366394, Theatre of Blood/Strategies oldid 15429530, its /Nylocas oldid 15376146),
// UNVERIFIED = no recording or wiki source.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square 13122; the floor is cache plane 1 (bridge tiles), drawn as the transcripts' plane 0 (nylocas.md 1). */
export const REGION = 13122;
export const PLANE = 1;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** Party size labels of the setup choice, index + 1 = players. */
export const PARTY_LABELS = ['Solo', 'Duo', 'Trio', '4-man', '5-man'] as const;
export type Style = 'melee' | 'ranged' | 'magic';
export const STYLES: readonly Style[] = ['melee', 'ranged', 'magic'];
export const ROLE_LABELS = ['Melee', 'Ranged', 'Magic'] as const;

// ---- ids [CACHE] (nylocas.md 0) ----

/** Wave nylos by size and style: incoming (walk to a pillar) and fighting (attack players). */
export const NYLO = {
  incoming: { small: { melee: 8342, ranged: 8343, magic: 8344 }, big: { melee: 8345, ranged: 8346, magic: 8347 } },
  fighting: { small: { melee: 8348, ranged: 8349, magic: 8350 }, big: { melee: 8351, ranged: 8352, magic: 8353 } },
} as const;
/** Nylocas Vasilias: the drop-in form, then one form per style. */
export const BOSS = { spawning: 8354, melee: 8355, magic: 8356, ranged: 8357 } as const;
/** The invisible size-3 npc that carries each pillar's health bar. */
export const PILLAR_NPC = 8358;
export const ALL_NPCS: readonly number[] = [
  ...Object.values(NYLO.incoming.small), ...Object.values(NYLO.incoming.big), ...Object.values(NYLO.fighting.small),
  ...Object.values(NYLO.fighting.big), ...Object.values(BOSS), PILLAR_NPC,
];

/** Stand / walk seqs per style [CACHE]: melee 8002 / 8003, ranged 7993 / 7997, magic 7988 / 7987. */
export const MOVE_SEQ: Readonly<Record<Style, { stand: number; walk: number }>> = {
  melee: { stand: 8002, walk: 8003 }, ranged: { stand: 7993, walk: 7997 }, magic: { stand: 7988, walk: 7987 },
};
/** Pillar attack seqs [REC 3,891 attacks]: each style's melee swing at a pillar. */
export const PILLAR_ATTACK_SEQ: Readonly<Record<Style, number>> = { melee: 8004, ranged: 8001, magic: 7990 };
/** Attack seqs at players (aggressive nylos and the boss) [REC]. */
export const ATTACK_SEQ: Readonly<Record<Style, number>> = { melee: 8004, ranged: 7999, magic: 7989 };
/** Death seqs (big nylos and the boss) [REC 8005 / 7991 / 7998]. */
export const DEATH_SEQ: Readonly<Record<Style, number>> = { melee: 8005, ranged: 7998, magic: 7991 };
/** The boss's drop-in seq on the spawning form [REC]. */
export const SPAWN_SEQ = 8075;
export const ALL_SEQS: readonly number[] = [
  ...STYLES.flatMap((s) => [MOVE_SEQ[s].stand, MOVE_SEQ[s].walk, PILLAR_ATTACK_SEQ[s], ATTACK_SEQ[s], DEATH_SEQ[s]]), SPAWN_SEQ,
];

/** Spotanims [REC]: death and detonation map anims per style, projectiles, the wrong-style shield. */
export const SPOT = {
  death: { melee: 1562, ranged: 1563, magic: 1564 },
  detonate: { melee: 1565, ranged: 1566, magic: 1567 },
  shielded: 1558,
  /** Aggressive nylo ranged: small 1559 (size1), big 1560 (sizemid) [REC 35 / 27 shots]; the boss's 1561 (size2). */
  rangedSmall: 1559,
  rangedBig: 1560,
  bossRanged: 1561,
  magicSmall: 1381,
  magicBig: 1609,
  bossMagic: 1610,
} as const;
export const ALL_SPOTS: readonly number[] = [
  ...Object.values(SPOT.death), ...Object.values(SPOT.detonate), SPOT.shielded, SPOT.rangedSmall, SPOT.rangedBig, SPOT.bossRanged,
  SPOT.magicSmall, SPOT.magicBig, SPOT.bossMagic,
];
/** Death sound at the dead nylo's tile, range 5 [REC 1,141 sound_area]. */
export const SOUND = { death: 3980 } as const;
export const DEATH_SOUND_RANGE = 5;

// ---- room (nylocas.md 1) ----

/** Pillar south-west tiles [REC]; each pillar is size 3 [CACHE npc 8358, loc 32862]. */
export type PillarId = 'NW' | 'NE' | 'SW' | 'SE';
export const PILLARS: Readonly<Record<PillarId, Tile>> = { NW: t(3289, 4253), NE: t(3300, 4253), SW: t(3289, 4242), SE: t(3300, 4242) };
export const PILLAR_IDS: readonly PillarId[] = ['NW', 'NE', 'SW', 'SE'];
export const PILLAR_SIZE = 3;
/** Room floor box (map dump, plane 1): x 3289..3302, y 4242..4255 with the pillars in its corners. */
export const ROOM = { x0: 3289, x1: 3302, y0: 4242, y1: 4255 } as const;
export const inRoom = (p: Tile): boolean => p.x >= ROOM.x0 && p.x <= ROOM.x1 && p.y >= ROOM.y0 && p.y <= ROOM.y1;
/** Player start: the middle of the room (the north corridor enters at x 3294..3297). */
export const PLAYER_START = t(3295, 4251);

/** Lanes: where wave nylos appear (south-west tile) and the step they walk in by [REC]. */
export type Lane = 'WN' | 'WS' | 'SW' | 'SE' | 'ES' | 'EN' | 'W' | 'S' | 'E';
export const LANE_TILE: Readonly<Record<Lane, Tile>> = {
  WN: t(3281, 4249), WS: t(3281, 4248), SW: t(3295, 4233), SE: t(3296, 4233), ES: t(3310, 4248), EN: t(3310, 4249),
  W: t(3281, 4248), S: t(3295, 4233), E: t(3309, 4248),
};
export const LANE_STEP: Readonly<Record<Lane, { dx: number; dy: number }>> = {
  WN: { dx: 1, dy: 0 }, WS: { dx: 1, dy: 0 }, W: { dx: 1, dy: 0 }, EN: { dx: -1, dy: 0 }, ES: { dx: -1, dy: 0 }, E: { dx: -1, dy: 0 },
  SW: { dx: 0, dy: 1 }, SE: { dx: 0, dy: 1 }, S: { dx: 0, dy: 1 },
};
/** A lane nylo walks 9 tiles, one a tick from spawn + 1, to the room edge (W x 3290, E x 3301, S y 4242) [REC]. */
export const LANE_STEPS = 9;
/** Lane tiles the player cannot walk on (map settings bit 1 on plane 1): W x 3280..3289, E 3302..3311, S y 4233..4242. */
export function laneTiles(): Tile[] {
  const out: Tile[] = [];
  for (let x = 3280; x <= 3289; x++) for (const y of [4248, 4249]) out.push(t(x, y));
  for (let x = 3302; x <= 3311; x++) for (const y of [4248, 4249]) out.push(t(x, y));
  for (let y = 4233; y <= 4242; y++) for (const x of [3295, 3296]) out.push(t(x, y));
  return out;
}

// ---- waves (nylocas.md 2) ----

/**
 * One wave nylo: lane, big, styles (spawn; then +5, +7 for a flasher; then +26 when it lives that long), aggressive,
 * target pillar (null for an aggressive one). [REC] majority of 7 normal rooms per entry; see nylocas.md 2.2.
 */
export type WaveEntry = readonly [lane: Lane, big: boolean, styles: readonly Short[], aggro: boolean, pillar: PillarId | null];
type Short = 'me' | 'ra' | 'ma';
export const SHORT: Readonly<Record<Short, Style>> = { me: 'melee', ra: 'ranged', ma: 'magic' };
/** Style changes of a flasher, ticks after its spawn [REC]. */
export const FLASH_AT: readonly number[] = [0, 5, 7, 26];

export const WAVES: readonly (readonly WaveEntry[])[] = [
  /*  1 */ [['EN', false, ['me'], false, 'NW'], ['SE', false, ['ma'], false, 'NE'], ['WS', false, ['ra'], true, null]],
  /*  2 */ [['ES', false, ['ra'], false, 'NE'] /* pillar inferred */, ['SW', false, ['me'], true, null], ['WN', false, ['ma'], false, 'NE']],
  /*  3 */ [['EN', false, ['ma'], true, null], ['SE', false, ['ra'], false, 'SE'], ['WS', false, ['me'], false, 'NE']],
  /*  4 */ [['ES', false, ['me'], false, 'NE'], ['S', true, ['ma'], false, 'SW'], ['WN', false, ['ra'], false, 'NW']],
  /*  5 */ [['EN', false, ['ma'], false, 'NE'], ['SE', false, ['me'], false, 'SE'], ['W', true, ['ra'], false, 'SW']],
  /*  6 */ [['E', true, ['me'], false, 'SE'], ['SW', false, ['ra'], false, 'SW'] /* pillar inferred */, ['WN', false, ['ma'], false, 'NE']],
  /*  7 */ [['EN', false, ['me'], false, 'NW'], ['S', true, ['ra'], true, null], ['SE', false, ['ma'], false, 'NE']],
  /*  8 */ [['ES', false, ['ra'], false, 'NE'] /* pillar inferred */, ['SW', false, ['me'], false, 'NW'], ['W', true, ['ma'], true, null]],
  /*  9 */ [['EN', false, ['ma'], false, 'NW'], ['W', true, ['ra'], true, null], ['WS', false, ['me'], false, 'NE']],
  /* 10 */ [['E', true, ['ra'], false, 'NE'], ['EN', false, ['ra'], true, null], ['SE', false, ['ra'], false, 'SE'], ['SW', false, ['ra'], false, 'SW'], ['WN', false, ['ra'], false, 'NW'], ['WS', false, ['ra'], true, null]],
  /* 11 */ [['EN', false, ['ma'], true, null], ['ES', false, ['ma'], false, 'NE'], ['SE', false, ['ma'], false, 'SE'], ['SW', false, ['ma'], false, 'SW'], ['W', true, ['ma'], true, null]],
  /* 12 */ [['EN', false, ['me'], true, null], ['ES', false, ['me'], false, 'NE'], ['S', true, ['me'], false, 'SW'], ['WN', false, ['me'], false, 'NW'], ['WS', false, ['me'], true, null]],
  /* 13 */ [['E', true, ['me'], true, null], ['SE', false, ['ra'], false, 'SE'], ['SW', false, ['me'], false, 'SW'], ['WN', false, ['ra'], false, 'NW'], ['WS', false, ['ma'], true, null]],
  /* 14 */ [['E', true, ['ra'], true, null], ['SE', false, ['ma'], false, 'SE'], ['SW', false, ['ra'], false, 'SW'], ['WN', false, ['ma'], false, 'NW'], ['WS', false, ['me'], true, null]],
  /* 15 */ [['EN', false, ['ma'], true, null], ['ES', false, ['ra'], false, 'NE'], ['S', true, ['ma'], false, 'SW'], ['WN', false, ['me'], false, 'NW'], ['WS', false, ['ra'], true, null]],
  /* 16 */ [['ES', false, ['ma', 'me', 'ra', 'ma'], false, 'NE'], ['SW', false, ['me', 'ma', 'ra', 'ma'], false, 'SW'], ['WN', false, ['ra', 'ma', 'ra', 'ma'], false, 'NW']],
  /* 17 */ [['E', true, ['ma', 'me', 'ma', 'me'], false, 'NE'], ['S', true, ['ma', 'me', 'ma', 'me'], false, 'SE'], ['W', true, ['ma', 'me', 'ma', 'me'], false, 'SW']],
  /* 18 */ [['E', true, ['ra', 'ma', 'ra', 'ma'], false, 'NW'], ['S', true, ['ra', 'ma', 'ra', 'ma'], false, 'SW'], ['W', true, ['ra', 'ma', 'ra'], true, null]],
  /* 19 */ [['E', true, ['ma', 'me', 'ma'], true, null], ['S', true, ['ma', 'me', 'ma', 'me'], false, 'SE'], ['W', true, ['ma', 'me', 'ma'], false, 'NE']],
  /* 20 */ [['E', true, ['me', 'ra', 'me', 'ra'], false, 'NE'], ['S', true, ['ma', 'ra', 'me'], true, null], ['W', true, ['me', 'ra', 'me'], false, 'NW']],
  /* 21 */ [['EN', false, ['ra', 'me', 'ra', 'me'], false, 'NE'], ['ES', false, ['ra', 'me', 'ra'], true, null], ['SE', false, ['me', 'ma', 'me', 'ra'], false, 'SE'], ['SW', false, ['me', 'ra', 'me'], true, null], ['WN', false, ['ma', 'ra', 'ma', 'me'], false, 'NW'], ['WS', false, ['ma', 'me', 'ra', 'ma'], false, 'SW']],
  /* 22 */ [['E', true, ['ma', 'ra', 'me'], true, null], ['SE', false, ['ra', 'ma', 'me', 'ma'], false, 'SE'], ['SW', false, ['ma', 'ra', 'me', 'ma'], false, 'SW'], ['W', true, ['me', 'ra', 'me', 'ra'], false, 'SW']],
  /* 23 */ [['E', true, ['ma', 'ra', 'me', 'ra'], false, 'NE'], ['S', true, ['ra', 'ma', 'me'], true, null], ['WN', false, ['ma', 'ra', 'me', 'ra'], false, 'NW'], ['WS', false, ['ra', 'ma', 'ra'], false, 'SW']],
  /* 24 */ [['E', true, ['me'], true, null], ['S', true, ['ma'], true, null], ['W', true, ['ra', 'ma', 'me'], true, null]],
  /* 25 */ [['E', true, ['ma', 'me', 'ma', 'me'], false, 'SE'], ['S', true, ['ra'], false, 'SW'], ['W', true, ['me'], true, null]],
  /* 26 */ [['E', true, ['ma'], false, 'NE'], ['S', true, ['me', 'ma', 'me', 'ra'], false, 'SW'], ['W', true, ['ma'], true, null]],
  /* 27 */ [['E', true, ['ma', 'me', 'ma', 'me'], false, 'SE'], ['S', true, ['me', 'ma', 'ra'], true, null], ['W', true, ['ma'], false, 'NW']],
  /* 28 */ [['EN', false, ['ma', 'me', 'ma', 'me'], false, 'NE'], ['ES', false, ['ra', 'ma', 'me', 'ra'], false, 'SE'], ['SE', false, ['me', 'ra', 'me', 'ma'], false, 'SE'], ['SW', false, ['ma', 'me', 'ra', 'ma'], false, 'SW'], ['WN', false, ['me', 'ma', 'me', 'ra'], false, 'NW'], ['WS', false, ['ra', 'me', 'ma'], true, null]],
  /* 29 */ [['EN', false, ['ma', 'ra', 'me', 'ma'], false, 'NE'], ['ES', false, ['ra', 'me', 'ma'], true, null], ['S', true, ['me'], false, 'SE'], ['WN', false, ['me', 'ra', 'ma'], true, null], ['WS', false, ['ra', 'me', 'ra', 'me'], false, 'SW']],
  /* 30 */ [['E', true, ['ma'], true, null], ['SE', false, ['me', 'ra', 'me', 'ma'], false, 'SE'], ['SW', false, ['ma', 'ra', 'me', 'ma'], false, 'SW'], ['W', true, ['ra', 'me', 'ra', 'me'], false, 'SW']],
  /* 31 */ [['EN', false, ['ma', 'ra', 'ma', 'ra'], false, 'NE'], ['ES', false, ['ra', 'me', 'ra', 'me'], false, 'SE'], ['SE', false, ['me', 'ma', 'ra', 'me'], false, 'SE'], ['SW', false, ['ma', 'me', 'ra'], false, 'SW'], ['WN', false, ['me', 'ra', 'ma', 'ra'], false, 'NW'], ['WS', false, ['ra', 'me', 'ra', 'ma'], false, 'SW']],
];

/** First wave this many ticks after the start (recorded: pillars appear, wave 1 at +7) [REC 7/7]. */
export const FIRST_WAVE = 7;
/** Ticks from wave i to wave i + 1 when nothing stalls: the shortest gap over 7 normal rooms [REC]. */
export const WAVE_GAP: readonly number[] = [4, 4, 4, 4, 16, 4, 12, 4, 12, 8, 8, 8, 8, 8, 8, 4, 12, 8, 12, 16, 8, 12, 8, 8, 8, 4, 8, 4, 4, 4];
/** A due wave waits while this many nylos live, re-checking every 4 ticks: 12 up to wave 20, 24 after [W, REC]. */
export const STALL_RECHECK = 4;
export const capFor = (wave: number): number => (wave <= 20 ? 12 : 24);

// ---- nylos (nylocas.md 3) ----

/** Hitpoints by party 1..5 [REC 1-4; W 5]: small 8 / 8 / 8 / 9 / 11, big 16 / 16 / 16 / 19 / 22. Solo UNVERIFIED. */
export const SMALL_HP: readonly number[] = [8, 8, 8, 9, 11];
export const BIG_HP: readonly number[] = [16, 16, 16, 19, 22];
/** Ticks from spawn to its self-destruct [REC 107/117 detonations]; a split keeps its parent's clock [REC 2/2]. */
export const LIFETIME = 52;
/** Big death: seq at the kill, gone and two smalls of random styles 5 ticks later [REC 12/12]. */
export const SPLIT_DELAY = 5;
/** A small one is removed with its death map anim 2 ticks after the killing hit [REC]. */
export const SMALL_DESPAWN = 2;
/** Pillar and player attacks every 3 ticks [REC 3,891 of 3,896 / 225 of 298 gaps]. */
export const NYLO_ATTACK_SPEED = 3;
/** Max hits [W]: small 17, big 24; self-destruct small 18, big 21 [W]. */
export const NYLO_MAX = { small: 17, big: 24 } as const;
export const DETONATE_MAX = { small: 18, big: 21 } as const;
/** Self-destruct reach: players within this many tiles of its footprint. UNVERIFIED. */
export const DETONATE_RANGE = 1;
/** An aggressive ranged or magic nylo attacks from this far [REC projectiles 1-3 tiles]. */
export const NYLO_RANGE = 3;
/** Projectile flights [REC]: start cycle, end = start + 10 x distance; hit 1 tick after the cast. */
export const NYLO_MAGIC_FLIGHT = { start: 25, perTile: 10, startHeight: 50, endHeight: 64, slope: 24, progress: 24 } as const;
export const NYLO_RANGED_FLIGHT = { start: 39, perTile: 10, startHeight: 32, endHeight: 64, slope: 16, progress: 48 } as const;
export const NYLO_HIT_DELAY = 1;
/**
 * Protect from Magic does not block an aggressive nylo's magic [REC: on the recorder, 24 of 73 prayed hits did damage,
 * max 8, vs 8 of 27 unprayed, max 7]. Ranged is never recorded prayed: it keeps the prayer block (UNVERIFIED).
 */
export const NYLO_BLOCKED_BY_PRAYER: Readonly<Record<Style, boolean>> = { melee: true, ranged: true, magic: false };

/** Wiki stats [W, CACHE]: small 200 / 1 / 160 / 200 / 1, big 250 / 20 / 230 / 250 / 20; no defence bonuses [W]. */
export function nyloCombat(big: boolean, hp: number): NpcCombat {
  const z = { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 };
  return big
    ? { hitpoints: hp, attack: 250, strength: 230, defence: 20, ranged: 250, magic: 20, defenceBonus: z, attackBonus: 0, attackSpeed: NYLO_ATTACK_SPEED }
    : { hitpoints: hp, attack: 200, strength: 160, defence: 1, ranged: 200, magic: 1, defenceBonus: z, attackBonus: 0, attackSpeed: NYLO_ATTACK_SPEED };
}
export const NYLO_NAME: Readonly<Record<Style, string>> = { melee: 'Nylocas Ischyros', ranged: 'Nylocas Toxobolos', magic: 'Nylocas Hagios' };

export function nyloForm(style: Style, big: boolean, aggro: boolean, hp: number): Omit<NpcSpawn, 'tile' | 'orientation'> {
  const size = big ? 'big' : 'small';
  return {
    npcId: NYLO[aggro ? 'fighting' : 'incoming'][size][style], name: NYLO_NAME[style], combatLevel: big ? 260 : 162, size: big ? 2 : 1,
    standSeq: MOVE_SEQ[style].stand, walkSeq: MOVE_SEQ[style].walk, combat: nyloCombat(big, hp),
  };
}

// ---- pillars (nylocas.md 4) ----

/**
 * Pillar hitpoints by party 1..5; each nylo swing takes 1. [REC] 2 / 3 / 4: attacks per 1% of the bar (2.9 / 2.36 /
 * 1.9) x 100; 5 = the cache's 130 [CACHE npc 8358]; solo UNVERIFIED (the duo value).
 */
export const PILLAR_HP: readonly number[] = [290, 290, 236, 190, 130];
/** A collapse drops rocks on everyone: up to 50 [W]; its roll is UNVERIFIED. All four down kills the team [W]. */
export const COLLAPSE_MAX = 50;

// ---- boss (nylocas.md 5) ----

/** Hitpoints by party 1..5 [REC duo / trio 1875 x 6 kills, 4-man 2187, 5-man 2500 (HM)]; solo UNVERIFIED (75%). */
export const BOSS_HP: readonly number[] = [1875, 1875, 1875, 2187, 2500];
/** Drop-in: the spawning form 17 ticks after the last nylo is gone [REC 16-18], the melee form 2 ticks later [REC 7/7]. */
export const BOSS_AFTER_LAST = 17;
export const BOSS_DROP = 2;
/** The boss's south-west tile; size 4 [REC, CACHE]. */
export const BOSS_TILE = t(3294, 4247);
export const BOSS_SIZE = 4;
/** First attack 1 tick after the melee form appears [REC 4/7]; form change every 10 ticks from +9 [REC 111/111]. */
export const BOSS_FIRST_ATTACK = 1;
export const FORM_EVERY = 10;
export const FIRST_FORM_CHANGE = 9;
/**
 * After a change the first attack is 3 ticks later, or 2 when a hit lands on the boss on the change tick [REC 13 kills:
 * a hit that tick 76 of 86 at +2, none 42 of 47 at +3]; then every 4.
 */
export const AFTER_CHANGE = 3;
export const AFTER_CHANGE_HIT = 2;
export const BOSS_ATTACK_SPEED = 4;
/** Max 70 off prayer [W]; through the right prayer melee 0, ranged / magic up to 17 [W; REC 14 / 11 seen]. */
export const BOSS_MAX = 70;
export const BOSS_PRAYED_MAX = 17;
/**
 * Projectiles from the boss's centre tile (south-west + 2): magic 1610 start 25, ranged 1561 start 39, end + 10 a tile
 * counted from that tile [REC 36 shots at the recorder]. The hit lands floor(end / 30) ticks after the cast, at least 1
 * [REC: end 45-59 at +1 in 35 of 35, end 69 at +2 1 of 1].
 */
export const BOSS_MAGIC_FLIGHT = { start: 25, perTile: 10, startHeight: 50, endHeight: 64, slope: 24, progress: 24 } as const;
export const BOSS_RANGED_FLIGHT = { start: 39, perTile: 10, startHeight: 32, endHeight: 64, slope: 16, progress: 48 } as const;
export const bossHitDelay = (endCycle: number): number => Math.max(1, Math.floor(endCycle / 30));
/** Death: death seq on the killing tick, removed 5 ticks later [REC]. */
export const BOSS_DESPAWN = 5;

/** Wiki stats [W, CACHE]: attack 400, strength 350, defence 50, ranged 350, magic 50; defence bonuses 0. */
export function bossCombat(hp: number): NpcCombat {
  return {
    hitpoints: hp, attack: 400, strength: 350, defence: 50, ranged: 350, magic: 50,
    defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: BOSS_ATTACK_SPEED,
  };
}

export function bossForm(form: Style | 'spawning', hp: number): Omit<NpcSpawn, 'tile' | 'orientation'> {
  const seqStyle: Style = form === 'spawning' ? 'melee' : form;
  return {
    npcId: BOSS[form], name: 'Nylocas Vasilias', combatLevel: 800, size: BOSS_SIZE, standSeq: MOVE_SEQ[seqStyle].stand,
    walkSeq: MOVE_SEQ[seqStyle].walk, combat: bossCombat(hp), boss: true, attackable: form !== 'spawning', freezable: false,
  };
}

// ---- the sim's virtual team (nylocas.md 7, UNVERIFIED) ----

/** Each teammate hits a nylo of its style in the room 0..nyloMax every nyloEvery ticks, the boss 0..bossMax every bossEvery (any form: teams switch). */
export const TEAM_HIT = { nyloEvery: 2, nyloMax: 14, bossEvery: 4, bossMax: 50 } as const;

export const cheb = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 8075 TOP_SPIDER_MELEE_SPAWN, 8005 TOP_SPIDER_MELEE_DEATH). */
export const STAGE_SEQ = { spawn: 8075, despawn: 8005 } as const;
