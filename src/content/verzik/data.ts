// Verzik Vitur P2 and P3, Theatre of Blood normal mode, solo (docs/bosses/verzik.md). Every id, tile, stat and
// timing with its source: R = recordings (replays/bosses/tob/OSRS-TOB-1.bin and the hard mode files:
// proj / msg / around), C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / loc defs), W = the OSRS wiki
// ("Verzik Vitur" oldid 15365388, "Theatre of Blood/Strategies"). Ticks are offsets from an attack tick A.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export const PLANE = 0;
/** Map square of the Verzik room (x 3136-3199, y 4288-4351). */
export const REGION = 12611;
const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** Walkable floor, all of it open once the pillars fell (C: region 12611 collision; R: player tiles). */
export const ARENA = { x0: 3154, x1: 3182, y0: 4303, y1: 4322 } as const;
export const inArena = (x: number, y: number): boolean => x >= ARENA.x0 && x <= ARENA.x1 && y >= ARENA.y0 && y <= ARENA.y1;

export const NPC = {
  p2: 8372, landing: 8373, p3: 8374, web: 8376,
  nyloMelee: 8381, nyloRanged: 8382, nyloMagic: 8383, athanatos: 8384, matomenos: 8385, tornado: 8386,
} as const;

/** Base anims (C npc defs). */
export const BAS = {
  p2: 8113, p3Stand: 8120, p3Walk: 8121,
  nylo: { [NPC.nyloMelee]: [8002, 8003], [NPC.nyloRanged]: [7993, 7997], [NPC.nyloMagic]: [7988, 7987] } as Record<number, readonly [number, number]>,
  athanatos: [8076, 8077], matomenos: [8096, 8095], tornado: 8100,
} as const;

export const SEQ = {
  p2Attack: 8114, // bombs, lightning, blood spell and the nylo spawn: one anim (R)
  p2Slam: 8116,
  p2Heal: 8117, // Matomenos summon, 300 cycles (C)
  p2Death: 8118,
  landing: 8119, // on 8373
  p3Melee: 8123, p3Magic: 8124, p3Ranged: 8125, p3Blast: 8126, p3Webs: 8127, p3Death: 8128,
  nyloDetonate: { [NPC.nyloMelee]: 8006, [NPC.nyloRanged]: 8000, [NPC.nyloMagic]: 7992 } as Record<number, number>,
  /** Killed, not detonated: TOP_SPIDER_*_DEATH per style (C gameval; R index 7991 on Hagios, 8005 on Ischyros). */
  nyloKilled: { [NPC.nyloMelee]: 8005, [NPC.nyloRanged]: 7998, [NPC.nyloMagic]: 7991 } as Record<number, number>,
  athanatosSpawn: 8079, athanatosDeath: 8078, matomenosSpawn: 8098, matomenosDeath: 8097,
  flyback: 1157, // the player knocked by the slam (R)
} as const;

export const SPOT = {
  bomb: 1583, bombImpact: 1584, lightning: 1585, crab: 1586, crabLand: 1589, blood: 1587, poison: 1588, poisonAura: 1590,
  bloodSpell: 1591, bloodImpact: 1592, heal: 1542, p3Ranged: 1593, p3Magic: 1594, pool: 1595, blast: 1596,
  blastSafe: 1597, green: 1598, greenHit: 1600, web: 1601, tornadoHit: 1602, stun: 245,
} as const;

/**
 * Area sounds the server sends (R sound_area within 3 ticks of each seq / projectile, 13 ToB files: every one
 * on 100% of its events): [id, range, delay cycles]. The bomb's lands with it on its tile.
 */
export const SOUND = {
  p2Attack: [1514, 10, 0], lightning: [1715, 7, 21], blood: [106, 7, 21], crab: [205, 7, 21], bombLand: [1021, 4, 0],
  slam: [1514, 10, 10], slamThud: [1021, 10, 25], slamHit: [3201, 10, 0], // slamHit on A+1
  summon: [684, 7, 0], athanatos: [360, 10, 0], globule: [167, 6, 0], poison: [3423, 8, 20], poisonHit: [1930, 7, 0],
  p3Death: [4008, 15, 0],
} as const satisfies Record<string, readonly [number, number, number]>;
/** Synth on a player hit on her (R: 1396 of 1417 synth 4021 on a P2 hit tick, 1134 of 1153 4022 on P3). */
export const HURT = { p2: 4021, p3: 4022 } as const;

