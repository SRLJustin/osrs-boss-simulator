// Every encounter with every assist on: a counted tile marker's last drawn tick is the tick its count
// reads 1. The next tick it is gone - no 0, no uncounted tile, no outline of the hit tiles after it. Timers on
// actors never read 0 either.

import { describe, expect, it } from 'vitest';
import type { Encounter, EncounterContext, EncounterInstance, EncounterOptions, InputPacket, OverlayItem } from '../shared';
import { createCollisionMap, createEngine, createItemTables } from '../engine';
import { NO_ASSETS } from '../engine/state';
import { loadout } from '../engine/enginetest';
import { jadEncounter } from './jad';
import { ocellusEncounter } from './ocellus';
import { room } from './ocellus/testutil';
import { olmEncounter } from './olm';
import { solEncounter } from './sol';
import { verzikEncounter } from './verzik';
import { wardensEncounter } from './wardens';
import { xarpusEncounter } from './xarpus';
import { zukEncounter } from './zuk';

function defaults(enc: Encounter): EncounterOptions {
  return Object.fromEntries(enc.info.options.map((o) => [o.id, o.default])) as EncounterOptions;
}

/** An open map over the encounter's regions (Ocellus uses its room mask). */
function openMap(enc: Encounter) {
  const r = enc.regions({})[0]!;
  return createCollisionMap((r >> 8) * 64 - 64, (r & 255) * 64 - 64, 192, 192);
}

interface Problem { readonly tick: number; readonly what: string }

/** Runs `ticks` ticks, the player stepping about, practice actions at the given ticks; returns every breach. */
function audit(enc: Encounter, options: EncounterOptions, ticks: number, practice: Record<number, string> = {}, seed = 1): Problem[] {
  let ctx!: EncounterContext;
  let inst!: EncounterInstance;
  const wrapped: Encounter = { ...enc, create: (c) => ((ctx = c), (inst = enc.create(c))) };
  const engine = createEngine();
  const collision = enc === ocellusEncounter ? room() : openMap(enc);
  engine.start({ encounter: wrapped, options: { ...defaults(enc), ...options }, loadout: loadout(), collision, items: createItemTables(), assets: NO_ASSETS, seed });
  let rnd = seed * 9301 + 49297;
  const next = (n: number): number => ((rnd = (rnd * 9301 + 49297) % 233280), Math.floor((rnd / 233280) * n));
  const out: Problem[] = [];
  let ones = new Set<string>();
  for (let t = 1; t <= ticks; t++) {
    const p = engine.world.player.tile;
    const packets: InputPacket[] = t % 2 === 0 ? [{ t, frameId: 0, kind: 'walk', x: p.x + next(5) - 2, y: p.y + next(5) - 2, ctrl: false }] : [];
    if (practice[t]) inst.practice?.(practice[t]!, ctx);
    engine.runTick(packets);
    const tick = engine.world.tick;
    const items: readonly OverlayItem[] = engine.snapshot().overlay ?? [];
    const nowOnes = new Set<string>();
    for (const o of items) {
      if (o.kind === 'marker') {
        const key = `${o.tile.x},${o.tile.y},${o.size},${o.color}`;
        if (o.count !== null && o.count !== undefined && o.count < 1) out.push({ tick, what: `marker ${key} reads ${o.count}` });
        // A count again is the next mechanic on that tile (Sol's spear 1 the tick after a beam's 1, both red).
        if (ones.has(key) && !(typeof o.count === 'number' && o.count >= 1)) out.push({ tick, what: `marker ${key} after its 1 reads ${o.count}` });
        if (o.count === 1) nowOnes.add(key);
      } else if (o.kind === 'tiles' && o.id.startsWith('mark-')) {
        out.push({ tick, what: `hit tiles ${o.id} drawn after the count` });
      } else if (o.kind === 'tiles' && o.count !== undefined && o.count < 1) {
        out.push({ tick, what: `tiles ${o.id} read ${o.count}` });
      } else if (o.kind === 'actorText' && /^-?\d+$/.test(o.text) && Number(o.text) < 1) {
        out.push({ tick, what: `actor text ${o.text}` });
      } else if (o.kind === 'actorTimer' && o.ticks !== null && o.ticks < 1) {
        out.push({ tick, what: `actor timer ${o.ticks}` });
      }
    }
    ones = nowOnes;
  }
  return out;
}

describe('no marker outlives its 1', () => {
  it('Jad', () => expect(audit(jadEncounter, {}, 400, { 60: 'spawnHealers' })).toEqual([]));
  it('Zuk', () => expect(audit(zukEncounter, {}, 600)).toEqual([]));
  it('Ocellus P1', () => {
    for (const seed of [1, 2, 3]) expect(audit(ocellusEncounter, {}, 400, { 30: 'forceMiddle' }, seed)).toEqual([]);
  });
  it('Ocellus P4', () => {
    for (const seed of [1, 2, 3]) expect(audit(ocellusEncounter, { phase: 'Phase 4' }, 400, {}, seed)).toEqual([]);
  });
  it('Sol', () => {
    const practice = { 40: 'phase1', 120: 'phase2', 200: 'phase3', 280: 'phase4', 360: 'phase5' };
    for (const seed of [1, 2]) expect(audit(solEncounter, { volatility: 'III' }, 460, practice, seed)).toEqual([]);
  });
  it('Xarpus', () => {
    for (const seed of [1, 2]) expect(audit(xarpusEncounter, {}, 400, { 120: 'p2', 280: 'p3' }, seed)).toEqual([]);
  });
  it('Verzik P2 and P3', () => {
    for (const seed of [1, 2]) {
      expect(audit(verzikEncounter, { phase: 'Phase 2' }, 300, {}, seed)).toEqual([]);
      expect(audit(verzikEncounter, { phase: 'Phase 3' }, 300, {}, seed)).toEqual([]);
    }
  });
  it('Olm', () => {
    for (const seed of [1, 2]) expect(audit(olmEncounter, {}, 600, {}, seed)).toEqual([]);
  });
  it('Wardens P3 and P4', () => {
    for (const seed of [1, 2]) {
      const siphons = { 20: 'siphons', 70: 'siphons', 120: 'siphons', 170: 'enrage' };
      expect(audit(wardensEncounter, {}, 300, siphons, seed)).toEqual([]);
      expect(audit(wardensEncounter, { stage: 'Phase 4', warden: 'Elidinis' }, 200, {}, seed)).toEqual([]);
      expect(audit(wardensEncounter, { stage: 'Phase 4', invocation: 'Insanity' }, 200, {}, seed)).toEqual([]);
    }
  });
});
