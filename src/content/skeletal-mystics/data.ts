// Skeletal Mystics (Chambers of Xeric): every id, tile and timing the room uses, with its source
// (docs/bosses/skeletal-mystics.md). Recordings: replays/bosses/cox/OSRS-COX-CM.bin, OSRS-COX-CM2.bin and
// OSRS-COX-CM3.bin (official, trio Challenge Mode) and three solo normal-mode rooms in Grid Master sessions
// (replays/community/bosses/OSRS-Yama-3285-rev234-GridMaster, OSRS-Yama-3389-rev235-GridMaster,
// OSRS-Hespori-3282-rev234-GridMaster; GM = those, their damage is boosted).
// "n/N" = held on n of N recorded cases. Wiki: Skeletal_Mystic oldid 15315352, Chambers_of_Xeric/Strategies.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The room's template: 4x4 chunks from (3264, 5248) on plane 1 (CM and CM2 build_area, rotation 2 in the instance). */
export const REGION = 13138;
export const PLANE = 1;
const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** Template square of the room (all of it inside region 13138). */
export const ROOM = { minX: 3264, maxX: 3295, minY: 5248, maxY: 5279 } as const;
/** Player start: the first room tile of the solo entrant, (3280, 5249) (GM 3285 t15475 at rotation 0, 3389 t4652). */
export const PLAYER_START = t(3280, 5249);

/** Npc ids: three ids of one def (size 2, model 21196, scale 232, stand 5483, walk 5479; cache). */
export const NPC = { a: 7604, b: 7605, c: 7606 } as const;
export const SIZE = 2;

/**
 * Solo spawn tiles (south-west tiles): the add tiles of the solo normal-mode room in GM 3285 (t15476-15479, chunks
 * at rotation 0, so a recorded tile is the south-west tile). The game places them differently each raid (GM 3389,
 * CM and CM2 rooms all differ) and they roam before they are attacked; the sim uses this one recorded set.
 */
export const SPAWNS: readonly { readonly id: number; readonly tile: Tile }[] = [
  { id: NPC.a, tile: t(3280, 5265) },
  { id: NPC.b, tile: t(3278, 5272) },
  { id: NPC.c, tile: t(3285, 5271) },
];
/** Mystics per raid scale (wiki Strategies table): 3 at scale 1-2. The trio CM rooms held 4 (2/2: a, b, b, c), as the table gives for 3-5. */
export const SOLO_COUNT = 3;

/** Seqs (cache defs; names from the recordings). Recorded mystics also roam a tile or two before they engage (GM 3389); not modelled. */
export const SEQ = { stand: 5483, walk: 5479, melee: 5487, cast: 5528, block: 5489, death: 5491 } as const;

/**
 * Spotanims: cast glow on the mystic (height 164) - red 1322 with a Fire Blast, purple 1321 with Vulnerability
 * (CM + CM2); projectiles 130 / 109; on the target (height 124, sent at the cast with the end cycle as delay) the
 * impact 131 / 110 on a hit, the splash 85 on a miss (CM3: 8 + 2 hits, 9 misses).
 */
export const SPOT = { castFire: 1322, castCurse: 1321, fireProj: 130, curseProj: 109, fireImpact: 131, curseImpact: 110, splash: 85 } as const;
export const CAST_HEIGHT = 164;
export const IMPACT_HEIGHT = 124;

/** Projectile flight (every cast in CM + CM2): start 30 cycles, heights 340 -> 124, angle 0, progress 96. */
export const FLIGHT = { start: 30, startHeight: 340, endHeight: 124, slope: 0, progress: 96 } as const;
/**
 * End cycle = 46 + 10 * distance from the mystic's 2x2 footprint to the target's tile (nearest tile, 1 = adjacent):
 * 70/70 casts in CM + CM2. From the south-west tile alone it fits 44/70.
 */
export const flightEnd = (distance: number): number => 46 + 10 * distance;
/** Hitsplat tick after the cast = floor(end cycle / 30) (CM3 Fire Blast hits on the recording player: 9/9, end 56-106). */
export const landTicks = (endCycle: number): number => Math.floor(endCycle / 30);

/**
 * Synths the target hears (CM3, every cast on the recording player, 23/23): the cast sound at once, then the impact
 * sound or the splash 227 with the flight's end cycle as delay. Fire Blast 155 then 156 (16 casts), Vulnerability 127
 * then 3012 (7 casts).
 */
export const SOUND = { fireCast: 155, fireHit: 156, curseCast: 127, curseHit: 3012, splash: 227 } as const;

