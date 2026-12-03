// The example encounter on the real engine over the Fight Caves mask: the pattern a new boss's tests follow.

import { describe, expect, it } from 'vitest';
import type { CombatEvent, TickReport } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { fightCaves } from '../../engine/testutil';
import { NO_ASSETS } from '../../engine/state';
import { ATTACK_SPEED, NPC_ID, PLAYER_START } from './data';
import { exampleEncounter } from '.';

function start(options: Record<string, boolean | string> = {}) {
  const engine = createEngine();
  engine.start({
    encounter: exampleEncounter, options, loadout: exampleEncounter.info.presets[0]!, collision: fightCaves(),
    items: createItemTables(), assets: NO_ASSETS, seed: 1,
  });
  return engine;
}

const run = (e: ReturnType<typeof createEngine>, ticks: number): TickReport[] => Array.from({ length: ticks }, () => e.runTick([]));
const hitsOnPlayer = (rs: TickReport[]) =>
  rs.flatMap((r) => r.events).filter((ev): ev is Extract<CombatEvent, { kind: 'hit' }> => ev.kind === 'hit' && ev.target.kind === 'player');

describe('example encounter', () => {
  it('places the player and spawns the npc', () => {
    const e = start();
    expect(e.world.player.tile).toEqual(PLAYER_START);
    expect(e.world.npcs.map((n) => n.spawn.npcId)).toEqual([NPC_ID]);
  });

  it('walks into melee reach and attacks every ATTACK_SPEED ticks', () => {
    const e = start();
    const rs = run(e, 30);
    const ticks = hitsOnPlayer(rs).map((h) => rs.findIndex((r) => r.events.includes(h)));
    expect(ticks.length).toBeGreaterThan(2);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(ATTACK_SPEED);
  });

  it('never attacks with the Attacks option off', () => {
    expect(hitsOnPlayer(run(start({ attacks: false }), 30))).toEqual([]);
  });
});