// Her seqs' own frame sounds (seq op 14, e.g. 8114 -> 3987 on frame 1, range 15) are played by the engine for
// every seq (src/engine/seqsound.ts), not listed here.

/** Webs show as this loc (shape 10, random rotation, interact 0) under an 8376 npc (R loc_add 32734; C). */
export const WEB_LOC = 32734;

/**
 * Projectile flights: [heights x4 as sent, slope] (R proj --stats) and end cycles by Chebyshev distance
 * from the source tile (the mode per distance). Ticks to land = round(end / 30).
 */
export const PROJ = {
  bomb: { start: 21, sh: 280, eh: 0, slope: 12 },
  lightning: { start: 21, sh: 280, eh: 96, slope: 12 },
  crab: { start: 21, sh: 280, eh: 5, slope: 0 },
  globule: { start: 0, end: 22, sh: 20, eh: 280, slope: 2 },
  bloodSpell: { start: 21, sh: 280, eh: 96, slope: 8 },
  p3Ranged: { start: 62, base: 62, sh: 400, eh: 100, slope: 20 },
  p3Magic: { start: 53, base: 53, sh: 400, eh: 100, slope: 20 },
  blast: { start: 261, end: 405, sh: 1000, eh: 120, slope: 50 },
  green: { start: 62, end: 242, sh: 400, eh: 120, slope: 20 },
  web: { sh: 350, eh: 0, slope: 15 },
} as const;

/** 1583 / 1585 / 1591 end cycle: 60 up to 4 tiles, 90 at 5, 120 at 6-7, 150 at 8, 180 beyond (R modes). */
export function p2End(d: number): number {
  if (d <= 4) return 60;
  if (d === 5) return 90;
  if (d <= 7) return 120;
  return d === 8 ? 150 : 180;
}
/** 1586 purple crab: 180 up to 4 tiles, then +90 a tile (R: 270 at 5, 360 at 6-7, 450 at 8). */
export const crabEnd = (d: number): number => (d <= 4 ? 180 : Math.min(450, 180 + 90 * (d - 4)));
/** P3 autos: base + 15 a tile of edge distance, capped at 179 (R 1593 62+15d, 1594 53+15d). */
export const p3End = (base: number, d: number): number => Math.min(179, base + 15 * Math.max(1, d));
/** 1601 webs: 60 up to 5 tiles, +30 every two more (R: 90 at 6-7, 120 at 8-9, 150 at 10-11). */
export const webEnd = (d: number): number => (d <= 5 ? 60 : 60 + 30 * Math.ceil((d - 5) / 2));
export const ticksOf = (cycles: number): number => Math.round(cycles / 30);

// ---- the room ----

/** P2 stands here for the whole phase (size 3; R every P2). Projectiles leave its centre. */
export const P2_TILE = t(3167, 4313);
export const P2_SOURCE = t(3168, 4314);
/** P3 lands here (size 7); the webs are spun from the centre spot (R TOB-1 2928, 3006; web source 3168,4312). */
export const P3_TILE = t(3165, 4311);
export const WEB_TILE = t(3165, 4309);
export const WEB_SOURCE = t(3168, 4312);
/** Player start: south of her, out of slam range (our pick). */
export const PLAYER_START = { p2: t(3168, 4308), p3: t(3168, 4306) } as const;
/**
 * Exploding nylo spawn tiles (size 2 SW; R every P2/P3 spawn): one nylo per player alive. A lone player's is always
 * NYLO_SOLO_TILE (R index: 30 of 33 one-nylo spawns; the other 3 on 3177,4319 with a teammate dead).
 */
