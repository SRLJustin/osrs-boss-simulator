// Seq frame sounds (src/engine/seqsound.ts): frame entry cycles, weighted picks, local vs area, and the engine
// adding them to every tick's snapshot for players and npcs.

import { describe, expect, it } from 'vitest';
import type { ActorView, Assets, SeqDef, SeqSound, SpotAnimDef, WorldSnapshot } from '../shared';
import { frameSounds, loopedEntries, pickSound, playedEntries } from './seqsound';
import { loadout, pk, scripted, spawnAt } from './enginetest';
import { createEngine } from './engine';
import { createItemTables } from './items/table';
import { createCollisionMap } from './collision';
import { NO_ASSETS } from './state';

const snd = (frame: number, soundId: number, over: Partial<SeqSound> = {}): SeqSound => ({ frame, soundId, weight: 100, loops: 1, range: 10, size: 0, ...over });
const seq = (id: number, lengths: number[], sounds: SeqSound[], over: Partial<SeqDef> = {}): SeqDef => ({
  id, frameLengths: Uint16Array.from(lengths), frameIds: new Int32Array(lengths.length), frameStep: -1, interleave: null, boneMask: null,
  forcedPriority: 5, leftHandItem: -1, rightHandItem: -1, maxLoops: 99, precedenceAnimating: -1, priority: -1, replyMode: 2,
  animMayaId: -1, mayaStart: 0, mayaEnd: 0, sounds, ...over,
});
const tile = (x: number, y: number) => ({ x, y, plane: 0 });

describe('frame entries', () => {
  it('a played seq sounds on entering frames 1.. at their start cycles, never frame 0 at its start', () => {
    const s = seq(1, [3, 4, 5], []);
    expect(playedEntries(s, 30, 0, 1000)).toEqual([{ frame: 1, cycle: 33 }, { frame: 2, cycle: 37 }]);
    expect(playedEntries(s, 30, 34, 60)).toEqual([{ frame: 2, cycle: 37 }]);
  });

  it('a frameStep seq steps back and sounds the frame it lands on until maxLoops', () => {
    const s = seq(1, [2, 2, 2], [], { frameStep: 2, maxLoops: 3 });
    // 0 -> 1 @2, 2 @4, loop 1 -> 1 @6, 2 @8, loop 2 -> 1 @10, 2 @12, loop 3 = maxLoops: ends.
    expect(playedEntries(s, 0, 0, 100).map((e) => [e.frame, e.cycle])).toEqual([[1, 2], [2, 4], [1, 6], [2, 8], [1, 10], [2, 12]]);
  });

  it('a skeletal seq enters one frame per cycle', () => {
    const s = seq(1, [], [], { animMayaId: 5, mayaStart: 0, mayaEnd: 4 });
    expect(playedEntries(s, 10, 0, 100).map((e) => e.cycle)).toEqual([11, 12, 13]);
  });

  it('a movement seq loops from cycle 0 (as drawn) and sounds frames 1.. each lap', () => {
    const s = seq(1, [10, 10, 10], []);
    expect(loopedEntries(s, 25, 75).map((e) => [e.frame, e.cycle])).toEqual([[1, 40], [2, 50], [1, 70]]);
  });
});

describe('pickSound', () => {
  it('one sound on a frame always plays; several pick by a 1..100 roll over their weights', () => {
    const one = seq(1, [1, 1], [snd(1, 7, { weight: 5 })]);
    expect(pickSound(one, 1, 123)?.soundId).toBe(7);
    const two = seq(1, [1, 1], [snd(1, 7, { weight: 50 }), snd(1, 8, { weight: 50 })]);
    const ids = new Set(Array.from({ length: 200 }, (_, i) => pickSound(two, 1, i)?.soundId));
    expect(ids.has(7) && ids.has(8)).toBe(true);
    // A roll of 100 is past [0, 100): silent, as the client (var9 <= roll < var6).
    expect([...ids].filter((x) => x !== 7 && x !== 8)).toEqual(ids.size === 3 ? [undefined] : []);
    // Weights summing under 100 leave rolls with no sound, as the client.
    const short = seq(1, [1, 1], [snd(1, 7, { weight: 10 }), snd(1, 8, { weight: 10 })]);
    expect(Array.from({ length: 200 }, (_, i) => pickSound(short, 1, i)).some((x) => x === undefined)).toBe(true);
  });
});

