// The engine's per-tick output (WorldSnapshot), read by render and ui. Plain data, rebuilt every tick;
// times are absolute client cycles so the renderer can evaluate any frame without engine state.

import type { Autocast, EquipSlot, ItemStack, OverheadIcon, Prayer, Skill, SkillLevels } from './game';
import type { Spellbook } from './spells';
import type { ActorKey, Cycle, TickNo, Tile } from './types';

/** A seq playing on an actor or spotanim, started at an absolute cycle. */
export interface SeqPlay {
  readonly seqId: number;
  readonly startCycle: Cycle;
}

/** What a player looks like (kits + worn items + colours). */
export interface PlayerAppearance {
  readonly female: boolean;
  /** Identkit ids per body part (-1 = none), hidden where an item covers it. */
  readonly kits: readonly number[];
  /** Worn obj ids by slot. */
  readonly worn: { readonly [K in EquipSlot]?: number };
  /** Body colour indices (hair, torso, legs, feet, skin). */
  readonly colors: readonly number[];
  readonly standSeq: number;
  readonly walkSeq: number;
  readonly runSeq: number;
  /** Rest of the weapon's BAS (turn on the spot, walk back / left / right); absent = walkSeq. */
  readonly turnSeq?: number;
  readonly walkBackSeq?: number;
  readonly walkLeftSeq?: number;
  readonly walkRightSeq?: number;
}

/** A spotanim attached to an actor. */
export interface ActorSpotAnim {
  readonly spotAnimId: number;
  /** Height above the actor's ground, local units. */
  readonly height: number;
  readonly startCycle: Cycle;
}

/**
 * Whole-model transparency, 0 opaque .. 255 invisible: `from` until startCycle, then linear to `to` at endCycle,
 * held after. The renderer combines it with each face's own alpha as the client's model transparency.
 */
export interface TransparencyFade {
  readonly from: number;
  readonly to: number;
  readonly startCycle: Cycle;
  readonly endCycle: Cycle;
}

/** Model transparency of a fade at a (fractional) cycle, rounded into 0..255. */
export function transparencyAt(f: TransparencyFade, cycle: number): number {
  const span = f.endCycle - f.startCycle;
  const k = span <= 0 ? (cycle >= f.endCycle ? 1 : 0) : Math.min(1, Math.max(0, (cycle - f.startCycle) / span));
  return Math.max(0, Math.min(255, Math.round(f.from + (f.to - f.from) * k)));
}

/** One actor as the renderer and ui see it this tick. */
export interface ActorView {
  readonly key: ActorKey;
  readonly kind: 'player' | 'npc';
  /** npc def id (npcs only). */
  readonly npcId?: number;
  /** Players only. */
  readonly appearance?: PlayerAppearance;
  readonly name: string;
  readonly combatLevel: number;
  readonly size: number;
  /** SW tile at the end of the previous tick and of this tick; the renderer lerps between them. */
  readonly prevTile: Tile;
  readonly tile: Tile;
  /** 'teleport' = snap, no lerp. */
  readonly moveMode: 'none' | 'walk' | 'run' | 'teleport';
  /**
   * Target orientation JAU11 (0 = south, 512 west, 1024 north, 1536 east); the renderer turns toward it when
   * `facing` is null. The last step's direction, or after an interaction ends the angle to where the target
   * stood (the server's face angle); it holds while the actor stands (docs/facing.md 2, 5).
   */
  readonly orientation: number;
  /** Key of the actor it faces, if any (renderer recomputes orientation per frame). */
  readonly facing: ActorKey | null;
  /**
   * Tiles walked this tick in order (SW tiles; the last equals `tile`); absent or empty = no step. A run tick
   * has two: the client walks to each in turn and, with no entity facing, turns to each step's direction
   * (docs/facing.md 4); `stepOrientation(from, to)` gives it.
   */
  readonly steps?: readonly Tile[];
  /** Snap the drawn orientation to the target this tick, no turn (npc spawn; docs/facing.md 1). */
  readonly instantTurn?: boolean;
  /** Movement seq chosen by the engine (stand / walk / run ids from the def or appearance). */
  readonly baseSeq: number;
  /** Action seq (attack, block, death), null = none. */
  readonly actionSeq: SeqPlay | null;
  readonly spotAnims: readonly ActorSpotAnim[];
  /** 0..1, null = no health bar shown. */
  readonly health: number | null;
  /** Health bar hides after this cycle. */
  readonly healthUntil: Cycle;
  /** Npcs: hitpoints 0..1 now, for the always-shown health bar setting (the bar before any hit). */
  readonly hpRatio?: number;
  /** Npcs: Defence level now and at spawn, present only while a drain holds it below the spawn level. */
  readonly defence?: { readonly base: number; readonly current: number };
  readonly overhead: OverheadIcon | null;
  readonly dead: boolean;
  /** HSL tint (docs/render.md 3.5), null = none. */
  readonly tint: { readonly h: number; readonly s: number; readonly l: number; readonly amount: number } | null;
  /** Model transparency fade (npc teleports), absent = opaque. */
  readonly transparency?: TransparencyFade;
  /** Overhead text (npc say), absent = none. */
  readonly overheadText?: string;
  /** False for npcs the player cannot attack (helpers, the glyph); absent = attackable. */
  readonly attackable?: boolean;
}

