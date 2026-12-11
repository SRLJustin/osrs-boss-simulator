// Test harness for Venenatis / Spindel: the real engine over the lair's walk mask.

import type { Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { BOSS, type Boss } from './data';
import { BOSS_OPTION, type VenenatisInstance } from './fight';
import { venenatisEncounter } from '.';

const WALL = '#'.repeat(36);
const ROOM = '#########...................########';
/**
 * Walk mask of the lair (a cache dump of region 13727 plane 2 collision; region 6580 is the same room), x from
 * spawn - 16, top row spawn y + 13 down to spawn y - 18: the room, its trimmed corners and the south corridor.
 */
export const MASK = [
  WALL,
  '##########.................#########',
  ...Array<string>(19).fill(ROOM.slice(0, 36)),
  '##########.................#########',
  '################.....###############',
  '################.....##.############',
  '################.....#.#.###########',
  '################.....##.############',
  ...Array<string>(5).fill('################.....###############'),
  WALL,
];

export function start(options: EncounterOptions = {}, lo: Loadout = loadout(), seed = 1) {
  const boss: Boss = options[BOSS_OPTION] === 'Spindel' ? 'Spindel' : 'Venenatis';
  const sp = BOSS[boss].spawn;
  let ctx!: EncounterContext;
  let inst!: VenenatisInstance;
  const enc: Encounter = { ...venenatisEncounter, create: (c) => ((ctx = c), (inst = venenatisEncounter.create(c) as VenenatisInstance)) };
  const engine = createEngine();
  const collision = collisionFromMask(MASK, sp.x - 16, sp.y + 13 - (MASK.length - 1));
  engine.start({
    encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision, items: createItemTables(), assets: NO_ASSETS, seed,
  });
  const npc = engine.world.npcs.find((n) => n.spawn.npcId === BOSS[boss].npc)!;
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, ctx: () => ctx, s: () => inst.state, inst: () => inst, boss: npc, heal, data: BOSS[boss] };
}
export type Run = ReturnType<typeof start>;

export function runN(r: Run, n: number, each?: (tick: number) => InputPacket[], heal = true): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < n; i++) {
    if (heal) r.heal();
    out.push(r.engine.runTick(each?.(r.engine.world.tick + 1) ?? []));
  }
  return out;
}
