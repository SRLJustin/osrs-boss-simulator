// Ground markers (RuneLite GroundMarkerPlugin): tiles the player marks with Shift + right-click, stored and shared
// in RuneLite's own point format so an in-game export pastes straight in. Points are template coordinates
// (WorldPoint.fromLocalInstance), which is what the sim's tiles are, instanced fights included. Kept in their own
// localStorage key (a list does not fit the settings merge); every storage access is in try/catch.

import type { Tile } from '../../shared';

/** RuneLite GroundMarkerPoint as its Gson writes it: color "#AARRGGBB" (ColorTypeAdapter "%08X"), label omitted when null. */
export interface GroundMarkerPoint {
  readonly regionId: number;
  readonly regionX: number;
  readonly regionY: number;
  readonly z: number;
  /** "#AARRGGBB"; absent = the plugin's marker colour. */
  readonly color?: string;
  readonly label?: string;
}

export function pointOf(tile: Tile, color?: string, label?: string): GroundMarkerPoint {
  const p: GroundMarkerPoint = { regionId: ((tile.x >> 6) << 8) | (tile.y >> 6), regionX: tile.x & 63, regionY: tile.y & 63, z: tile.plane };
  return { ...p, ...(color ? { color } : {}), ...(label ? { label } : {}) };
}

export function tileOf(p: GroundMarkerPoint): Tile {
  return { x: ((p.regionId >> 8) << 6) + p.regionX, y: ((p.regionId & 255) << 6) + p.regionY, plane: p.z };
}

const tileKey = (p: Pick<GroundMarkerPoint, 'regionId' | 'regionX' | 'regionY' | 'z'>): string => `${p.regionId}:${p.regionX}:${p.regionY}:${p.z}`;

/** "#rrggbb" (a colour input) -> "#FFRRGGBB". */
export function argbOf(css: string): string {
  return `#FF${css.replace('#', '').toUpperCase()}`;
}

/** "#AARRGGBB" -> rgba() for a canvas; alpha multiplies `alpha` (0..1) when given. */
export function cssOf(argb: string, alpha?: number): string {
  const n = parseInt(argb.slice(1), 16) >>> 0;
  const a = alpha ?? ((n >>> 24) & 255) / 255;
  return `rgba(${(n >>> 16) & 255},${(n >>> 8) & 255},${n & 255},${a})`;
}

/** "#AARRGGBB" -> "#rrggbb" (a colour input's value). */
export function rgbOf(argb: string): string {
  return `#${argb.slice(3).toLowerCase()}`;
}

/**
 * A colour as ColorTypeAdapter.read takes it: a hex string with or without "#" ("#AARRGGBB"; six digits are read
 * as opaque here, RuneLite would read alpha 0), an object with a numeric `value` (java.awt.Color's own Gson
 * form), or null / absent. Returns null for absent, undefined for invalid.
 */
function readColor(v: unknown): string | null | undefined {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') {
    const hex = v.startsWith('#') ? v.slice(1) : v;
    if (/^[0-9a-fA-F]{8}$/.test(hex)) return `#${hex.toUpperCase()}`;
    if (/^[0-9a-fA-F]{6}$/.test(hex)) return `#FF${hex.toUpperCase()}`;
    return undefined;
  }
  if (typeof v === 'object' && typeof (v as { value?: unknown }).value === 'number') {
    const n = Math.trunc((v as { value: number }).value) >>> 0;
    return `#${n.toString(16).toUpperCase().padStart(8, '0')}`;
  }
  return undefined;
}

const intIn = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;

export interface ParseResult {
  readonly points: GroundMarkerPoint[];
  /** Entries that were not a valid point. */
  readonly skipped: number;
  /** Set when nothing could be read. */
  readonly error?: string;
}

/**
 * The RuneLite export (a JSON array of points), also as pasted from Discord: text or a ``` code fence around it
 * is ignored (the outermost [ ... ]).
 */
export function parseGroundMarkers(text: string): ParseResult {
  const start = text.indexOf('['), end = text.lastIndexOf(']');
  if (start < 0 || end < start) return { points: [], skipped: 0, error: 'No ground markers found: paste the JSON list RuneLite exports.' };
  let raw: unknown;
  try {
    raw = JSON.parse(text.slice(start, end + 1));
  } catch {
    return { points: [], skipped: 0, error: 'That is not valid ground marker JSON.' };
  }
  if (!Array.isArray(raw)) return { points: [], skipped: 0, error: 'That is not valid ground marker JSON.' };
  const points: GroundMarkerPoint[] = [];
  let skipped = 0;
  for (const e of raw) {
    const o = typeof e === 'object' && e !== null ? (e as Record<string, unknown>) : null;
    const color = o ? readColor(o.color) : undefined;
    const label = o?.label;
    if (!o || !intIn(o.regionId, 0, 65535) || !intIn(o.regionX, 0, 63) || !intIn(o.regionY, 0, 63) || !intIn(o.z, 0, 3) || color === undefined
      || (label !== undefined && label !== null && typeof label !== 'string')) {
      skipped++;
      continue;
    }
    const base = { regionId: o.regionId, regionX: o.regionX, regionY: o.regionY, z: o.z };
    points.push({ ...base, ...(color ? { color } : {}), ...(typeof label === 'string' && label ? { label } : {}) });
  }
  if (points.length === 0) return { points, skipped, error: 'No valid ground markers in that text.' };
  return { points, skipped };
}

