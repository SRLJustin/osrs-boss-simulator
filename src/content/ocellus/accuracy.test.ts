// Player accuracy on Ocellus P1 against the recordings: own twisted bow splats (inv 94 slot 3 = 20997, types
// 18/44 hit and 12 block) in the official files whose team drained him only to the 60% cap run 19-37% zeros
// (files 4649 12/62, 4713 8/40, 4652 13/35); the undrained wiki Defence 215 gives about 40%.

import { describe, expect, it } from 'vitest';
import { SETUP_OPTION, type Loadout, type NpcSpawn } from '../../shared';
import { createCollisionMap, createEngine, createItemTables } from '../../engine';
import { scripted } from '../../engine/enginetest';
import { NO_ASSETS } from '../../engine/state';
import { p1Spawn, withTeamDrain } from './data';
import { readOptions } from './options';
import { ocellusEncounter } from '.';

const P = { x: 3010, y: 3010, plane: 0 };
const OPTS = { [SETUP_OPTION.prepot]: true, [SETUP_OPTION.quickPrayers]: true };

function zeroRate(spawn: NpcSpawn, l: Loadout, n = 1500): number {
  const npc = { ...spawn, tile: { x: 3014, y: 3010, plane: 0 }, combat: { ...spawn.combat, hitpoints: 1e8 } };
  const dmg: number[] = [];
  for (let seed = 1; dmg.length < n; seed++) {
    const e = createEngine();
    e.start({ encounter: scripted({ start: P, npc }), options: OPTS, loadout: l, collision: createCollisionMap(3000, 3000, 64, 64), items: createItemTables(), assets: NO_ASSETS, seed });
    e.runTick([{ t: 0, frameId: 0, kind: 'opnpc', index: 0, op: 2 }]);
    for (let i = 0; i < 60; i++) for (const ev of e.runTick([]).events) if (ev.kind === 'hit' && ev.target.kind === 'npc') dmg.push(ev.damage);
  }
  return dmg.filter((d) => d === 0).length / dmg.length;
}

describe('Ocellus P1 twisted bow accuracy vs the recordings', () => {
  // The first wiki setup with its twisted bow switched in (two-handed: the book comes off).
  const first = ocellusEncounter.info.presets[0]!;
  const { shield: _, ...worn } = first.equipment;
  const tbow: Loadout = { ...first, equipment: { ...worn, weapon: { id: 20997, qty: 1 } } };
  const O = { x: 0, y: 0, plane: 0 };

  it('starts at the 60% Defence cap with the team-drain option (on by default)', () => {
    expect(readOptions({}).teamDrain).toBe(true);
    expect(withTeamDrain(p1Spawn(O), true).defence).toBe(129);
    expect(withTeamDrain(p1Spawn(O), false).defence).toBeUndefined();
  });

  it('misses as often as the capped-drain recordings', () => {
    const z = zeroRate(withTeamDrain(p1Spawn(O), true), tbow);
    expect(z).toBeGreaterThan(0.17);
    expect(z).toBeLessThan(0.32);
    // Undrained: about 40% without the charged quiver's +10 ranged attack, about a third with it.
    expect(zeroRate(p1Spawn(O), tbow)).toBeGreaterThan(0.3);
  });
});
