// Fortis Colosseum waves 1-11 (docs/bosses/colosseum.md). Every value names its source:
//   WIKI   oldschool.runescape.wiki Fortis_Colosseum (oldid 15404131), Fortis_Colosseum/Strategies (15429707),
//          Fortis_Colosseum/Modifiers (15163385) and the monster pages (Serpent_shaman, Jaguar_warrior,
//          Javelin_Colossus 15411467, Manticore 15200487, Shockwave_Colossus 15200488,
//          Minotaur_(Fortis_Colosseum) 15412054, Fremennik_warband_archer 15263423 / _seer 15200484 /
//          _berserker 15299774)
//   CACHE  the game cache (npc stats and ids, seq and spotanim ids, region 7216 collision)
//   REC    our recordings of real wave runs, checked by tick: replays/_transcripts/poh/
//          community_bosses_OSRS-Colosseum-1232-rev238-LeaguesVI.txt (waves 1-3) and ...-1239-rev238-... (waves 1-11)
//   UNVERIFIED  no source above says it: a guess, or a number from a third-party table / observation that neither the
//          wiki nor our recordings confirmed

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square of the arena (28, 48), the same one Sol Heredit's wave 12 uses (CACHE). */
export const REGION = 7216;
const ORIGIN = { x: 28 * 64, y: 48 * 64 } as const;
/** A tile of the arena by its coordinates inside the map square. */
export const local = (x: number, y: number): Tile => ({ x: ORIGIN.x + x, y: ORIGIN.y + y, plane: 0 });
/** The coordinates inside the map square. */
export const localOf = (t: Tile): [number, number] => [t.x - ORIGIN.x, t.y - ORIGIN.y];

export type Kind = 'shaman' | 'jaguar' | 'javelin' | 'manticore' | 'shockwave' | 'minotaur' | 'berserker' | 'archer' | 'seer';
export type WaveKind = Exclude<Kind, 'berserker' | 'archer' | 'seer'>;
export type Style = 'melee' | 'ranged' | 'magic';

// ---- ids ----

export const MINIMUS = { npcId: 12808, stand: 11092, spawn: 10862 } as const;
export const BEES_ID = 12823;
export const BEES_SEQ = { spawn: 10821, attack: 10823, despawn: 10824 } as const;
export const SAND_LOC = 50746;

/**
 * Where the player stands when wave 1 starts (REC 1232 tick 31: (1824, 3101)). The player arrives at (32, 22) and walks
 * to Minimus, so the start tile is the player's own choice; this is the recorded one.
 */
export const PLAYER_START = local(32, 29);
/** Minimus before wave 1 (REC 1232 tick 19: (1824, 3106) saying the greeting). */
export const MINIMUS_START = local(32, 34);
export const GREETING = 'Let me know when you want to begin.';

// ---- timings ----

/** Monsters are placed 5 ticks after Minimus is gone (REC 1232: Minimus removed tick 26, "Wave: 1" and the adds tick 31; 1232 waves 2-3 the same). */
export const WAVE_START_DELAY = 5;
/** A monster cannot attack before the third tick after it was placed (REC 1232: the shaman's first cast on S+3 then every 5; 1239: a manticore's charge starts S+7 = first orb S+13). */
export const FIRST_ATTACK_DELAY = 3;
/** Reinforcements arrive 66 ticks after the monsters were placed (REC 1239 waves 2 and 3: jaguar +66 both; WIKI: after 40 seconds). */
export const REINFORCEMENT_DELAY = 66;
/** Ticks from a dead monster's kill until it is gone: the manticore and minotaur 4, the rest 3 (UNVERIFIED: third-party observation). */
export const DEATH_TICKS: Record<Kind, number> = {
  shaman: 3, jaguar: 3, javelin: 3, manticore: 4, shockwave: 3, minotaur: 4, berserker: 3, archer: 3, seer: 3,
};
/** Ticks from "Wave N completed!" until Minimus appears (REC 1232: line tick 48, Minimus tick 51; waves 2 and 3 the same). */
export const INTERMISSION_DELAY = 3;
/** A warbander walks two ticks after it appeared (UNVERIFIED: third-party observation; REC 1232 shows them walking on S+3). */
export const WARBAND_WALK_AFTER = 2;

