// Wave layout and the modifier offer: pure functions of a wave number, a player tile and an rng
// (docs/bosses/colosseum.md 2, 8).

import type { Rng, Tile } from '../../shared';
import {
  FIRST_OFFER, KIND_ORDER, MODIFIERS, QUARTET_OFFSET, REINFORCEMENT_ROW, SPAWN_EXCLUSION, SPAWN_POINTS, TURN_ORDER, WARBAND_OFFSETS,
  WARBAND_SQUARE, WAVES, LAST_WAVE, MONSTERS, local, localOf, type Kind, type ModifierId, type WaveKind,
} from './data';

export interface Placed {
  readonly kind: Kind;
  readonly tile: Tile;
  /** Warband slot key ('quartet' for the extra warbander). */
  readonly role?: string;
}

const inTurnOrder = <T extends { kind: Kind }>(xs: T[]): T[] => [...xs].sort((a, b) => TURN_ORDER.indexOf(a.kind) - TURN_ORDER.indexOf(b.kind));

/** Fisher-Yates over the fight's rng. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(i);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** The wave's own monsters (no warband, no reinforcements), one entry each; Dynamic Duo doubles the shockwave colossus. */
export function waveKinds(wave: number, dynamicDuo = false): WaveKind[] {
  const w = WAVES[wave - 1];
  if (!w) return [];
  const out = KIND_ORDER.flatMap((k) => Array.from({ length: (k === 'shockwave' && dynamicDuo && (w.shockwave ?? 0) > 0 ? 2 : (w[k] ?? 0)) }, () => k));
  return out;
}

export const reinforcementKinds = (wave: number): WaveKind[] => [...(WAVES[wave - 1]?.reinforcements ?? [])];

/**
 * What a wave starts with, in the order of the turns: the warband (archer on a random tile of its square, seer 2 east,
 * berserker one east and one north), then the monsters, shuffled onto the shuffled spawn points that are not within
 * SPAWN_EXCLUSION of the player (third-party layout; the offsets are REC 1232). Quartet adds a fourth warbander of a random role
 * one tile south-east of the archer.
 */
export function waveSpawns(wave: number, player: Tile, rng: Rng, opts: { warband: boolean; quartet: boolean; dynamicDuo: boolean }): Placed[] {
  const kinds = shuffle(waveKinds(wave, opts.dynamicDuo), rng);
  const [px, py] = localOf(player);
  const points = shuffle(SPAWN_POINTS.filter(([x, y]) => Math.max(Math.abs(x - px), Math.abs(y - py)) > SPAWN_EXCLUSION), rng);
  const monsters = inTurnOrder(kinds.map((kind, i) => ({ kind, tile: local(points[i % points.length]![0], points[i % points.length]![1]) })));
  if (!opts.warband) return monsters;
  const { minX, minY, size } = WARBAND_SQUARE;
  const ax = minX + rng.int(size - 1);
  const ay = minY + rng.int(size - 1);
  const roles: ('archer' | 'seer' | 'berserker')[] = ['berserker', 'archer', 'seer'];
  const band: Placed[] = roles.map((role) => ({ kind: role, role, tile: local(ax + WARBAND_OFFSETS[role][0], ay + WARBAND_OFFSETS[role][1]) }));
  if (opts.quartet) {
    const role = roles[rng.int(roles.length - 1)]!;
    band.splice(roles.indexOf(role) + 1, 0, { kind: role, role: 'quartet', tile: local(ax + QUARTET_OFFSET[0], ay + QUARTET_OFFSET[1]) });
  }
  return [...band, ...monsters];
}

/** The reinforcement row: north when the player stands at y >= 33 (map-square coordinates), the largest first, each next one west of the last. */
export function reinforcementSpawns(wave: number, player: Tile, rng: Rng): Placed[] {
  const [, py] = localOf(player);
  const north = py >= REINFORCEMENT_ROW.northFromPlayerY;
  const y = north ? REINFORCEMENT_ROW.north : REINFORCEMENT_ROW.south;
  const starts = north ? REINFORCEMENT_ROW.northStartX : REINFORCEMENT_ROW.southStartX;
  let x = starts[rng.int(starts.length - 1)]!;
  const bySize = reinforcementKinds(wave).sort((a, b) => MONSTERS[b].size - MONSTERS[a].size);
  const out = bySize.map((kind, i) => {
    if (i > 0) x -= MONSTERS[kind].size;
    return { kind, tile: local(x, y) };
  });
  return inTurnOrder(out);
}

export interface Offer {
  readonly id: ModifierId;
  /** The level taking it brings the modifier to. */
  readonly level: number;
  readonly label: string;
  readonly text: string;
}

const LEVEL_SUFFIX = ['', '', ' (II)', ' (III)'];

/**
 * The three modifiers offered before `wave`: wave 1 always Blasphemy / Relentless / Frailty (WIKI); after that open
 * upgrades of modifiers already taken first, then ones not yet taken, each shuffled (UNVERIFIED: inferred from four
 * offers of one recording). Dynamic Duo is open from wave 7 (WIKI).
 */
export function buildOffer(levels: Readonly<Record<ModifierId, number>>, wave: number, rng: Rng): Offer[] {
  const open = MODIFIERS.filter((m) => levels[m.id] < m.levels && wave >= (m.fromWave ?? 1));
  const first = wave === 1 ? open.filter((m) => FIRST_OFFER.includes(m.id)) : [];
  const rest = open.filter((m) => !first.includes(m));
  const picks = [...first, ...shuffle(rest.filter((m) => levels[m.id] > 0), rng), ...shuffle(rest.filter((m) => levels[m.id] === 0), rng)].slice(0, 3);
  return picks.map((m) => {
    const level = levels[m.id] + 1;
    return { id: m.id, level, label: m.name + LEVEL_SUFFIX[level]!, text: m.text[level - 1]! };
  });
}

export { LAST_WAVE };
