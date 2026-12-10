// Combat stats of the sim's bosses and their adds, per npc form (docs/combat.md 5). Levels are the cache npc
// def's (ops 74..79, cache 2746); bonuses, max hits and speeds are server values from the wiki infoboxes, which
// the cache does not carry. Sources per row: [W page oldid] as fetched 2026-10-28.

import type { NpcCombat, RangedDefence } from './engine';

export interface NpcStatRow {
  readonly name: string;
  readonly hitpoints: number;
  readonly attack: number;
  readonly strength: number;
  readonly defence: number;
  readonly ranged: number;
  readonly magic: number;
  /** Attack bonus per style; absent = not on the wiki (keep the encounter's). */
  readonly attackBonuses?: { readonly melee: number; readonly ranged: number; readonly magic: number };
  readonly defenceBonus?: { readonly stab: number; readonly slash: number; readonly crush: number; readonly magic: number; readonly ranged: number };
  readonly rangedDefence?: RangedDefence;
  /** Wiki max hit per attack style (data for the encounter's HitSpec; the engine does not apply it). */
  readonly maxHit: { readonly melee?: number; readonly ranged?: number; readonly magic?: number; readonly typeless?: number };
  readonly attackSpeed?: number;
  /** Lowest Defence level drains reach; absent = 0. */
  readonly defenceFloor?: number;
  /** Infobox Immunities, poison 100% resistance (fetched 2026-10-30, Ocellus 15385501); absent = 0%, poisonable. */
  readonly immunePoison?: boolean;
  /** Infobox Immunities, venom 100% resistance; absent = venomable. Data only: the engine has no venom source yet. */
  readonly immuneVenom?: boolean;
  /**
   * Infobox elemental weakness: standard elemental spells of this element get +percent% accuracy and
   * floor(base max x percent / 100) damage [W Elemental_weakness 15424726]; absent = none.
   */
  readonly weakness?: { readonly element: 'air' | 'water' | 'earth' | 'fire'; readonly percent: number };
}

/** Rows list rangedDefence only where the three differ; absent = defenceBonus.ranged for all three. */
const NO_DEF = { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 } as const;

/** [W TzTok-Jad 15373735]: magic attack +60, all defence 0. */
const TZTOK_JAD: NpcStatRow = {
  name: 'TzTok-Jad', hitpoints: 250, attack: 640, strength: 960, defence: 480, ranged: 960, magic: 480,
  attackBonuses: { melee: 0, ranged: 0, magic: 60 }, defenceBonus: NO_DEF,
  maxHit: { melee: 97, ranged: 97, magic: 95 }, attackSpeed: 8,
};
/** [W JalTok-Jad 15316953]: magic +100, ranged +80 (magic strength +75 does not change the listed max). */
const JALTOK_JAD: NpcStatRow = {
  name: 'JalTok-Jad', hitpoints: 350, attack: 750, strength: 1020, defence: 480, ranged: 1020, magic: 510,
  attackBonuses: { melee: 0, ranged: 80, magic: 100 }, defenceBonus: NO_DEF,
  maxHit: { melee: 113, ranged: 113, magic: 113 }, attackSpeed: 8, immunePoison: true,
};
/** Inferno Yt-HurKot: levels [CACHE]; bonuses are not in the wiki text read (left to the encounter). */
const INFERNO_HURKOT: NpcStatRow = {
  name: 'Yt-HurKot', hitpoints: 90, attack: 165, strength: 125, defence: 100, ranged: 150, magic: 150,
  maxHit: { melee: 18 }, attackSpeed: 4,
};