export const NYLO_TILES: readonly Tile[] = [t(3177, 4319), t(3157, 4315), t(3167, 4320), t(3176, 4315), t(3179, 4310), t(3157, 4311)];
export const NYLO_SOLO_TILE = t(3167, 4320);
/** Matomenos summon tiles, west and east of her (R 34/34); solo summons one (W 2024-05-23). */
export const MATOMENOS_TILES: readonly Tile[] = [t(3163, 4314), t(3171, 4314)];

// ---- stats ----

/** Team of 1-3: 75% hitpoints (W Theatre of Blood). Applied to Verzik and, by the bar ratios, her healers (R). */
export const SCALE = 0.75;
export const scaled = (hp: number): number => Math.floor(hp * SCALE);

const NO_DRAIN = (def: number) => ({ defenceFloor: def }); // "absorbs the defence reduction" (W)

/**
 * P2: C npc 8372 stats [att 400, def 200, str 400, hp 3500, rng 400, mag 400]; bonuses W infobox (normal mode,
 * Phase 2: attbns +0, amagic +80, arange +80). Every attack rolls accuracy (R: 6 of 7 slams on the recorder 0).
 */
export const P2_COMBAT: NpcCombat = {
  hitpoints: scaled(3500), attack: 400, strength: 400, defence: 200, ranged: 400, magic: 400,
  defenceBonus: { stab: 100, slash: 60, crush: 100, magic: 70, ranged: 250 },
  attackBonus: 80, attackBonuses: { melee: 0, ranged: 80, magic: 80 }, attackSpeed: 4, ...NO_DRAIN(200),
};
/**
 * P3: C npc 8374 [400, 150, 400, 3500, 300, 300]; bonuses W infobox (normal mode, Phase 3: attbns +80, amagic +80,
 * arange +80; the +5s are its magic damage and ranged strength). Autos roll accuracy (R TOB-1: 25 of 43 ranged
 * and 15 of 51 magic autos on the recorder 0).
 */
export const P3_COMBAT: NpcCombat = {
  hitpoints: scaled(3500), attack: 400, strength: 400, defence: 150, ranged: 300, magic: 300,
  defenceBonus: { stab: 70, slash: 30, crush: 70, magic: 100, ranged: 230 },
  attackBonus: 80, attackBonuses: { melee: 80, ranged: 80, magic: 80 }, attackSpeed: 7, ...NO_DRAIN(150),
};
const add = (hp: number, def: number, mag: number): NpcCombat => ({
  hitpoints: hp, attack: 1, strength: 1, defence: def, ranged: 1, magic: mag,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 4,
});
/** C: Athanatos 180 hp, Matomenos 200 (scaled: R TOB-1 4-man bar ratios read ~175 = 87.5%), nylos 25, web 10. */
export const ATHANATOS_COMBAT = add(scaled(180), 50, 50);
export const MATOMENOS_COMBAT = add(scaled(200), 40, 40);
export const NYLO_COMBAT = add(25, 1, 1);
export const WEB_COMBAT = add(10, 1, 1);
export const TORNADO_COMBAT = add(1, 1, 1);

export function p2Spawn(): NpcSpawn {
  return { npcId: NPC.p2, name: 'Verzik Vitur', combatLevel: 1265, tile: P2_TILE, size: 3, standSeq: BAS.p2, walkSeq: BAS.p2, orientation: 0, combat: P2_COMBAT, boss: true };
}
export function landingSpawn(): NpcSpawn {
  return { npcId: NPC.landing, name: 'Verzik Vitur', combatLevel: 1265, tile: P3_TILE, size: 7, standSeq: BAS.p3Stand, walkSeq: BAS.p3Walk, orientation: 0, combat: P3_COMBAT, boss: true, attackable: false };
}
export function p3Spawn(): NpcSpawn {
  return { npcId: NPC.p3, name: 'Verzik Vitur', combatLevel: 1520, tile: P3_TILE, size: 7, standSeq: BAS.p3Stand, walkSeq: BAS.p3Walk, orientation: 0, combat: P3_COMBAT, boss: true };
}
export function addSpawn(npcId: number, name: string, tile: Tile, size: number, stand: number, walk: number, combat: NpcCombat, level: number, over: Partial<NpcSpawn> = {}): NpcSpawn {
  return { npcId, name, combatLevel: level, tile, size, standSeq: stand, walkSeq: walk, orientation: 0, combat, ...over };
}

