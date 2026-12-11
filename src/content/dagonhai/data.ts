// The Dagon'hai trio, the Fractured Archive (docs/bosses/dagonhai.md). Every id, tile, stat and timing with its source:
// C = the cache (OpenRS2 DEFAULT_CACHE_ID npc / seq / spotanim defs, map square 63,87 = region 16215), W = the OSRS wiki
// ("Dagon'hai Elder" oldid 15419413, "Dagon'hai Monk" oldid 15419412, "The Fractured Archive/Strategies" oldid 15430133,
// section "The Dagon'hai"), D = the one recorded kill replays/bosses/tfa/OSRS-TFA-Played-Guardian-Ezekiel-Dreadnoth-
// Dagonhai-Ocellus.bin (4 raiders, transcript ticks t1145-t1466; "Challenge started" t1162 = S, offsets "S+n").
// Numbers none of them give are marked UNVERIFIED; the room is fought solo (team scaling UNVERIFIED).

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

export const PLANE = 0;
/** Map square 63,87 (C); D's tiles are its own (the room is copied unrotated). */
export const REGION = (63 << 8) | 87;
export const tile = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** D: every raider, npc and effect tile of the kill lies in this box (the round floor). */
export const ARENA = { minX: 4052, maxX: 4075, minY: 5585, maxY: 5613 } as const;

/** C npc ids; D: the Elder and Monks become the "unshielded" forms as the cauldron explodes (t1451 transformation). */
export const NPC = {
  elder: 16643, elderWeak: 16644, monk1: 16645, monk1Weak: 16646, monk2: 16647, monk2Weak: 16648,
  cauldron: 16649, imp: 16650, rift: 16651,
} as const;

/** C: the trio 2x2 (combat 427), the cauldron 3x3, imp and rift 1x1 (imp combat 168). */
export const SIZE = { mage: 2, cauldron: 3, imp: 1, rift: 1 } as const;

/** Seqs: stand / walk from the npc defs (C), the rest as D shows them (cache names in brackets). */
export const SEQ = {
  elderStand: 14581, monk1Stand: 14582, monk2Stand: 14583, elderWeakStand: 14584, monk1WeakStand: 14585, monk2WeakStand: 14586,
  elderWalk: 14587, monk1Walk: 14588, monk2Walk: 14589, elderWeakWalk: 14590, monk1WeakWalk: 14591, monk2WeakWalk: 14592,
  /** D: the Elder's two attacks. C: magic _02 / _03 are the Monks' (the empowered volley, W; UNVERIFIED, never recorded). */
  ranged: 14593, magic: 14597, magic2: 14599, magic3: 14601,
  /** Per mage (Elder, Monk 1, Monk 2): channel idle / end / interrupted. D: idle 01-03, end 02, interrupted 01-03; end 01 / 03 by C name. */
  chargeIdle: [14607, 14612, 14617], chargeEnd: [14609, 14614, 14619], chargeBroken: [14611, 14616, 14621],
  /** Monk 1, Monk 2: reading at a desk, the search's end ("What have we here?"). */
  searchIdle: [14622, 14630], searchEnd: [14623, 14631],
  /** Book throws per god, Monk 1 then Monk 2 (D: every one of the 6 throws). */
  throwZamorak: [14624, 14632], throwBandos: [14625, 14633], throwSaradomin: [14626, 14634],
  /** Deaths per mage (D: 14654 t1452, 14652 t1453, 14653 t1460). */
  death: [14652, 14653, 14654],
  cauldronStand: 14656, cauldronZamorak: 14657, cauldronSaradomin: 14659, cauldronBandos: 14661,
  impStand: 13841, impWalk: 13844, impAttack: 14529, impDeath: 14530,
  riftStand: 9355,
} as const;

