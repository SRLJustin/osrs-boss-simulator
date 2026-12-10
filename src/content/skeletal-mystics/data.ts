// Skeletal Mystics (Chambers of Xeric): every id, tile and timing the room uses, with its source
// (docs/bosses/skeletal-mystics.md). Recordings: replays/bosses/cox/OSRS-COX-CM.bin, OSRS-COX-CM2.bin and
// OSRS-COX-CM3.bin (official, trio Challenge Mode); the solo and community raids have no Mystics room.
// "n/N" = held on n of N recorded cases. Wiki: Skeletal_Mystic oldid 15315352, Chambers_of_Xeric/Strategies.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** The room's template: 4x4 chunks from (3264, 5248) on plane 1 (CM and CM2 build_area, rotation 2 in the instance). */
export const REGION = 13138;
export const PLANE = 1;
const t = (x: number, y: number): Tile => ({ x, y, plane: PLANE });

/** Template square of the room (all of it inside region 13138). */
export const ROOM = { minX: 3264, maxX: 3295, minY: 5248, maxY: 5279 } as const;
/** Player start: the first room tiles of the recorded entrant were (3280, 5248) then (3280, 5250) (CM t3644-3645). */
export const PLAYER_START = t(3280, 5250);

/** Npc ids: three ids of one def (size 2, model 21196, scale 232, stand 5483, walk 5479; cache). */
export const NPC = { a: 7604, b: 7605, c: 7606 } as const;
export const SIZE = 2;

/**
 * Solo spawn tiles: where each id was first seen in CM (t3642 7604, t3644 7605, t3687 7606). All were created with
 * the room (same creationcycle); their true spawn tiles before first sight are UNVERIFIED.
 */
export const SPAWNS: readonly { readonly id: number; readonly tile: Tile }[] = [
  { id: NPC.a, tile: t(3276, 5259) },
  { id: NPC.b, tile: t(3273, 5264) },
  { id: NPC.c, tile: t(3284, 5270) },
];
/** Mystics per raid scale (wiki Strategies table): 3 at scale 1-2. The trio CM rooms held 4 (2/2: a, b, b, c), as the table gives for 3-5. */
export const SOLO_COUNT = 3;

/** Seqs (cache defs; names from the recordings). */
export const SEQ = { stand: 5483, walk: 5479, melee: 5487, cast: 5528, block: 5489, death: 5491 } as const;

/**
 * Spotanims: cast glow on the mystic (height 164) - red 1322 with a Fire Blast, purple 1321 with Vulnerability
 * (39 and 13 of 52 casts in CM + CM2); projectiles 130 / 109; impacts on the target (height 124) 131 / 110, a splash 85.
 */
export const SPOT = { castFire: 1322, castCurse: 1321, fireProj: 130, curseProj: 109, fireImpact: 131, curseImpact: 110, splash: 85 } as const;
export const CAST_HEIGHT = 164;
export const IMPACT_HEIGHT = 124;

/** Projectile flight (every cast in CM + CM2): start 30 cycles, heights 340 -> 124, angle 0, progress 96. */
export const FLIGHT = { start: 30, startHeight: 340, endHeight: 124, slope: 0, progress: 96 } as const;
/**
 * End cycle = 46 + 10 * Chebyshev distance from the mystic's south-west tile to the target tile (45/71 exact; the
 * rest within 10-20 cycles, the target moving).
 */
export const flightEnd = (distance: number): number => 46 + 10 * distance;
/** Hitsplat tick after the cast = floor(end cycle / 30) (CM3 hits on the recording player: 8/8, impact delays 56-106). */
export const landTicks = (endCycle: number): number => Math.floor(endCycle / 30);

/** Ticks between attacks (wiki infobox 4; 44 of 49 cast-to-cast gaps of one mystic in CM + CM2, the rest longer). */
export const ATTACK_SPEED = 4;
/** First attack after a mystic engages. UNVERIFIED. */
export const FIRST_ATTACK = 2;
/** Attack range (wiki: "an attack range of 10"). */
export const ATTACK_RANGE = 10;
/** Share of magic attacks that are Vulnerability: 13 of 52 recorded casts. */
export const CURSE_CHANCE = 0.25;
/** Death seq to despawn (7/7 in CM + CM2). */
export const DESPAWN_AFTER_DEATH = 5;
/** Portals after the last mystic: CM despawn t3890 -> t3891, CM2 t3642 -> t3645. The engine uses the first. */
export const PORTAL_DELAY = 1;

/** Room locs: the sigil on the exit (2x2, added on entry 2/2) and the three portals that replace it (2/2). */
export const LOC = {
  symbol: { id: 29741, tile: t(3271, 5265) },
  portals: [
    { id: 49996, tile: t(3278, 5250) },
    { id: 49997, tile: t(3284, 5266) },
    { id: 49998, tile: t(3271, 5266) },
  ],
} as const;

/**
 * Max hits. Recorded: 10 CM magic hits on a player praying Protect from Magic, 3..18 (CM3). The wiki says the
 * prayer cuts accuracy and damage by about half, so CM unprayed is taken as 36 and normal as 36 * 140 / 210 = 24
 * (the magic level ratio). Melee has no recorded hit. All UNVERIFIED.
 */
export const MAX_HIT = {
  normal: { magic: 24, melee: 24 },
  cm: { magic: 36, melee: 36 },
} as const;
/** Protect from Magic: damage cut to half of the max (wiki Strategies "roughly 50%"). UNVERIFIED. */
export const PRAYED_FACTOR = 0.5;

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
