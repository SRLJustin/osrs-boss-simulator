// The tick log of a replay: what happened on each tick, in a few words, read from what the engine reports as
// the recording re-runs (events, applied packets, prayers). Nothing extra is recorded, so it works for any
// recording, a shared file too. Pure: the runner feeds it, the replay bar draws it.

import { protectionFor } from '../shared';
import type { ActorRef, CombatEvent, InputPacket, Prayer } from '../shared';

export type LogKind = 'mark' | 'spawn' | 'death' | 'attack' | 'taken' | 'special' | 'hit' | 'prayer' | 'action';

/** In the order a tick lists them; `info` is the filter's tooltip. */
export const LOG_KINDS: readonly { readonly key: LogKind; readonly label: string; readonly info: string }[] = [
  { key: 'mark', label: 'Marks', info: 'The end of the fight and your own marks' },
  { key: 'spawn', label: 'Spawns', info: 'Npcs that appear (waves, healers, adds)' },
  { key: 'death', label: 'Deaths', info: 'Npcs that die, and you' },
  { key: 'attack', label: 'Attacks', info: "The npcs' attacks on you" },
  { key: 'taken', label: 'Taken', info: 'Hits on you, blocked or not' },
  { key: 'special', label: 'Specials', info: 'Your special attack' },
  { key: 'hit', label: 'Hits', info: 'Hits on the npcs, and healing' },
  { key: 'prayer', label: 'Prayer', info: 'Prayers turned on and off' },
  { key: 'action', label: 'Actions', info: 'What you clicked: attacks, spells, items, gear' },
];
const ORDER = new Map(LOG_KINDS.map((k, i) => [k.key, i]));

export interface LogEntry {
  readonly kind: LogKind;
  readonly text: string;
  /** Damage or heal on a hit / taken / heal entry. */
  readonly amount?: number;
  readonly heal?: true;
  readonly note?: string;
  readonly tone?: 'good' | 'bad';
  /** The player's own death (the strip draws it red). */
  readonly you?: true;
  /** The same line more than once on the tick. */
  readonly count?: number;
}

export interface TickRow {
  readonly tick: number;
  readonly entries: readonly LogEntry[];
}

/** What describeTick needs to know of the world around the tick. */
export interface TickContext {
  npcName(index: number): string;
  prayersBefore: ReadonlySet<Prayer>;
  prayersAfter: ReadonlySet<Prayer>;
  /** Names of the npcs that first appeared this tick. */
  spawned: readonly string[];
}

const cap = (s: string): string => (s ? s[0]!.toUpperCase() + s.slice(1) : s);
/** 'protect_from_magic' as 'Protect from magic'. */
export const prayerName = (p: Prayer): string => cap(p.replace(/_/g, ' '));

const STYLE_WORD = { melee: 'melee', ranged: 'ranged', magic: 'magic', typeless: 'typeless' } as const;

const nameOf = (ref: ActorRef, ctx: TickContext): string => (ref.kind === 'player' ? 'You' : ctx.npcName(ref.index));

function packetEntry(p: InputPacket, ctx: TickContext): LogEntry | null {
  switch (p.kind) {
    case 'opnpc':
      return { kind: 'action', text: `${p.op === 2 ? 'Attack' : `Op ${p.op} on`} ${ctx.npcName(p.index)}` };
    case 'cast':
      return { kind: 'action', text: `Cast spell ${p.spell} on ${ctx.npcName(p.index)}` };
    case 'oploc':
      return { kind: 'action', text: `Op ${p.op} on loc ${p.id} at ${p.x},${p.y}` };
    case 'useonnpc':
      return { kind: 'action', text: `Item ${p.obj} on ${ctx.npcName(p.index)}` };
    case 'spell':
      return { kind: 'action', text: `Cast spell ${p.spell}` };
    case 'spec':
      return { kind: 'special', text: 'Special attack' };
    case 'inv':
      return { kind: 'action', text: `Item ${p.obj} (slot ${p.slot + 1}, op ${p.op})` };
    case 'unequip':
      return { kind: 'action', text: `Took off ${p.slot}` };
    case 'hometele':
      return { kind: 'action', text: 'Home teleport' };
    case 'autocast':
      return { kind: 'action', text: p.spell === null ? 'Autocast off' : `Autocast spell ${p.spell}` };
    default:
      return null; // walks, run, prayer clicks (the prayer diff says it), combat options: not worth a line
  }
}

