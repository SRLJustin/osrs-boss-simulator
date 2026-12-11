// Phosani's Nightmare numbers (docs/bosses/phosani.md): every id, tile and timing the fight uses.
//
// Source tags:
//   WIKI   oldschool wiki "Phosani's Nightmare" and its /Strategies page (oldid 15429313, fetched 2026-12-10).
//   CACHE  OpenRS2 cache 2746 (npc, seq, spotanim and loc ids checked present; floor rows from the map square).
//   REC    replays/bosses/OSRS-Phosani.bin, one full kill (rev 240): ticks counted from its transcript.
//   LOG    third-party combat logs and packet captures of the fight; read, not re-measured here.
// A number only LOG gives and REC / WIKI neither confirm carries UNVERIFIED.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square 60,155 (CACHE); the dream is its plane 3, at the same world tiles (REC: set_active_world level 3). */
export const REGION = 15515;
export const PLANE = 3;
export const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** Floor the player can stand on (CACHE, plane 3 flags): x 3863..3881, y 9941..9961 with the totem corners and the gates cut. */
export const FLOOR = { minX: 3863, maxX: 3881, minY: 9941, maxY: 9961 } as const;
export function isFloor(x: number, y: number): boolean {
  if (x < FLOOR.minX || x > FLOOR.maxX || y < FLOOR.minY || y > FLOOR.maxY) return false;
  if (y === FLOOR.minY || y === FLOOR.maxY) return x >= 3870 && x <= 3874;
  if (y <= 9944 || y >= 9958) return x >= 3866 && x <= 3878;
  return true;
}

export const BOSS_SIZE = 5;
/** South-west tile of her body at the start, after her flowers and in her blast form (REC: 3870,9949 every time). */
export const BOSS_START = t(3870, 9949);
/** Where the dream puts the player (LOG). */
export const PLAYER_START = t(3873, 9948);
/** Middle tile of her body at the start: where the flowers' cross is planted (REC: loc anims along x 3872 and y 9951). */
export const CROSS = { x: 3872, y: 9951 } as const;

export type Style = 'melee' | 'ranged' | 'magic';
export type Corner = 'sw' | 'se' | 'nw' | 'ne';

/** Npc ids (CACHE; the forms' order and weakened twins from REC and LOG). */
export const NPC = {
  asleep: 9423,
  /** Her four forms by id, each with its weakened twin (shield down, totems up). */
  forms: [{ form: 9416, weak: 9419 }, { form: 11153, weak: 11155 }, { form: 9418, weak: 9421 }, { form: 9417, weak: 9420 }],
  blast: 9422,
  desperation: 11154,
  /** Dormant, ready, charged. */
  totems: { sw: [9434, 9435, 9436], se: [9437, 9438, 9439], nw: [9440, 9441, 9442], ne: [9443, 9444, 9445] },
  husk: { magic: 9466, ranged: 9467 },
  parasite: 9468,
  parasiteWeak: 9469,
  sleepwalker: 9470,
} as const;

/** Her forms follow this cycle from a random start, one a phase (REC: 9416, 11153, 9418). */
export const FORM_CYCLE = [0, 1, 2, 3] as const;
export const PHASES = 3;

export type Special = 'claws' | 'parasite' | 'flowers' | 'surge' | 'husks' | 'spores' | 'curse';
/** A form's three specials, used in this order from a random start (WIKI: spawn, claw partner, curse or surge; REC: 11153 gave surge, husks, spores; 9416 flowers, surge, parasite). */
export const FORM_SPECIALS: readonly (readonly Special[])[] = [
  ['parasite', 'flowers', 'surge'],
  ['surge', 'husks', 'spores'],
  ['parasite', 'flowers', 'curse'],
  ['spores', 'husks', 'curse'],
];
/**
 * When her specials come (REC, every phase of the six recordings listed in docs/bosses/phosani.md 5): her form's next
 * special after `first` swings (weights = phases seen), then after `next` swings (claws counted, a flowers or spores
 * claw run counts `runSwings`); otherwise claws on `clawPercent` of swings, never her phase's first swing and at least
 * `clawSpacing` swings after the last claws (REC 12 of 177 shield-form swings and 28 of 220 weak-form swings were claws,
 * none on a phase's first swing or back to back; the per-swing chance is fitted).
 */
