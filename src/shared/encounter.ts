// What a content module (src/content/<boss>) implements, and the commands the engine gives it.

import type { AssetManifest, Assets } from './cache';
import type { CombatStyle, Loadout, OverheadIcon, Prayer } from './game';
import type { HitSpec, NpcSpawn, NpcState, World } from './engine';
import type { InputPacket } from './input';
import type { OverlayItem } from './scene';
import type { ActorRef, Tile, TickNo } from './types';

/** A loc an encounter adds at runtime. Collision follows the loc def (interact type, size, shape). */
export interface DynamicLoc {
  readonly id: number;
  readonly tile: Tile;
  readonly shape: number;
  readonly rotation: number;
}

/** Projectile flight fields shared by actor and tile projectiles; cycles are from now. */
interface Flight {
  readonly spotAnimId: number;
  readonly source: ActorRef;
  readonly sourceTile: Tile;
  readonly startCycle: number;
  readonly endCycle: number;
  readonly startHeight: number;
  readonly endHeight: number;
  readonly slope: number;
  readonly progress: number;
}

/** One option in the encounter modal (Preparation / Mechanics / Assists). */
export type EncounterOptionDef =
  | { readonly kind: 'toggle'; readonly id: string; readonly section: OptionSection; readonly label: string; readonly help?: string; readonly default: boolean }
  | { readonly kind: 'choice'; readonly id: string; readonly section: OptionSection; readonly label: string; readonly help?: string; readonly choices: readonly string[]; readonly default: string };

export type OptionSection = 'preparation' | 'mechanics' | 'assists';

/** Chosen option values by id. */
export type EncounterOptions = Readonly<Record<string, boolean | string>>;

/** Option ids the engine reads for every encounter (absent = off, so tests start plain). */
export const SETUP_OPTION = { prepot: 'prepot', quickPrayers: 'quickPrayersOn', invincible: 'invincible', onTask: 'onSlayerTask' } as const;

/**
 * Setup options every encounter lists: recorded players start boosted and praying, and a practice run keeps
 * going through mistakes (those on by default); "On slayer task" is off, so a slayer helmet counts only when set.
 */
export const SETUP_OPTIONS: readonly EncounterOptionDef[] = [
  { kind: 'toggle', id: SETUP_OPTION.prepot, section: 'preparation', label: 'Auto-Prepot', help: "Start boosted by one dose of each boosting potion in the setup's inventory.", default: true },
  { kind: 'toggle', id: SETUP_OPTION.quickPrayers, section: 'preparation', label: 'Quick prayers on', help: "Start with the setup's quick prayers on.", default: true },
  { kind: 'toggle', id: SETUP_OPTION.invincible, section: 'preparation', label: 'Invincible', help: 'Hits still land, but a hit that would kill you resets you to full hitpoints and the fight goes on.', default: true },
  { kind: 'toggle', id: SETUP_OPTION.onTask, section: 'preparation', label: 'On slayer task', help: 'The boss counts as your slayer task: a slayer helmet or black mask gives its bonus.', default: false },
];

/**
 * Assist option id of the prayer helper. An encounter whose overlay draws no 'prayer' item gets the engine's,
 * built from the queued hits whose prayer is read on a later tick; only false turns it off.
 */
export const PRAYER_HELPER_OPTION = 'ovPrayer';

/** Option id of auto pray (src/engine/autopray.ts); the app clicks the prayer helper's prayers while it is true. */
export const AUTO_PRAY_OPTION = 'autoPray';

/** Auto pray, added to every encounter's helpers by the setup screen (withAutoPray); off by default. */
export const AUTO_PRAY: EncounterOptionDef = {
  kind: 'toggle', id: AUTO_PRAY_OPTION, section: 'assists', label: 'Auto pray', default: false,
  help: "Prayer overlay auto pray: clicks the prayer helper's prayers for you, each at a random tick of its window, flicks on their 1.",
};

/** The encounter's info with Auto pray in its helpers (once). */
export function withAutoPray(info: EncounterInfo): EncounterInfo {
  return info.options.some((o) => o.id === AUTO_PRAY_OPTION) ? info : { ...info, options: [...info.options, AUTO_PRAY] };
}

