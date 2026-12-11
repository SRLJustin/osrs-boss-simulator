// The Nightmare (group boss, fought solo here) numbers (docs/bosses/nightmare.md): every id, tile and timing the fight uses.
//
// Source tags:
//   REC    six solo kills: replays/community/bosses/OSRS-Nightmare-552-rev227-LeaguesV (4 kills, t20528-23734),
//          OSRS-Nightmare-1148-rev237-LeaguesVI (t3071-4426), OSRS-Nightmare-3284-rev234-GridMaster (t1452-1768);
//          ticks counted from their transcripts. REC-ALL adds the team kills of OSRS-Nightmare-1875-rev227-LeaguesV
//          (16 kills), -3346-rev235-GridMaster, the rev 227 Leagues V sessions 553, 555, 1757 and 1764, and the 38 kills of
//          replays/_transcripts/poh/community_agility_Other_OSRS-Agility-Other-20241205T0259-rev227-Leagues (turn counts only).
//   WIKI   oldschool wiki "The Nightmare" (oldid 15429050) and "The Nightmare/Strategies" (oldid 15398325), fetched 2026-12-11.
//   CACHE  OpenRS2 cache (DEFAULT_CACHE_ID): npc defs, seq skeletons, stats.
// A value neither REC nor WIKI confirms carries UNVERIFIED.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square 60,155 (CACHE); the dream is its plane 3, the floor tiles are plane 2 locs (same square as the solo dream). */
export const REGION = 15515;
export const PLANE = 3;
export const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** Floor (REC: every claw portal of the six kills lands on it): rows 9945-9957 x 3863-3881, 9942-9944 / 9958-9960 x 3866-3878, 9941 / 9961 x 3870-3874. */
export const FLOOR = { minX: 3863, maxX: 3881, minY: 9941, maxY: 9961 } as const;
export function onFloor(x: number, y: number): boolean {
  if (y >= 9945 && y <= 9957) return x >= 3863 && x <= 3881;
  if (y >= 9942 && y <= 9960) return x >= 3866 && x <= 3878;
  if (y === 9941 || y === 9961) return x >= 3870 && x <= 3874;
  return false;
}

export const BOSS_SIZE = 5;
/** Her south-west tile at the start, after a flowers lead-in and in her blast form (REC: add at 3870,9949 in all six). */
export const BOSS_START = t(3870, 9949);
/** Where the dream puts the player (REC 1148 t3020, 3284 t1401, 552 t20528: 3872,9948 or 3873,9948). */
export const PLAYER_START = t(3872, 9948);
/** Middle of the flowers' cross (REC: segment locs along row 9951 and column 3872). */
export const CROSS = { x: 3872, y: 9951 } as const;

export type Style = 'melee' | 'ranged' | 'magic';
export type Corner = 'sw' | 'se' | 'nw' | 'ne';

/** Npc ids (CACHE names; the order of forms from REC: 9432 -> 9425 -> 9428 -> 9431 -> 9426 -> 9429 -> 9431 -> 9427 -> 9430 -> 9433). */
export const NPC = {
  asleep: 9432,
  /** Shield form of each phase, then its weak form (shield broken, totems awake). */
  shield: [9425, 9426, 9427],
  weak: [9428, 9429, 9430],
  blast: 9431,
  dying: 9433,
  /** Dormant, ready, charged (REC: the same ids as the solo dream's totems). */
  totems: { sw: [9434, 9435, 9436], se: [9437, 9438, 9439], nw: [9440, 9441, 9442], ne: [9443, 9444, 9445] },
  husk: { magic: 9454, ranged: 9455 },
  parasite: 9452,
  parasiteWeak: 9453,
  /** Six looks of one sleepwalker (CACHE: 10 hp each). */
  sleepwalkers: [9446, 9447, 9448, 9449, 9450, 9451],
} as const;

export const PHASES = 3;

/** Wiki infobox: 2,400 hp, 150 in every skill; +140 melee / ranged / magic attack; defence stab 120, slash 180, crush 40, magic 600, ranged 600; 6 ticks. */
export const HITPOINTS = 2400;
export const COMBAT: NpcCombat = {
  hitpoints: HITPOINTS, attack: 150, strength: 150, defence: 150, ranged: 150, magic: 150,
  defenceBonus: { stab: 120, slash: 180, crush: 40, magic: 600, ranged: 600 },
  attackBonus: 140,
  attackBonuses: { melee: 140, ranged: 140, magic: 140 },
  rangedDefence: { light: 600, standard: 600, heavy: 600 },
  attackSpeed: 6,
};
/** Ticks between her turns (WIKI; REC: 6 between every pair of standard attacks). */
export const ATTACK_GAP = 6;