// ---- spawns ----

/** Where a wave's monsters can be placed, their south-west tile in map-square coordinates (REC 1232 / 1239: every monster seen stood on one, e.g. (1827, 3109) = [35, 37] and (1836, 3104) = [44, 32]; the list itself is a third-party table, UNVERIFIED as complete). */
export const SPAWN_POINTS: readonly (readonly [number, number])[] = [
  [19, 32], [25, 34], [19, 37], [29, 37], [35, 37], [33, 42], [29, 31], [35, 31], [32, 27], [40, 35], [44, 37], [44, 32],
];
/** A spawn point within this many tiles of the player (Chebyshev) is not used (UNVERIFIED, third-party table). */
export const SPAWN_EXCLUSION = 4;
/** The warband archer is placed on a random tile of this 7x7 square; seer +2,0; berserker +1,+1 (REC 1232 wave 1: archer (1825, 3106), seer (1827, 3106), berserker (1826, 3107)). */
export const WARBAND_SQUARE = { minX: 28, minY: 33, size: 7 } as const;
export const WARBAND_OFFSETS: Record<'archer' | 'seer' | 'berserker', readonly [number, number]> = { archer: [0, 0], seer: [2, 0], berserker: [1, 1] };
/** Quartet's fourth warbander: one south-east of the archer (UNVERIFIED, inferred). */
export const QUARTET_OFFSET = [1, -1] as const;
/**
 * Reinforcement row: the north gate (y 48) when the player stands at y >= 33 (third-party rule, WIKI: the nearer gate), else
 * the south one (REC 1239 waves 2-3: a lone jaguar at (1825, 3092) and (1823, 3092) = y 20, x 33 and 31); the north row's
 * first x is 32 or 33 (third-party observation, UNVERIFIED).
 */
export const REINFORCEMENT_ROW = { north: 48, south: 20, northFromPlayerY: 33, northStartX: [32, 33], southStartX: [31, 33] } as const;

// ---- waves (WIKI Strategies) ----

export interface WaveDef {
  readonly shaman?: number;
  readonly javelin?: number;
  readonly manticore?: number;
  readonly shockwave?: number;
  readonly reinforcements: readonly WaveKind[];
}
export const WAVES: readonly WaveDef[] = [
  { shaman: 1, reinforcements: ['jaguar'] },
  { shaman: 1, javelin: 1, reinforcements: ['jaguar'] },
  { shaman: 1, javelin: 2, reinforcements: ['jaguar'] },
  { shaman: 1, manticore: 1, reinforcements: ['shaman', 'jaguar'] },
  { shaman: 1, javelin: 1, manticore: 1, reinforcements: ['shaman', 'jaguar'] },
  { shaman: 1, javelin: 2, manticore: 1, reinforcements: ['shaman', 'jaguar'] },
  { javelin: 1, manticore: 1, shockwave: 1, reinforcements: ['minotaur'] },
  { javelin: 2, manticore: 1, shockwave: 1, reinforcements: ['minotaur'] },
  { javelin: 1, manticore: 2, reinforcements: ['minotaur'] },
  { javelin: 2, manticore: 2, reinforcements: ['minotaur', 'shaman'] },
  { javelin: 1, manticore: 2, shockwave: 1, reinforcements: ['minotaur', 'shaman'] },
];
export const LAST_WAVE = WAVES.length;
/** Kinds in the order a wave lists them before the shuffle. */
export const KIND_ORDER: readonly ('shaman' | 'javelin' | 'manticore' | 'shockwave')[] =['shaman', 'javelin', 'manticore', 'shockwave'];
/** Order the monsters take their turns in (npc index order = spawn order). Warband first (REC 1232: the warband adds come before the shaman's). */
export const TURN_ORDER: readonly Kind[] = ['berserker', 'archer', 'seer', 'manticore', 'shaman', 'javelin', 'shockwave', 'jaguar', 'minotaur'];

// ---- monsters ----

