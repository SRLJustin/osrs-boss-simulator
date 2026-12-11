// Barrows brothers numbers (docs/bosses/barrows.md). Sources: [CACHE] = cache dumps of the current DEFAULT_CACHE_ID,
// [MAP] = collision built from region 14231 plane 3, [W page oldid] = the wiki as fetched 2026-12-10, [REC] = the
// recordings replays/bosses/OSRS-Barrows (rev 239) and the seven replays/community/bosses/OSRS-Barrows-* (rev 227 /
// 237), counted with a transcript parser (counts in the doc). UNVERIFIED = neither covers it.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The six crypts are one map square, plane 3 [MAP]; the brothers rise there when a player searches the sarcophagus. */
export const REGION = 14231;
export const PLANE = 3;

const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

export type BrotherId = 'Ahrim' | 'Dharok' | 'Guthan' | 'Karil' | 'Torag' | 'Verac';
export const BROTHERS: readonly BrotherId[] = ['Ahrim', 'Dharok', 'Guthan', 'Karil', 'Torag', 'Verac'];

/** Npc ids [CACHE, REC barrows_* names]. */
export const NPC = { Ahrim: 1672, Dharok: 1673, Guthan: 1674, Karil: 1675, Torag: 1676, Verac: 1677 } as const;

/** Shared seqs: human death 836 for all six [REC 530 deaths]. */
export const DEATH_SEQ = 836;
/** Removed 2 ticks after the death seq starts [REC 530 of 559 deaths; the rest left by teleport]. */
export const DESPAWN_AFTER_DEATH = 2;
/** First attack 3 ticks after the npc appears [REC: 233 / 130 / 142 / 128 / 147 / 146 of the first attacks]. */
export const FIRST_ATTACK = 3;

/** Spotanims [CACHE names, REC]. */
export const SPOT = {
  /** Ahrim's Fire Wave: cast on him, projectile, impact on the target; 85 = splash (a missed roll). */
  waveCast: 155, waveTravel: 156, waveImpact: 157, splash: 85,
  confuseCast: 102, confuseTravel: 103, confuseImpact: 104,
  weakenCast: 105, weakenTravel: 106, weakenImpact: 107,
  curseCast: 108, curseTravel: 109, curseImpact: 110,
  /** Karil's crossbow bolt. */
  bolt: 27,
  /** Set effects shown on the player: Guthan's heal, Torag's drain, Ahrim's aura, Karil's shot [REC, height 92 each]. */
  guthanEffect: 398, toragEffect: 399, ahrimEffect: 400, karilEffect: 401,
} as const;
export const EFFECT_HEIGHT = { guthan: 92, torag: 92, ahrim: 92, karil: 92 } as const;
export const IMPACT_HEIGHT = 124;
export const CAST_HEIGHT = 92;

/**
 * Sounds [REC]: melee attack synths (Dharok 1319 in 481 of 873 attacks, Guthan 1325 488 / 664, Torag 1330 454 / 625,
 * Verac 1333 495 / 723); Ahrim's area sounds: wave cast 162 at him, impact 163 / splash 227 at the target on the
 * flight end (348 / 202 of 592); Confuse cast 119 and impact 121, Weaken cast 3011, Curse cast 127 and impact 126
 * (both at the flight end); Weaken's impact 3010 at the target with no delay (4 of 4 landed Weakens on the recorder).
 * Karil's bolt: area 2695 range 5 at his tile on the attack tick (835 of 844 attacks, 581 of 581 at the recorder).
 */
export const SOUND = {
  Dharok: 1319, Guthan: 1325, Torag: 1330, Verac: 1333,
  waveCast: 162, waveImpact: 163, splash: 227, confuseCast: 119, confuseImpact: 121, weakenCast: 3011, weakenImpact: 3010, curseCast: 127, curseImpact: 126,
  karilShot: 2695,
} as const;
export const AREA_RANGE = 10;
/** Karil's shot sound is sent at range 5 [REC 835 of 835]. */
export const KARIL_SOUND_RANGE = 5;

/** Projectile flights [REC]: start cycle, end = base + perTile * distance, heights, slope, progress. */
export const BOLT_FLIGHT = { start: 41, base: 46, perTile: 5, startHeight: 155, endHeight: 146, slope: 5, progress: 11 } as const;
export const SPELL_FLIGHT = { start: 51, base: 46, perTile: 10, startHeight: 172, endHeight: 124, slope: 16, progress: 64 } as const;
/**
 * Hit delay in ticks after the attack [REC dist,offset counts]: Karil 1 + floor((3 + d) / 6) (d 1-2: +1 510 times,
 * d 3: +2 29 of 34), Ahrim 1 + floor((1 + d) / 3) (d 1: +1 100 of 111, d 2: +2 109 of 134, d 3: +2 8 of 18); melee +0.
 */