/** RuneLite's export: fields in GroundMarkerPoint order, no spaces. */
export function serializeGroundMarkers(points: readonly GroundMarkerPoint[]): string {
  return JSON.stringify(points.map((p) => ({
    regionId: p.regionId, regionX: p.regionX, regionY: p.regionY, z: p.z,
    ...(p.color ? { color: p.color } : {}), ...(p.label ? { label: p.label } : {}),
  })));
}

/** The slice of Storage the store uses (tests pass a fake). */
export interface MarkerStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface GroundMarkerStore {
  list(): readonly GroundMarkerPoint[];
  at(tile: Tile): GroundMarkerPoint | undefined;
  /** Marks the tile in `color` ("#AARRGGBB") or unmarks it. */
  toggle(tile: Tile, color: string): void;
  setLabel(tile: Tile, label: string): void;
  setColor(tile: Tile, color: string): void;
  /** Merges the points (a point on a marked tile replaces it); returns how many were new or changed. */
  merge(points: readonly GroundMarkerPoint[]): number;
  clear(): void;
  subscribe(fn: () => void): () => void;
}

export function createGroundMarkerStore(key: string, storage: MarkerStorage | null): GroundMarkerStore {
  const byTile = new Map<string, GroundMarkerPoint>();
  try {
    const raw = storage?.getItem(key);
    if (raw) for (const p of parseGroundMarkers(raw).points) byTile.set(tileKey(p), p);
  } catch {
    // Blocked or corrupt storage: start empty.
  }
  let cached: GroundMarkerPoint[] | null = null;
  const subs = new Set<() => void>();
  const save = (): void => {
    cached = null;
    try {
      storage?.setItem(key, serializeGroundMarkers([...byTile.values()]));
    } catch {
      // Quota or blocked storage: keep the in-memory markers.
    }
    for (const fn of [...subs]) fn();
  };
  const update = (tile: Tile, patch: Partial<GroundMarkerPoint>): void => {
    const k = tileKey(pointOf(tile));
    const p = byTile.get(k);
    if (!p) return;
    const next: Record<string, unknown> = { ...p, ...patch };
    if (!next.label) delete next.label;
    byTile.set(k, next as unknown as GroundMarkerPoint);
    save();
  };
  return {
    list: () => (cached ??= [...byTile.values()]),
    at: (tile) => byTile.get(tileKey(pointOf(tile))),
    toggle(tile, color) {
      const p = pointOf(tile, color);
      const k = tileKey(p);
      if (byTile.has(k)) byTile.delete(k);
      else byTile.set(k, p);
      save();
    },
    setLabel: (tile, label) => update(tile, { label: label.trim() || undefined }),
    setColor: (tile, color) => update(tile, { color }),
    merge(points) {
      let n = 0;
      for (const p of points) {
        const k = tileKey(p);
        const old = byTile.get(k);
        if (old && old.color === p.color && old.label === p.label) continue;
        byTile.set(k, p);
        n++;
      }
      if (n > 0) save();
      return n;
    },
    clear() {
      if (byTile.size === 0) return;
      byTile.clear();
      save();
    },
    subscribe(fn) {
      subs.add(fn);
      return () => void subs.delete(fn);
    },
  };
}

let shared: GroundMarkerStore | null = null;
/** The page's one store (the menu, the Plugins drawer and the overlay layer share it). */
export function groundMarkerStore(): GroundMarkerStore {
  if (!shared) {
    let storage: MarkerStorage | null = null;
    try {
      storage = globalThis.localStorage ?? null;
    } catch {
      storage = null;
    }
    shared = createGroundMarkerStore('sim.groundMarkers', storage);
  }
  return shared;
}

/**
 * Markers GroundMarkerOverlay draws: on a loaded region, on the player's plane and within 32 tiles of the player
 * (WorldPoint.distanceTo, Chebyshev).
 */
export function visibleMarkers(points: readonly GroundMarkerPoint[], regions: ReadonlySet<number>, player: Tile | null): { tile: Tile; point: GroundMarkerPoint }[] {
  const out: { tile: Tile; point: GroundMarkerPoint }[] = [];
  for (const point of points) {
    if (!regions.has(point.regionId)) continue;
    const tile = tileOf(point);
    if (player && (tile.plane !== player.plane || Math.max(Math.abs(tile.x - player.x), Math.abs(tile.y - player.y)) > 32)) continue;
    out.push({ tile, point });
  }
  return out;
}
