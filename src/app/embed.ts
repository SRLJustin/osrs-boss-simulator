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
}

const NPC_KEY = /^npc:(\d{1,7})$/;

/** The cache npc id of an `npc:<id>` slot key, or null for an encounter id. */
export function npcSlotId(key: string): number | null {
  const m = NPC_KEY.exec(key);
  return m ? Number(m[1]) : null;
}

/**
 * `embed=stage` with `bosses=<key,key,...>` and `npcs=<id,id,...>` (each id read as `npc:<id>`, after the bosses),
 * `front=<key>` and `fit=front`; null without embed=stage. A key is a known encounter id or `npc:<digits>`; anything else and
 * repeats are dropped.
 */
export function parseEmbed(search: string, known: readonly string[]): EmbedQuery | null {
  const q = new URLSearchParams(search);
  if (q.get('embed') !== 'stage') return null;
  const list = (name: string): string[] => (q.get(name) ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const keys = [...list('bosses'), ...list('npcs').map((id) => `npc:${id}`)];
  const ids = [...new Set(keys.filter((k) => known.includes(k) || npcSlotId(k) !== null))];
  return { bosses: ids.length ? ids : null, front: q.get('front'), fit: q.get('fit') === 'front' ? 'front' : 'ring' };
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
  /** A scene (stageScene.ts parseScene checks it) or null to clear it. */
  | { readonly type: 'sim:scene'; readonly scene: unknown };

/** The command in a message's data, or null for anything else. */
export function embedCommand(data: unknown): EmbedCommand | null {
  const d = data as { type?: unknown; id?: unknown; on?: unknown; scene?: unknown } | null;
  if (d?.type === 'sim:select' && typeof d.id === 'string') return { type: 'sim:select', id: d.id };
  if (d?.type === 'sim:hold') return { type: 'sim:hold', on: !!d.on };
  if (d?.type === 'sim:scene' && 'scene' in d) return { type: 'sim:scene', scene: d.scene ?? null };
  return null;
}
