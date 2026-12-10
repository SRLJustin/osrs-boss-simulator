// Client input -> packets (docs/engine.md 3, 12-14). The ui fills the queue from events; the engine drains it.

import type { EquipSlot, Prayer } from './game';

/** Fields every packet carries. */
interface PacketBase {
  /** performance.now() at the pointerdown / keydown event (event.timeStamp mapped), never a poll time. */
  readonly t: number;
  /** Id of the presented frame the pick was resolved on (debug overlay). */
  readonly frameId: number;
}

/** Walk to a tile (main view or minimap). ctrl inverts run for this request. */
export interface WalkPacket extends PacketBase {
  readonly kind: 'walk';
  readonly x: number;
  readonly y: number;
  readonly ctrl: boolean;
}

/** An npc op (op 2 = Attack in most defs). */
export interface OpNpcPacket extends PacketBase {
  readonly kind: 'opnpc';
  readonly index: number;
  readonly op: number;
}

/** A loc op (op 1..5 = the def's ops) on a loc the encounter made clickable; (x, y) = its SW tile. */
export interface OpLocPacket extends PacketBase {
  readonly kind: 'oploc';
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly op: number;
}

/** Use an inventory item on an npc (inventory Use, then the npc). */
export interface UseOnNpcPacket extends PacketBase {
  readonly kind: 'useonnpc';
  readonly slot: number;
  readonly obj: number;
  readonly index: number;
}

/** Toggle one prayer. */
export interface PrayerPacket extends PacketBase {
  readonly kind: 'prayer';
  readonly prayer: Prayer;
}

/** Toggle quick prayers (orb click). */
export interface QuickPrayerPacket extends PacketBase {
  readonly kind: 'quickprayer';
}

/** Inventory op on a slot (Eat, Drink, Wield, Wear, Drop ...). op is the obj's iop index. */
export interface InvPacket extends PacketBase {
  readonly kind: 'inv';
  readonly slot: number;
  readonly obj: number;
  readonly op: number;
}

/** Swap two inventory slots (drag). */
export interface InvSwapPacket extends PacketBase {
  readonly kind: 'invswap';
  readonly from: number;
  readonly to: number;
}

/** Remove a worn item. */
export interface UnequipPacket extends PacketBase {
  readonly kind: 'unequip';
  readonly slot: EquipSlot;
}

/** Special attack orb / bar. */
export interface SpecPacket extends PacketBase {
  readonly kind: 'spec';
}

/** Run orb. */
export interface RunTogglePacket extends PacketBase {
  readonly kind: 'run';
}

/** Combat tab: select a style index or toggle auto retaliate. */
export interface CombatOptionPacket extends PacketBase {
  readonly kind: 'combat';
  readonly styleIndex?: number;
  readonly autoRetaliate?: boolean;
}

/** Spellbook: cast Lumbridge Home Teleport (ends on the boss select screen). */
export interface HomeTeleportPacket extends PacketBase {
  readonly kind: 'hometele';
}

/** Spellbook: cast a combat spell (spell obj id) on an npc (the client's spell-on-npc op). */
export interface CastPacket extends PacketBase {
  readonly kind: 'cast';
  readonly spell: number;
  readonly index: number;
}

/** Spellbook: cast a spell with no target (Arceuus thralls, Death Charge). */
export interface SpellPacket extends PacketBase {
  readonly kind: 'spell';
  readonly spell: number;
}

/** Combat tab: pick an autocast spell (null clears it), offensive or defensive button. */
export interface AutocastPacket extends PacketBase {
  readonly kind: 'autocast';
  readonly spell: number | null;
  readonly defensive: boolean;
}

/** Every packet the engine understands. */
export type InputPacket =
  | CastPacket
  | SpellPacket
  | AutocastPacket
  | HomeTeleportPacket
  | WalkPacket
  | OpNpcPacket
  | OpLocPacket
  | UseOnNpcPacket
  | PrayerPacket
  | QuickPrayerPacket
  | InvPacket
  | InvSwapPacket
  | UnequipPacket
  | SpecPacket
  | RunTogglePacket
  | CombatOptionPacket;

export type PacketKind = InputPacket['kind'];

/** Kinds where the last one processed wins (route / interaction); all other kinds apply in order. */
export const LAST_WINS_KINDS: ReadonlySet<PacketKind> = new Set<PacketKind>(['walk', 'opnpc', 'cast']);

/** Where ui code sends packets. */
export interface InputSink {
  push(packet: InputPacket): void;
}

/**
 * FIFO of timestamped packets. Nothing is dropped: take() removes only packets stamped before the boundary,
 * in insertion order; later ones wait for the next tick.
 */
export interface InputQueue extends InputSink {
  /** Remove and return every packet with t < boundary - delayMs (simulated input lag), in order. */
  take(boundary: number, delayMs: number): InputPacket[];
  /** Packets still waiting (debug overlay). */
  pending(): readonly InputPacket[];
  clear(): void;
}

/** Factory src/engine exports as createInputQueue. */
export type CreateInputQueue = () => InputQueue;