/** Shield of each phase, solo (WIKI: 2,000 up to five players; REC: varbit 6100 = 2000 on every shield). */
export const SHIELD = 2000;
/** A totem's charge, solo (WIKI: 300 up to five players; REC: headbar fills 15 of 300 = 5 per hundred). */
export const TOTEM_CHARGE = 300;
/** Each totem blast takes a third (WIKI: 800 of 2,400; REC: forms 9428 / 9429 / 9430 enter at 2400 / 1600 / 800). */
export const BLAST_DAMAGE = HITPOINTS / PHASES;

/** Max hits (WIKI: melee 50, magic and ranged 33; REC: 52 / 35 / 34 unprayed in leagues worlds). */
export const MAX_HIT: Record<Style, number> = { melee: 50, magic: 33, ranged: 33 };
/** The right protection keeps a fifth (WIKI for melee; REC: prayed magic and ranged hits stay at 6 or less but for 4 of 222). */
export const PRAYED_SHARE = 0.2;
/** Her melee under another protection prayer does 120% (WIKI: "120% of her base damage if using the incorrect protection prayer"). */
export const WRONG_PRAYER = 1.2;
/** Ticks from her animation to the hit (REC: magic and ranged +4 on 410 of 433, melee +2 on 17 of 17). */
export const HIT_TICKS: Record<Style, number> = { magic: 4, ranged: 4, melee: 2 };
/** Melee only with the player under or beside her: 18 of 196 such turns (REC 552, 1148, 3284 auto attacks by player gap). */
export const MELEE_CHANCE = 18 / 196;
/**
 * Her shot leaves 3 ticks after her animation (90 cycles) and lands 30 cycles plus the tile gap later for magic, 20 for
 * ranged (REC: 1764 endtime 33-36, 1766 endtime 23-27; heights 86 -> 31 packet units = 344 -> 124, angle 14, progress 96).
 */
export const SHOT = { leaves: 90, land: { magic: 30, ranged: 20 }, startHeight: 344, endHeight: 124, slope: 14, progress: 96 } as const;
/**
 * No step on the tick of her animation, the next three or her next turn's tick: one tile a tick from the fourth (REC
 * 1148 and 3284: 120 walk steps, 96 at +4 / +5, 1 before +4, every step one tile).
 */
export const ROOT_TICKS = 3;

/** Wake-up from the first countdown line: 20 s at 17, 10 s at 33, 5 s at 42, awoken + 8611 at 49, shield form at 57, first turn at 59 (REC 1148 3022..3081, 3284 1403..1462). */
export const WAKE = { thirty: 0, twenty: 17, ten: 33, five: 42, awoken: 49, form: 57, first: 59 } as const;
/** First turn after a form change: 2 after waking, 1 after a blast (REC: 9425 at 20536 -> 20538; "restores" 20768 -> 20769). */
export const FIRST_TURN = { woken: 2, afterBlast: 1 } as const;

// ---- specials ----
export type Special = 'claws' | 'husks' | 'flowers' | 'parasite' | 'curse' | 'spores' | 'surge';
/** Each phase's two specials, used in turn from a random start (WIKI; REC: no special outside its phase in six kills). */
export const PHASE_SPECIALS: readonly (readonly [Special, Special])[] = [['husks', 'flowers'], ['parasite', 'curse'], ['spores', 'surge']];
/**
 * Turns (claws and autos) before a phase's first special and between two of them, as [turns, count] (REC-ALL: 203
 * phase openings and 176 of 177 gaps; one gap of 13 spans a kill).
 */
export const FIRST_SPECIAL: readonly (readonly [number, number])[] = [[3, 38], [4, 100], [5, 46], [6, 19]];
export const NEXT_SPECIAL: readonly (readonly [number, number])[] = [[6, 71], [7, 79], [8, 26]];
/**
 * Claws on an eligible turn: 174 of 1069 in a shield form, 203 of 813 in a weak form; never two turns running, never the
 * turn after a special, five turns clear after a curse (REC-ALL: 377 claws, no exception to these rules; first claws
 * after a curse on the sixth turn 38 times).
 */
