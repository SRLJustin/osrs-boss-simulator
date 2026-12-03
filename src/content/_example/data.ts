// Example encounter numbers: one Yt-HurKot in the Fight Caves (ids and stats from docs/bosses/jad.md 1, 6.3).
// Template for docs/adding-a-boss.md: every cache id and every timing a fight uses lives in data.ts.

import type { NpcCombat, NpcSpawn, Tile } from '../../shared';

/** Map square to load and draw (Fight Caves). */
export const REGION = 9551;

const t = (x: number, y: number): Tile => ({ x, y, plane: 0 });

export const NPC_ID = 3128;

/** Npc seqs (jad.md 6.3). */
export const SEQ = { stand: 2636, walk: 2634, attack: 2637, block: 2635, death: 2638 } as const;

export const PLAYER_START = t(2396, 5083);
export const NPC_START = t(2398, 5090);

/** Ticks between attacks, first attack delay after the spawn, max hit, ticks from death to despawn. */
export const ATTACK_SPEED = 4;
export const FIRST_ATTACK = 2;
export const MAX_HIT = 14;
export const DESPAWN_AFTER_DEATH = 4;

/** Wiki stats of the Fight Caves Yt-HurKot. */
export const COMBAT: NpcCombat = {
  hitpoints: 60,
  attack: 140,
  strength: 100,
  defence: 60,
  ranged: 120,
  magic: 120,
  defenceBonus: { stab: 0, slash: 0, crush: 0, magic: 100, ranged: 100 },
  attackBonus: 0,
  attackSpeed: ATTACK_SPEED,
};

export function npcSpawn(tile: Tile = NPC_START): NpcSpawn {
  return {
    npcId: NPC_ID,
    name: 'Yt-HurKot',
    combatLevel: 108,
    tile,
    size: 1,
    standSeq: SEQ.stand,
    walkSeq: SEQ.walk,
    orientation: 0,
    combat: COMBAT,
    boss: true,
  };
}
