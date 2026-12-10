// Four recorded floors of delves 1-2 (recorded.ts) replayed on the engine: his choices (orb or rock, a charge after a
// throw) and the player's punish are forced to the recording's, then his seqs must fall on the recorded ticks.

import { describe, expect, it } from 'vitest';
import type { Encounter, EncounterContext } from '../../shared';
import { createEngine, createItemTables } from '../../engine';
import { collisionFromMask } from '../../engine/collision';
import { NO_ASSETS } from '../../engine/state';
import { CHARGE, FIRST_ATTACK, SEQ, delveRules, regionBase, regionFor } from './data';
import type { DoomInstance } from './fight';
import { doomEncounter } from '.';
import { PRESETS } from './presets';
import { RECORDED_FLOORS, type RecordedFloor, type RecordedSeq } from './recorded';

const SEQ_NAME = new Map<number, RecordedSeq>([[SEQ.orb, 'orb'], [SEQ.rockThrow, 'rock'], [SEQ.tongue, 'tongue'], [SEQ.beamCharge, 'charge'], [SEQ.beamCancel, 'cancel']]);

function room(base: { x: number; y: number }) {
  const rows = Array.from({ length: 64 }, (_, i) => {
    const y = 63 - i;
    return Array.from({ length: 64 }, (__, x) => (x >= 19 && x <= 43 && y >= 23 && y <= 49 ? '.' : '#')).join('');
  });
  return collisionFromMask(rows, base.x, base.y);
}

/** The floor up to his last attack, with the recording's choices; returns the sim's seqs by tick. */
function replay(floor: RecordedFloor): [number, RecordedSeq][] {
  let ctx!: EncounterContext;
  let inst!: DoomInstance;
  const enc: Encounter = { ...doomEncounter, create: (c) => ((ctx = c), (inst = doomEncounter.create(c) as DoomInstance)) };
  const base = regionBase(regionFor(floor.delve));
  const engine = createEngine();
  engine.start({
    encounter: enc, options: { invincible: true, delve: String(floor.delve) }, loadout: PRESETS[0]!, collision: room(base), items: createItemTables(), assets: NO_ASSETS, seed: 1,
  });
  const f = inst.fight;
  const at = new Map(floor.seqs.map(([t, s]) => [t, s] as const));
  let answers: boolean[] = [];
  // The order he asks: orb or rock; for a rock its style, then a charge after it; then a larva (none here).
  f.chance = () => answers.shift() ?? false;
  const tickStart = inst.onTickStart!.bind(inst);
  inst.onTickStart = (c) => {
    const t = c.now;
    const seq = at.get(t);
    answers = seq === 'rock' ? [true, true, at.get(t + CHARGE.delay) === 'charge'] : seq === 'orb' ? [false] : [];
    // The punish lands on the recorded cancel tick.
    const boss = f.boss();
    if (seq === 'cancel' && at.get(t - 1) !== 'cancel' && boss) f.bossHit(boss, 'melee', 10, true);
    tickStart(c);
  };
  // Away from him: no tongue.
  ctx.placePlayer({ x: base.x + 31, y: base.y + 25, plane: 0 });
  const last = Math.max(...floor.seqs.filter(([, s]) => s !== 'despawn').map(([t]) => t));
  const seen: [number, RecordedSeq][] = [];
  while (engine.world.tick < last) {
    engine.runTick([]);
    const snap = engine.snapshot();
    const s = snap.actors.find((a) => a.kind === 'npc' && a.npcId !== undefined && a.npcId >= 14707 && a.npcId <= 14709)?.actionSeq;
    const name = s && s.startCycle >= snap.cycleBase && s.startCycle < snap.cycleBase + 30 ? SEQ_NAME.get(s.seqId) : undefined;
    if (name) seen.push([engine.world.tick, name]);
  }
  return seen;
}

describe('recorded floors', () => {
  for (const floor of RECORDED_FLOORS) {
    it(`plays his seqs on the recorded ticks: ${floor.source}, delve ${floor.delve}`, () => {
      // The game sends the cancel seq on two ticks; the sim plays it once, on the first.
      const recorded = floor.seqs.filter(([t, s], i) => s !== 'despawn' && !(s === 'cancel' && floor.seqs[i - 1]?.[1] === 'cancel' && floor.seqs[i - 1]![0] === t - 1));
      expect(replay(floor)).toEqual(recorded);
    });
  }

  it('keeps the gaps the recordings show: attack speed after an orb, twice it after a throw, punish delay - 1 after a cancel', () => {
    for (const floor of RECORDED_FLOORS) {
      const rules = delveRules(floor.delve);
      const attacks = floor.seqs.filter(([, s]) => s === 'orb' || s === 'rock');
      expect(attacks[0]![0]).toBe(FIRST_ATTACK);
      for (let i = 1; i < attacks.length; i++) {
        const [t, ] = attacks[i]!;
        const [prev, kind] = attacks[i - 1]!;
        const cancel = floor.seqs.find(([c, s]) => s === 'cancel' && c > prev && c < t);
        expect(t - prev, `${floor.source} t${t}`).toBe(cancel ? cancel[0] + rules.punishDelay - 1 - prev : kind === 'orb' ? rules.attackSpeed : rules.afterRock);
      }
    }
  });
});