export const SPECIAL_CLOCK = {
  first: { 2: 10, 3: 15, 4: 7, 5: 2 } as Readonly<Record<number, number>>,
  next: { 4: 4, 5: 15, 6: 12, 7: 5, 8: 2 } as Readonly<Record<number, number>>,
  runSwings: 4,
  clawPercent: { shield: 12, weak: 15 },
  clawSpacing: 2,
} as const;

/** Boss combat (WIKI infobox: 3,200 hp, all 150; +220 attack, melee def 120 / 180 / 40, magic 600, ranged 600 each class; 6 ticks). */
export const HITPOINTS = 3200;
export const COMBAT: NpcCombat = {
  hitpoints: HITPOINTS, attack: 150, strength: 150, defence: 150, ranged: 150, magic: 150,
  defenceBonus: { stab: 120, slash: 180, crush: 40, magic: 600, ranged: 600 },
  attackBonus: 220,
  attackBonuses: { melee: 220, ranged: 220, magic: 220 },
  rangedDefence: { light: 600, standard: 600, heavy: 600 },
  attackSpeed: 6,
};
export const ATTACK_GAP = 6;

/** Shield of every phase (WIKI: 400 melee / ranged damage). */
export const SHIELD = 400;
/** A blast takes a third of her hitpoints; the last leaves her 1 (WIKI, REC: "survives the blast"). */
export const BLAST_SHARE = Math.floor(HITPOINTS / 3);
export const DESPERATION_HP = 150;

/** Standard attack max hits (WIKI: melee 73, magic and ranged 80); a protected one is blocked. */
export const MAX_HIT: Record<Style, number> = { melee: 73, magic: 80, ranged: 80 };
/** Ticks from her animation to the prayer read / hit (REC: magic seq 128 -> hit 132, melee 134 -> 136; ranged LOG). */
export const HIT_TICKS: Record<Style, number> = { magic: 4, ranged: 4, melee: 2 };
/** Melee only with the player in reach: chance per standard attack in phases 1-2 and in phase 3 (REC: 9 of 142 and 29 of 100 standard attacks with the player in reach; WIKI says "much higher" in phase 3). */
export const MELEE_CHANCE = { early: 0.06, last: 0.29 } as const;
/** Her projectile: leaves 3 ticks after the animation; cycles to land from there (REC: 1764 start 0 end 33 / 1766 end 23 per tile gap +1). */
export const SHOT = { leaves: 90, land: { magic: 30, ranged: 20 }, startHeight: 346, endHeight: 124, slope: 14, progress: 96 } as const;
/** After an animation she takes no step for this many ticks (LOG, UNVERIFIED), the animation's tick included. */
export const ROOT_AFTER: Record<Style | 'claws' | 'husks' | 'parasite' | 'curse' | 'spores', number> = {
  magic: 5, ranged: 5, melee: 4, claws: 9, husks: 5, parasite: 5, curse: 5, spores: 5,
};

/** Wake-up from the player's arrival: messages at 3 and 12, "awoken" 19, her form 27, first attack 29 (REC: messages 9 and 7 ticks apart, first attack 10 after "awoken"). */
export const WAKE = { tenSeconds: 3, fiveSeconds: 12, awoken: 19, form: 27 } as const;
/** First attack after a form: 2 from waking, 1 after a blast (LOG). */
export const FIRST_ATTACK = { woken: 2, afterBlast: 1 } as const;

// ---- grasping claws ----
/** Claws come up 4 ticks after her animation (REC: rift map anims, WIKI says 3). */
export const CLAW_HIT_TICKS = 4;
/** Hit by a claw (WIKI: 50-65). */
export const CLAW_DAMAGE = [50, 65] as const;
/** Portal odds: within two tiles of the player 40%, elsewhere 9% (LOG, UNVERIFIED); the player's own tile always. */
export const CLAW_NEAR = { range: 2, chance: 0.4, far: 0.09 } as const;
/** A run of claws: a set every 5 ticks, 5 with her flowers, 6 with her spores, endless in her desperation; her end animation 5 ticks after the last set (REC: 172..192, end 197). */
export const RUN = { every: 5, flowers: 5, spores: 6, endRoot: 5, clipTicks: 4, startDelayCycles: 12 } as const;