describe('frameSounds', () => {
  const actor = (key: string, kind: 'player' | 'npc', over: Partial<ActorView> = {}): ActorView => ({
    key: key as ActorView['key'], kind, name: key, combatLevel: 1, size: 1, prevTile: tile(10, 10), tile: tile(10, 10), moveMode: 'none',
    orientation: 0, facing: null, baseSeq: -1, actionSeq: null, spotAnims: [], health: null, healthUntil: 0, overhead: null, dead: false, tint: null,
    ...over,
  });
  const defs: Record<number, SeqDef> = {
    1: seq(1, [3, 3], [snd(1, 501, { range: 0 })]),
    2: seq(2, [4, 4], [snd(1, 502, { range: 15, size: 3, loops: 2 })]),
    3: seq(3, [5, 5], [snd(1, 503)]),
  };
  const assets = { seq: (id: number) => defs[id], spotAnim: (id: number) => (id === 9 ? ({ seq: 3 } as SpotAnimDef) : undefined) };
  const snap = (actors: ActorView[], extra: Partial<WorldSnapshot> = {}) => ({ actors, mapAnims: [], projectiles: [], localPlayer: 'p0' as ActorView['key'], cycleBase: 30, ...extra });

  it('range 0 is a local sound for the local player only; others are area sounds on the actor tile', () => {
    const out = frameSounds(snap([
      actor('p0', 'player', { actionSeq: { seqId: 1, startCycle: 30 } }),
      actor('n1', 'npc', { actionSeq: { seqId: 1, startCycle: 30 } }),
      actor('n2', 'npc', { size: 5, tile: tile(20, 20), actionSeq: { seqId: 2, startCycle: 30 } }),
    ]), assets);
    expect(out).toEqual([
      { soundId: 501, startCycle: 33, loops: 1, tile: null },
      { soundId: 502, startCycle: 34, loops: 2, tile: tile(22, 22), range: 15, size: 3 },
    ]);
  });

  it('covers actor spotanims, mapanims and projectiles (on their flight position)', () => {
    const out = frameSounds(snap([actor('n1', 'npc', { spotAnims: [{ spotAnimId: 9, height: 0, startCycle: 30 }] })], {
      mapAnims: [{ id: 1, spotAnimId: 9, tile: tile(5, 5), height: 0, startCycle: 30 }],
      projectiles: [{ id: 2, spotAnimId: 9, source: null, sourceTile: tile(0, 0), target: null, targetTile: tile(10, 0), startCycle: 30, endCycle: 40, startHeight: 0, endHeight: 0, slope: 0, progress: 0 }],
    }), assets);
    expect(out.map((s) => [s.soundId, s.startCycle, s.tile])).toEqual([[503, 35, tile(10, 10)], [503, 35, tile(5, 5)], [503, 35, tile(5, 0)]]);
  });
});

describe('the engine plays seq frame sounds for every actor', () => {
  it('a player attack seq and a boss attack seq add their frame sounds to the tick that enters the frame', () => {
    const unarmed = 422;
    const bossAttack = 9001;
    const defs: Record<number, SeqDef> = {
      [unarmed]: seq(unarmed, [5, 5, 5], [snd(1, 601, { range: 0 }), snd(2, 602, { range: 0 })]),
      [bossAttack]: seq(bossAttack, [20, 20], [snd(1, 603, { range: 10 })]),
    };
    const assets: Assets = { ...NO_ASSETS, seq: (id) => defs[id] };
    const enc = scripted({
      start: tile(3010, 3010),
      npc: spawnAt(tile(3012, 3010), 1),
      script: (npc, c) => c.now === 2 && c.playSeq({ kind: 'npc', index: npc.index }, bossAttack),
    });
    const engine = createEngine();
    engine.start({ encounter: enc, options: {}, loadout: loadout(), collision: createCollisionMap(3000, 3000, 64, 64), items: createItemTables(), assets, seed: 1 });
    const seen: [number, number, number][] = [];
    let first: { seqId: number; startCycle: number } | null = null;
    for (let t = 1; t <= 6; t++) {
      const npc = engine.world.npcs[0]!;
      engine.runTick(t === 1 ? [pk.attack(npc.index)] : []);
      const snap = engine.snapshot();
      first ??= snap.actors[0]!.actionSeq;
      for (const s of snap.sounds) if (s.soundId > 600 && s.soundId < 700) seen.push([t, s.soundId, s.startCycle]);
    }
    expect(first?.seqId).toBe(unarmed);
    const ps = first!.startCycle;
    // Player: local sounds on frame 1 (+5) and 2 (+10); boss: area sound on frame 1 (+20) of the seq started at tick 2.
    expect(seen).toEqual(expect.arrayContaining([[Math.floor((ps + 5) / 30), 601, ps + 5], [Math.floor((ps + 10) / 30), 602, ps + 10], [2, 603, 80]]));
    expect(seen.filter((x) => x[1] === 603)).toHaveLength(1);
  });
});