const stats = (hitpoints: number, attack: number, strength: number, defence: number, ranged: number, magic: number): Pick<NpcCombat, 'hitpoints' | 'attack' | 'strength' | 'defence' | 'ranged' | 'magic'> =>
  ({ hitpoints, attack, strength, defence, ranged, magic });

export interface MonsterDef {
  readonly npcId: number;
  readonly name: string;
  readonly combatLevel: number;
  readonly size: number;
  readonly stand: number;
  readonly walk: number;
  /** Ticks between attacks (the manticore: its charge). */
  readonly speed: number;
  /** Attack range in tiles (melee 1). */
  readonly range: number;
  readonly style: Style;
  readonly seq: { readonly attack?: number; readonly spawn?: number; readonly death: number; readonly extra?: number; readonly defend?: number };
  readonly combat: NpcCombat;
}

/** Levels: CACHE (and WIKI combat stats); bonuses and speed: WIKI infoboxes; the magic-defence of the manticore, shockwave, minotaur and warband: WIKI. */
export const MONSTERS: Record<Kind, MonsterDef> = {
  shaman: {
    npcId: 12811, name: 'Serpent shaman', combatLevel: 161, size: 1, stand: 813, walk: 1205, speed: 5, range: 10, style: 'magic',
    seq: { attack: 10859, spawn: 10861, death: 10860 },
    combat: { ...stats(125, 100, 90, 90, 160, 220), defenceBonus: { stab: 30, slash: 30, crush: 30, magic: 15, ranged: 50 }, attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 50 }, attackSpeed: 5 },
  },
  jaguar: {
    npcId: 12810, name: 'Jaguar warrior', combatLevel: 234, size: 2, stand: 808, walk: 819, speed: 5, range: 1, style: 'melee',
    seq: { attack: 10847, spawn: 10862, death: 10849 },
    combat: { ...stats(125, 200, 330, 125, 160, 100), defenceBonus: { stab: 30, slash: 30, crush: 30, magic: 15, ranged: 45 }, attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 }, attackSpeed: 5 },
  },
  javelin: {
    npcId: 12817, name: 'Javelin Colossus', combatLevel: 278, size: 3, stand: 10889, walk: 10879, speed: 5, range: 15, style: 'ranged',
    seq: { attack: 10892, extra: 10893, death: 10894 },
    combat: { ...stats(220, 200, 300, 190, 360, 225), defenceBonus: { stab: 15, slash: 15, crush: 15, magic: 20, ranged: 30 }, attackBonus: 0, attackBonuses: { melee: 0, ranged: 25, magic: 0 }, attackSpeed: 5 },
  },
  manticore: {
    npcId: 12818, name: 'Manticore', combatLevel: 320, size: 3, stand: 10863, walk: 10864, speed: 10, range: 15, style: 'ranged',
    seq: { spawn: 10871, extra: 10868, attack: 10869, death: 10866 },
    combat: { ...stats(250, 300, 300, 250, 350, 300), defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 10, ranged: 25 }, attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 0 }, attackSpeed: 10 },
  },
  shockwave: {
    npcId: 12819, name: 'Shockwave Colossus', combatLevel: 239, size: 3, stand: 10902, walk: 10881, speed: 5, range: 15, style: 'magic',
    seq: { attack: 10903, death: 10895 },
    combat: { ...stats(125, 120, 190, 150, 220, 350), defenceBonus: { stab: 15, slash: 15, crush: 15, magic: 5, ranged: 35 }, attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 55 }, attackSpeed: 5 },
  },
  minotaur: {
    npcId: 12812, name: 'Minotaur', combatLevel: 318, size: 3, stand: 10840, walk: 10842, speed: 5, range: 1, style: 'melee',
    seq: { attack: 10843, extra: 10844, spawn: 10845, death: 10846 },
    combat: { ...stats(225, 300, 360, 190, 120, 250), defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 12 }, attackBonus: 0, attackBonuses: { melee: 15, ranged: 0, magic: 0 }, attackSpeed: 5 },
  },
  berserker: {
    npcId: 12816, name: 'Fremennik warband berserker', combatLevel: 103, size: 1, stand: 808, walk: 819, speed: 6, range: 1, style: 'melee',
    seq: { attack: 10856, spawn: 10861, defend: 10857, death: 10858 },
    combat: { ...stats(48, 110, 110, 80, 110, 110), defenceBonus: { stab: 50, slash: 50, crush: 50, magic: 0, ranged: 75 }, attackBonus: 0, attackBonuses: { melee: 150, ranged: 0, magic: 150 }, attackSpeed: 6 },
  },
  archer: {
    npcId: 12814, name: 'Fremennik warband archer', combatLevel: 104, size: 1, stand: 808, walk: 819, speed: 6, range: 1, style: 'ranged',
    seq: { attack: 10850, spawn: 10861, defend: 10851, death: 10852 },
    combat: { ...stats(50, 110, 110, 80, 110, 110), defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 75, ranged: 50 }, attackBonus: 0, attackBonuses: { melee: 150, ranged: 150, magic: 150 }, attackSpeed: 6 },
  },
  seer: {
    npcId: 12815, name: 'Fremennik warband seer', combatLevel: 104, size: 1, stand: 813, walk: 1205, speed: 6, range: 1, style: 'magic',
    seq: { attack: 10853, spawn: 10861, defend: 10854, death: 10855 },
    combat: { ...stats(50, 110, 110, 80, 110, 110), defenceBonus: { stab: 50, slash: 50, crush: 50, magic: 30, ranged: 0 }, attackBonus: 0, attackBonuses: { melee: 0, ranged: 0, magic: 150 }, attackSpeed: 6 },
  },
};