// ---- corpse flowers ----
/** She leaves, is back 2 ticks later, 3 after that her segment animation; claws 9 after it (REC: 158, 160, 163, 172); her next turn 6 after the last set (REC: 203). */
export const FLOWERS = { back: 2, segment: 3, clawsAfter: 9, planted: 1, message: 3, ready: 4, opening: 8, active: 9, end: 29, flyMax: 20, nextTurn: 6 } as const;
export const QUADRANTS = { ne: ['north', 'east'], nw: ['north', 'west'], se: ['south', 'east'], sw: ['south', 'west'] } as const;
export type Arm = 'north' | 'south' | 'east' | 'west';
/** Planted, ready, open loc ids of the white (safe) and berry (danger) lines (CACHE). */
export const FLOWER_LOC = { safe: [37743, 37744, 37745], berry: [37740, 37741, 37742] } as const;
export const FLOWER_SEQ = { safe: { spawn: 8617, active: 8619, despawn: 8621 }, berry: { spawn: 8623, active: 8625, despawn: 8627 } } as const;
export const LOC_SHAPE = 10;

// ---- spores and drowsiness ----
/** Spores planted a tick after her animation, armed on the fifth tick, burst on their own at 30; claws start 6 ticks after her animation (LOG). */
export const SPORES = { planted: 1, message: 2, armed: 5, end: 30, clawsAfter: 6 } as const;
/** Drowsy (WIKI: run off, attacks 2 ticks slower, doubled for magic, a yawn drains prayer): 25 ticks, yawns from tick 2 every 6 (LOG). */
export const DROWSY = { ticks: 25, firstYawn: 2, every: 6, attackDelay: 2 } as const;
/** Prayer a yawn drains: 5 + one per 20 left (LOG; WIKI rounds it to 6, UNVERIFIED beyond that). */
export const yawnDrain = (prayer: number): number => 5 + Math.floor(prayer / 20);
export const SPORE_LAYOUTS: readonly (readonly (readonly [number, number])[])[] = [
  [[3863, 9951], [3866, 9948], [3866, 9954], [3869, 9945], [3869, 9957], [3870, 9949], [3870, 9953], [3872, 9942], [3872, 9960], [3874, 9949], [3874, 9953], [3875, 9945], [3875, 9957], [3878, 9948], [3878, 9954], [3881, 9951]],
  [[3864, 9951], [3867, 9946], [3867, 9956], [3869, 9951], [3872, 9943], [3872, 9948], [3872, 9954], [3872, 9959], [3875, 9951], [3877, 9946], [3877, 9956], [3880, 9951]],
  [[3864, 9946], [3864, 9956], [3866, 9951], [3867, 9943], [3867, 9959], [3868, 9947], [3868, 9955], [3872, 9945], [3872, 9951], [3872, 9957], [3876, 9947], [3876, 9955], [3877, 9943], [3877, 9959], [3878, 9951], [3880, 9946], [3880, 9956]],
  [[3864, 9947], [3864, 9955], [3866, 9951], [3868, 9943], [3868, 9959], [3869, 9948], [3869, 9954], [3872, 9945], [3872, 9951], [3872, 9957], [3875, 9948], [3875, 9954], [3876, 9943], [3876, 9959], [3878, 9951], [3880, 9947], [3880, 9955]],
];
export const SPORE_LOC = { growing: 37738, armed: 37739 } as const;
export const SPORE_SEQ = { grow: 8630, burst: 8632 } as const;

// ---- curse ----
/** Curse: message 2 ticks after her animation, ends on her fifth turn from then plus 5 ticks, or at the blast (WIKI: after 5 attacks; LOG). */
export const CURSE = { messageTicks: 2, turns: 5, endTicks: 5 } as const;
/** The protection prayer you click stops this style while cursed (WIKI: Magic -> Missiles, Missiles -> Melee, Melee -> Magic). */
export const CURSE_STOPS: Record<Style, Style> = { magic: 'ranged', ranged: 'melee', melee: 'magic' };

