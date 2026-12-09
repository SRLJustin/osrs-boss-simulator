// Sandbox practice fight: monsters of the Fight Caves / Inferno families placed in the Fight Caves arena, with a
// combat dummy. Every number cites docs/bosses/sandbox.md; UNVERIFIED marks a value no source confirms.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square to load and draw: Fight Caves (jad.md 8). */
export const REGION = 9551;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

/** Where the player stands at the start (a wave-62 end tile, jad.md 8). */
export const PLAYER_START = t(2396, 5083);

/** Ticks after the start before any monster moves or attacks (UNVERIFIED: a short get-ready beat). */
export const COUNTDOWN_TICKS = 3;
/** Ticks from a monster's death to its despawn (the Fight Caves wave npcs, jad.md 3.4 / 6.3). */
export const DESPAWN_AFTER_DEATH = 4;
/** Most monsters the lineup and the Add action allow together. */
export const MAX_MONSTERS = 8;

/** Placement scan: anchor tiles run over this box of the arena (jad.md 8 mask), nearest the centre first. */
export const SCAN = { x0: 2376, x1: 2420, y0: 5070, y1: 5108, centre: t(2398, 5090), minFromPlayer: 4 } as const;

export type Style = 'melee' | 'ranged' | 'magic';

/** One attack a monster can choose when its target is in reach of it. */
export interface AttackDef {
  readonly style: Style;
  readonly maxHit: number;
  readonly seq: number;
  /** Cache spotanim of the projectile flying to the target; absent = none drawn. */
  readonly projectile?: number;
  /** Melee only: the defence bonus rolled against. */
  readonly meleeType?: 'stab' | 'slash' | 'crush';
}

export interface MonsterDef {
  readonly key: string;
  readonly name: string;
  readonly npcId: number;
  readonly combatLevel: number;
  readonly size: number;
  readonly stand: number;
  readonly walk: number;
  readonly block: number;
  readonly death: number;
  readonly combat: NpcCombat;
  readonly attacks: readonly AttackDef[];
  /** Ticks between attacks after a ranged / magic one; a melee one waits `meleeSpeed` (Jad 4 after melee). */
  readonly speed: number;
  readonly meleeSpeed: number;
  /** Ticks from the start of the fight (after the countdown) to the first attack. */
  readonly firstAttack: number;
  /** Ticks from the attack seq to the launch / prayer read of a ranged or magic attack (Jad 3, others 0). */
  readonly windup: number;
  /** Ranged / magic reach in tiles, edge to edge. */
  readonly range: number;
  /** Melee reaches diagonally too (Jal-Xil, wiki); the rest need a side. */
  readonly meleeDiagonal?: boolean;
  /** Chance (percent) it melees when it could (Jad: UNVERIFIED, jad.md 5). */
  readonly meleeChance: number;
}

const noDef = { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 };

/** Cache npc 2668 "Combat dummy": hp 1000, every other level 1 (cache npc def). Defence bonuses UNVERIFIED (0). */
const DUMMY: MonsterDef = {
  key: 'Combat dummy', name: 'Combat dummy', npcId: 2668, combatLevel: 0, size: 1, stand: -1, walk: -1, block: -1, death: -1,
  combat: { hitpoints: 1000, attack: 1, strength: 1, defence: 1, ranged: 1, magic: 1, defenceBonus: noDef, attackBonus: 0, attackSpeed: 4 },
  attacks: [], speed: 4, meleeSpeed: 4, firstAttack: 0, windup: 0, range: 0, meleeChance: 0,
};

/** Fight Caves Yt-HurKot (jad.md 6.3): crush max 14, every 4, first attack 2 after it can hit. */
const HURKOT: MonsterDef = {
  key: 'Yt-HurKot', name: 'Yt-HurKot', npcId: 3128, combatLevel: 108, size: 1, stand: 2636, walk: 2634, block: 2635, death: 2638,
  combat: { hitpoints: 60, attack: 140, strength: 100, defence: 60, ranged: 120, magic: 120, defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 100, ranged: 100 }, attackBonus: 0, attackSpeed: 4 },
  attacks: [{ style: 'melee', maxHit: 14, seq: 2637, meleeType: 'crush' }],
  speed: 4, meleeSpeed: 4, firstAttack: 2, windup: 0, range: 0, meleeChance: 100,
};

/** Jal-Xil (zuk.md 6.3, wiki): ranged max 46, melee 19; 4-tick attacker; projectile 1377. Projectile timing UNVERIFIED. */
const XIL: MonsterDef = {
  key: 'Jal-Xil', name: 'Jal-Xil', npcId: 7702, combatLevel: 370, size: 3, stand: 7602, walk: 7603, block: 7607, death: 7606,
  combat: { hitpoints: 125, attack: 140, strength: 180, defence: 60, ranged: 250, magic: 90, defenceBonus: noDef, attackBonus: 0, attackSpeed: 4 },
  attacks: [{ style: 'melee', maxHit: 19, seq: 7604, meleeType: 'crush' }, { style: 'ranged', maxHit: 46, seq: 7605, projectile: 1377 }],
  speed: 4, meleeSpeed: 4, firstAttack: 4, windup: 0, range: 15, meleeDiagonal: true, meleeChance: 100,
};