/** Hitsplat kinds by look (cache HITSPLAT configs map to these). */
export type HitsplatKind = 'damage' | 'block' | 'heal' | 'poison' | 'venom';

/** A hitsplat shown over an actor. */
export interface HitsplatView {
  readonly target: ActorKey;
  readonly kind: HitsplatKind;
  readonly value: number;
  /** True for hits the local player dealt or took (tinted vs others' splats). */
  readonly mine: boolean;
  readonly startCycle: Cycle;
}

/** A projectile in flight (docs/render.md 10.5). Positions resolve per frame from the source/target actors. */
export interface ProjectileView {
  readonly id: number;
  readonly spotAnimId: number;
  readonly source: ActorKey | null;
  readonly sourceTile: Tile;
  readonly target: ActorKey | null;
  readonly targetTile: Tile;
  readonly startCycle: Cycle;
  readonly endCycle: Cycle;
  /** Heights in full local units (V2 packet units). */
  readonly startHeight: number;
  readonly endHeight: number;
  /** Arc angle. */
  readonly slope: number;
  /** Start offset toward the target, 128 = one tile. */
  readonly progress: number;
}

/** A spotanim placed on a tile (mapanim). */
export interface MapAnimView {
  readonly id: number;
  readonly spotAnimId: number;
  readonly tile: Tile;
  readonly height: number;
  readonly startCycle: Cycle;
}

/** A synth sound to play. */
export interface SoundView {
  readonly soundId: number;
  readonly startCycle: Cycle;
  readonly loops: number;
  /** Area sound origin, null = local. */
  readonly tile: Tile | null;
  /** Area sound reach in tiles (silent beyond it); absent with a tile = audible everywhere. */
  readonly range?: number;
}

/** A loc an encounter added at runtime (walls, sand, throne). Drawn per frame, not in the static scene. */
export interface LocView {
  readonly id: number;
  readonly tile: Tile;
  readonly shape: number;
  readonly rotation: number;
  /** Loc anim (locAnim), null = the def's own anim if any. */
  readonly seq: SeqPlay | null;
}

/** A ground marker (filled tile with an optional tick count). */
export interface TileMarker {
  readonly tile: Tile;
  /** Footprint size (1 = one tile). */
  readonly size: number;
  /** CSS colour (rgba). */
  readonly color: string;
  /** Ticks shown on the tile, null = no count. */
  readonly count: number | null;
  /** Outline width in px; absent = 1. */
  readonly border?: number;
}

