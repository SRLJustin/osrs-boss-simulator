// Persisted settings (localStorage). Every storage access is in try/catch: private windows and blocked
// storage fall back to in-memory settings. Stored values are merged over DEFAULT_SETTINGS leaf by leaf,
// so a stored value of the wrong type (or a renamed key) never breaks a newer build.

import { DEFAULT_SETTINGS, SETTINGS_VERSION, type CreateSettingsStore, type Settings, type SettingsSection, type SettingsStore } from '../../shared';

/** The slice of Storage the store uses (tests pass a fake). */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

type Json = unknown;

function isObject(v: Json): v is Record<string, Json> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Stored over defaults: keep a stored leaf only when its type matches the default's. */
export function mergeOverDefaults<T>(defaults: T, stored: Json): T {
  if (isObject(defaults)) {
    if (!isObject(stored)) return defaults;
    const out: Record<string, Json> = {};
    for (const [k, d] of Object.entries(defaults)) out[k] = mergeOverDefaults(d, stored[k]);
    return out as T;
  }
  if (Array.isArray(defaults)) {
    if (!Array.isArray(stored) || stored.length !== defaults.length) return defaults;
    return defaults.map((d, i) => mergeOverDefaults(d, stored[i])) as T;
  }
  return typeof stored === typeof defaults ? (stored as T) : defaults;
}

/** Value at a dotted path ("graphics.fpsCap"), undefined when absent. */
export function getPath(root: Json, path: string): Json {
  let cur: Json = root;
  for (const part of path.split('.')) {
    if (!isObject(cur)) return undefined;
    cur = cur[part];
  }
  return cur;
}

/** Copy of root with the value at path replaced (path must exist). */
export function setPath<T>(root: T, path: string, value: Json): T {
  const [head, ...rest] = path.split('.');
  if (head === undefined || !isObject(root) || !(head in root)) return root;
  const next = rest.length === 0 ? value : setPath(root[head], rest.join('.'), value);
  return { ...root, [head]: next } as T;
}

/**
 * Upgrade stored json to SETTINGS_VERSION. Json without a version predates versioning (1).
 * Each step runs once: the next save writes the current version.
 */
export function migrateStored(stored: Json): Json {
  if (!isObject(stored)) return stored;
  const version = typeof stored.version === 'number' ? stored.version : 1;
  let out: Record<string, Json> = stored;
  if (version < 2) {
    // Older builds defaulted every volume to 0.1 (near silent): take the new defaults once.
    const audio = isObject(out.audio) ? out.audio : {};
    const { master, soundEffects, areaSounds } = DEFAULT_SETTINGS.audio;
    out = { ...out, audio: { ...audio, master, soundEffects, areaSounds } };
  }
  if (version < 3) {
    // Every helper overlay is on by default now; older builds saved the attack timer off.
    const plugins = isObject(out.plugins) ? out.plugins : {};
    const timer = isObject(plugins.attackTimer) ? plugins.attackTimer : {};
    out = { ...out, plugins: { ...plugins, attackTimer: { ...timer, on: true } } };
  }
  if (version < 4) {
    // The prayer helper box moved to the spot above the chatbox: an offset saved for the old spot is dropped.
    const ui = isObject(out.interface) ? out.interface : null;
    if (ui && typeof ui.hudPositions === 'string' && ui.hudPositions) {
      try {
        const all = JSON.parse(ui.hudPositions) as Record<string, Record<string, unknown>>;
        for (const screen of Object.keys(all)) {
          delete all[screen]!.prayerHelper;
          if (Object.keys(all[screen]!).length === 0) delete all[screen];
        }
        out = { ...out, interface: { ...ui, hudPositions: Object.keys(all).length ? JSON.stringify(all) : '' } };
      } catch {
        // Malformed positions read as none anyway (parsePositions).
      }
    }
  }
  if (version < 5) {
    // Input lag default 0 -> 30 ms: a saved 0 (the old default) takes the new one; a chosen value stays.
    const sim = isObject(out.simulation) ? out.simulation : null;
    if (sim && sim.inputLagMs === 0) out = { ...out, simulation: { ...sim, inputLagMs: DEFAULT_SETTINGS.simulation.inputLagMs } };
  }
  if (version < 6) {
    // Expand pitch limit default off -> on (Camera plugin defaults): a saved off (the old default) takes it.
    const plugins = isObject(out.plugins) ? out.plugins : null;
    const cam = plugins && isObject(plugins.camera) ? plugins.camera : null;
    if (plugins && cam && cam.expandPitch === false) out = { ...out, plugins: { ...plugins, camera: { ...cam, expandPitch: true } } };
  }
  return out;
}

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Store over an explicit storage (null = memory only). */
export function makeSettingsStore(storageKey: string, storage: KeyValueStorage | null): SettingsStore {
  let current: Settings = DEFAULT_SETTINGS;
  try {
    const raw = storage?.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Json;
      current = mergeOverDefaults(DEFAULT_SETTINGS, migrateStored(parsed));
      // Write the migrated copy back so a step never runs over a later change.
      if (!isObject(parsed) || parsed.version !== SETTINGS_VERSION) {
        try {
          storage?.setItem(storageKey, JSON.stringify({ ...current, version: SETTINGS_VERSION }));
        } catch {
          // Blocked storage: the migration reruns next load, harmless.
        }
      }
    }
  } catch {
    current = DEFAULT_SETTINGS;
  }
  const subs = new Set<(s: Settings) => void>();

  const commit = (next: Settings): void => {
    current = next;
    try {
      storage?.setItem(storageKey, JSON.stringify({ ...next, version: SETTINGS_VERSION }));
    } catch {
      // Quota or blocked storage: keep the in-memory value.
    }
    for (const fn of [...subs]) fn(current);
  };

  return {
    get: () => current,
    set<S extends SettingsSection>(section: S, patch: Partial<Settings[S]>): void {
      const merged = mergeOverDefaults(current[section], { ...current[section], ...patch });
      commit({ ...current, [section]: merged });
    },
    reset(path?: string): void {
      if (!path) return commit(DEFAULT_SETTINGS);
      const d = getPath(DEFAULT_SETTINGS, path);
      if (d === undefined) return;
      commit(setPath(current, path, d));
    },
    subscribe(fn) {
      subs.add(fn);
      return () => void subs.delete(fn);
    },
  };
}

export const createSettingsStore: CreateSettingsStore = (storageKey) => makeSettingsStore(storageKey, defaultStorage());