/** The setup options the page shows: without helpers, no 'assists' option and no Auto pray. */
export function visibleOptions(info: EncounterInfo, helpers: boolean): EncounterInfo {
  return helpers ? withAutoPray(info) : { ...info, options: info.options.filter((o) => o.section !== 'assists') };
}

/**
 * Option values that switch every helper off: each 'assists' option (toggle false, choice its 'Off' choice, else
 * its first) and Auto pray. Explicit values, since an absent prayer helper reads as on.
 */
export function helperValuesOff(info: EncounterInfo): EncounterOptions {
  const off: Record<string, boolean | string> = { [AUTO_PRAY_OPTION]: false };
  for (const o of info.options) if (o.section === 'assists') off[o.id] = o.kind === 'toggle' ? false : o.choices.includes('Off') ? 'Off' : o.choices[0]!;
  return off;
}

/** The options a fight runs with: without helpers, `options` over the helper-off values. */
export function fightOptions(info: EncounterInfo, options: EncounterOptions, helpers: boolean): EncounterOptions {
  return helpers ? options : { ...options, ...helperValuesOff(info) };
}

/**
 * Assist option id of the attack tiles: the
 * engine marks every live boss npc with an 'attackTiles' item while it is true.
 */
export const ATTACK_TILES_OPTION = 'ovAttackTiles';

/** Attack colours of the inferno helper: normal, and on the last tick to switch (ticks 1). */
export function attackColor(style: 'unknown' | 'melee' | 'ranged' | 'magic', ticks: number): string {
  const c = { unknown: ['#ffffff', '#808080'], melee: ['#ffc800', '#ff0000'], ranged: ['#00ff00', '#008000'], magic: ['#00ffff', '#0000ff'] }[style];
  return c[ticks === 1 ? 1 : 0]!;
}

/** Practice panel phase jump / Actions menu entry. */
export interface PracticeAction {
  readonly id: string;
  readonly label: string;
  readonly kind: 'phase' | 'action';
}

/** One entry of an encounter's variant chooser (Ocellus Phase 1 / Phase 4). */
export interface EncounterVariant {
  /** Value the start request carries in the chooser's option id. */
  readonly value: string;
  readonly label: string;
  /** Line under the label in the chooser. */
  readonly help?: string;
  /** Setup screen subtitle for this variant; absent = label, then info.subtitle. */
  readonly subtitle?: string;
  /** Key that picks it in the chooser (a single character). */
  readonly key: string;
  /** Presets the setup offers for this variant; each is also in info.presets. */
  readonly presets: readonly Loadout[];
  /** Option ids the setup leaves out for this variant (they keep their defaults). */
  readonly hide?: readonly string[];
}

/** A chooser shown before the setup screen: the pick sets one option and narrows the presets and options. */
export interface EncounterVariants {
  /** Option id set to the chosen variant's value; not listed in info.options. */
  readonly optionId: string;
  /** Chooser heading, e.g. "Choose a phase". */
  readonly title: string;
  readonly list: readonly EncounterVariant[];
}

/** Static description for the lobby, encounters dialog and modal. */
export interface EncounterInfo {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly wikiUrl: string;
  readonly tags: readonly string[];
  /** Npc shown in the lobby. */
  readonly lobbyNpcId: number;
  /**
   * A loc drawn over the lobby npc, centred on it and turned to face the spawn, on its def's anim: for a boss
   * drawn as locs (Great Olm), whose npc is an invisible pick box.
   */
  readonly lobbyLocId?: number;
  readonly options: readonly EncounterOptionDef[];
  readonly presets: readonly Loadout[];
  readonly practice: readonly PracticeAction[];
  /** Variant chooser shown before the setup screen (docs/adding-a-boss.md 4); absent = straight to the setup. */
  readonly variants?: EncounterVariants;
}