// ---- surge ----
/** She leaves, stands at a lane end 2 ticks later and crosses on tick 6 (REC: 306 leave, 308 back, 312 cross); her next attack 5 ticks after (REC: 317). */
export const SURGE = { jump: 2, cross: 6, next: 5, maxHit: 85, nulledNext: 9 } as const;
/** Lane ends: three each way across the dream, either way along (REC: row 9949 from x 3877 to 3863). */
export const SURGE_LANES: readonly (readonly [readonly [number, number], readonly [number, number]])[] = [
  [[3866, 9942], [3866, 9956]], [[3870, 9941], [3870, 9957]], [[3874, 9942], [3874, 9956]],
  [[3863, 9945], [3877, 9945]], [[3863, 9949], [3877, 9949]], [[3863, 9953], [3877, 9953]],
];

// ---- totems ----
export const TOTEM_SIZE = 3;
export const TOTEM_CHARGE = 200;
/** South-west tile of each totem (CACHE: 3x3). */
export const TOTEMS: readonly { readonly corner: Corner; readonly name: string; readonly tile: Tile }[] = [
  { corner: 'sw', name: 'south west', tile: t(3863, 9942) },
  { corner: 'se', name: 'south east', tile: t(3879, 9942) },
  { corner: 'nw', name: 'north west', tile: t(3863, 9958) },
  { corner: 'ne', name: 'north east', tile: t(3879, 9958) },
];
/** All four charged: blast hits 3 ticks later, she leaves on 4, her blast form on 6 (REC: 259, 262, 263, 265). */
export const BLAST = { hits: 3, leaves: 4, form: 6 } as const;
export const DEATH_TICKS = 10;
export const BLAST_TOTEM_FLIGHT = { start: 30, end: 92, slope: 2, progress: 64, startHeight: 548, endHeight: 306 } as const;

// ---- husks ----
/** Husks: projectile 2 ticks after her animation, trance and husks 4 ticks after it; first attacks 3 (magic) and 5 (ranged) after they rise, then every 6 (LOG); max hit 26 (WIKI). */
export const HUSK = { projectile: 2, rise: 4, first: { magic: 3, ranged: 5 }, every: 6, maxHit: 26, flight: 2 } as const;
export const HUSK_HP = 20;
export const HUSK_FLIGHT = { spot: 1781, start: 0, end: 60, slope: 6, progress: 0, startHeight: 318, endHeight: 124 } as const;
export const HUSK_SHOT = {
  magic: { spot: 1776, impact: 1777, start: 60, end: 67, slope: 2, progress: 20, startHeight: 108, endHeight: 104 },
  ranged: { spot: 1778, impact: 0, start: 46, end: 60, slope: 0, progress: 20, startHeight: 92, endHeight: 104 },
} as const;

// ---- parasite ----
/** Infected 5 ticks after her animation; bursts 20 later, 21 if weakened (REC: weak 21 in 9 of 9, full 20 in 1; WIKI "~18"); fully grown 56-80 (LOG; REC one burst of 56), weakened 3-10 (REC 8 bursts: 3, 10, 3, 5, 5, 5, 5, 6). */
export const PARASITE = {
  flight: 2, infect: 5, burst: { full: 20, weak: 21 }, damage: { full: [56, 80], weak: [3, 10] }, first: 6, every: 4, heal: [31, 50],
  maxHit: { full: 12, weak: 10 }, hp: 55,
} as const;
/** Sanfew serum (4)..(1) and Relicym's balm (4)..(1) weaken it (WIKI). */
export const PARASITE_CURES: ReadonlySet<number> = new Set([10925, 10927, 10929, 10931, 4842, 4844, 4846, 4848]);
export const PARASITE_SHOT = {
  flight: { spot: 1770, start: 10, end: 90, slope: 6, progress: 0, startHeight: 318, endHeight: 124 },
  drain: { spot: 1773, start: 35, end: 60, slope: 2, progress: 32, startHeight: 84, endHeight: 104 },
  heal: { spot: 1774, start: 35, end: 60, slope: 2, progress: 32, startHeight: 84, endHeight: 104 },
  magic: { spot: 1771, impact: 1772, start: 35, end: 60, slope: 2, progress: 32, startHeight: 84, endHeight: 104 },
  ranged: { spot: 1775, start: 35, end: 60, slope: 0, progress: 20, startHeight: 40, endHeight: 104 },
} as const;