export function monsterSpawn(kind: Kind, tile: Tile): NpcSpawn {
  const m = MONSTERS[kind];
  return { npcId: m.npcId, name: m.name, combatLevel: m.combatLevel, tile, size: m.size, standSeq: m.stand, walkSeq: m.walk, orientation: 0, combat: m.combat };
}

// ---- attacks ----

/** Serpent shaman: 28 max (WIKI main page and monster page; the strategy page says 27), reach 10; the hit lands 3 ticks after the cast, 4 from 9 tiles (the delay and projectile cycles UNVERIFIED, third-party observation; first cast S+3 then every 5 is REC 1232). */
export const SHAMAN = { maxHit: 28, delay: (steps: number): number => (steps >= 9 ? 4 : 3), projectile: { start: 67, perTile: 4, least: 13, slope: 14, startHeight: 172, endHeight: 146 }, cast: { height: 92 }, impact: { height: 124 } } as const;
/** Jaguar warrior: three slash hits of up to 47, each with its own rolls, all on the attack tick (WIKI; the tick is UNVERIFIED). */
export const JAGUAR = { maxHit: 47, hits: 3 } as const;
/** Javelin colossus (WIKI): 48 max ranged; every fifth attack a javelin lands on the player's tile, ignoring prayer. */
export const JAVELIN = {
  maxHit: 48, delay: 3, every: 5, projectile: { start: 58, end: 90, slope: 16, startHeight: 200, endHeight: 138 },
  /** Landing 6 ticks after the throw; launch / fall / blast graphics at 60 / 120 / 180 cycles (the 60 cycle launch graphic REC 1232 ticks 83 and 130; the rest and the 6-tick landing UNVERIFIED, third-party observation). */
  landTicks: 6, cycles: { launch: 60, fall: 120, blast: 180 },
  /** Damage of the high javelin: UNVERIFIED (recorded only that a player one tile off took nothing). */
  highMin: 0, highMax: 40,
} as const;
/** Manticore: orbs ranged / magic (either order) then melee; 36 / 31 / 31 max (WIKI); charge 10 ticks, orbs leave 1 tick apart, land 1 tick later, prayer read as they leave (UNVERIFIED, third-party observation; the charge timing is REC 1239). */
export const MANTICORE = {
  max: { ranged: 36, magic: 31, melee: 31 } as Record<Style, number>, charge: 10, delay: 1, copyRange: 15, heldBack: 5,
  flight: { cycles: 30, slope: 127, endHeight: 50 }, heights: [300, 400, 500] as const, impactHeight: 100,
  /** The charge animation starts 6 ticks before the first orb leaves (REC 1239 wave 4: spawn tick 335, charge seq 10868 tick 342). */
  chargeClipLeft: 6,
  orders: [['ranged', 'magic', 'melee'], ['magic', 'ranged', 'melee']] as readonly (readonly Style[])[],
  anyOrders: [['ranged', 'magic', 'melee'], ['magic', 'ranged', 'melee'], ['ranged', 'melee', 'magic'], ['magic', 'melee', 'ranged'], ['melee', 'ranged', 'magic'], ['melee', 'magic', 'ranged']] as readonly (readonly Style[])[],
} as const;
/** Shockwave colossus (WIKI): 56 max magic; the hit lands floor((2 x steps + 4) / 7) + 2 ticks after the clap (UNVERIFIED: third-party observation at 3-5 steps, a third-party table beyond). */
export const SHOCKWAVE = { maxHit: 56, delay: (steps: number): number => Math.floor((2 * steps + 4) / 7) + 2, projectile: { start: 50, base: 26, perTile: 8, startHeight: 158, endHeight: 100, slope: 0 }, impactHeight: 64 } as const;
/** Minotaur (WIKI): 74 max crush, the hit lands a tick after the swing and the prayer is read then; heals a monster below 75% hp whose centre is within 7 tiles and in sight while the player is not in melee reach. */
export const MINOTAUR = { maxHit: 74, delay: 1, healBelow: 0.75, healRange: 7, healHeight: 128 } as const;
/** Warband: attack ticks after the spawn berserker 3, seer 4, archer 5, then every 6, hits landing 1 tick later (UNVERIFIED, third-party observation); max 29 / 12 / 14 and attack speed 6 (WIKI). */
export const WARBAND = {
  first: { berserker: 3, seer: 4, archer: 5, quartet: 3 } as Record<string, number>, every: 6, delay: 1,
  max: { berserker: 29, seer: 12, archer: 14 } as Record<string, number>,
  /** Slot beside the player: berserker north, archer west, seer east, the fourth south (UNVERIFIED, third-party observation). */
  slot: { berserker: [0, 1], archer: [-1, 0], seer: [1, 0], quartet: [0, -1] } as Record<string, readonly [number, number]>,
  fallback: [0, -1] as readonly [number, number],
  flight: { archer: { start: 10, end: 30, slope: 15, startHeight: 163, endHeight: 146 }, seer: { start: 10, end: 30, slope: 16, startHeight: 172, endHeight: 124 } },
} as const;

