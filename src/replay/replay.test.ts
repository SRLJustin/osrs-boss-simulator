// Replays re-simulate exactly: a fight recorded with random inputs and practice actions replays to the same
// state hash on every tick, through the file codec and through seeks.

import { describe, expect, it } from 'vitest';
import type { EngineStart, InputPacket, Prayer } from '../shared';
import { createEngine, createItemTables } from '../engine';
import { fightCaves } from '../engine/testutil';
import { NO_ASSETS } from '../engine/state';
import { createRng } from '../engine/rng';
import { jadEncounter } from '../content/jad';
import { createRecorder, decodeRecording, encodeRecording, stateHash, type Recording } from './recording';
import { createReplayRunner, logOf, withPractice } from './runner';
import { autoMarks, columnsOf, logText, neighbourMark, sentence, tickAtX, tickX, toggleMark, traceOf } from './tracelog';
import { duplicateOf, pruneIds, recordingKey } from './store';

const OPTIONS = { spawn: 'Centre', invincible: true };
const LOADOUT = jadEncounter.info.presets[0]!;
const SEED = 1234567;
const collision = fightCaves();
const items = createItemTables();
const startFor = (practice: string[]): EngineStart => ({ encounter: withPractice(jadEncounter, practice), options: OPTIONS, loadout: LOADOUT, collision, items, assets: NO_ASSETS, seed: SEED });

const PRAYERS: Prayer[] = ['protect_from_magic', 'protect_from_missiles', 'protect_from_melee'];

/** Plays `ticks` ticks of a fight with random clicks (its own rng, not the engine's); returns the recording and each tick's hash. */
function liveFight(ticks: number): { rec: Recording; hashes: number[] } {
  const engine = createEngine();
  const practice: string[] = [];
  engine.start(startFor(practice));
  engine.snapshot();
  const rec = createRecorder({ build: 'test', encounterId: jadEncounter.info.id, name: jadEncounter.info.name, options: OPTIONS, loadout: LOADOUT, seed: SEED, at: 0 });
  const r = createRng(99);
  let t = 0;
  const hashes = [stateHash(engine.world)];
  const p = engine.world.player;
  for (let i = 1; i <= ticks; i++) {
    const packets: InputPacket[] = [];
    const n = r.int(3);
    for (let k = 0; k < n; k++) {
      const base = { t: t++, frameId: i };
      const roll = r.int(5);
      if (roll === 0) packets.push({ ...base, kind: 'walk', x: p.tile.x + r.int(8) - 4, y: p.tile.y + r.int(8) - 4, ctrl: r.int(1) === 1 });
      else if (roll === 1) packets.push({ ...base, kind: 'prayer', prayer: PRAYERS[r.int(2)]! });
      else if (roll === 2 && engine.world.npcs[0]) packets.push({ ...base, kind: 'opnpc', index: engine.world.npcs[0].index, op: 2 });
      else if (roll === 3) {
        const slot = r.int(27);
        const it = p.inventory[slot];
        if (it) packets.push({ ...base, kind: 'inv', slot, obj: it.id, op: 1 });
      } else packets.push({ ...base, kind: 'run' });
    }
    if (i === 40) practice.push('spawnHealers');
    if (i === 90) practice.push('forceMagic');
    rec.add(i, packets, practice);
    engine.runTick(packets);
    hashes.push(stateHash(engine.world));
  }
  return { rec: rec.close(engine.world, 'left', null), hashes };
}

describe('replay determinism', () => {
  const { rec, hashes } = liveFight(300);

  it('the fight changed state (the hash is not trivially constant)', () => {
    expect(new Set(hashes).size).toBeGreaterThan(100);
    expect(rec.inputs.length).toBeGreaterThan(100);
    expect(rec.inputs.some(([, , pr]) => pr.includes('spawnHealers'))).toBe(true);
  });

  it('replays to the same state hash on every tick', () => {
    const e = createEngine();
    const run = createReplayRunner(rec, e, startFor);
    expect(run.length).toBe(300);
    const got = [stateHash(e.world)];
    while (run.step()) got.push(stateHash(e.world));
    expect(got).toEqual(hashes);
    expect(got.at(-1)).toBe(rec.hash);
    expect(run.done).toBe(true);
  });

  it('survives export and import as a small file', () => {
    const text = encodeRecording(rec);
    expect(text.length).toBeLessThan(40_000);
    const back = decodeRecording(text);
    const e = createEngine();
    const run = createReplayRunner(back, e, startFor);
    run.seek(back.ticks);
    expect(stateHash(e.world)).toBe(rec.hash);
  });

  it('seeks back and forth to the same state as playing straight through', () => {
    const e = createEngine();
    const run = createReplayRunner(rec, e, startFor);
    for (const to of [250, 17, 140, 0, 299, 41]) {
      run.seek(to);
      expect(run.tick).toBe(to);
      expect(stateHash(e.world)).toBe(hashes[to]);
    }
  });

  it('a different seed or a dropped packet desyncs (the hash sees it)', () => {
    const e = createEngine();
    createReplayRunner({ ...rec, seed: SEED + 1 }, e, (pr) => ({ ...startFor(pr), seed: SEED + 1 })).seek(rec.ticks);
    expect(stateHash(e.world)).not.toBe(rec.hash);
    const e2 = createEngine();
    createReplayRunner({ ...rec, inputs: rec.inputs.slice(1) }, e2, startFor).seek(rec.ticks);
    expect(stateHash(e2.world)).not.toBe(rec.hash);
  });
});