// ---- sleepwalkers ----
/** Sleepwalkers after each phase's blast (WIKI: 2, 3, 4); blast damage 5 + 144 shared over those that reached her (WIKI table: 5 / 41 / 77 / 113 / 149). */
export const WALKER_COUNTS = [2, 3, 4] as const;
export const WALKER = {
  rise: 2, walkAfter: { early: 4, last: 7 }, latestBlast: 16, absorbGone: 2, blastAfterAbsorb: 2, blastAfterDeath: 2,
  blastImpact: 4, blastHit: 2, nextForm: 9, share: 144, base: 5,
} as const;
export const blastDamage = (absorbed: number, spawned: number): number => WALKER.base + Math.floor((WALKER.share * absorbed) / Math.max(1, spawned));
/** Desperation: one at a time, first 2 ticks after her form then every 8; each that reaches her hits 15 four ticks later (WIKI: 15; REC kill: lash 667). */
export const DESPERATION = { first: 2, every: 8, damage: 15, hitTicks: 4 } as const;
/** Where sleepwalkers rise (LOG): rings of four, a quarter turn apart; two across from each other, or the first n. */
export const WALKER_RINGS: readonly (readonly (readonly [number, number])[])[] = [
  [[3881, 9945], [3878, 9960], [3863, 9957], [3866, 9942]],
  [[3881, 9957], [3866, 9960], [3863, 9945], [3878, 9942]],
];
export const WALKER_TILES: readonly (readonly [number, number])[] = [
  [3863, 9945], [3863, 9957], [3866, 9942], [3866, 9960], [3878, 9942], [3878, 9960], [3881, 9945], [3881, 9957],
];
export const WALKER_HP = 10;

// ---- anims ----
export const SEQ = {
  idle: 8593, walk: 8592, blastIdle: 8603, asleep: 8613, wake: 8611,
  magic: 8595, ranged: 8596, melee: 8594, claws: 8598, clawStart: 9102, clawRun: 9103, clawEnd: 9104,
  husks: 8605, parasite: 8606, curse: 8599, spores: 8600, flowers: 8601, leave: 8607, back: 8609, surge: 8597,
  blastForm: 8610, blast: 8604, death: 8612, totemCharged: 8589,
  husk: { idle: 8562, walk: 8563, rise: 8567, magic: 8565, ranged: 8564, death: 8566 },
  parasiteNpc: { idle: 8553, rise: 8561, cast: 8555, ranged: 8554, death: 8559 },
  walker: { idle: 8569, walk: 8534, rise: 8572, death: 8570, absorb: 8571 },
} as const;
export const SPOT = {
  magic: 1764, magicImpact: 1765, ranged: 1766, claw: 1767, totemBolt: 1768, totemImpact: 1769,
  vomit: 1779, vomitWeak: 1780, blastImpact: 1782, flies: 1783,
} as const;
/** Server sounds (ids seen in REC; delays LOG). */
export const SOUND = {
  magicImpact: 223, rangeImpact: 4219, meleeHit: 4319, claws: 4238, surge: 4301, sporeBurst: 4273, sleepwalkers: 4248,
  blastImpact: 4026, shieldFails: 4320, cursed: 4232, curseEnds: 4260, totems: 4254, flowersOpen: 4321, huskRise: 4312, parasiteBurst: 4314,
} as const;

