// A fight's recording: its setup, seed and the packets each engine tick ran with. The engine is deterministic
// for a seed + packet log (rng.ts), so re-running the ticks with the same inputs rebuilds the fight exactly.

import type { EncounterOptions, InputPacket, Loadout, PacketKind, World } from '../shared';

/** Bumped when the file shape changes; older files are refused. */
export const RECORDING_VERSION = 1;

export type ReplayResult = 'won' | 'lost' | 'left';

/** A packet as stored: event time and frame id dropped (the engine never reads them). */
export type StoredPacket = Omit<InputPacket, 't' | 'frameId'>;

/** [engine tick, packets it ran with, practice action ids applied at its start]. Ticks with neither are left out. */
export type TickInput = readonly [tick: number, packets: readonly StoredPacket[], practice: readonly string[]];

export interface Recording {
  readonly v: number;
  /** Build that recorded it (Settings shows the current one); another build may replay it differently. */
  readonly build: string;
  readonly encounterId: string;
  /** Boss name for the list. */
  readonly name: string;
  readonly options: EncounterOptions;
  readonly loadout: Loadout;
  readonly seed: number;
  /** Date.now() at the fight's start. */
  readonly at: number;
  /** Engine ticks recorded (the replay's length). */
  readonly ticks: number;
  readonly result: ReplayResult;
  /** Tick the fight was won or lost; null when left. */
  readonly resultTick: number | null;
  readonly inputs: readonly TickInput[];
  /** stateHash after the last tick (a replay that ends elsewhere has desynced). */
  readonly hash: number;
}

export interface RecordingMeta {
  readonly build: string;
  readonly encounterId: string;
  readonly name: string;
  readonly options: EncounterOptions;
  readonly loadout: Loadout;
  readonly seed: number;
  readonly at: number;
}

/** Records a live fight tick by tick. */
export interface Recorder {
  readonly ticks: number;
  /** Before engine.runTick for tick `tick`. */
  add(tick: number, packets: readonly InputPacket[], practice: readonly string[]): void;
  close(world: World, result: ReplayResult, resultTick: number | null): Recording;
}

const strip = (p: InputPacket): StoredPacket => {
  const { t: _t, frameId: _f, ...rest } = p;
  return rest;
};

export function createRecorder(meta: RecordingMeta): Recorder {
  const inputs: TickInput[] = [];
  let ticks = 0;
  return {
    get ticks() {
      return ticks;
    },
    add(tick, packets, practice) {
      ticks = tick;
      if (packets.length > 0 || practice.length > 0) inputs.push([tick, packets.map(strip), [...practice]]);
    },
    close(world, result, resultTick) {
      return { v: RECORDING_VERSION, ...meta, ticks, result, resultTick, inputs: [...inputs], hash: stateHash(world) };
    },
  };
}

/** A stored packet back to a full one (t and frameId 0). */
export function toPacket(p: StoredPacket): InputPacket {
  return { t: 0, frameId: 0, ...p } as InputPacket;
}

// ---- state hash ----------------------------------------------------------------------------------------

/** FNV-1a 32 over a canonical walk of the world's game state (tick, rng, player, npcs). */
export function stateHash(world: World): number {
  let h = 0x811c9dc5;
  const str = (s: string): void => {
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
  };
  const seen = new Set<object>();
  const walk = (v: unknown, depth: number): void => {
    if (v === null || v === undefined) return str(v === null ? 'n;' : 'u;');
    switch (typeof v) {
      case 'number': return str(`${v};`);
      case 'string': return str(`"${v}";`);
      case 'boolean': return str(v ? 't;' : 'f;');
      case 'function': return;
      case 'object': break;
      default: return str(`${String(v)};`);
    }
    const o = v as object;
    // Shared and cyclic objects (encounter data can point back at state) hash once per walk.
    if (seen.has(o) || depth > 8) return str('^;');
    seen.add(o);
    if (Array.isArray(o)) {
      str('[');
      for (const x of o) walk(x, depth + 1);
      return str(']');
    }
    if (o instanceof Set) {
      str('S');
      for (const x of [...o].map((x) => (typeof x === 'object' ? x : String(x))).sort()) walk(x, depth + 1);
      return str(';');
    }
    if (o instanceof Map) {
      str('M');
      for (const [k, x] of [...o.entries()].sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1))) {
        str(`${String(k)}=`);
        walk(x, depth + 1);
      }
      return str(';');
    }
    if (ArrayBuffer.isView(o)) return str(`B${(o as unknown as ArrayLike<number>).length};`);
    str('{');
    for (const k of Object.keys(o).sort()) {
      const x = (o as Record<string, unknown>)[k];
      if (typeof x === 'function') continue;
      str(`${k}:`);
      walk(x, depth + 1);
    }
    str('}');
  };
  str(`T${world.tick};R${world.rng.state()};`);
  walk(world.player, 0);
  for (const n of world.npcs) {
    seen.clear();
    const { spawn: _s, ...rest } = n;
    walk(rest, 0);
  }
  return h >>> 0;
}

