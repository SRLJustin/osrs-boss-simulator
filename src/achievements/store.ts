// The player's combat achievements, kept in this browser (localStorage, every call in try/catch): the tasks
// completed (by "<encounter id>/<task id>", with the time) and the clean kills of each encounter. Storage that
// is missing or refuses leaves the progress in memory for the visit.

export const ACHIEVEMENTS_KEY = 'sim.achievements';

/** The part of Storage this needs (window.localStorage in the app, a map in tests). */
export type AchievementStorage = Pick<Storage, 'getItem' | 'setItem'>;

interface Saved {
  completed: Record<string, number>;
  kills: Record<string, number>;
}

export interface AchievementStore {
  isDone(encounterId: string, taskId: string): boolean;
  /** Completed task ids of an encounter. */
  doneIds(encounterId: string): ReadonlySet<string>;
  kills(encounterId: string): number;
  /** Counts a clean kill and returns the new total. */
  addKill(encounterId: string): number;
  complete(encounterId: string, taskId: string, at?: number): void;
}

const numbers = (v: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  if (typeof v === 'object' && v !== null) for (const [k, n] of Object.entries(v)) if (typeof n === 'number' && Number.isFinite(n)) out[k] = n;
  return out;
};

function read(storage: AchievementStorage | null): Saved {
  try {
    const raw = storage?.getItem(ACHIEVEMENTS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (typeof parsed === 'object' && parsed !== null) {
      const p = parsed as Record<string, unknown>;
      return { completed: numbers(p.completed), kills: numbers(p.kills) };
    }
  } catch {
    // unreadable: start again
  }
  return { completed: {}, kills: {} };
}

/** A store over `storage`; null = memory only. */
export function createAchievementStore(storage: AchievementStorage | null = defaultStorage()): AchievementStore {
  const state = read(storage);
  const save = (): void => {
    try {
      storage?.setItem(ACHIEVEMENTS_KEY, JSON.stringify(state));
    } catch {
      // kept in memory only
    }
  };
  const key = (e: string, t: string): string => `${e}/${t}`;
  return {
    isDone: (e, t) => key(e, t) in state.completed,
    doneIds: (e) => new Set(Object.keys(state.completed).filter((k) => k.startsWith(`${e}/`)).map((k) => k.slice(e.length + 1))),
    kills: (e) => state.kills[e] ?? 0,
    addKill(e) {
      state.kills[e] = (state.kills[e] ?? 0) + 1;
      save();
      return state.kills[e]!;
    },
    complete(e, t, at = Date.now()) {
      if (key(e, t) in state.completed) return;
      state.completed[key(e, t)] = at;
      save();
    },
  };
}

function defaultStorage(): AchievementStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

let shared: AchievementStore | null = null;
/** The page's one store, so the setup list and the tracker agree. */
export const achievementStore = (): AchievementStore => (shared ??= createAchievementStore());