/** Spotanims and map anims (D unless marked). */
export const SPOT = {
  rangedCast: 4070, rangedProjectile: 4071, rangedHit: 4072, magicCast: 4073, magicProjectile: 1459,
  /** C names: 4072 the ranged attack's hit anim, 1460 the water surge impact (hits on other raiders are not in D). */
  magicHit: 1460,
  /** C: the Monks' magic cast spots (empowered volley, UNVERIFIED). */
  magicCast2: 4074, magicCast3: 4075,
  stun: 3993, heal: 84,
  /** Channel idle spot per element per mage: [Elder, Monk 1, Monk 2]; the end spot is idle + 1 (C names; D 4093 -> 4094). */
  chargeFire: [4079, 4087, 4095], chargeWater: [4081, 4089, 4097], chargeAir: [4083, 4091, 4099], chargeEarth: [4085, 4093, 4101],
  surgeFire: 1465, surgeWater: 1459, surgeAir: 1456, surgeEarth: 1462,
  /** Throw spots per god, Monk 1 then Monk 2; book projectile and impact per god. */
  throwZamorak: [4107, 4110], throwSaradomin: [4108, 4111], throwBandos: [4109, 4112],
  bookZamorak: 4113, bookSaradomin: 4114, bookBandos: 4115, impactZamorak: 4116, impactSaradomin: 4117, impactBandos: 4118,
  /** D: the marks on the book's path, the "saradomin" set 4127 (N) .. 4134 (NW) for every god (6 of 6 throws). */
  floorNorth: 4127,
  cauldronZamorak: 4143, fireball: 4144, fireballMark: [4145, 4146, 4147], fireballHit: 4149,
  cauldronSaradomin: 4150, cauldronBandos: 4155, ringFirst: 4156,
  strikeTelegraph: 4063, strikeLightning: 4068, healTelegraph: 4065, healLightning: 4069,
  explosion: 4161, monk2Death: 4163, impDeath: 3736, demonBuff: 4162,
} as const;

/** D: area sounds - each fireball tile as it lands (range 3, 24 of 24), the rift as an imp comes out (range 10, 9 of 9). */
export const SOUND = { fireball: 9206, imp: 314 } as const;

// ---- the trio ----

export type MageKey = 'elder' | 'monk1' | 'monk2';
export type Element = 'fire' | 'water' | 'air' | 'earth';
export type God = 'zamorak' | 'bandos' | 'saradomin';

export interface MageDef {
  readonly key: MageKey;
  /** 0 Elder, 1 Monk 1, 2 Monk 2: the index into the per-mage seq and spot lists. */
  readonly n: 0 | 1 | 2;
  readonly npc: number;
  readonly weak: number;
  readonly name: string;
  readonly stand: number;
  readonly walk: number;
  readonly weakStand: number;
  readonly weakWalk: number;
  /** D t1145: added here, spawnangle west. */
  readonly spawn: Tile;
  /** Desks a Monk reads at, with the angle it faces there (D: Monk 1 (4065,5606) 1024 / (4073,5599) 1536, Monk 2 (4070,5593) 1792 / (4058,5595) 256). */
  readonly desks: readonly { readonly tile: Tile; readonly angle: number }[];
  /** D: elements this mage channelled (Elder water x4, fire x2; Monk 1 earth x2; Monk 2 earth x1, air x2); others UNVERIFIED. */
  readonly elements: readonly Element[];
  /** D: the stun spot's height (Elder 150, Monks 124). */
  readonly stunHeight: number;
}

export const MAGES: readonly MageDef[] = [
  {
    key: 'elder', n: 0, npc: NPC.elder, weak: NPC.elderWeak, name: "Dagon'hai Elder", stand: SEQ.elderStand, walk: SEQ.elderWalk,
    weakStand: SEQ.elderWeakStand, weakWalk: SEQ.elderWeakWalk, spawn: tile(4057, 5599), desks: [], elements: ['water', 'fire'], stunHeight: 150,
  },
  {
    key: 'monk1', n: 1, npc: NPC.monk1, weak: NPC.monk1Weak, name: "Dagon'hai Monk", stand: SEQ.monk1Stand, walk: SEQ.monk1Walk,
    weakStand: SEQ.monk1WeakStand, weakWalk: SEQ.monk1WeakWalk, spawn: tile(4058, 5600),
    desks: [{ tile: tile(4065, 5606), angle: 1024 }, { tile: tile(4073, 5599), angle: 1536 }], elements: ['earth', 'air'], stunHeight: 124,
  },
  {
    key: 'monk2', n: 2, npc: NPC.monk2, weak: NPC.monk2Weak, name: "Dagon'hai Monk", stand: SEQ.monk2Stand, walk: SEQ.monk2Walk,
    weakStand: SEQ.monk2WeakStand, weakWalk: SEQ.monk2WeakWalk, spawn: tile(4058, 5598),
    desks: [{ tile: tile(4070, 5593), angle: 1792 }, { tile: tile(4058, 5595), angle: 256 }], elements: ['earth', 'air'], stunHeight: 124,
  },
];
/** D t1166: the Elder's post after the start; he stands there all fight (one step at t1311). */
export const ELDER_POST = tile(4061, 5599);
/** D t1164: the recorder teleports into the room on (4069,5599). */
export const PLAYER_START = tile(4069, 5599);
/** D: the trio spawn facing west (JAU11). */
export const SPAWN_FACING = 512;