export const NPC_STATS: { readonly [npcId: number]: NpcStatRow } = {
  3127: TZTOK_JAD,
  /** [W Yt-HurKot 15363464] Fight Caves form. */
  3128: {
    name: 'Yt-HurKot', hitpoints: 60, attack: 140, strength: 100, defence: 60, ranged: 120, magic: 120,
    attackBonuses: { melee: 0, ranged: 0, magic: 0 }, defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 100, ranged: 100 },
    maxHit: { melee: 14 }, attackSpeed: 4,
  },
  7700: JALTOK_JAD,
  7704: JALTOK_JAD,
  10623: JALTOK_JAD,
  7701: INFERNO_HURKOT,
  7705: INFERNO_HURKOT,
  10624: INFERNO_HURKOT,
  /**
   * [W TzKal-Zuk 15316929]: magic and ranged attack +550 each (melee attack 0); one typeless roll averaging the
   * ranged and magic rolls, damage 0..148 (Mod Ash, 10 July 2022 and 27 September 2023).
   */
  7706: {
    name: 'TzKal-Zuk', hitpoints: 1200, attack: 350, strength: 600, defence: 260, ranged: 400, magic: 150,
    attackBonuses: { melee: 0, ranged: 550, magic: 550 }, defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 350, ranged: 100 },
    maxHit: { typeless: 148 }, attackSpeed: 10, immunePoison: true,
  },
  /** [W Ancestral_Glyph 15350504]. */
  7707: { name: 'Ancestral Glyph', hitpoints: 600, attack: 1, strength: 1, defence: 50, ranged: 1, magic: 0, maxHit: {} },
  /** [W Jal-MejJak 15316954]: rocks 5..10 that roll no accuracy. */
  7708: {
    name: 'Jal-MejJak', hitpoints: 75, attack: 1, strength: 1, defence: 100, ranged: 1, magic: 1,
    attackBonuses: { melee: 0, ranged: 0, magic: 0 }, defenceBonus: NO_DEF, maxHit: { typeless: 10 }, attackSpeed: 3, immunePoison: true,
  },
  /** [W Jal-Xil 15316952]: ranged attack +40. */
  7702: {
    name: 'Jal-Xil', hitpoints: 125, attack: 140, strength: 180, defence: 60, ranged: 250, magic: 90,
    attackBonuses: { melee: 0, ranged: 40, magic: 0 }, defenceBonus: NO_DEF, maxHit: { ranged: 46, melee: 19 }, attackSpeed: 4,
  },
  /** [W Jal-Zek 15363202]: magic attack +80. */
  7703: {
    name: 'Jal-Zek', hitpoints: 220, attack: 370, strength: 510, defence: 260, ranged: 510, magic: 300,
    attackBonuses: { melee: 0, ranged: 0, magic: 80 }, defenceBonus: NO_DEF, maxHit: { magic: 70, melee: 52 }, attackSpeed: 4,
  },
  /**
   * [W Ocellus 15383967] phase 1 (hp for 1-2 players; the encounter scales it). Defence drains stop at 60% of
   * base, 129 (21 October 2026 hotfix; P3 150, P2 0).
   */
  16674: {
    name: 'Ocellus', hitpoints: 2500, attack: 1, strength: 1, defence: 215, ranged: 250, magic: 350,
    attackBonuses: { melee: 1, ranged: 150, magic: 150 }, defenceBonus: { stab: 150, slash: 95, crush: 60, magic: 100, ranged: 50 },
    rangedDefence: { light: 50, standard: 135, heavy: 50 }, maxHit: { magic: 24, ranged: 24 }, attackSpeed: 5, defenceFloor: 129, immunePoison: true,
  },
  /**
   * Phase 2. The cache def decodes with the P3 levels, and the recorded HUD base hp (varbit 6100) jumps at the
   * P1 -> P2 transform by the factor 5250 / 2500 (3630 -> 7610, 5730 -> 12020 x2 fights): P2 shares the P3/P4
   * pool and levels, not the wiki's 1000 hp P2 row. Defence bonuses are the wiki P2 row (UNVERIFIED).
   */
  16675: {
    name: 'Ocellus', hitpoints: 5250, attack: 325, strength: 250, defence: 250, ranged: 300, magic: 300,
    attackBonuses: { melee: 0, ranged: 0, magic: 0 }, defenceBonus: { stab: 150, slash: 120, crush: 10, magic: 100, ranged: 110 },
    rangedDefence: { light: 100, standard: 110, heavy: 80 }, maxHit: { magic: 24, ranged: 24 }, immunePoison: true,
  },
  /** [W Ocellus 15383967] phases 3 and 4 (the cache combat level 1197, the wiki 1601). */
  16677: {
    name: 'Ocellus', hitpoints: 5250, attack: 325, strength: 250, defence: 250, ranged: 300, magic: 300,
    attackBonuses: { melee: 150, ranged: 0, magic: 350 }, defenceBonus: { stab: 150, slash: 100, crush: 30, magic: 200, ranged: 250 },
    maxHit: { magic: 24, ranged: 24 }, attackSpeed: 6, defenceFloor: 150, immunePoison: true,
  },
  /** [W Sol_Heredit 15379686]: melee attack +250, ranged +150. */
  12821: {
    name: 'Sol Heredit', hitpoints: 1500, attack: 350, strength: 400, defence: 200, ranged: 350, magic: 300,
    attackBonuses: { melee: 250, ranged: 150, magic: 0 }, defenceBonus: { stab: 65, slash: 5, crush: 30, magic: 750, ranged: 825 },
    maxHit: { typeless: 44 }, immunePoison: true,
  },
  /** [W Xarpus 15315550] combat form, normal / entry / hard (hp scales with the party; the encounter sets it). */
  8340: XARPUS(5000, 250, 220, 100, 160),
  10768: XARPUS(3400, 100, 80, 50, 100),
  10772: XARPUS(6000, 200, 220, 100, 160),
  // Rows below carry levels, max hits and poison immunity only (bonuses stay the encounter's data.ts); infobox
  // Immunities "Poison 100% resistance", fetched 2026-12-10. Venom resistance and the elemental weakness (its
  // element from the page's update history or the Elemental_weakness 15424726 lists) are the same infoboxes.
  /** [W Cerberus 15419104]. */
  5862: { ...IMMUNE('Cerberus', 600, 220, 220, 100, 220, 220, { melee: 23, ranged: 23, magic: 23 }, 6), ...WEAK('water', 40, true) },
  /** [W Kree'arra 15410457]. */
  3162: { ...IMMUNE("Kree'arra", 255, 300, 200, 260, 380, 200, { melee: 25, ranged: 69, magic: 21 }, 3), ...WEAK('air', 30, true) },
  /** [W Sarachnis 15398565]. */
  8713: { ...IMMUNE('Sarachnis', 400, 200, 240, 150, 300, 150, { melee: 31, ranged: 31 }, 4), ...WEAK('fire', 40, true) },
  /** [W Amoxliatl 15401516] (the unstable ice 13688 has no immunity listed). */
  13685: { ...IMMUNE('Amoxliatl', 520, 0, 0, 80, 0, 170, { magic: 22, typeless: 34 }, 8), ...WEAK('fire', 30, true) },
  /** [W The_Hueycoatl 15383996]: head, shielded head, tail and body share levels; max hit 14 (infobox). */
  14009: { ...IMMUNE('The Hueycoatl', 2500, 150, 50, 125, 50, 50, { typeless: 14 }), ...WEAK('earth', 60, true) },
  14011: { ...IMMUNE('The Hueycoatl', 2500, 150, 50, 125, 50, 50, { typeless: 14 }), ...WEAK('earth', 60, true) },
  14014: { ...IMMUNE('Hueycoatl tail', 300, 150, 50, 125, 50, 50, { typeless: 14 }), ...WEAK('earth', 60, true) },
  14017: { ...IMMUNE('Hueycoatl body', 250, 150, 50, 125, 50, 50, { typeless: 14 }), ...WEAK('earth', 60, true) },
  /** [W Bork 15419408]. */
  16640: { ...IMMUNE('Bork', 1650, 200, 200, 300, 200, 90, { melee: 52 }), ...WEAK('earth', 40, true) },
  /** [W Dreadnoth_the_Jellied 15419411] (venom "?" on the page; the Jelly's lists no immunity). */
  16665: { ...IMMUNE('Dreadnoth the Jellied', 2100, 280, 285, 125, 250, 220, { melee: 45 }, 4), ...WEAK('fire', 85, false) },
  /** [W Xarth 15424371]. */
  16684: { ...IMMUNE('Xarth', 2450, 250, 225, 170, 220, 350, { melee: 34, ranged: 34, magic: 36 }, 4), ...WEAK('water', 85, true) },
};

