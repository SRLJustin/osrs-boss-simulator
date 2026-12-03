// Primitive value types shared by every module.

/** A world tile: x east, y north, plane 0..3. */
export interface Tile {
  readonly x: number;
  readonly y: number;
  readonly plane: number;
}

/** A size x size footprint anchored at its south-west tile. */
export interface Area {
  readonly x: number;
  readonly y: number;
  readonly plane: number;
  readonly size: number;
}

/** A point in local units (128 per tile) relative to the scene base; y is height and grows downward. */
export interface LocalPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** A CSS-pixel point on the game canvas. */
export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

/** Game tick number since the encounter started (0 = first tick). */
export type TickNo = number;
/** Absolute client cycle: tickNo * 30 + cycles into the tick; fractional on the render side. */
export type Cycle = number;

/** Stable key of an actor across ticks: "p<pid>" for players, "n<index>" for npcs. */
export type ActorKey = `p${number}` | `n${number}`;

/** Which actor an event refers to. */
export type ActorRef =
  | { readonly kind: 'player'; readonly pid: number }
  | { readonly kind: 'npc'; readonly index: number };

/** Deterministic PRNG; one per world, consumed in a fixed order (docs/engine.md 13). */
export interface Rng {
  /** Uniform float in [0, 1). */
  next(): number;
  /** Uniform integer in [0, n]. */
  int(n: number): number;
  /** Current seed state, to snapshot a run for replay. */
  state(): number;
}

/** Disposes of whatever registered it. */
export type Unsubscribe = () => void;