/** Commands an encounter may issue; the engine records them into the snapshot. Cycle delays are from now. */
export interface EncounterContext {
  readonly world: World;
  readonly assets: Assets;
  readonly options: EncounterOptions;
  readonly now: TickNo;
  spawnNpc(spawn: NpcSpawn): NpcState;
  despawnNpc(npc: NpcState): void;
  /** Teleport or place the player (fight start, phase jump). */
  placePlayer(tile: Tile): void;
  /** Action seq on an actor; delay in cycles. */
  playSeq(actor: ActorRef, seqId: number, delayCycles?: number): void;
  spotAnim(actor: ActorRef, spotAnimId: number, height: number, delayCycles?: number): void;
  mapAnim(tile: Tile, spotAnimId: number, height: number, delayCycles?: number): void;
  projectile(p: Flight & { readonly target: ActorRef }): void;
  /** Projectile that lands on a tile (MejJak lava). */
  projectileToTile(p: Flight & { readonly targetTile: Tile }): void;
  sound(soundId: number, delayCycles?: number): void;
  /** Area sound at a tile, heard within `range` tiles. */
  soundAt(tile: Tile, soundId: number, range: number, delayCycles?: number): void;
  /** Queue an attack; prayer, roll and cap are resolved by the engine (HitSpec). */
  queueHit(hit: HitSpec): void;
  /** Like queueHit, but dropped when cancelIf() is true at prayerTick (after that tick's packets). */
  queueHitIf(hit: HitSpec, cancelIf: () => boolean): void;
  heal(npc: NpcState, amount: number, showSplat: boolean): void;
  /** Fixed damage on an npc now (hitsplat, onHit, death), no roll. */
  damageNpc(npc: NpcState, amount: number, source: ActorRef): void;
  setNpcHp(npc: NpcState, hp: number): void;
  /** Naive npc step toward a tile (docs/engine.md 4), respecting collision. Returns true if it moved. */
  stepToward(npc: NpcState, tile: Tile): boolean;
  /** Move an npc ignoring collision: 'walk' / 'run' lerp, 'teleport' snaps. */
  moveNpc(npc: NpcState, tile: Tile, mode: 'walk' | 'run' | 'teleport'): void;
  /** Face an actor (also while moving); null = reset: the npc keeps its current angle (docs/facing.md 2). */
  face(npc: NpcState, target: ActorRef | null): void;
  /** Face the centre of a tile; re-aimed whenever it stands. Instant = snap, no turn. */
  faceTile(npc: NpcState, tile: Tile, instant?: boolean): void;
  /** Face an angle (JAU11, 0 south, 512 west, 1024 north, 1536 east). Instant = snap, no turn. */
  faceAngle(npc: NpcState, angle: number, instant?: boolean): void;
  setTarget(npc: NpcState, target: ActorRef | null): void;
  message(text: string, kind?: 'game' | 'npc', speaker?: string): void;
  /** Overhead text on an npc for a few ticks plus a chat line. */
  say(npc: NpcState, text: string): void;
  /** Heal the player, capped at base hitpoints (or the modifyPlayer cap). */
  healPlayer(amount: number, showSplat: boolean): void;
  drainPrayer(points: number): void;
  /** Kill the player now (the death table shows `reason`). */
  killPlayer(reason: string): void;
  /** Turn a prayer off and refuse it until (inclusive) untilTick, saying `message` on each refusal. */
  disablePrayer(prayer: Prayer, untilTick: TickNo, message: string): void;
  /** The player's next attack up to untilTick hits its max (when it hits). */
  boostNextPlayerHit(untilTick: TickNo): void;
  /** End the player's attack cooldown: their next attack can fire this tick. */
  readyPlayerAttack(): void;
  /**
   * Root the player through untilTick (inclusive), replacing any hold: no steps, the route dropped. `stun` also
   * stops attacks, refuses move / attack clicks and ends the interaction (Verzik's body slam; a web roots only).
   * A past tick releases.
   */
  holdPlayer(untilTick: TickNo, stun: boolean): void;
  /** Fight-wide player modifiers (Colosseum Frailty and Myopia). */
  modifyPlayer(m: { readonly maxHitpoints?: number; readonly attackRangeDelta?: number }): void;
  /** Mark tiles for the assists overlay until untilTick. */
  markTiles(tiles: readonly Tile[], kind: 'danger' | 'safe', untilTick: TickNo): void;
  /** Runtime collision: block or free a tile for movement. */
  setBlocked(tile: Tile, blocked: boolean): void;
  /** Add a loc (drawn and colliding); one loc per (tile, shape) replaces the old one. */
  addLoc(loc: DynamicLoc): void;
  /** Remove the loc at (tile, shape): one added at runtime or one of the map. */
  removeLoc(tile: Tile, shape: number): void;
  /** Play a seq on the added loc at a tile (any shape). */
  locAnim(tile: Tile, seqId: number, delayCycles?: number): void;
  /** Client varbit (kept for the ui and debug). */
  setVarbit(id: number, value: number): void;
  /** Overhead prayer icon on an npc (headicon), null = none. Shown only; damage rules stay the controller's. */
  setNpcOverhead(npc: NpcState, icon: OverheadIcon | null): void;
  /**
   * Fade an npc's whole model from one transparency to another (0 opaque .. 255 invisible) over durationCycles,
   * starting delayCycles from now; it holds `to` until the next fade.
   */
  fadeNpc(npc: NpcState, from: number, to: number, delayCycles: number, durationCycles: number): void;
  /** A second bar under the boss bar (Ocellus' charge meter), null = none. */
  setBossBarExtra(extra: { readonly value: number; readonly max: number } | null): void;
}