export const CLAWS = { shield: 174 / 1069, weak: 203 / 813, spacing: 2, afterCurse: 5 } as const;
/** Ticks from a special's animation to her next turn (REC: claws 9, flowers 10, surge 5, the rest 6). */
export const NEXT_TURN: Record<Special, number> = { claws: 9, flowers: 10, surge: 5, husks: 6, parasite: 6, curse: 6, spores: 6 };

// ---- grasping claws ----
/** A portal per 3x3 block from (3862,9941), on the player's tile in its block, none under her (REC: 38-44 a cast, 42 most often). */
export const CLAW_BLOCK = { size: 3, x: 3862, y: 9941 } as const;
/** The player standing on a portal at the end of the third tick after her animation is hit on the fourth for 0-50 (REC: 10 of 10 hits at +4; WIKI: up to 50). */
export const CLAW_HIT_TICKS = 4;
export const CLAW_MAX = 50;

// ---- husks ----
/**
 * Husks: trance bolt 2 ticks after her animation, husks and trance on 4; magic husk first attacks 3 after its add (REC-ALL
 * 66 of 66), ranged 5 (45 of 45), then every 4 (53 of 53); hit 2 after; gone 2 after death, the last frees you
 * (REC 552 t20571 -> 20573 bolt, 20575 trance, 20578 magic -> 20580 hit, death 20582 -> free 20584). Max hit 14 (WIKI Husk); hp 20 (CACHE).
 */
export const HUSK = { bolt: 2, rise: 4, first: { magic: 3, ranged: 5 }, every: 4, hit: 2, maxHit: 14, hp: 20, gone: 2 } as const;
export const HUSK_BOLT = { spot: 1781, start: 0, end: 60, slope: 6, progress: 0, startHeight: 316, endHeight: 124 } as const;
export const HUSK_SHOT = {
  magic: { spot: 1776, impact: 1777, start: 60, end: 67, slope: 2, progress: 20, startHeight: 108, endHeight: 104 },
  ranged: { spot: 1778, start: 46, end: 60, slope: 0, progress: 20, startHeight: 92, endHeight: 104 },
} as const;

// ---- corpse flowers ----
/** She leaves on her turn, is back at the start 2 later, segments on 5 (REC: 20616 -> 20621; 1148 3156, 3158, 3161); split message 3 after the segment animation (REC: 11 of 11). */
export const FLOWERS = { back: 2, segment: 5, message: 3, planted: 1, ready: 4, opening: 8, active: 9, withering: 29, clear: 30 } as const;
/** The flies: up to 20 a tick from each berry line beside the quadrant you stand in, healing her shield twice that (WIKI Strategies, Corpse Flowers; no player stood in them in REC). */
export const FLY_MAX = 20;
export const QUADRANTS = { ne: ['north', 'east'], nw: ['north', 'west'], se: ['south', 'east'], sw: ['south', 'west'] } as const;
export type Arm = 'north' | 'south' | 'east' | 'west';
/** Planted, ready, open loc ids of the white (safe) and berry lines (CACHE; REC loc adds). */
export const FLOWER_LOC = { safe: [37743, 37744, 37745], berry: [37740, 37741, 37742] } as const;
export const FLOWER_SEQ = { safe: { spawn: 8617, active: 8619, despawn: 8621 }, berry: { spawn: 8623, active: 8625, despawn: 8627 } } as const;
export const LOC_SHAPE = 10;

// ---- parasite ----
/**
 * Infected 5 ticks after her animation (REC 11 of 11); bursts 21 later when weakened (REC 6 of 6), 20 fully grown (REC-ALL
 * 4 of 4: 1757 t4308, t4398, t4506, 3346 t870). A heal or totem drain is 31-50 (WIKI Parasite).
 */