/** Jal-Zek (zuk.md 6.3, wiki): magic max 70, melee 52; 4-tick attacker; projectile 1376. */
const ZEK: MonsterDef = {
  key: 'Jal-Zek', name: 'Jal-Zek', npcId: 7703, combatLevel: 490, size: 4, stand: 7609, walk: 7608, block: -1, death: 7613,
  combat: { hitpoints: 220, attack: 370, strength: 510, defence: 260, ranged: 510, magic: 300, defenceBonus: noDef, attackBonus: 0, attackSpeed: 4 },
  attacks: [{ style: 'melee', maxHit: 52, seq: 7612, meleeType: 'stab' }, { style: 'magic', maxHit: 70, seq: 7610, projectile: 1376 }],
  speed: 4, meleeSpeed: 4, firstAttack: 4, windup: 0, range: 15, meleeChance: 100,
};

/** TzTok-Jad (jad.md 3, 5): 8 ticks, 4 after a melee, first attack 4, launch / prayer read 3 after the seq. */
const JAD: MonsterDef = {
  key: 'TzTok-Jad', name: 'TzTok-Jad', npcId: 3127, combatLevel: 702, size: 5, stand: 2650, walk: 2651, block: 2653, death: 2654,
  combat: { hitpoints: 250, attack: 640, strength: 960, defence: 480, ranged: 960, magic: 480, defenceBonus: noDef, attackBonus: 0, attackSpeed: 8 },
  attacks: [{ style: 'melee', maxHit: 97, seq: 2655, meleeType: 'stab' }, { style: 'ranged', maxHit: 97, seq: 2652 }, { style: 'magic', maxHit: 95, seq: 2656 }],
  speed: 8, meleeSpeed: 4, firstAttack: 4, windup: 3, range: 15, meleeChance: 34,
};

export const MONSTERS: readonly MonsterDef[] = [DUMMY, HURKOT, XIL, ZEK, JAD];
/** Choice labels of the Monster option; 'Mixed' cycles through the attackers. */
export const MONSTER_CHOICES = [...MONSTERS.map((m) => m.key), 'Mixed'] as const;
export const monsterOf = (key: string): MonsterDef | undefined => MONSTERS.find((m) => m.key === key);
/** The monsters 'Mixed' cycles through, in order. */
export const MIXED: readonly MonsterDef[] = [HURKOT, XIL, ZEK, JAD];

/** Spotanims: the projectiles above and the ranged / magic impact (jad.md 2 / zuk.md 2). */
export const SPOT = { impact: 157, jadLaunch: 447, rockSmash: 451, jadTravel: 448, jadFollow: 449, jadEnd: 450 } as const;

/** Jad magic projectile parts and shape (jad.md 2). */
export const JAD_MAGIC: readonly { readonly id: number; readonly start: number; readonly endBase: number }[] = [
  { id: SPOT.jadTravel, start: 2, endBase: 2 },
  { id: SPOT.jadFollow, start: 6, endBase: 6 },
  { id: SPOT.jadEnd, start: 10, endBase: 12 },
];
export const JAD_PROJ = { slope: 16, progress: 32, startHeight: 512, endHeight: 124 } as const;
/** Jad's ranged splat, ticks after the seq (jad.md 3.1). */
export const JAD_RANGED_HIT = 5;
/** Jad magic hit delay past the launch for distance d (jad.md 3.1). */
export const jadMagicDelay = (d: number): number => Math.floor((2 + 8 * d) / 30);

/** The Jal-Xil / Jal-Zek projectile (zuk.md 6.3; timing UNVERIFIED) and its hit delay for distance d. */
export const SET_PROJ = { start: 30, endBase: 30, perTile: 5, startHeight: 260, endHeight: 124, slope: 16, progress: 64 } as const;
export const setHitDelay = (d: number): number => Math.floor((SET_PROJ.endBase + SET_PROJ.perTile * d) / 30);

/** Damage taken by the player: ticks after the seq the splat of an attack lands for `style` (melee 0, see above). */
export const MELEE_HIT_DELAY = 0;

/** Free-for-all: ranged / magic reach is the monster's range; npc-on-npc accuracy uses the OSRS max-roll formula
 * with the attacker's attack bonus 0 (UNVERIFIED: the server's npc-vs-npc formula is not documented). */
export const NPC_VS_NPC_ATTACK_BONUS = 0;

export function spawnOf(def: MonsterDef, tile: Tile, hp?: number): NpcSpawn {
  const combat = hp === undefined ? def.combat : { ...def.combat, hitpoints: hp };
  return {
    npcId: def.npcId, name: def.name, combatLevel: def.combatLevel, tile, size: def.size, standSeq: def.stand, walkSeq: def.walk,
    orientation: 0, combat, boss: false,
  };
}