/**
 * W infobox (both pages): levels 1 attack / 1 strength / 100 defence / 290 magic / 260 ranged, attack +250 magic /
 * +180 ranged, defence +50 melee / +100 magic / +80 ranged, speed 6; C: the same levels and 640 hitpoints. W: they
 * share one shield pool, 640 = the infobox hitpoints (solo; D's 4-raider pool was 1200, 6 refill splats of 1200).
 */
export const SHIELD = 640;
export const MAGE_COMBAT: NpcCombat = {
  // The engine hp sits one over the pool: no hit kills a mage while shielded (W: the shield "remains static").
  hitpoints: SHIELD + 1,
  attack: 1, strength: 1, defence: 100, ranged: 260, magic: 290,
  defenceBonus: { stab: 50, slash: 50, crush: 50, magic: 100, ranged: 80 },
  rangedDefence: { light: 80, standard: 80, heavy: 80 },
  attackBonus: 0,
  attackBonuses: { melee: 0, ranged: 180, magic: 250 },
  attackSpeed: 5,
};
/** D t1451: after the explosion each of the three has 7 hp (C: the unshielded forms' 7 hitpoints). */
export const WEAK_HP = 7;

/** C: the cauldron, 3x3, 1000 hitpoints; D: it crawls between four corners round its spawn. */
export const CAULDRON_SPAWN = tile(4064, 5598);
/** D 6 of 6 moves: clockwise from the north-west corner (south-west tiles). */
export const CAULDRON_CORNERS: readonly Tile[] = [tile(4063, 5599), tile(4066, 5599), tile(4066, 5597), tile(4063, 5597)];
/** D: its next move starts 3 ticks after a book launch or a finished channel (6 of 6), one step every 2 ticks. */
export const CAULDRON_MOVE_DELAY = 3;
export const CAULDRON_STEP_TICKS = 2;
/** W: running into the cauldron shoves the player away "for up to 9 damage"; the tile (2 from its centre, away) UNVERIFIED. */
export const SHOVE_MAX = 9;
/** UNVERIFIED: the shove's slide length (cycles). */
export const SHOVE_CYCLES = 30;

/** D 6099 1000 / 800 / ... / 0: 20% of the stability a depletion, the fifth explodes it; the sim's bar is 100 = 1000. */
export const STABILITY = 100;
export const STABILITY_PER_DEPLETION = 20;
export const DEPLETIONS = 5;
/** D t1275 / t1402: +25 ritual charge a finished channel or unblocked book (varbit 16570 0 -> 25 -> 50), full at 100 (W). */
export const RITUAL_MAX = 100;
export const RITUAL_PER_CHARGE = 25;

// ---- the Elder's attacks ----

/** D: his first attack S+5 (t1167); 24 of 29 gaps are 5 (the rest are channel and stun pauses). W says speed 6. */
export const FIRST_ATTACK = 5;
export const ATTACK_INTERVAL = 5;
/**
 * D: after his channel he attacks again at the later of its start + 24 and the tick after his stun ends: 4 of 5
 * (channels t1232 / 1282 / 1332 / 1383 -> attacks t1257 / 1306 / 1356 / 1407; t1182 -> t1210 is 4 later).
 */