export const PARASITE = { flight: 2, infect: 5, burst: { full: 20, weak: 21 }, first: 3, every: 4, hit: 2, heal: [31, 50] } as const;
/** Burst damage: weakened 5-6 (REC: 5 six times, 6 five times), fully grown 43-48 (REC-ALL: 46, 43, 48 on 1757, 43 on 3346; 56 on Grid Master 3284 left out; range ends UNVERIFIED). */
export const BURST = { weak: [5, 6], full: [43, 48] } as const;
/** Parasite hitpoints (CACHE: 80 fully grown, 40 weakened; WIKI agrees); max hits 12 / 10 (WIKI, UNVERIFIED in REC). */
export const PARASITE_HP = { full: 80, weak: 40 } as const;
export const PARASITE_MAX = { full: 12, weak: 10 } as const;
/** Sanfew serum (4)..(1) and Relicym's balm (4)..(1) weaken it (WIKI). */
export const PARASITE_CURES: ReadonlySet<number> = new Set([10925, 10927, 10929, 10931, 4842, 4844, 4846, 4848]);
/** Projectiles (REC: 1770 10 -> 90 heights 79 -> 31 packet; 1771 / 1775 / 1773 / 1774 35 -> 60). */
export const PARASITE_SHOT = {
  flight: { spot: 1770, start: 10, end: 90, slope: 6, progress: 0, startHeight: 316, endHeight: 124 },
  drain: { spot: 1773, start: 35, end: 60, slope: 2, progress: 32, startHeight: 84, endHeight: 104 },
  heal: { spot: 1774, start: 35, end: 60, slope: 2, progress: 32, startHeight: 84, endHeight: 104 },
  magic: { spot: 1771, impact: 1772, start: 35, end: 60, slope: 2, progress: 32, startHeight: 84, endHeight: 104 },
  ranged: { spot: 1775, start: 35, end: 60, slope: 0, progress: 20, startHeight: 40, endHeight: 104 },
} as const;

// ---- curse ----
/** The curse starts 2 ticks after her animation and wears off 33 after that (REC: 15 of 15, 14 of 15; WIKI says after 5 attacks). */
export const CURSE = { start: 2, lasts: 33 } as const;
/** While cursed, the protection you click stops this style (WIKI: Magic -> Missiles, Missiles -> Melee, Melee -> Magic). */
export const CURSE_STOPS: Record<Style, Style> = { magic: 'ranged', ranged: 'melee', melee: 'magic' };

// ---- spores ----
/** Planted a tick after her animation, message on 2, armed on 5, a player within a tile sets one off from 6, the rest burst at 30 (REC 21026 -> 21027, 21028, 21056). */
export const SPORES = { planted: 1, message: 2, armed: 5, end: 30 } as const;
/** Drowsy 25 ticks (REC: infected -> worn off +25): run off and locked, every attack one tick slower (WIKI Strategies, Spores). */
export const DROWSY_TICKS = 25;
export const DROWSY_SLOW = 1;
/** The four layouts (REC: 552 t21027 is the first, t21137 the third). */
export const SPORE_LAYOUTS: readonly (readonly (readonly [number, number])[])[] = [
  [[3863, 9951], [3866, 9948], [3866, 9954], [3869, 9945], [3869, 9957], [3870, 9949], [3870, 9953], [3872, 9942], [3872, 9960], [3874, 9949], [3874, 9953], [3875, 9945], [3875, 9957], [3878, 9948], [3878, 9954], [3881, 9951]],
  [[3864, 9951], [3867, 9946], [3867, 9956], [3869, 9951], [3872, 9943], [3872, 9948], [3872, 9954], [3872, 9959], [3875, 9951], [3877, 9946], [3877, 9956], [3880, 9951]],
  [[3864, 9946], [3864, 9956], [3866, 9951], [3867, 9943], [3867, 9959], [3868, 9947], [3868, 9955], [3872, 9945], [3872, 9951], [3872, 9957], [3876, 9947], [3876, 9955], [3877, 9943], [3877, 9959], [3878, 9951], [3880, 9946], [3880, 9956]],
  [[3864, 9947], [3864, 9955], [3866, 9951], [3868, 9943], [3868, 9959], [3869, 9948], [3869, 9954], [3872, 9945], [3872, 9951], [3872, 9957], [3875, 9948], [3875, 9954], [3876, 9943], [3876, 9959], [3878, 9951], [3880, 9947], [3880, 9955]],
];
export const SPORE_LOC = { growing: 37738, armed: 37739 } as const;
export const SPORE_SEQ = { grow: 8630, burst: 8632 } as const;

// ---- surge ----
/** She leaves on her turn, stands at a lane's start 2 later facing along it, crosses on 6 over 30 cycles (REC 21086 -> 21088 telejump, 21092 exact move delay 30). */
export const SURGE = { jump: 2, cross: 6, cycles: 30, maxHit: 60 } as const; // maxHit: WIKI Strategies "up to 60"
/** Lane starts (her south-west tile), each crossed either way (REC: row 9945 from x 3863 to 3877, column 3870 from y 9957 to 9941). */
export const SURGE_LANES: readonly (readonly [readonly [number, number], readonly [number, number]])[] = [
  [[3863, 9945], [3877, 9945]], [[3863, 9949], [3877, 9949]], [[3863, 9953], [3877, 9953]],
  [[3866, 9942], [3866, 9956]], [[3870, 9941], [3870, 9957]], [[3874, 9942], [3874, 9956]],
];

