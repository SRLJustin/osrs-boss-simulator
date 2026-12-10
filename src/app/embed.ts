// Stage embed mode (docs/embed.md): `?embed=stage` shows only the boss select stage, for a host page that frames
// the sim as a 3D showcase and drives it with postMessage. Pure: the query and message contract.

/** The embed query: the ring's ids in order (null = every boss, the usual order) and the asked front boss. */
export interface EmbedQuery {
  readonly bosses: readonly string[] | null;
  readonly front: string | null;
}

/** `embed=stage` with `bosses=<id,id,...>` (unknown ids dropped) and `front=<id>`; null without embed=stage. */
export function parseEmbed(search: string, known: readonly string[]): EmbedQuery | null {
  const q = new URLSearchParams(search);
  if (q.get('embed') !== 'stage') return null;
  const ids = [...new Set((q.get('bosses') ?? '').split(',').map((s) => s.trim()).filter((id) => known.includes(id)))];
  return { bosses: ids.length ? ids : null, front: q.get('front') };
}

/** A host message the sim acts on. */
export type EmbedCommand = { readonly type: 'sim:select'; readonly id: string } | { readonly type: 'sim:hold'; readonly on: boolean };

/** The command in a message's data, or null for anything else. */
export function embedCommand(data: unknown): EmbedCommand | null {
  const d = data as { type?: unknown; id?: unknown; on?: unknown } | null;
  if (d?.type === 'sim:select' && typeof d.id === 'string') return { type: 'sim:select', id: d.id };
  if (d?.type === 'sim:hold') return { type: 'sim:hold', on: !!d.on };
  return null;
}