export const ATTACK_AFTER_STUN = 1;
export const ATTACK_AFTER_CHANNEL = 24;
/** W (Dagon'hai Elder, 11 November 2026 change; Strategies "Elemental Channel"): +75 magic attack never misses a counter-spell. */
export const COUNTER_SURE_BONUS = 75;
/** W max hits: magic 30, ranged 27. */
export const MAGIC_MAX = 30;
export const RANGED_MAX = 27;
/** D (31 of 31): projectile 60 -> 150 cycles, heights 188 -> 124, slope 0, progress 80; the hit as it lands, +5 (150 cycles). */
export const ATTACK_FLIGHT = { start: 60, end: 150, startHeight: 188, endHeight: 124, slope: 0, progress: 80 } as const;
export const ATTACK_HIT = 5;
/** W: a stunned mage takes 15% more damage; an imp kill buffs the killer's next attack by 33%, the two add. */
export const STUNNED_BONUS = 15;
export const IMP_BUFF_BONUS = 33;
/** W: ritual full - every mage throws surges at every raider through prayer; two hits of 20-30 every 5 ticks UNVERIFIED. */
export const EMPOWERED = { hits: 2, min: 20, max: 30 } as const;

// ---- channels ----

/**
 * D: the Elder channels at S+20, then 50 ticks after his last channel began (t1182, 1232, 1282, 1332, 1383, 1434), never
 * on the tick after an attack (due t1382 after an attack on t1381 -> t1383; due t1433 after t1432 -> t1434), and ahead
 * of an attack due the same tick (t1182: none at 1177 + 5). The Monks alternate every 50 from S+45, Monk 2 first
 * (t1207, 1257, 1307, 1357, 1407).
 */
export const CHANNEL_CYCLE = 50;
export const ELDER_CHANNEL_AT = 20;
export const ELDER_CHANNEL_AFTER_ATTACK = 2;
export const MONK_CHANNEL_AT = 45;
/** D: the one finished channel took 18 ticks (Monk 1 t1257 -> t1275); W: interrupt within 17. */
export const CHANNEL_TICKS = 18;
/** D 9 of 9 full stuns: stunned 11 ticks, the stun spot on the break and every 2 after (6 sends). W: 12 ticks of +15% damage taken. */
export const STUN_TICKS = 11;
export const STUN_SPOT_EVERY = 2;
/** D: a Monk reads again 12 ticks after its interrupt (t1218 -> t1230), 2 after a finished channel. */
export const READ_AFTER_STUN = 12;
/** D t1275: the finished channel's surge to the cauldron, 0 -> 30 cycles, 188 -> 124, progress 64. */
export const SURGE_FLIGHT = { start: 0, end: 30, startHeight: 188, endHeight: 124, slope: 0, progress: 64 } as const;

/** D (W the same lines): each element's channel line; W: a spell of that element breaks it (D: 10 of 11 channels broken). */
export const ELEMENT_LINE: Readonly<Record<Element, string>> = {
  fire: "I'll feed the flames!", water: "I'll guide the flow!", air: "I'll focus the winds!", earth: "I'll strengthen the bond!",
};
export const ELEMENT_SPELL: Readonly<Record<Element, string>> = { fire: 'Fire', water: 'Water', air: 'Wind', earth: 'Earth' };

// ---- tomes ----

/** D: "What have we here?" at S+33 then every 50, Monk 1 first, alternating (t1195 .. t1445); the throw +3, the launch +4 after it. */
export const SEARCH_AT = 33;
export const THROW_AFTER_SEARCH = 3;
export const LAUNCH_AFTER_THROW = 4;
/** D: a Monk walks to its other desk 8 ticks after its throw (4 of 5; one +7). */
export const RELOCATE_AFTER_THROW = 8;
/** D 6 throws: Zamorak, Bandos, Saradomin, Zamorak, Bandos, Saradomin (W: always that order). */
export const GOD_ORDER: readonly God[] = ['zamorak', 'bandos', 'saradomin'];
/** D (W writes "Zamorak empowers us!"; D says "Zamorak fuels us!" 2 of 2). */
export const GOD_LINE: Readonly<Record<God, string>> = {
  zamorak: 'Zamorak fuels us!', bandos: 'Bandosian strength, feed the flame!', saradomin: 'Saradominist zeal, feed the flame!',
};
/** D: the book 0 -> 30 cycles, 160 -> 140 at the blocker / 50 at the cauldron, slope 16, progress 64. */
export const BOOK_FLIGHT = { start: 0, end: 30, startHeight: 160, endHeight: 140, cauldronHeight: 50, slope: 16, progress: 64 } as const;
/** D: the marked path - tiles within 0.8 of the line from the Monk's south-west tile to the cauldron's centre (74 of 78 marked tiles). */
export const BAND_HALF_WIDTH = 0.8;
/** D: a blocked book's effect lands the tick after the launch (t1202 -> t1203, t1252 -> t1253, t1302 -> t1303). */
export const BLOCK_EFFECT = 1;