// ---- Phase 2 ----

export const P2 = {
  /** First attack after 8372 appears (R TOB-1 2397 -> 2400; 1-3 in the index). */
  firstAttack: 3,
  speed: 4, // every 8114 / 8116 gap (R 770+ attacks, 33 fights)
  /** Every 5th bomb-type attack is the lightning ball (R 125/125). */
  bombsPerLightning: 4,
  /** Blood spell share of bomb-type slots below 35% (R 262 of 348). */
  bloodChance: 0.75,
  /** Slam when you are beside her (R 7 of 13 adjacent slots; W "very high chance"). UNVERIFIED as a roll. */
  slamChance: 0.55,
  belowHp: 0.35, // W "35.0% or less"
  /** Heal slot: the attack before is 8 ticks earlier, the next 12 later, every 44 ticks (R 29/29). */
  healBefore: 8, healAfter: 12, healEvery: 44,
  /** Damage in the first ticks of a summon heals her (R TOB-1 / HM / HMT2 hits at +1/+2; W "three seconds"). */
  healImmune: 4,
  /** Matomenos absorbed at summon + 40 (R 8 of 10, 2 at +42): 8097 and a 1587 at her, the heal splat that tick. */
  matomenosLife: 40,
  /** First nylo spawn: attack slot 1..11 by these weights (R 10, 8, 3, 4 fights, 8 spread over 5-11). */
  firstSpawnWeights: [10, 8, 3, 4, 8 / 7, 8 / 7, 8 / 7, 8 / 7, 8 / 7, 8 / 7, 8 / 7],
  /** Later spawns after 4 lightnings and 0-3 more slots (R 4 or 5 lightnings, 84-108 ticks). UNVERIFIED roll. */
  lightningsPerSpawn: 4, spawnSlack: 3,
  bombMax: 44, bombPrayed: 22, // W, Protect from Missiles halves
  /** Lightning with no teammate to bounce to: up to 48, 25 with insulated boots (W; the solo cut is UNVERIFIED). */
  lightningMax: 48, lightningBoots: 25, insulatedBoots: 7159,
  bloodMax: 45, // W; 3x3 around the target, Protect from Magic blocks, heals 50%
  slamMax: 45, stompMax: 82, crabMax: 78, // W
  /** Slam knock: 3 tiles straight away (R 2/2), stunned 3 s (W) = 5 ticks. */
  knock: 3, stunTicks: 5,
  /**
   * Athanatos: purple crab lands A+6 (crabEnd); a globule on each of her attack slots after the add tick (R: first
   * 16 of 16 on her attack tick, 1-4 ticks after the add), heal 9-11 on her that tick (R).
   */
  athanatosHeal: [9, 11] as const,
  /** Poisoned Athanatos: its next globule is 1588 and Verzik takes 66-75 that tick (R), its death anim the tick after. */
  poisonDamage: [66, 75] as const,
} as const;

/** Item ids that poison or venom the Athanatos (blowpipe, toxic trident, dragon dagger(p++)). W "hit with poison". */
export const VENOM_WEAPONS: ReadonlySet<number> = new Set([12926, 28688, 12899, 22292, 5698, 5680, 1231, 13271]);

// ---- exploding nylos (both phases) ----

export const NYLO = {
  /** First step and facing at spawn + 3, then 1 tile a tick at its player (R transcripts: 44 of 44). */
  moveFrom: 3, faceFrom: 3,
  /**
   * No entity clip: they walk across Verzik's tiles to a player behind her (R transcripts TOB-1 + rsprox 1163 /
   * 1764 / 3299: 15 steps onto her P2 tiles by 4 nylos, 79 onto her P3 tiles by 10). Not a cache flag.
   */
  blocksNpcs: false,
  /**
   * Its tiles within a tile of its player's (both at the end of a tick): the detonate anim 2 ticks later (R 7 of 9
   * nylos chasing the recorder; the other 2 one tick later).
   */
  reach: 1, fuse: 2,
  /** Detonates by spawn + 26 anyway (R: detonations 6-26 after spawn, 26 three times; W "~15 seconds of movement"). */
  maxFuseAt: 26,
  /** Gone 3 ticks after the detonate anim (R 33 of 33), 2 after its death anim (R). */
  despawnAfter: 3, deathDespawn: 2,
  /** Up to 46 within a tile, up to 8 within 3 (W). Inner radius UNVERIFIED. */
  innerMax: 46, outerMax: 8, outer: 3,
} as const;