// ---- totems, blast, sleepwalkers ----
export const TOTEM_SIZE = 3;
/** South-west tile of each totem (REC adds; CACHE 3x3). */
export const TOTEMS: readonly { readonly corner: Corner; readonly name: string; readonly tile: Tile }[] = [
  { corner: 'sw', name: 'south west', tile: t(3863, 9942) },
  { corner: 'se', name: 'south east', tile: t(3879, 9942) },
  { corner: 'nw', name: 'north west', tile: t(3863, 9958) },
  { corner: 'ne', name: 'north east', tile: t(3879, 9958) },
];
/** All four charged: the blast hits 3 ticks later, she leaves on 4, blast form on 6, sleepwalkers and message on 8 (REC 20742 -> 20746, 20748, 20750). */
export const CHARGED = { hits: 3, leaves: 4, form: 6, walkers: 8 } as const;
/** Last phase: dying form and death animation 3 after the blast hit, the kill 9 after that (REC 21214 -> 21220 -> 21229). */
export const DEATH = { anim: 3, kill: 9 } as const;
export const TOTEM_FLIGHT = { spot: 1768, start: 30, end: 92, slope: 2, progress: 64, startHeight: 548, endHeight: 304, impact: 1769 } as const;
/** Sleepwalkers, solo: one (WIKI: 1-24 by team size; REC: one in every solo blast) from one of eight tiles, walking from 4 ticks after it rises (REC 12 of 12). */
export const WALKER = { count: 1, walkAfter: 4, absorbGone: 2, deathAnim: 2, gone: 5, hp: 10 } as const;
export const WALKER_TILES: readonly (readonly [number, number])[] = [
  [3863, 9945], [3863, 9957], [3866, 9942], [3866, 9960], [3878, 9942], [3878, 9960], [3881, 9945], [3881, 9957],
];
/** Blast animation 3 after the last sleepwalker died or reached her, hit 6 after it, her next shield 9 after it (REC: kill +12 to "restores" on 8 of 10, +11 on 2). */
export const BLAST = { after: 3, hit: 6, next: 9 } as const;
/** Blast damage 5 + 144 x reached / spawned (WIKI: 5 minimum; solo one reaching her is 149, "always death"). */
export const blastDamage = (reached: number, spawned: number): number => 5 + Math.floor((144 * reached) / Math.max(1, spawned));

// ---- anims, spots, sounds ----
export const SEQ = {
  idle: 8593, walk: 8592, blastIdle: 8603, asleep: 8613, wake: 8611,
  magic: 8595, ranged: 8596, melee: 8594, claws: 8598, husks: 8605, parasite: 8606, curse: 8599, spores: 8600, flowers: 8601,
  leave: 8607, back: 8609, surge: 8597, blastForm: 8610, blast: 8604, death: 8612, totemCharged: 8589,
  husk: { idle: 8562, walk: 8563, rise: 8567, magic: 8565, ranged: 8564, death: 8566 },
  parasiteNpc: { idle: 8553, rise: 8561, cast: 8555, ranged: 8554, death: 8559 },
  walker: { idle: 8569, walk: 8534, rise: 8572, death: 8570, absorb: 8571 },
} as const;
export const SPOT = { magic: 1764, magicImpact: 1765, ranged: 1766, claw: 1767, vomit: 1779, vomitWeak: 1780, blastImpact: 1782, flies: 1783 } as const;
/** Server sounds (REC 552: 223 magic impact at the flight end, 4238 claws, 4312 husks, 4232 curse, 4248 sleepwalkers, 4320 shield fails, 4254 totems). */
export const SOUND = { magicImpact: 223, claws: 4238, huskRise: 4312, cursed: 4232, sleepwalkers: 4248, shieldFails: 4320, totems: 4254 } as const;