/** W: up to 30 to the blocker (D t1203: 24); the 20 floor UNVERIFIED. Burn: 3 stacks for 20 ticks = 3 every 4 ticks, 5 hits from +4 (D t1207-t1223, burn splats). */
export const ZAMORAK_HIT = { min: 20, max: 30 } as const;
export const BURN = { stacks: 3, ticks: 20 } as const;
/** D t1203: fireballs fly 90 / 120 / 150 cycles (land +3 / +4 / +5), heights 140 -> 0, slope 45. */
export const FIREBALL_ENDS = [90, 120, 150] as const;
/**
 * D t1203, per raider: their tile and a neighbour land +3, one tile +4 and one +5 within 3 tiles of them (4 raiders:
 * 8 + 3 + 4 tiles); W: "a 7x7 AoE centred around the blocker, with one on the tile they were stood on".
 */
export const FIREBALL_REACH = 3;
/** UNVERIFIED (every recorded fireball was dodged). */
export const FIREBALL_HIT = { min: 10, max: 20 } as const;
/** D t1303: the blocker heals 17 (W up to 20); strikes over x 4059-4071, y 5593-5605: 28 damage tiles (+4), 6 heal tiles (+5). */
export const SARA_HEAL = { min: 10, max: 20 } as const;
export const STRIKE_BOX = { minX: 4059, maxX: 4071, minY: 5593, maxY: 5605 } as const;
export const DAMAGE_STRIKES = 28;
export const HEAL_STRIKES = 6;
export const DAMAGE_STRIKE_LANDS = 4;
export const HEAL_STRIKE_LANDS = 5;
/** D t1308: a heal strike gives 24 twice to a player on its tile, no prayer (W says prayer too; D's prayer kept draining). */
export const HEAL_STRIKE = 24;
/** UNVERIFIED (no raider stood on a damage strike). */
export const STRIKE_HIT = { min: 15, max: 25 } as const;
/** W: unblocked, the team is healed "up to 55"; the 45 floor UNVERIFIED. */
export const UNBLOCKED_SARA_HEAL = { min: 45, max: 55 } as const;
/** W: the blocker takes up to 55; the ring reaches 8 tiles (D t1253, t1404: map anims 4156 + (dx + dy) mod 4, ring d at 30 x d cycles). */
export const BANDOS_BLOCK_MAX = 55;
export const RING_RANGE = 8;
/** Unblocked: W "~25-30" to everyone (D t1404: 28 four tiles out); the ring and hit 2 ticks after the launch (t1402 -> t1404). */
export const BANDOS_HIT = { min: 25, max: 30 } as const;
export const RING_AFTER_UNBLOCKED = 2;

// ---- rifts and imps ----

/**
 * D: rift tiles per corner clockwise from NE (t1205 NE, t1250 SE, t1307 SW, t1374 NW); the third tile of each (used
 * on the 4th depletion) is D's for NW only, the others UNVERIFIED. W: the first corner is NE or SE.
 */
export const RIFT_CORNERS: readonly (readonly Tile[])[] = [
  [tile(4070, 5607), tile(4068, 5608), tile(4069, 5607)],
  [tile(4074, 5596), tile(4073, 5594), tile(4073, 5595)],
  [tile(4060, 5592), tile(4062, 5590), tile(4061, 5591)],
  [tile(4057, 5603), tile(4056, 5600), tile(4055, 5601)],
];
/** W + D: two rifts a depletion, three on the 4th. */
export const riftsPerCorner = (k: number): number => (k >= 4 ? 3 : 2);
/** D: imps at +8, +11, +14 from each open rift (t1374 rift: t1382 / 1385 / 1388). */
export const IMP_FIRST = 8;
export const IMP_EVERY = 3;
export const IMPS_PER_RIFT = 3;
/** D (t1205 rifts del t1219 / t1221): a rift closes after 4 ticks with the player within 1 tile, -3 prayer a tick; gone 2 ticks later. */
export const RIFT_CHARGE = 4;
export const RIFT_PRAYER_DRAIN = 3;
export const RIFT_GONE = 2;
/** D 8 of 8: an imp comes out one tile from its rift toward (4065,5599). */
export const IMP_TOWARD = tile(4065, 5599);
/**
 * C: imp levels 250 attack / 195 strength / 50 defence / 125 magic / 66 ranged, 44 hitpoints (D: 16 of 16 imps took 44).
 * D: attacks every 4 ticks (seq 14529), the first the tick after it comes out. W infobox ("Imp (The Dagon'hai)" oldid
 * 15417239): attack +150 melee / +0 magic / +1 ranged, every defence +0, speed 4.
 */
