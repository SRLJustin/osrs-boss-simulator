// Stage embed mode (docs/embed.md): `?embed=stage` shows only the boss select stage, for a host page that frames
// the sim as a 3D showcase and drives it with postMessage. Pure: the query and message contract.

import type { EncounterInfo } from '../shared';
import type { RingFit } from './ring';

/** The embed query: the ring's slot keys in order (null = every boss, the usual order) and the asked front slot. */
export interface EmbedQuery {
  /** Encounter ids and `npc:<id>` keys (any npc from the cache), in ring order. */
  readonly bosses: readonly string[] | null;
  readonly front: string | null;
  /** `fit=front`: each slot gets its own camera fit (ring.ts ringViews); anything else = one camera for every slot. */
  readonly fit: RingFit;
  /** `solo=1`: only the front slot is on the stage from the start (as sim:solo). */
  readonly solo: boolean;
}

const NPC_KEY = /^npc:(\d{1,7})$/;

/** The cache npc id of an `npc:<id>` slot key, or null for an encounter id. */
export function npcSlotId(key: string): number | null {
  const m = NPC_KEY.exec(key);
  return m ? Number(m[1]) : null;
}

/**
 * `embed=stage` with `bosses=<key,key,...>` and `npcs=<id,id,...>` (each id read as `npc:<id>`, after the bosses),
 * `front=<key>`, `fit=front` and `solo=1`; null without embed=stage. A key is a known encounter id or `npc:<digits>`; anything else and
 * repeats are dropped.
 */
export function parseEmbed(search: string, known: readonly string[]): EmbedQuery | null {
  const q = new URLSearchParams(search);
  if (q.get('embed') !== 'stage') return null;
  const list = (name: string): string[] => (q.get(name) ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const keys = [...list('bosses'), ...list('npcs').map((id) => `npc:${id}`)];
  const ids = [...new Set(keys.filter((k) => known.includes(k) || npcSlotId(k) !== null))];
  return { bosses: ids.length ? ids : null, front: q.get('front'), fit: q.get('fit') === 'front' ? 'front' : 'ring', solo: q.get('solo') === '1' };
}

/** The stage entry of a cache npc slot: no fight, no setup, only what the ring and its dock DOM read. */
export function npcSlotInfo(npcId: number, name: string): EncounterInfo {
  return {
    id: `npc:${npcId}`, name: name || `Npc ${npcId}`, subtitle: '', wikiUrl: '', tags: [], lobbyNpcId: npcId,
    options: [], presets: [], practice: [],
  };
}

/** A host message the sim acts on. */
export type EmbedCommand =
  | { readonly type: 'sim:select'; readonly id: string }
  | { readonly type: 'sim:hold'; readonly on: boolean }
  /** Only the front slot on the stage, the others despawn; a select then swaps it in place. */
  | { readonly type: 'sim:solo'; readonly on: boolean }
  /** No slot on the stage (every one despawns), only the scene; off spawns the front slot (all of them unless solo) back. */
  | { readonly type: 'sim:empty'; readonly on: boolean }
  /** A scene (stageScene.ts parseScene checks it) or null to clear it. */
  | { readonly type: 'sim:scene'; readonly scene: unknown }
  /** CSS px of the frame the host covers on each side: the camera centres the front slot in the rest. */
  | { readonly type: 'sim:inset'; readonly inset: Inset };

/** Frame edges a host covers, CSS px. */
export interface Inset {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}
export const NO_INSET: Inset = { left: 0, right: 0, top: 0, bottom: 0 };

/** Least share of each side of the frame the stage keeps, whatever the insets ask. */
export const INSET_KEEP = 0.3;

/**
 * The stage rectangle of a w x h frame with its insets cut off; each axis keeps at least INSET_KEEP of the frame,
 * the cut shared between its two sides as asked.
 */
export function insetStage(w: number, h: number, inset: Inset): { x: number; y: number; w: number; h: number } {
  const axis = (size: number, a: number, b: number): [number, number] => {
    const room = size * (1 - INSET_KEEP), k = a + b > room ? room / (a + b) : 1;
    return [a * k, size - (a + b) * k];
  };
  const [x, sw] = axis(w, inset.left, inset.right);
  const [y, sh] = axis(h, inset.top, inset.bottom);
  return { x, y, w: sw, h: sh };
}

const px = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1e5, v)) : 0);

/** The command in a message's data, or null for anything else. */
export function embedCommand(data: unknown): EmbedCommand | null {
  const d = data as { type?: unknown; id?: unknown; on?: unknown; scene?: unknown; left?: unknown; right?: unknown; top?: unknown; bottom?: unknown } | null;
  if (d?.type === 'sim:inset') return { type: 'sim:inset', inset: { left: px(d.left), right: px(d.right), top: px(d.top), bottom: px(d.bottom) } };
  if (d?.type === 'sim:select' && typeof d.id === 'string') return { type: 'sim:select', id: d.id };
  if (d?.type === 'sim:hold') return { type: 'sim:hold', on: !!d.on };
  if (d?.type === 'sim:solo') return { type: 'sim:solo', on: !!d.on };
  if (d?.type === 'sim:empty') return { type: 'sim:empty', on: !!d.on };
  if (d?.type === 'sim:scene' && 'scene' in d) return { type: 'sim:scene', scene: d.scene ?? null };
  return null;
}