export const MESSAGES = {
  shieldFails: "As the Nightmare's shield fails, the totems in the area are activated.",
  noEffect: 'Your attacks have no effect on the Nightmare.',
  survives: 'The Nightmare survives the blast!',
  lashes: 'The Nightmare lashes out to survive.',
  restores: 'The Nightmare restores her shield.',
  tenSeconds: 'The Nightmare will awaken in 10 seconds!',
  fiveSeconds: 'The Nightmare will awaken in 5 seconds!',
  awoken: 'The Nightmare has awoken!',
  charging: 'The Nightmare begins to charge up a devastating attack.',
  flowers: 'The Nightmare splits the area into segments!',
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
  parasiteInfected: 'The Nightmare has impregnated you with a deadly parasite!',
  parasiteWeakened: 'The parasite within you has been weakened.',
  burstWeak: 'The parasite bursts out of you, weakened by your potion!',
  burstFull: 'The parasite bursts out of you, fully grown!',
  totemFull: (name: string): string => `The ${name} totem is fully charged.`,
  allTotems: 'All four totems are fully charged.',
  prayerOff: 'The Nightmare disables your prayer.',
} as const;

/** Phase 3: the protection that would stop her attack goes off on her animation (WIKI, REC: "disabled your prayer" message). */
export const PRAYER_DISABLE_PHASE = 3;

/** Boss and minion spawns. Stats from the cache defs; bonuses UNVERIFIED (no wiki rows for the minions). */
const minion = (hp: number, defence: number, ranged = 1, magic = 1): NpcCombat => ({
  hitpoints: hp, attack: 1, strength: 1, defence, ranged, magic,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
});

export function bossSpawn(npcId: number, tile: Tile, hp: number, attackable: boolean): NpcSpawn {
  const asleep = npcId === NPC.asleep;
  return {
    npcId, name: "Phosani's Nightmare", combatLevel: 1024, tile, size: BOSS_SIZE,
    standSeq: asleep ? SEQ.asleep : npcId === NPC.blast ? SEQ.blastIdle : SEQ.idle, walkSeq: asleep ? SEQ.asleep : SEQ.walk,
    orientation: 0, combat: COMBAT, boss: true, attackable, hp, freezable: false,
  };
}
export function totemSpawn(index: number, stage: 0 | 1 | 2, hp: number): NpcSpawn {
  const spec = TOTEMS[index]!;
  return {
    npcId: NPC.totems[spec.corner][stage], name: 'Totem', combatLevel: 0, tile: spec.tile, size: TOTEM_SIZE,
    standSeq: stage === 2 ? SEQ.totemCharged : -1, walkSeq: -1, orientation: 0,
    // One more than the charge so a full charge never kills it; the bar reads what is left plus one (UNVERIFIED).
    combat: minion(TOTEM_CHARGE + 1, 0), attackable: stage === 1, hp,
  };
}
export function huskSpawn(style: 'magic' | 'ranged', tile: Tile): NpcSpawn {
  return {
    npcId: NPC.husk[style], name: 'Husk', combatLevel: 104, tile, size: 1, standSeq: SEQ.husk.idle, walkSeq: SEQ.husk.walk, orientation: 0,
    combat: minion(HUSK_HP, 20, style === 'ranged' ? 80 : 1, style === 'magic' ? 80 : 1),
  };
}
export function parasiteSpawn(weak: boolean, hp: number, tile: Tile): NpcSpawn {
  return {
    npcId: weak ? NPC.parasiteWeak : NPC.parasite, name: 'Parasite', combatLevel: weak ? 91 : 129, tile, size: 1,
    standSeq: SEQ.parasiteNpc.idle, walkSeq: SEQ.parasiteNpc.idle, orientation: 0,
    combat: { ...minion(hp, weak ? 40 : 60, 60, 60), hitpoints: hp },
  };
}
export function walkerSpawn(tile: Tile): NpcSpawn {
  return {
    npcId: NPC.sleepwalker, name: 'Sleepwalker', combatLevel: 3, tile, size: 1, standSeq: SEQ.walker.idle, walkSeq: SEQ.walker.walk, orientation: 0,
    combat: minion(WALKER_HP, 0), blocksNpcs: false,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 8609 NIGHTMARE_RESPAWN, 8607 NIGHTMARE_DESPAWN). */
export const STAGE_SEQ = { spawn: 8609, despawn: 8607 } as const;