export const IMP_COMBAT: NpcCombat = {
  hitpoints: 44, attack: 250, strength: 195, defence: 50, ranged: 66, magic: 125,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 150, attackBonuses: { melee: 150, ranged: 1, magic: 0 },
  attackSpeed: 4,
};
/** W: imps hit up to 20, Protect from Melee "significantly" reduces it; D: 0-3 a hit with it on (23 hits on the recorder). */
export const IMP_MAX = 20;
export const IMP_PRAYED = { minHit: 0, maxHit: 3 } as const;
/** D 16 of 16: removed 5 ticks after the death seq. */
export const IMP_GONE = 5;
/** D: "The demonic energy fades..." 17 ticks after the last imp kill (t1233 -> t1250, t1328 -> t1346). */
export const DEMON_BUFF_TICKS = 17;

// ---- the explosion and the end ----

/** D t1451 -> t1452 fade, t1454 removed. */
export const CAULDRON_GONE = 3;
/** D: each mage is removed 6 ticks after its death seq; "Challenge complete" 6 after the last one (t1460 -> t1466). */
export const DEATH_TICKS = 6;

// ---- lines (D) ----
export const SAY = {
  company: 'We have company!', order: "Search for the books, I'll handle this interruption.", monk2Start: 'Yes, Master!', monk1Start: 'Ritual time!',
  search: 'What have we here?', blocked: 'Curse you!', refill: 'The power of Zamorak protects us!', interrupted: 'Argh!',
  charged: 'Ever closer to ultimate power!', explodeMonk: 'AAARRGGH!', explodeElder: 'You incompetent fools!',
  imp: ['For the masters!', 'Chaos reign!'],
  alight: 'You have been set alight!', buff: 'Demonic energy surges into you, filling you with power!', fade: 'The demonic energy fades...',
} as const;

export function mageSpawn(m: MageDef): NpcSpawn {
  return {
    npcId: m.npc, name: m.name, combatLevel: 427, tile: m.spawn, size: SIZE.mage, standSeq: m.stand, walkSeq: m.walk, orientation: SPAWN_FACING,
    // D: the three spawn overlapping and walk through each other (UNVERIFIED as a rule).
    combat: MAGE_COMBAT, freezable: false, blocksNpcs: false,
  };
}

export function cauldronSpawn(): NpcSpawn {
  return {
    npcId: NPC.cauldron, name: 'Cauldron', combatLevel: 0, tile: CAULDRON_SPAWN, size: SIZE.cauldron, standSeq: SEQ.cauldronStand,
    walkSeq: SEQ.cauldronStand, orientation: 0, attackable: false, boss: true, freezable: false, blocksNpcs: false,
    combat: {
      hitpoints: STABILITY, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1,
      defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 }, attackBonus: 0, attackSpeed: 5,
    },
  };
}

export function riftSpawn(at: Tile): NpcSpawn {
  return {
    npcId: NPC.rift, name: 'Demonic rift', combatLevel: 0, tile: at, size: SIZE.rift, standSeq: SEQ.riftStand, walkSeq: SEQ.riftStand,
    orientation: 0, attackable: false, freezable: false, blocksNpcs: false, combat: { ...IMP_COMBAT, hitpoints: 20 },
  };
}

export function impSpawn(at: Tile): NpcSpawn {
  return {
    npcId: NPC.imp, name: 'Imp', combatLevel: 168, tile: at, size: SIZE.imp, standSeq: SEQ.impStand, walkSeq: SEQ.impWalk, orientation: 0,
    combat: IMP_COMBAT,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 14652 NPC_DAGONHAI_DEATH_01). */
export const STAGE_SEQ = { despawn: 14652 } as const;