// ---- Phase 3 ----

export const P3 = {
  /** P2 death D: 8373 on D+2 (8119), 8374 on D+6 with the shout, first attack D+12 (R 4/4). */
  landAt: 2, formAt: 6, firstAttack: 12,
  /** A P3 start from the variant chooser: the first attack this long after the form (R D+12 - D+6). */
  variantFirst: 6,
  speed: 7, enragedSpeed: 5,
  /** Four autos, then the special; specials in this order from the start (R TOB-1, the index). */
  autosPerSpecial: 4,
  sameStyle: 0.75, // R 132 of 176
  /** Melee only with the target beside her at A-1 (R 8/8), 8 of 24 such slots (R). */
  meleeChance: 1 / 3,
  meleeMax: 63, autoMax: 33, autoMaxEnraged: 34, // W
  /**
   * Webs: after the slot-4 auto A she walks to WEB_TILE from about A+5 and plays 8127 the tick after she gets there,
   * no earlier than A+7 (R 9 web specials: 8127 at A+7..A+14, her walk ending on the tick before each). 3 webs a
   * tick from +3 for 28 ticks (R 161 of 161 ticks held 3), next auto +40 (R 4 of 4).
   */
  webWalkFrom: 5, webAnimMin: 7, webStart: 3, webTicks: 28, websPerTick: 3, webAfter: 40, webLife: 16,
  /**
   * Each web lands on the player's tile at the start of the tick plus (dx, dy), each in -3..+2 (R 3299: 290 of 318
   * webs on the recorder inside that box, the rest within 5).
   */
  webOffset: [-3, 2] as const,
  /** A web grips a player on its tile; it snaps 11 ticks later unless broken (R gridmaster grip 6421 -> 6432, 31). */
  snareTicks: 11, snapMax: 40, // max UNVERIFIED (one recorded snap 31)
  /** Yellows: pool mapanim on +0, 2, 5, 8, 11 (R 4 of 4); the blast lands +14; next auto +21 (R 3/3). */
  blastLand: 14, blastAfter: 21, poolTicks: [0, 2, 5, 8, 11] as const, blastMax: 80, poolMinDistance: 3,
  /** Green ball lands +8; next auto +12 (R 3/3); unbounced it deals 75% of the Hitpoints level (W, R 74 at 99). */
  greenLand: 8, greenAfter: 12, greenShare: 0.75,
  enrageHp: 0.2, // W "20.0%"
  /**
   * Tornado: on a random room tile (R 10 spawns, 2-16 tiles from the player), 1 tile a tick from +1, half your hp
   * (min 5), heals her 3x (W); a new one 16 ticks after a hit, again on a random tile (R 3 of 3).
   */
  tornadoReturn: 16, tornadoMin: 5, tornadoHeal: 3,
  deathGone: 3, // her death anim, then the room is done (UNVERIFIED)
} as const;

export const LINES = {
  form: 'Behold my true nature!',
  enrage: "I'm not finished with you just yet!",
  stomp: "There's nothing for you there!",
  green: 'Verzik Vitur fires a powerful projectile in your direction...',
  grip: 'The sticky web grips your ankles.',
  snap: 'The webs grate against your skin as they snap against your ankles.',
} as const;

export type Special = 'nylos' | 'webs' | 'yellows' | 'green';
export const SPECIALS: readonly Special[] = ['nylos', 'webs', 'yellows', 'green'];

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 8119 VERZIK_PHASE3_SPAWN, 8128 VERZIK_PHASE3_DEATH_A). */
export const STAGE_SEQ = { spawn: 8119, despawn: 8128 } as const;
