// Fixed numbers every module agrees on. Sources: docs/engine.md 1, docs/render.md 1-2, docs/cache.md 1-2.

/** One game tick in ms (the sim never drifts it). */
export const TICK_MS = 600;
/** One client cycle in ms; seq frame lengths, projectile and spotanim times are in cycles. */
export const CYCLE_MS = 20;
/** Client cycles per game tick. */
export const CYCLES_PER_TICK = 30;
/** Local units per tile. */
export const TILE_UNITS = 128;
/** Tiles per map square (region) side. */
export const REGION_SIZE = 64;
/** Actor orientation: 2048 per turn (JAU11). */
export const JAU11 = 2048;
/** Camera yaw and pitch: 16384 per turn (JAU14). */
export const JAU14 = 16384;

/** Pinned OpenRS2 cache id (build 241, 2026-10-20). Bump deliberately. */
export const DEFAULT_CACHE_ID = 2746;
/** OpenRS2 base; the path says runescape for OSRS too. */
export const DEFAULT_OPENRS2_BASE = 'https://archive.openrs2.org/caches/runescape';
/**
 * Fetches in flight against OpenRS2 at once. It serves HTTP/2 and each group takes ~0.3 s whatever the count in
 * flight, so loads are latency bound: 32 boots in 8.5 s cold where 12 took 14.3 s (421 groups either way).
 */
export const DEFAULT_FETCH_CONCURRENCY = 32;

/** Production page budget (code only). */
export const PAGE_BUDGET_BYTES = 2 * 1024 * 1024;