/** An elemental weakness, and venom immunity when the infobox says 100% resistance. */
function WEAK(element: NonNullable<NpcStatRow['weakness']>['element'], percent: number, immuneVenom: boolean): Pick<NpcStatRow, 'weakness' | 'immuneVenom'> {
  return { weakness: { element, percent }, ...(immuneVenom ? { immuneVenom } : {}) };
}

/** A poison-immune npc's levels and max hits (bonuses left to the encounter). */
function IMMUNE(
  name: string, hitpoints: number, attack: number, strength: number, defence: number, ranged: number, magic: number,
  maxHit: NpcStatRow['maxHit'], attackSpeed?: number,
): NpcStatRow {
  return { name, hitpoints, attack, strength, defence, ranged, magic, maxHit, ...(attackSpeed ? { attackSpeed } : {}), immunePoison: true };
}

/** Xarpus: attack and strength 1, typeless spits, poison immune; ranged defence by mode. */
function XARPUS(hitpoints: number, defence: number, magic: number, ranged: number, rangedDefence: number): NpcStatRow {
  return {
    name: 'Xarpus', hitpoints, attack: 1, strength: 1, defence, ranged, magic, attackBonuses: { melee: 0, ranged: 0, magic: 0 },
    defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: rangedDefence }, maxHit: { typeless: 11 }, attackSpeed: 4, immunePoison: true,
  };
}