function eventEntry(e: CombatEvent, ctx: TickContext): LogEntry | null {
  switch (e.kind) {
    case 'attack':
      return e.target.kind === 'player' && e.source.kind === 'npc' ? { kind: 'attack', text: `${nameOf(e.source, ctx)}: ${STYLE_WORD[e.style]}` } : null;
    case 'hit': {
      if (e.target.kind === 'player') {
        const prot = protectionFor(e.style);
        const note = e.prayed ? `${prayerName(e.prayed)}` : prot && e.source.kind === 'npc' ? 'no protection' : e.label;
        const tone = e.prayed ? 'good' : prot && e.source.kind === 'npc' ? 'bad' : undefined;
        return { kind: 'taken', text: `${nameOf(e.source, ctx)} ${STYLE_WORD[e.style]}`, amount: e.damage, note, ...(tone ? { tone } : {}) };
      }
      return { kind: 'hit', text: `On ${nameOf(e.target, ctx)}`, amount: e.damage };
    }
    case 'heal':
      return { kind: 'hit', text: `${nameOf(e.target, ctx)} healed`, amount: e.amount, heal: true };
    case 'death':
      return e.actor.kind === 'player' ? { kind: 'death', text: 'You died', you: true } : { kind: 'death', text: `${nameOf(e.actor, ctx)} died` };
  }
}

/** The entries of one tick, in LOG_KINDS order; the same line twice is one with a count. */
export function describeTick(applied: readonly InputPacket[], events: readonly CombatEvent[], ctx: TickContext): LogEntry[] {
  const out: LogEntry[] = [];
  for (const name of ctx.spawned) out.push({ kind: 'spawn', text: `${name} appears` });
  for (const e of events) {
    const entry = eventEntry(e, ctx);
    if (entry) out.push(entry);
  }
  const on = [...ctx.prayersAfter].filter((p) => !ctx.prayersBefore.has(p)).map(prayerName);
  const off = [...ctx.prayersBefore].filter((p) => !ctx.prayersAfter.has(p)).map(prayerName);
  if (on.length || off.length) out.push({ kind: 'prayer', text: [on.length ? `${on.join(', ')} on` : '', off.length ? `${off.join(', ')} off` : ''].filter(Boolean).join('; ') });
  for (const p of applied) {
    const entry = packetEntry(p, ctx);
    if (entry) out.push(entry);
  }
  const folded: LogEntry[] = [];
  for (const entry of out) {
    const same = folded.findIndex((o) => o.kind === entry.kind && o.text === entry.text && o.amount === entry.amount && o.note === entry.note);
    if (same >= 0) folded[same] = { ...folded[same]!, count: (folded[same]!.count ?? 1) + 1 };
    else folded.push(entry);
  }
  return folded.sort((a, b) => ORDER.get(a.kind)! - ORDER.get(b.kind)!);
}

/** An entry in full words: 'Jad magic took 0 (Protect from magic)'. */
export function sentence(e: LogEntry): string {
  const what = e.amount === undefined ? e.text : e.heal ? `${e.text} ${e.amount}` : `${e.text} took ${e.amount}`;
  return what + (e.note ? ` (${e.note})` : '') + (e.count && e.count > 1 ? ` x${e.count}` : '');
}

/** The log as text, a line a tick: 'tick 47: Jad: magic; Jad magic took 23 (no protection)'. */
export function logText(rows: readonly TickRow[], shown: (k: LogKind) => boolean = () => true): string {
  return rows
    .map(({ tick, entries }) => [tick, entries.filter((e) => shown(e.kind))] as const)
    .filter(([, entries]) => entries.length > 0)
    .map(([tick, entries]) => `tick ${tick}: ${entries.map(sentence).join('; ')}`)
    .join('\n');
}

// ---- the trace strip ----------------------------------------------------------------------------------------