export const MESSAGES = {
  thirty: 'The Nightmare will awaken in 30 seconds!',
  twenty: 'The Nightmare will awaken in 20 seconds!',
  ten: 'The Nightmare will awaken in 10 seconds!',
  five: 'The Nightmare will awaken in 5 seconds!',
  awoken: 'The Nightmare has awoken!',
  shieldFails: "As the Nightmare's shield fails, the totems in the area are activated.",
  noEffect: 'Your attacks have no effect on the Nightmare.',
  totemFull: (name: string): string => `The ${name} totem is fully charged.`,
  allTotems: 'All four totems are fully charged.',
  charging: 'The Nightmare begins to charge up a devastating attack.',
  restores: 'The Nightmare restores her shield.',
  splits: 'The Nightmare splits the area into segments!',
  spores: 'The Nightmare summons some infectious spores!',
  infected: "The Nightmare's spores have infected you, making you feel drowsy!",
  reinfected: "The Nightmare's spores have reinfected you, making you feel drowsy!",
  tooDrowsy: "You're too drowsy to run!",
  worn: "The Nightmare's infection has worn off.",
  cursed: 'The Nightmare has cursed you, shuffling your prayers!',
  uncursed: "You feel the effects of the Nightmare's curse wear off.",
  surge: 'The Nightmare surges across the room, damaging you as she does!',
  trance: 'The Nightmare puts you in a strange trance, preventing you from moving!',
  free: "As the last husk dies, you feel yourself become free of the Nightmare's trance.",
  impregnated: 'The Nightmare has impregnated you with a deadly parasite!',
  weakened: 'The parasite within you has been weakened.',
  burstWeak: 'The parasite bursts out of you, weakened by your potion!',
  burstFull: 'The parasite bursts out of you, fully grown!',
} as const;
/** "No effect" at most once every 16 ticks (REC-ALL: 73 gaps between two lines, none under 16; the rule behind it UNVERIFIED). */
export const NO_EFFECT_GAP = 16;

/** Minion combat from the cache defs (att, def, str, hp, rng, mag); bonuses UNVERIFIED (no wiki rows). */
const minion = (hp: number, defence: number, ranged = 1, magic = 1): NpcCombat => ({
  hitpoints: hp, attack: 1, strength: 1, defence, ranged, magic,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
});

export function bossSpawn(npcId: number, tile: Tile): NpcSpawn {
  return {
    npcId, name: 'The Nightmare', combatLevel: 814, tile, size: BOSS_SIZE,
    standSeq: npcId === NPC.asleep || npcId === NPC.dying ? SEQ.asleep : npcId === NPC.blast ? SEQ.blastIdle : SEQ.idle,
    walkSeq: npcId === NPC.asleep || npcId === NPC.dying ? SEQ.asleep : SEQ.walk,
    orientation: 0, combat: COMBAT, boss: true, attackable: npcId !== NPC.asleep, freezable: false,
  };
}
export function totemSpawn(index: number, stage: 0 | 1 | 2): NpcSpawn {
  const spec = TOTEMS[index]!;
  return {
    npcId: NPC.totems[spec.corner][stage], name: 'Totem', combatLevel: 0, tile: spec.tile, size: TOTEM_SIZE,
    standSeq: stage === 2 ? SEQ.totemCharged : -1, walkSeq: -1, orientation: 0,
    // One more than the charge so a full charge never kills it.
    combat: minion(TOTEM_CHARGE + 1, 0), attackable: stage === 1,
  };
}
export function huskSpawn(style: 'magic' | 'ranged', tile: Tile): NpcSpawn {
  return {
    npcId: NPC.husk[style], name: 'Husk', combatLevel: 48, tile, size: 1, standSeq: SEQ.husk.idle, walkSeq: SEQ.husk.walk, orientation: 0,
    combat: minion(HUSK.hp, 20, style === 'ranged' ? 80 : 1, 80),
  };
}
export function parasiteSpawn(weak: boolean, tile: Tile): NpcSpawn {
  return {
    npcId: weak ? NPC.parasiteWeak : NPC.parasite, name: 'Parasite', combatLevel: weak ? 57 : 86, tile, size: 1,
    standSeq: SEQ.parasiteNpc.idle, walkSeq: SEQ.parasiteNpc.idle, orientation: 0,
    combat: minion(weak ? PARASITE_HP.weak : PARASITE_HP.full, weak ? 40 : 60, 60, 60),
  };
}
export function walkerSpawn(npcId: number, tile: Tile): NpcSpawn {
  return {
    npcId, name: 'Sleepwalker', combatLevel: 3, tile, size: 1, standSeq: SEQ.walker.idle, walkSeq: SEQ.walker.walk, orientation: 0,
    combat: minion(WALKER.hp, 0), blocksNpcs: false,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 8609 NIGHTMARE_RESPAWN, 8607 NIGHTMARE_DESPAWN). */
export const STAGE_SEQ = { spawn: 8609, despawn: 8607 } as const;