/** Ticks between attacks (wiki infobox 4; 44 of 49 cast-to-cast gaps of one mystic in CM + CM2, the rest longer). */
export const ATTACK_SPEED = 4;
/**
 * Not aggressive (wiki infobox): in the solo rooms no mystic cast before the player attacked it (6/6, GM 3285 and
 * 3389), though several stood within 10 tiles in sight. First cast after the player's first shot on it: 5, 6, 3
 * ticks (GM 3285 t15479 -> 15484, t15491 -> 15497, t15507 -> 15510); the sim uses 5.
 */
export const FIRST_ATTACK = 5;
/** Attack range (wiki: "an attack range of 10"). */
export const ATTACK_RANGE = 10;
/** Share of magic attacks that are Vulnerability: 30 of 93 recorded casts (23 of 70 projectiles in CM + CM2, 7 of 23 cast sounds in CM3). */
export const CURSE_CHANCE = 1 / 3;
/** Death seq to despawn (7/7 in CM + CM2). */
export const DESPAWN_AFTER_DEATH = 5;
/** Portals after the last despawn: 0, 0, 1, 1, 3 ticks (GM 3285, 3282, 3389, CM, CM2); the sim uses 1. */
export const PORTAL_DELAY = 1;

/**
 * Room locs: the sigil on the exit (2x2, added on entry, 5/5) and the three 1x1 portals that replace it (5/5). The
 * sigil's south-west tile is (3270, 5264) at rotation 0 (GM 3285 t15473); the rotation-2 rooms show (3271, 5265).
 */
export const LOC = {
  symbol: { id: 29741, tile: t(3270, 5264) },
  portals: [
    { id: 49996, tile: t(3278, 5250) },
    { id: 49997, tile: t(3284, 5266) },
    { id: 49998, tile: t(3271, 5266) },
  ],
} as const;

/**
 * Max hits. Recorded: 9 CM Fire Blast hits on a player praying Protect from Magic, 3..18 (CM3); with the wiki's
 * halved damage under the prayer, CM unprayed is 36 and normal 36 * 140 / 210 = 24 (the magic level ratio). No
 * recording holds an unprayed magic hit or any melee hit; melee takes the magic max. UNVERIFIED.
 */
export const MAX_HIT = {
  normal: { magic: 24, melee: 24 },
  cm: { magic: 36, melee: 36 },
} as const;
/** Protect from Magic: damage and accuracy cut to half (wiki Strategies "reduces the mystics' accuracy and damage by roughly 50%"). */
export const PRAYED_FACTOR = 0.5;
export const PRAYED_ACCURACY = 0.5;
/**
 * Vulnerability on a hit (impact 110, synth 3012). Challenge Mode: no hitsplat, the player's Defence drops by 7 on
 * the cast tick (CM3 t2500 123 -> 116, t7157 122 -> 115; base 99; 2/2). Normal mode: a damaging hit with no drain
 * (GM 3285 t15492 -> 8 on t15495, t15514 -> 7 on t15517, Defence unchanged; 2/2; the wiki's "damaging form of
 * Vulnerability"). Whether the drain is a flat 7 or a share of the level is UNVERIFIED (both drains at 122-123).
 */
export const CURSE_DRAIN = 7;

const BONUS = {
  // Wiki infobox: melee +85 att / +50 str, magic +40 att / +38 dmg, ranged 0.
  attackBonuses: { melee: 85, ranged: 0, magic: 40 },
  defenceBonus: { stab: 155, slash: 155, crush: 75, magic: 140, ranged: 115 },
  rangedDefence: { light: 115, standard: 115, heavy: 75 },
} as const;

/** Wiki infobox, scaled for one maxed player: Normal 160 hp / 140 / 140 / 187 def / 140 mag; CM 240 / 210 / 210 / 280 / 210. */
export const COMBAT: { readonly normal: NpcCombat; readonly cm: NpcCombat } = {
  normal: { hitpoints: 160, attack: 140, strength: 140, defence: 187, ranged: 1, magic: 140, attackBonus: 85, ...BONUS, attackSpeed: ATTACK_SPEED },
  cm: { hitpoints: 240, attack: 210, strength: 210, defence: 280, ranged: 1, magic: 210, attackBonus: 85, ...BONUS, attackSpeed: ATTACK_SPEED },
};

export function mysticSpawn(id: number, tile: Tile, cm: boolean): NpcSpawn {
  return {
    npcId: id,
    name: 'Skeletal Mystic',
    combatLevel: 0, // cache 0, wiki N/A (scales with the party)
    tile,
    size: SIZE,
    standSeq: SEQ.stand,
    walkSeq: SEQ.walk,
    orientation: 0,
    combat: cm ? COMBAT.cm : COMBAT.normal,
  };
}

/** Stage embed: the seqs it appears / leaves with (cache seqtypes 5522 SKELETON_UPDATE_MAGE_RISE_SUMMON, 5491 SKELETON_UPDATE_DEATH). */
export const STAGE_SEQ = { spawn: 5522, despawn: 5491 } as const;