/** Infobox "Attribute" tags the gear and spell rules read; only these two are modelled. */
export type NpcAttribute = 'demon' | 'undead';

const DEMON = ['demon'] as const;
/**
 * Npcs with an attribute (wiki infoboxes fetched 2026-12-10: Duke Sucellus 15429910, Yama, Judge of Yama, Void
 * Flare, Ocellus). The wiki lists none for the other bosses and adds: Jad, Zuk and the Inferno / Caves
 * npcs, Sol Heredit, Xarpus, Verzik, Vardorvis, the Leviathan, the Whisperer. The Great Olm's "Draconic" is not
 * modelled (no rule reads it).
 */
const NPC_ATTRIBUTES: { readonly [npcId: number]: readonly NpcAttribute[] } = {
  12167: DEMON, 12191: DEMON, 12192: DEMON, // Duke Sucellus: asleep, awake, dead
  14176: DEMON, 14179: DEMON, 14180: DEMON, // Yama, Void Flare, Judge of Yama
  16674: DEMON, 16675: DEMON, 16677: DEMON, // Ocellus P1 / P2 / P3-P4
  // Cerberus 15419104, Dreadnoth the Jellied 15419411 and its Jelly 15400501, Xarth 15424371 (fetched 2026-12-10).
  5862: DEMON, 16665: DEMON, 16666: DEMON, 16684: DEMON,
};

export const npcHasAttribute = (npcId: number, attribute: NpcAttribute): boolean => NPC_ATTRIBUTES[npcId]?.includes(attribute) === true;

export function npcStats(npcId: number): NpcStatRow | undefined {
  return NPC_STATS[npcId];
}

/**
 * The encounter's numbers with the per-style attack bonuses and the ranged defence split filled in from
 * NPC_STATS where the encounter left them out. Levels, hp, defence bonuses and speed stay the encounter's.
 */
export function withNpcStats(npcId: number, combat: NpcCombat): NpcCombat {
  const row = NPC_STATS[npcId];
  if (!row) return combat;
  const attackBonuses = combat.attackBonuses ?? row.attackBonuses;
  const rangedDefence = combat.rangedDefence ?? row.rangedDefence;
  const defenceFloor = combat.defenceFloor ?? row.defenceFloor;
  return {
    ...combat,
    ...(attackBonuses ? { attackBonuses } : {}),
    ...(rangedDefence ? { rangedDefence } : {}),
    ...(defenceFloor !== undefined ? { defenceFloor } : {}),
  };
}
