// The last fights' recordings in IndexedDB (one database of its own). Every call is wrapped: a private window
// or blocked storage gives an empty list and drops saves, never an error.

import type { Recording } from './recording';

/** Recordings kept; older ones are deleted on each save. */
export const KEEP_REPLAYS = 20;
const DB = 'sim.replays';
const STORE = 'replays';

export interface StoredReplay {
  readonly id: number;
  readonly rec: Recording;
}

export interface ReplayStore {
  /** Newest first. */
  list(): Promise<StoredReplay[]>;
  /**
   * Saves and prunes to KEEP_REPLAYS; resolves the new id, or null when storage is unavailable. A recording already
   * kept (the same fight: recordingKey) is not added again; its id resolves.
   */
  put(rec: Recording): Promise<number | null>;
  remove(id: number): Promise<void>;
}

/** What makes two recordings the same fight: boss, start time, seed, length and final state hash. */
export function recordingKey(rec: Recording): string {
  return `${rec.encounterId}:${rec.at}:${rec.seed}:${rec.ticks}:${rec.hash}`;
}

/** Id of a kept row holding the same fight as `rec`, else null. */
export function duplicateOf(rows: readonly StoredReplay[], rec: Recording): number | null {
  const key = recordingKey(rec);
  return rows.find((r) => recordingKey(r.rec) === key)?.id ?? null;
}

/** Ids to delete so only the `keep` highest remain. */
export function pruneIds(ids: readonly number[], keep: number): number[] {
  return [...ids].sort((a, b) => b - a).slice(keep);
}

const req = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, fail) => ((r.onsuccess = () => ok(r.result)), (r.onerror = () => fail(r.error))));

export function createReplayStore(keep = KEEP_REPLAYS): ReplayStore {
  let db: Promise<IDBDatabase | null> | null = null;
  const open = (): Promise<IDBDatabase | null> =>
    (db ??= new Promise<IDBDatabase | null>((ok) => {
      try {
        const r = indexedDB.open(DB, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
        r.onsuccess = () => ok(r.result);
        r.onerror = () => ok(null);
        r.onblocked = () => ok(null);
      } catch {
        ok(null);
      }
    }));
  const store = async (mode: IDBTransactionMode): Promise<IDBObjectStore | null> => {
    const d = await open();
    return d ? d.transaction(STORE, mode).objectStore(STORE) : null;
  };
  return {
    async list() {
      try {
        const s = await store('readonly');
        const rows = s ? await req(s.getAll() as IDBRequest<StoredReplay[]>) : [];
        return rows.sort((a, b) => b.id - a.id);
      } catch {
        return [];
      }
    },
    async put(rec) {
      try {
        const s = await store('readwrite');
        if (!s) return null;
        const dup = duplicateOf((await req(s.getAll())) as StoredReplay[], rec);
        if (dup !== null) return dup;
        const id = (await req(s.add({ rec }))) as number;
        const ids = (await req(s.getAllKeys())) as number[];
        for (const old of pruneIds(ids, keep)) s.delete(old);
        return id;
      } catch {
        return null;
      }
    },
    async remove(id) {
      try {
        const s = await store('readwrite');
        if (s) await req(s.delete(id));
      } catch {
        /* storage unavailable */
      }
    },
  };
}