// ---- file codec ----------------------------------------------------------------------------------------

const KINDS: ReadonlySet<PacketKind> = new Set<PacketKind>(['hometele', 'walk', 'opnpc', 'oploc', 'useonnpc', 'prayer', 'quickprayer', 'inv', 'invswap', 'unequip', 'spec', 'run', 'combat']);

/** A recording as a small JSON file (one line). */
export function encodeRecording(rec: Recording): string {
  return JSON.stringify({ sim: 'replay', ...rec });
}

/** Parses an exported file; throws an Error with a reason a player can read. */
export function decodeRecording(text: string): Recording {
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error('Not a replay file (not JSON).');
  }
  if (!o || typeof o !== 'object' || o.sim !== 'replay') throw new Error('Not a replay file.');
  if (o.v !== RECORDING_VERSION) throw new Error(`Replay format ${String(o.v)} is not supported (this build reads ${RECORDING_VERSION}).`);
  const num = (k: string): number => {
    const x = o[k];
    if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error(`Replay file is damaged (${k}).`);
    return x;
  };
  const str = (k: string): string => {
    const x = o[k];
    if (typeof x !== 'string') throw new Error(`Replay file is damaged (${k}).`);
    return x;
  };
  const result = str('result');
  if (result !== 'won' && result !== 'lost' && result !== 'left') throw new Error('Replay file is damaged (result).');
  const loadout = o.loadout as Loadout | undefined;
  if (!loadout || typeof loadout !== 'object' || !Array.isArray(loadout.inventory) || typeof loadout.stats !== 'object') throw new Error('Replay file is damaged (loadout).');
  const options = o.options;
  if (!options || typeof options !== 'object' || Array.isArray(options)) throw new Error('Replay file is damaged (options).');
  const ticks = num('ticks');
  if (!Array.isArray(o.inputs)) throw new Error('Replay file is damaged (inputs).');
  const inputs: TickInput[] = (o.inputs as unknown[]).map((row) => {
    if (!Array.isArray(row) || typeof row[0] !== 'number' || !Array.isArray(row[1]) || !Array.isArray(row[2]) || row[0] < 1 || row[0] > ticks) throw new Error('Replay file is damaged (inputs).');
    for (const p of row[1] as { kind?: unknown }[]) if (!p || !KINDS.has(p.kind as PacketKind)) throw new Error('Replay file is damaged (packet).');
    if ((row[2] as unknown[]).some((id) => typeof id !== 'string')) throw new Error('Replay file is damaged (practice).');
    return [row[0], row[1] as StoredPacket[], row[2] as string[]];
  });
  const rt = o.resultTick;
  return {
    v: RECORDING_VERSION, build: str('build'), encounterId: str('encounterId'), name: str('name'),
    options: options as EncounterOptions, loadout, seed: num('seed'), at: num('at'), ticks, result,
    resultTick: typeof rt === 'number' ? rt : null, inputs, hash: num('hash'),
  };
}

/** File name for an export: boss, date, result. */
export function replayFileName(rec: Recording): string {
  const d = new Date(rec.at);
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${rec.encounterId}-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}-${rec.result}.replay.json`;
}

/** m:ss.s of a tick count (600 ms ticks). */
export function tickTime(ticks: number): string {
  const s = ticks * 0.6;
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, '0')}`;
}