/** One tick as the strip draws it. */
export interface TracePoint {
  readonly tick: number;
  /** Damage on npcs / on you (healing left out). */
  readonly dealt: number;
  readonly taken: number;
  readonly attack: boolean;
  readonly special: boolean;
  readonly kills: number;
  readonly died: boolean;
  readonly prayer: boolean;
}

/** The rows with something to draw. */
export function traceOf(rows: readonly TickRow[]): TracePoint[] {
  const out: TracePoint[] = [];
  for (const { tick, entries } of rows) {
    const sum = (kind: LogKind): number => entries.filter((e) => e.kind === kind && !e.heal).reduce((s, e) => s + (e.amount ?? 0) * (e.count ?? 1), 0);
    const p: TracePoint = {
      tick,
      dealt: sum('hit'),
      taken: sum('taken'),
      attack: entries.some((e) => e.kind === 'attack'),
      special: entries.some((e) => e.kind === 'special'),
      kills: entries.filter((e) => e.kind === 'death' && !e.you).reduce((s, e) => s + (e.count ?? 1), 0),
      died: entries.some((e) => e.you),
      prayer: entries.some((e) => e.kind === 'prayer'),
    };
    if (p.dealt || p.taken || p.attack || p.special || p.kills || p.died || p.prayer) out.push(p);
  }
  return out;
}

/** x of a tick on a strip `width` px wide (tick 0 at the left edge, the last tick at the right). */
export const tickX = (tick: number, length: number, width: number): number => (length <= 0 ? 0 : (tick / length) * width);

/** The tick at x (what a click on the strip seeks to), clamped. */
export const tickAtX = (x: number, length: number, width: number): number => Math.max(0, Math.min(length, Math.round((x / Math.max(1, width)) * length)));

/** The trace a pixel column at a time: damage and flags of the ticks in a column are added / joined. */
export interface TraceColumn {
  readonly x: number;
  dealt: number;
  taken: number;
  attack: boolean;
  special: boolean;
  kills: number;
  died: boolean;
  prayer: boolean;
}

export function columnsOf(trace: readonly TracePoint[], length: number, width: number): TraceColumn[] {
  const cols = new Map<number, TraceColumn>();
  for (const p of trace) {
    const x = Math.round(tickX(p.tick, length, width));
    const c = cols.get(x) ?? { x, dealt: 0, taken: 0, attack: false, special: false, kills: 0, died: false, prayer: false };
    c.dealt += p.dealt;
    c.taken += p.taken;
    c.kills += p.kills;
    c.attack ||= p.attack;
    c.special ||= p.special;
    c.died ||= p.died;
    c.prayer ||= p.prayer;
    cols.set(x, c);
  }
  return [...cols.values()].sort((a, b) => a.x - b.x);
}

// ---- marks (bookmarks) --------------------------------------------------------------------------------------

export interface Mark {
  readonly tick: number;
  /** Auto marks come from the log (spawns, deaths, the end); the player's own are null. */
  readonly label: string | null;
}

/** Marks the log itself implies: each tick an npc appears or dies and the end of the fight. */
export function autoMarks(rows: readonly TickRow[], resultTick: number | null, result: string): Mark[] {
  const out: Mark[] = [];
  for (const { tick, entries } of rows) {
    const spawn = entries.filter((e) => e.kind === 'spawn');
    const dead = entries.filter((e) => e.kind === 'death');
    if (spawn.length) out.push({ tick, label: spawn.map((e) => e.text).join(', ') });
    if (dead.length) out.push({ tick, label: dead.map((e) => e.text).join(', ') });
  }
  if (resultTick !== null) out.push({ tick: resultTick, label: result });
  return out;
}

/** The nearest mark strictly before (-1) or after (1) a tick, or null. */
export function neighbourMark(ticks: readonly number[], direction: -1 | 1, tick: number): number | null {
  let best: number | null = null;
  for (const t of ticks) {
    if ((t - tick) * direction <= 0) continue;
    if (best === null || (t - best) * direction < 0) best = t;
  }
  return best;
}

/** The player's own marks with one tick added, or taken away when it is already marked. */
export function toggleMark(own: readonly number[], tick: number): number[] {
  return own.includes(tick) ? own.filter((t) => t !== tick) : [...own, tick].sort((a, b) => a - b);
}