describe('replay file codec', () => {
  it('refuses other files with a readable reason', () => {
    expect(() => decodeRecording('hello')).toThrow(/not JSON/);
    expect(() => decodeRecording('{"a":1}')).toThrow(/Not a replay file/);
    expect(() => decodeRecording('{"sim":"replay","v":99}')).toThrow(/format 99/);
    const ok = JSON.parse(encodeRecording(liveFight(5).rec)) as Record<string, unknown>;
    expect(() => decodeRecording(JSON.stringify({ ...ok, inputs: [[1, [{ kind: 'nuke' }], []]] }))).toThrow(/packet/);
    expect(() => decodeRecording(JSON.stringify({ ...ok, result: 'maybe' }))).toThrow(/result/);
  });

  it('keeps only the newest recordings', () => {
    expect(pruneIds([1, 5, 3, 9, 7], 3)).toEqual([3, 1]);
    expect(pruneIds([1, 2], 20)).toEqual([]);
  });

  it('knows an imported file it already keeps: the round-tripped recording is the same fight, another is not', () => {
    const rec = liveFight(5).rec;
    const back = decodeRecording(encodeRecording(rec));
    expect(recordingKey(back)).toBe(recordingKey(rec));
    expect(duplicateOf([{ id: 3, rec }], back)).toBe(3);
    expect(duplicateOf([{ id: 3, rec }], { ...back, at: back.at + 1 })).toBeNull();
  });
});

describe('replay tick log', () => {
  const { rec, hashes } = liveFight(300);

  it('lists what happened, leaves the run untouched and is the same however it was reached', () => {
    const e = createEngine();
    const run = createReplayRunner(rec, e, startFor);
    run.seek(120);
    const rows = run.log();
    expect(run.tick).toBe(120);
    expect(stateHash(e.world)).toBe(hashes[120]);
    expect(rows.length).toBeGreaterThan(20);
    expect(rows.some((r) => r.entries.some((x) => x.kind === 'attack'))).toBe(true);
    expect(rows.every((r, i) => i === 0 || rows[i - 1]!.tick < r.tick)).toBe(true);
    run.seek(300);
    expect(stateHash(e.world)).toBe(rec.hash);
    const other = createReplayRunner(rec, createEngine(), startFor);
    expect(other.log()).toEqual(rows);
    expect(other.tick).toBe(0);
    expect(logOf(rec)).toEqual(rows);
  });
});

describe('trace and marks', () => {
  const rows = [
    { tick: 3, entries: [{ kind: 'taken' as const, text: 'Jad magic', amount: 24 }, { kind: 'prayer' as const, text: 'Protect from magic on' }] },
    { tick: 9, entries: [{ kind: 'hit' as const, text: 'On Jad', amount: 40 }, { kind: 'death' as const, text: 'Jad died' }] },
    { tick: 10, entries: [{ kind: 'hit' as const, text: 'Jad healed', amount: 5, heal: true as const }] },
  ];

  it('adds damage up by pixel column and leaves healing out', () => {
    const t = traceOf(rows);
    expect(t.map((p) => p.tick)).toEqual([3, 9]);
    expect(t[1]).toMatchObject({ dealt: 40, kills: 1 });
    const cols = columnsOf(t, 100, 10);
    expect(cols.map((c) => c.x)).toEqual([0, 1]);
    expect(cols[0]!.taken).toBe(24);
    expect(tickAtX(tickX(57, 100, 400), 100, 400)).toBe(57);
    expect(tickAtX(-5, 100, 400)).toBe(0);
  });

  it('marks: toggles, finds the neighbours, adds the fight end', () => {
    expect(toggleMark([2, 8], 5)).toEqual([2, 5, 8]);
    expect(toggleMark([2, 5, 8], 5)).toEqual([2, 8]);
    expect(neighbourMark([2, 5, 8], 1, 5)).toBe(8);
    expect(neighbourMark([2, 5, 8], -1, 5)).toBe(2);
    expect(neighbourMark([2, 5, 8], 1, 8)).toBeNull();
    expect(autoMarks(rows, 12, 'Kill').map((m) => m.tick)).toEqual([9, 12]);
  });

  it('says a hit in words and exports the log as text', () => {
    expect(sentence({ kind: 'taken', text: 'Jad magic', amount: 0, note: 'Protect from magic' })).toBe('Jad magic took 0 (Protect from magic)');
    expect(logText(rows, (k) => k !== 'prayer').split('\n')[0]).toBe('tick 3: Jad magic took 24');
  });
});