/** Per-npc AI, called in npc index order in the npc phase. */
export interface NpcController {
  tick(npc: NpcState, ctx: EncounterContext): void;
  /** A hit landed on this npc (after hp changed); hpBefore for threshold rules, source for retaliation. */
  onHit?(npc: NpcState, damage: number, hpBefore: number, ctx: EncounterContext, source: ActorRef): void;
  /** Change an incoming hit before it lands (deflect, reduction); returns the damage to apply. */
  modifyIncoming?(npc: NpcState, hit: { readonly source: ActorRef; readonly style: CombatStyle; readonly damage: number }, ctx: EncounterContext): number;
  onDeath?(npc: NpcState, ctx: EncounterContext): void;
}

/** One running fight. */
export interface EncounterInstance {
  /** Step 1 of the tick: arena timers, scripted events. */
  onTickStart?(ctx: EncounterContext): void;
  /** Controller for an npc it spawned. */
  controller(npc: NpcState): NpcController | undefined;
  status(ctx: EncounterContext): 'running' | 'won' | 'lost';
  /** Practice panel / Actions menu. */
  practice?(actionId: string, ctx: EncounterContext): void;
  /** A packet before the engine applies it; true = consumed (not applied). */
  onPacket?(packet: InputPacket, ctx: EncounterContext): boolean;
  /** A hit landed on the player (after hp changed). */
  onPlayerHit?(damage: number, label: string, ctx: EncounterContext): void;
  /** The player attacked an npc this tick (the tick of their attack animation); `spell` = a cast's spell obj id. */
  onPlayerAttack?(target: NpcState, ctx: EncounterContext, spell?: number): void;
  /** Assist overlay for this tick, built after the tick into WorldSnapshot.overlay. */
  overlay?(world: World): readonly OverlayItem[];
  /**
   * Where the fight's start camera looks while no npc is up (a boss that rises later: the Great Olm); `height` =
   * units above the tile kept in view (default 96 per tile of size).
   */
  cameraTarget?(): { readonly tile: Tile; readonly size: number; readonly height?: number } | null;
}

/** A content module's export. */
export interface Encounter {
  readonly info: EncounterInfo;
  /** Regions to load and draw. */
  regions(options: EncounterOptions): readonly number[];
  /** Planes to draw; absent = [0]. */
  planes?(options: EncounterOptions): readonly number[];
  /** Everything to preload before start (npcs, seqs, spotanims, regions, sounds via seqs). */
  assets(options: EncounterOptions): AssetManifest;
  /** Spawn and place everything for tick 0. */
  create(ctx: EncounterContext): EncounterInstance;
}