export const SPOT = {
  shaman: { cast: 1458, projectile: 1459, impact: 1460 },
  javelin: 2673,
  javelinHigh: { launch: 2676, shadow: 1446, falling: 2674, blast: 2265 },
  orb: { ranged: 2683, magic: 2681, melee: 2685 } as Record<Style, number>,
  orbImpact: { ranged: 2684, magic: 2682, melee: 2686 } as Record<Style, number>,
  shockwave: 2520,
  shockwaveImpact: 2254,
  heal: 444,
  arrow: 9,
  fireblast: 130,
  fireblastImpact: 131,
  /** Volatility explosions by monster family (UNVERIFIED: third-party observation of 14 deaths). */
  explosion: { human: 2713, manticore: 2721, colossus: 2722, minotaur: 2723 },
  /** Per-tile fire of the blast (the same mapanim Sol's blast uses). */
  explosionTile: 131,
} as const;

// ---- modifiers ----

export const TIERS = ['Off', 'I', 'II', 'III'] as const;
export type Tier = 0 | 1 | 2 | 3;
export function tierOf(v: unknown): Tier {
  const i = TIERS.indexOf(v as (typeof TIERS)[number]);
  return (i < 0 ? 0 : i) as Tier;
}

export type ModifierId = 'blasphemy' | 'relentless' | 'frailty' | 'doom' | 'myopia' | 'volatility' | 'bees' | 'quartet' | 'mantimayhem' | 'reentry' | 'dynamicduo';
export const MODIFIERS: readonly { readonly id: ModifierId; readonly name: string; readonly levels: number; readonly text: readonly string[]; readonly fromWave?: number }[] = [
  { id: 'blasphemy', name: 'Blasphemy', levels: 3, text: ['Prayer is drained by 20% of damage received.', 'Prayer is drained by 40% of damage received.', 'Prayer is drained by 60% of damage received.'] },
  { id: 'relentless', name: 'Relentless', levels: 3, text: ['Enemies ignore 33% of your defence and hit an extra 1 damage.', 'Enemies ignore 66% of your defence and hit an extra 3 damage.', 'Enemies ignore all defence and hit an extra 6 damage.'] },
  { id: 'frailty', name: 'Frailty', levels: 3, text: ['Your maximum HP is reduced by 10%.', 'Your maximum HP is reduced by 20%.', 'Your maximum HP is reduced by 40%.'] },
  { id: 'doom', name: 'Doom', levels: 3, text: ['Certain death at 15 stacks of Doom. Resets each wave.', 'Certain death at 10 stacks of Doom. Resets each wave.', 'Certain death at 5 stacks of Doom. Resets each wave.'] },
  { id: 'myopia', name: 'Myopia', levels: 3, text: ['Your range is reduced by 2 tiles.', 'Your range is reduced by 4 tiles.', 'Your range is reduced by 6 tiles.'] },
  { id: 'volatility', name: 'Volatility', levels: 3, text: ['Enemies explode on death.', 'Enemies explode in a large radius on death.', 'Enemies explode in a large radius on death and leave molten sand.'] },
  { id: 'bees', name: 'Bees!', levels: 3, text: ['A swarm of angry bees drifts around the arena.', 'Two swarms of angry bees drift around the arena.', 'Three swarms of angry bees drift around the arena.'] },
  { id: 'quartet', name: 'Quartet', levels: 1, text: ['An extra random Fremennik warbander spawns every wave.'] },
  { id: 'mantimayhem', name: 'Mantimayhem', levels: 3, text: ['Manticores fire an additional projectile per orb.', 'Manticores fire an additional projectile per orb (the venom of this level is not simulated).', 'Manticore orbs can come in any order.'] },
  { id: 'reentry', name: 'Reentry', levels: 3, text: ['Javelins leave a temporary pool of molten sand where they land.', 'Javelins leave a big permanent pool of molten sand.', 'Javelins leave a very big permanent pool of molten sand.'] },
  { id: 'dynamicduo', name: 'Dynamic Duo', levels: 1, text: ['Shockwave Colossi always spawn in pairs.'], fromWave: 7 },
];
/** The first wave always offers these three (WIKI Strategies). */
export const FIRST_OFFER: readonly ModifierId[] = ['blasphemy', 'relentless', 'frailty'];