export const boltDelay = (d: number): number => 1 + Math.floor((3 + d) / 6);
export const spellDelay = (d: number): number => 1 + Math.floor((1 + d) / 3);

/** Attack ranges in tiles (edge to edge). UNVERIFIED: recorded shots reach 7 (Karil) and 8 (Ahrim), most within 1-3. */
export const RANGE = { Karil: 7, Ahrim: 10 } as const;

/** One brother: what he is and where his crypt is. */
export interface Brother {
  readonly id: BrotherId;
  readonly npcId: number;
  readonly name: string;
  readonly level: number;
  readonly style: 'melee' | 'ranged' | 'magic';
  readonly meleeType?: 'stab' | 'slash' | 'crush';
  /** Wiki max hit (Dharok: at full hp; Verac: 23 through armour, 15 through Protect from Melee). */
  readonly maxHit: number;
  readonly seq: { readonly stand: number; readonly walk: number; readonly attack: number; readonly block: number };
  readonly combat: NpcCombat;
  /** Search tile in front of the sarcophagus [REC player tile at the spawn]. */
  readonly player: Tile;
  /** Rise tile: the most recorded one inside the crypt floor [REC]. */
  readonly spawn: Tile;
  /** The sarcophagus footprint and the crypt floor (the '.' tiles of the map dump) [MAP]. */
  readonly sarcophagus: { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number };
  readonly floor: { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number };
}

// Levels in cache order are att, def, str, hp, rng, mag [CACHE]; bonuses from each wiki infobox [W pages below].
// Every brother: Spectral, 50% weakness to wind spells, not poison or venom immune (npcstats rows: the integrator's).
const combat = (lv: { attack: number; strength: number; defence: number; ranged: number; magic: number }, atk: { melee: number; ranged: number; magic: number },
  def: { stab: number; slash: number; crush: number; magic: number; ranged: number }, speed: number): NpcCombat => ({
  hitpoints: 100, ...lv, attackBonus: atk.melee, attackBonuses: atk, defenceBonus: def, attackSpeed: speed,
});
const MELEE_LV = { attack: 100, strength: 100, defence: 100, ranged: 1, magic: 1 };

/**
 * Attack speeds [W, REC gap counts]: Ahrim 6 (382), Dharok 7 (330), Guthan 5 (398), Karil 4 (489), Torag 5 (313),
 * Verac 5 (393). Seqs [CACHE stand / walk, REC attack / block].
 */