/** What an encounter's assists draw over the 3D view (RuneLite overlay style). */
export type OverlayItem =
  /**
   * Tile outlines (OverlayUtil.renderPolygon of each tile, stroke 2); `count` is drawn on the middle tile of the list
   * (e.g. the Wardens' next collapse row).
   */
  | { readonly kind: 'tiles'; readonly tiles: readonly Tile[]; readonly color: string; readonly id: string; readonly count?: number }
  /**
   * Text on an actor: centred on the model, or with `dy` set its baseline `dy` CSS px below the actor's ground point
   * (drawn at height 0 + `dy`),
   * pushed down below the actor's hitsplats when they would cover it. Attack timers use `dy` (0 = the feet).
   */
  | { readonly kind: 'actorText'; readonly actor: ActorKey; readonly text: string; readonly color: string; readonly dy?: number }
  /** Outline of an actor. */
  | { readonly kind: 'actorOutline'; readonly actor: ActorKey; readonly color: string }
  /** A game sprite with its top-left at the actor's ground point plus (dx, dy) CSS px, at native size. */
  | { readonly kind: 'actorIcon'; readonly actor: ActorKey; readonly sprite: number; readonly dx: number; readonly dy: number }
  /**
   * Attack timer at the actor's feet: the ticks (null = none), and under them a row of
   * game sprites trimmed to 22 px tall with `rowText` centred over them; `dy` moves the whole stack down (CSS px).
   * Pushed down below the actor's hitsplats when they would cover it.
   */
  | { readonly kind: 'actorTimer'; readonly actor: ActorKey; readonly ticks: number | null; readonly color: string; readonly icons: readonly number[]; readonly rowText: string | null; readonly rowColor: string; readonly dy?: number }
  /**
   * Inferno safespot area: each tile filled faintly (alpha 10 of 255), the area's outer edges 2 px in
   * `edge` with `edge2` dashed over them when set.
   */
  | { readonly kind: 'safeArea'; readonly tiles: readonly Tile[]; readonly edge: string; readonly edge2: string | null; readonly fill: string }
  /** A size x size square filled in `fill` with a 1 px `border`. */
  | { readonly kind: 'footprint'; readonly tile: Tile; readonly size: number; readonly fill: string; readonly border: string }
  /**
   * Add clickbox: a pie in `pie` swept
   * clockwise from 12 o'clock over `progress` (0..1, clipped to the box), then the box with a 2 px `border` over
   * `fill`. The box is the posed model's hull.
   */
  | { readonly kind: 'actorClickbox'; readonly actor: ActorKey; readonly border: string; readonly fill: string; readonly pie: string; readonly progress: number }
  /** The game's hint arrow (sprite headicons_hint) pointing down at a tile. */
  | { readonly kind: 'hintArrow'; readonly tile: Tile }
  /** Attack tiles: a world menu over a tile of the actor's footprint gets "Attack" it on top (not drawn). */
  | { readonly kind: 'attackTiles'; readonly actor: ActorKey }
  /**
   * Prayer the player needs next and in how many ticks. `exact`: a flick auto pray clicks only on 1
   * (npc-bound entries); `hold`: a standing prayer, drawn with no count, clicked 0-2 ticks after it
   * appears; `dropBetween`: auto pray turns the prayer off on ticks none of these reads 1 (Colosseum triple).
   */
  | { readonly kind: 'prayer'; readonly prayer: Prayer; readonly ticks: number; readonly color: string; readonly exact?: boolean; readonly hold?: boolean; readonly dropBetween?: boolean }
  /** Filled ground marker. */
  | ({ readonly kind: 'marker' } & TileMarker);

/** Sprite group headicons_hint (SpriteID.HEADICONS_HINT): frame 0 is the solid yellow hint arrow. */
export const HINT_ARROW_SPRITE = 441;

/** A chatbox line. */
export interface ChatLine {
  readonly kind: 'game' | 'npc' | 'system';
  readonly speaker?: string;
  readonly text: string;
  readonly tick: TickNo;
}