/** Relentless: max hit +1 / +3 / +6 (WIKI); level III skips the accuracy roll. The defence bypass of I / II (33% / 66%) is not simulated. */
export const RELENTLESS_BONUS = [0, 1, 3, 6] as const;
export const BLASPHEMY_DRAIN = [0, 0.2, 0.4, 0.6] as const;
export const DOOM_LIMIT = [0, 15, 10, 5] as const;
export const FRAILTY_PERCENT = [0, 10, 20, 40] as const;
export const MYOPIA_TILES = [0, 2, 4, 6] as const;
/** Volatility: blast reaches 1 tile round the footprint, 2 at levels II and III; 16-25 damage (UNVERIFIED: two third-party samples, 16 and 25). */
export const VOLATILITY = { radius: [0, 1, 2, 2] as const, min: 16, max: 25 } as const;
/** Molten sand: 6-8 a tick, unblockable (the numbers recorded for Sol's sand; UNVERIFIED for the waves). */
export const SAND = { min: 6, max: 8 } as const;
/** Reentry II / III also cover the tiles SW and W of that (WIKI). */
export const REENTRY_EXTRA: readonly (readonly [number, number])[] = [[-1, -1], [-2, -1]];
/** Bees (WIKI Strategies): 15-20 damage unblockable while under the player, move every 12 ticks, 1 hp, respawn after 30 s. */
export const BEES = { min: 15, max: 20, moveEvery: 12, respawn: 50 } as const;