export const BROTHER: { readonly [B in BrotherId]: Brother } = {
  // [W Ahrim_the_Blighted 15199256] max 20, magic attack +73, ranged -19.
  Ahrim: {
    id: 'Ahrim', npcId: NPC.Ahrim, name: 'Ahrim the Blighted', level: 98, style: 'magic', maxHit: 20,
    seq: { stand: 813, walk: 1205, attack: 1167, block: 2079 },
    combat: combat({ attack: 1, strength: 1, defence: 100, ranged: 1, magic: 100 }, { melee: 0, ranged: -19, magic: 73 }, { stab: 103, slash: 85, crush: 117, magic: 73, ranged: 0 }, 6),
    player: t(3556, 9701), spawn: t(3555, 9701), sarcophagus: { x0: 3555, x1: 3556, y0: 9698, y1: 9700 }, floor: { x0: 3552, x1: 3559, y0: 9697, y1: 9702 },
  },
  // [W Dharok_the_Wretched 15412014] max 29 at full hp, 57 at 1; slash; ranged attack -18, magic -58.
  Dharok: {
    id: 'Dharok', npcId: NPC.Dharok, name: 'Dharok the Wretched', level: 115, style: 'melee', meleeType: 'slash', maxHit: 29,
    seq: { stand: 2065, walk: 2064, attack: 2067, block: 424 },
    combat: combat(MELEE_LV, { melee: 0, ranged: -18, magic: -58 }, { stab: 252, slash: 250, crush: 244, magic: -11, ranged: 249 }, 7),
    player: t(3556, 9716), spawn: t(3556, 9717), sarcophagus: { x0: 3554, x1: 3556, y0: 9714, y1: 9715 }, floor: { x0: 3551, x1: 3558, y0: 9712, y1: 9717 },
  },
  // [W Guthan_the_Infested 15412012] max 24, crush; ranged -19, magic -50.
  Guthan: {
    id: 'Guthan', npcId: NPC.Guthan, name: 'Guthan the Infested', level: 115, style: 'melee', meleeType: 'crush', maxHit: 24,
    seq: { stand: 813, walk: 1205, attack: 2080, block: 430 },
    combat: combat(MELEE_LV, { melee: 0, ranged: -19, magic: -50 }, { stab: 259, slash: 257, crush: 241, magic: -11, ranged: 250 }, 5),
    player: t(3537, 9704), spawn: t(3536, 9704), sarcophagus: { x0: 3538, x1: 3540, y0: 9703, y1: 9704 }, floor: { x0: 3535, x1: 3543, y0: 9701, y1: 9706 },
  },
  // [W Karil_the_Tainted 15317918] max 20; ranged attack +134, magic -26.
  Karil: {
    id: 'Karil', npcId: NPC.Karil, name: 'Karil the Tainted', level: 98, style: 'ranged', maxHit: 20,
    seq: { stand: 808, walk: 819, attack: 2075, block: 424 },
    combat: combat({ attack: 1, strength: 1, defence: 100, ranged: 100, magic: 1 }, { melee: 0, ranged: 134, magic: -26 }, { stab: 79, slash: 71, crush: 90, magic: 106, ranged: 100 }, 4),
    player: t(3549, 9684), spawn: t(3550, 9686), sarcophagus: { x0: 3550, x1: 3551, y0: 9682, y1: 9684 }, floor: { x0: 3547, x1: 3554, y0: 9681, y1: 9686 },
  },
  // [W Torag_the_Corrupted 15412013] max 23, crush, two hammer hits since 6 August 2025; ranged -11, magic -33.
  Torag: {
    id: 'Torag', npcId: NPC.Torag, name: 'Torag the Corrupted', level: 115, style: 'melee', meleeType: 'crush', maxHit: 23,
    seq: { stand: 808, walk: 819, attack: 2068, block: 424 },
    combat: combat(MELEE_LV, { melee: 0, ranged: -11, magic: -33 }, { stab: 221, slash: 235, crush: 222, magic: 0, ranged: 221 }, 5),
    player: t(3569, 9684), spawn: t(3568, 9684), sarcophagus: { x0: 3569, x1: 3570, y0: 9685, y1: 9687 }, floor: { x0: 3566, x1: 3573, y0: 9684, y1: 9688 },
  },
  // [W Verac_the_Defiled 15345458] max 23 stab, 15 through Protect from Melee; ranged -14, magic -42.
  Verac: {
    id: 'Verac', npcId: NPC.Verac, name: 'Verac the Defiled', level: 115, style: 'melee', meleeType: 'stab', maxHit: 23,
    seq: { stand: 2061, walk: 2060, attack: 2062, block: 2063 },
    combat: combat(MELEE_LV, { melee: 0, ranged: -14, magic: -42 }, { stab: 227, slash: 230, crush: 221, magic: 0, ranged: 225 }, 5),
    player: t(3575, 9706), spawn: t(3575, 9705), sarcophagus: { x0: 3573, x1: 3574, y0: 9705, y1: 9707 }, floor: { x0: 3570, x1: 3577, y0: 9704, y1: 9708 },
  },
};

/**
 * Ahrim's stat spells: seq, spotanims, sounds and the stat each lowers [REC: 64 / 56 / 58 casts, messages].
 * `impactDelayed`: the impact sound waits for the flight end (Confuse, Curse) or is sent at once (Weaken) [REC].
 */
export const STAT_SPELL = {
  confuse: { seq: 1163, cast: SPOT.confuseCast, travel: SPOT.confuseTravel, impact: SPOT.confuseImpact, castSound: SOUND.confuseCast, impactSound: SOUND.confuseImpact, impactDelayed: true, stat: 'attack', message: 'You feel confused.' },
  weaken: { seq: 1164, cast: SPOT.weakenCast, travel: SPOT.weakenTravel, impact: SPOT.weakenImpact, castSound: SOUND.weakenCast, impactSound: SOUND.weakenImpact, impactDelayed: false, stat: 'strength', message: 'You feel weakened.' },
  curse: { seq: 1165, cast: SPOT.curseCast, travel: SPOT.curseTravel, impact: SPOT.curseImpact, castSound: SOUND.curseCast, impactSound: SOUND.curseImpact, impactDelayed: true, stat: 'defence', message: 'You feel weakened.' },
} as const;
export type StatSpell = keyof typeof STAT_SPELL;
/** 178 of 786 recorded Ahrim casts were a stat spell (22.6%); the sim casts one with chance 1 in 4. UNVERIFIED: the rule. */
export const STAT_SPELL_ONE_IN = 4;
/**
 * A stat spell lowers a stat only while it is at or above its base level [REC: 37 of 37 casts on a stat below base
 * splashed; 37 of 64 on a stat at or above base landed]: there it lands `in` of `of` casts (4 / 7 = 57%).
 * UNVERIFIED: whether that is a magic accuracy roll rather than a flat chance.
 */