/** Everything the side panel, orbs and infoboxes show for the local player. */
export interface PlayerHud {
  readonly skills: SkillLevels;
  readonly prayerPoints: number;
  readonly activePrayers: readonly Prayer[];
  readonly quickPrayers: readonly Prayer[];
  readonly quickPrayersOn: boolean;
  /** 0..10000. */
  readonly runEnergy: number;
  readonly running: boolean;
  /** 0..1000 (100.0%). */
  readonly specEnergy: number;
  readonly inventory: readonly (ItemStack | null)[];
  readonly equipment: { readonly [K in EquipSlot]?: ItemStack };
  readonly weaponName: string;
  readonly combatLevel: number;
  /** Combat style button names of the current weapon (WeaponStyle.name), indexed by styleIndex. */
  readonly styles: readonly string[];
  /** Spec cost of the weapon in percent (0..100); absent = no spec. */
  readonly specCost?: number;
  readonly styleIndex: number;
  readonly autoRetaliate: boolean;
  /** Ticks until the next attack is allowed (attack timer infobox). */
  readonly attackTimer: number;
  /** Skill -> whole xp gained this tick (the game keeps xp in tenths; a drop is the change in whole xp). */
  readonly xpDrops: { readonly [K in Skill]?: number };
  /** Skill -> whole total xp (XP counter); absent = not reported. */
  readonly xpTotals?: { readonly [K in Skill]?: number };
  /** Special attack bar armed (live varp 301); absent = false. */
  readonly specArmed?: boolean;
  /** Predicted hit shown beside xp drops, null = none. */
  readonly predictedHit: number | null;
  /** Loadout unlocks (Deadeye / Mystic Vigour take the Eagle Eye / Mystic Might slots). */
  readonly unlocks: { readonly deadeyeMysticVigour: boolean };
  /** Deaths the Invincible option avoided this run; absent = 0. */
  readonly deathsAvoided?: number;
  /** Spellbook in use; absent = standard. */
  readonly spellbook?: Spellbook;
  /** Autocast selection; absent = none. */
  readonly autocast?: Autocast;
  /** Runes in the rune pouch; absent = none. */
  readonly runePouch?: readonly ItemStack[];
}

/** Boss bar state. */
export interface BossBar {
  readonly name: string;
  readonly hp: number;
  readonly maxHp: number;
  /** A second bar (Ocellus' charge meter); absent = none. */
  readonly extra?: { readonly value: number; readonly max: number };
}

/** One engine tick's complete output. */
export interface WorldSnapshot {
  readonly tick: TickNo;
  /** tick * 30. */
  readonly cycleBase: Cycle;
  /** Scene base (world SW tile of the loaded regions) for local coords. */
  readonly baseX: number;
  readonly baseY: number;
  readonly localPlayer: ActorKey;
  readonly actors: readonly ActorView[];
  readonly projectiles: readonly ProjectileView[];
  readonly mapAnims: readonly MapAnimView[];
  /** Splats added this tick (the ui keeps them alive for their duration). */
  readonly hitsplats: readonly HitsplatView[];
  /** Sounds started this tick. */
  readonly sounds: readonly SoundView[];
  /** Lines added this tick. */
  readonly chat: readonly ChatLine[];
  /** Server map flag (destination tile), null = none. */
  readonly destination: Tile | null;
  readonly hud: PlayerHud;
  readonly bossBar: BossBar | null;
  /** Encounter assists for this tick (EncounterInstance.overlay plus markTiles); absent = none. */
  readonly overlay?: readonly OverlayItem[];
  /** Locs added at runtime; absent = none. */
  readonly locs?: readonly LocView[];
  /** Static map locs removed at runtime, as locKey(tile, shape); absent = none. */
  readonly removedLocs?: readonly string[];
}

/** Key of a map loc slot: one loc per (tile, shape). */
export const locKey = (t: Tile, shape: number): string => `${t.x},${t.y},${t.plane},${shape}`;
