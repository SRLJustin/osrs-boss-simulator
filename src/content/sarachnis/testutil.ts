// Test harness for Sarachnis: the real engine over the lair's walk mask.

import type { Encounter, EncounterContext, EncounterOptions, InputPacket, Loadout, TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { loadout } from '../../engine/enginetest';
import { NPC } from './data';
import type { SarachnisInstance } from './fight';
import { sarachnisEncounter } from '.';

/** Walk mask of the lair, region 7322 plane 0 (a cache dump of its collision), y 9918 down to 9888, x from 1826. */
export const MASK = [
  '####################...########',
  '##################..#..########',
  '##############..##.....########',
  '#############.##..#..#.########',
  '#############.#.......#########',
  '#########...##....##...########',
  '#######..###..#..#..###..######',
  '######.#................#.#####',
  '######....................#####',
  '#####.#..................#.####',
  '#####.#..................#.####',
  '#####.#..................#.####',
  '######....................#####',
  '######....................#####',
  '#####.#..................#.####',
  '#######..................######',
  '#######..................######',
  '#####.#..................#.####',
  '######....................#####',
  '######....................#####',
  '#####.#..................#.####',
  '#####.#..................#.####',
  '#####.#..................#.####',
  '######....................#####',
  '######.#................#.#####',
  '#######..###..####..###..######',
  '#########...##.##.##...########',
  '##############....#############',
  '##############....#############',
  '#############.#..#.############',
  '###############################',
];

export function start(options: EncounterOptions = {}, lo: Loadout = loadout(), seed = 1) {
  let ctx!: EncounterContext;
  let inst!: SarachnisInstance;
  const enc: Encounter = { ...sarachnisEncounter, create: (c) => ((ctx = c), (inst = sarachnisEncounter.create(c) as SarachnisInstance)) };
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: true, ...options }, loadout: lo, collision: collisionFromMask(MASK, 1826, 9888),
    items: createItemTables(), assets: NO_ASSETS, seed,
  });
  const boss = engine.world.npcs.find((n) => n.spawn.npcId === NPC.sarachnis)!;
  const heal = () => ((engine.world.player.skills.hitpoints as { current: number }).current = 99);
  return { engine, ctx: () => ctx, s: () => inst.state, inst: () => inst, boss, heal };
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

/** No web for the rest of the run (its timer never reaches WEB_MIN_GAP). */
export const noWeb = (r: Run) => (r.s().lastWeb = 1e9);