export const STAT_SPELL_LAND = { in: 4, of: 7 } as const;
/** Lowered by floor(level * 5 / 100) + 1 [REC: 99 -> 94, 80 -> 75, 66 -> 62, 75 -> 71, 84 -> 79, 70 -> 66]. */
export const statSpellDrain = (level: number): number => Math.floor((level * 5) / 100) + 1;

/**
 * Set effects [W pages above; REC rates in the doc]:
 * - Dharok: max hit x (1 + missing hp / 100) (29 -> 57 at 1 hp).
 * - Guthan: 1 in 4 of his damaging hits heals him by the damage; Protect from Melee stops it (gfx 398 only unprayed).
 * - Karil: 1 in 4 accurate rolls lower Agility by 20% (68 -> 55, 99 -> 80, 55 -> 44); prayer does not stop it.
 * - Ahrim: 1 in 5 accurate rolls lower Strength by 5 (84 -> 79, 99 -> 94); prayer does not stop it.
 * - Torag: 1 in 4 accurate rolls drain run energy; prayer does not stop it. REC: 10000 -> 9521 with +21 regen
 *   the next tick, i.e. 5 energy points (500 units) flat; the wiki says 20% of the current energy.
 * - Verac: 1 in 4 attacks always hit through armour and prayer (max 15 under Protect from Melee).
 * The effect gfx, stat and energy changes are sent on the attack tick [REC], so these rolls happen there.
 */
export const EFFECT_ONE_IN = { Guthan: 4, Karil: 4, Ahrim: 5, Torag: 4, Verac: 4 } as const;
export const VERAC_PRAYED_MAX = 15;
export const karilAgilityDrain = (level: number): number => Math.floor(level / 5);
export const AHRIM_STRENGTH_DRAIN = 5;
export const TORAG_ENERGY_DRAIN = 500;
/** Dharok's max hit at hp of maxHp [W]. */
export const dharokMax = (base: number, hp: number, maxHp: number): number => Math.floor(base * (1 + (maxHp - hp) / 100));
/**
 * Torag's two hammer hits land on the same tick [REC: 2 splats on 292 of 293 rev 237 / 239 attacks, 1 on rev 227].
 * Each is its own roll with max 11 and 12 [W Torag's_hammers 2026-12-11: two independently rolled hits, the combined
 * max split rounded down / up; W Torag_the_Corrupted: he matches the hammers]. The one damaging recorded pair (4, 4)
 * fits either model. UNVERIFIED: which of the two max hits comes first.
 */
export const TORAG_HITS = [11, 12] as const;

/**
 * Crypt prayer drain [W Barrows/Strategies; REC 30-tick gaps between "Your prayers have been drained!"]: every 30 ticks
 * underground, 8 points plus one per brother already killed (drops of 8..14 recorded). UNVERIFIED: the first drain's
 * tick after entering the crypt (the sim uses 30).
 */
export const PRAYER_DRAIN = { every: 30, base: 8 } as const;
export const PRAYER_DRAIN_MESSAGE = 'Your prayers have been drained!';
/** Said when he rises [REC: "You dare disturb my rest!" on every crypt spawn]. */
export const RISE_TEXT = 'You dare disturb my rest!';

export function brotherSpawn(b: Brother, tile: Tile = b.spawn): NpcSpawn {
  return {
    npcId: b.npcId, name: b.name, combatLevel: b.level, tile, size: 1, standSeq: b.seq.stand, walkSeq: b.seq.walk,
    // REC: spawnangle=south on every crypt add.
    orientation: 0, combat: b.combat, boss: true,
  };
}

/** Every seq the fight plays (asset manifest). */
export function allSeqs(): number[] {
  const s = new Set<number>([DEATH_SEQ]);
  for (const b of BROTHERS) for (const v of Object.values(BROTHER[b].seq)) s.add(v);
  for (const sp of Object.values(STAT_SPELL)) s.add(sp.seq);
  return [...s];
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 803 HUMAN_SMOKEPUFF_TELE_APPEAR, 804 HUMAN_SMOKEPUFF_TELE_DISAPPEAR). */
export const STAGE_SEQ = { spawn: 803, despawn: 804 } as const;
