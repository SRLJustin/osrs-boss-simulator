// What the room's parts (hazards.ts, burrow.ts) ask of the running fight (fight.ts).

import type { ActorRef, EncounterContext, NpcState, Tile } from '../../shared';
import type { DelveRules } from './data';
import type { Acid, Larvae, Rocks, Shockwave } from './hazards';
import type { Burrow } from './burrow';

/** A world tile as x, y (plane 0). */
export type Pt = readonly [number, number];

export const PLAYER: ActorRef = { kind: 'player', pid: 0 };
/** Source of a projectile that leaves a tile, not an actor. */
export const NO_SOURCE: ActorRef = { kind: 'npc', index: -1 };

export const key = (p: Pt): string => `${p[0]},${p[1]}`;
export const unkey = (k: string): Pt => k.split(',').map(Number) as unknown as Pt;
export const cheb = (a: Pt, b: Pt): number => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
export const tileOf = (p: Pt): Tile => ({ x: p[0], y: p[1], plane: 0 });
export const ptOf = (t: Tile): Pt => [t.x, t.y];

export interface Room {
  readonly c: EncounterContext;
  readonly rules: DelveRules;
  readonly base: { readonly x: number; readonly y: number };
  readonly now: number;
  readonly rocks: Rocks;
  readonly acid: Acid;
  readonly larvae: Larvae;
  readonly shockwave: Shockwave;
  readonly burrow: Burrow;
  readonly shield: { readonly up: boolean };
  /** The live boss in whatever form it is in. */
  boss(): NpcState | undefined;
  bossRef(): ActorRef;
  /** Centre tile of his footprint. */
  centre(): Pt;
  inBoss(p: Pt): boolean;
  playerPt(): Pt;
  later(ticks: number, fn: () => void): void;
  /** Integer in lo..hi. */
  int(lo: number, hi: number): number;
  chance(p: number): boolean;
  /** Inside the room and not a wall (a standing rock counts as floor). */
  onFloor(p: Pt): boolean;
  /** Typeless damage on the player, min..max, read and applied this tick; `splat` 'venom' draws it as venom. */
  hurtPlayer(label: string, min: number, max: number, splat?: 'venom'): void;
  /** One orb at the player: style, impact ticks; the engine rolls and reads the prayer on landing. */
  rollOrb(style: 'ranged' | 'magic' | 'melee', impactTicks: number): void;
  /** The burst on the player when an orb lands (unprayed, or always for a rock's). */
  orbImpact(style: 'ranged' | 'magic' | 'melee', ticks: number, evenPrayed: boolean): void;
  /** Damage dealt to him by the room itself (larvae, stored damage, the punish). */
  hurtBoss(amount: number): void;
  healBoss(amount: number): void;
  /** Shield points off (a larva bursting on it takes 100). */
  hitShield(amount: number, restartsCharge: boolean): void;
  storeShield(): void;
  /** Play one of his seqs on whichever form stands. */
  bossSeq(seq: number, delayCycles?: number): void;
  bossSpot(spot: number, delayCycles?: number): void;
  /** Ground slam graphics on every floor tile 2 to reach tiles from a centre, a cycle later each ring out. */
  floorSlam(centre: Pt, reach: number): void;
  /** The last shockwave landed. */
  shockwaveEnded(): void;
  /** He is up again after a burrow. */
  surfaced(): void;
  /** Fire the special beam at the player. */
  fireBeam(): void;
  setForm(form: 'doom' | 'shielded' | 'burrowed'): void;
  /** A rock or an acid pool drawn on a tile (one loc per tile, the later replaces the earlier). */
  addLoc(kind: 'rock' | 'acid', p: Pt): void;
  removeLoc(p: Pt): void;
}
