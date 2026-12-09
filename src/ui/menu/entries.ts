// Context menu entries in OSRS order. The top entry is the left-click action.
// World (actors under the cursor, front to back): each npc's ops 1-5, then "Walk here", then each npc's
// "Examine", then "Cancel". Inventory: iop 0-2, "Use", iop 3-4, "Examine", "Cancel" (ux.md 4: Drink /
// Empty / Use / Drop). Selecting an entry enqueues its packet stamped with the selecting press's time.

import type {
  ActorKey,
  ActorView,
  EquipSlot,
  InputSink,
  ItemStack,
  MenuContext,
  MenuEntry,
  NpcDef,
  ObjDef,
  Prayer,
  Tile,
} from '../../shared';
import { colTag } from '../draw/tags';
import { RUNE_POUCH_IDS, spellRow } from '../../shared';
import { runeLabel } from '../screens/magicSetup';

export interface MenuDeps {
  readonly input: InputSink;
  npcDef(id: number): NpcDef | undefined;
  objDef(id: number): ObjDef | undefined;
  /** Client-only chat line (examine). */
  message(text: string): void;
  /** Ctrl held at the selecting press (walk/run inversion). */
  ctrl(): boolean;
  /** frameId of the selecting press. */
  frameId(): number;
  /** Ground Markers plugin; absent or off = no tile entries. */
  readonly groundMarkers?: GroundMarkerMenu;
}

/** What the Shift tile entries do (RuneLite GroundMarkerPlugin.onMenuEntryAdded). */
export interface GroundMarkerMenu {
  on(): boolean;
  marked(tile: Tile): boolean;
  toggle(tile: Tile): void;
  label(tile: Tile): void;
  color(tile: Tile): void;
}

/** Target of the ground marker entries; ui.ts skips click feedback for it. */
export const MARKER_TARGET = 'Tile';

/**
 * Shift held over a walkable tile: "Mark Tile" / "Unmark Tile" on top (so Shift + left click marks), then
 * "Label Tile" and "Color Tile" on a marked tile (createMenuEntry -1, -2, -3). RuneLite's Color submenu is one
 * entry here that opens a picker.
 */
function markerEntries(ctx: MenuContext, deps: MenuDeps): MenuEntry[] {
  const gm = deps.groundMarkers;
  const tile = ctx.tile;
  if (!ctx.shift || !tile || !gm?.on()) return [];
  const entry = (option: string, fn: (t: Tile) => void): MenuEntry => ({ option, target: MARKER_TARGET, targetColor: 'none', select: () => fn(tile) });
  if (!gm.marked(tile)) return [entry('Mark', gm.toggle)];
  return [entry('Unmark', gm.toggle), entry('Label', gm.label), entry('Color', gm.color)];
}

/** OSRS npc "Attack" option setting: always left-click, or below "Walk here" for higher-level npcs. */
export type AttackOption = 'always' | 'depends';

const noop = (): void => {};
export const CANCEL: MenuEntry = { option: 'Cancel', target: '', targetColor: 'none', select: noop };

/** npc index of an actor key ("n12" -> 12), null for players. */
export function npcIndex(key: ActorKey): number | null {
  return key.startsWith('n') ? Number(key.slice(1)) : null;
}

/** Fallback ops when the def is not loaded: Attack as op 2 (index 1), as on most combat npcs. */
const DEFAULT_NPC_OPS: readonly (string | null)[] = [null, 'Attack', null, null, null];

function npcEntries(actor: ActorView, deps: MenuDeps): { ops: MenuEntry[]; examine: MenuEntry } | null {
  const index = npcIndex(actor.key);
  if (index === null) return null;
  const def = actor.npcId !== undefined ? deps.npcDef(actor.npcId) : undefined;
  const ops = def?.ops ?? DEFAULT_NPC_OPS;
  const base = { target: actor.name, targetColor: 'npc' as const, level: actor.combatLevel > 0 ? actor.combatLevel : undefined };
  const out: MenuEntry[] = [];
  ops.forEach((op, i) => {
    if (!op || op === 'Examine') return;
    out.push({ ...base, option: op, select: (t) => deps.input.push({ kind: 'opnpc', index, op: i + 1, t, frameId: deps.frameId() }) });
  });
  const lvl = base.level ? ` (level-${base.level})` : '';
  return { ops: out, examine: { ...base, option: 'Examine', select: () => deps.message(`${actor.name}${lvl}.`) } };
}

/**
 * Attack tiles: with the cursor on a
 * tile of a marked npc's footprint its "Attack" goes on top, unless it already is or another npc under the
 * cursor can be attacked.
 */
function attackTileEntry(ctx: MenuContext, deps: MenuDeps, byKey: ReadonlyMap<ActorKey, ActorView>, attackers: ReadonlySet<ActorKey>, first: MenuEntry | undefined): MenuEntry | null {
  const tile = ctx.tile;
  if (!tile) return null;
  for (const o of ctx.snapshot.overlay ?? []) {
    if (o.kind !== 'attackTiles') continue;
    const a = byKey.get(o.actor);
    if (!a || a.dead || a.kind !== 'npc' || a.tile.plane !== tile.plane) continue;
    if (tile.x < a.tile.x || tile.y < a.tile.y || tile.x >= a.tile.x + a.size || tile.y >= a.tile.y + a.size) continue;
    if ([...attackers].some((k) => k !== a.key)) return null;
    const attack = npcEntries(a, deps)?.ops.find((e) => e.option === 'Attack');
    if (!attack || (first?.option === 'Attack' && attackers.has(a.key))) return null;
    return attack;
  }
  return null;
}

/** Right-click menu for the 3D view. */
export function buildWorldMenu(ctx: MenuContext, deps: MenuDeps, attackOption: AttackOption = 'always'): MenuEntry[] {
  const byKey = new Map(ctx.snapshot.actors.map((a) => [a.key, a]));
  const playerLevel = ctx.snapshot.hud.combatLevel;
  const top: MenuEntry[] = [];
  const low: MenuEntry[] = [];
  const examines: MenuEntry[] = [];
  const attackers = new Set<ActorKey>();
  for (const key of ctx.actors) {
    const actor = byKey.get(key);
    if (!actor || actor.dead || actor.kind !== 'npc') continue;
    const e = npcEntries(actor, deps);
    if (!e) continue;
    for (const op of e.ops) {
      const deprioritise = attackOption === 'depends' && op.option === 'Attack' && actor.combatLevel > playerLevel;
      if (op.option === 'Attack') attackers.add(key);
      (deprioritise ? low : top).push(op);
    }
    examines.push(e.examine);
  }
  const tiled = attackTileEntry(ctx, deps, byKey, attackers, top[0]);
  if (tiled) {
    // Moved to the top, not listed twice.
    const rm = (list: MenuEntry[]): void => {
      const i = list.findIndex((e) => e.option === 'Attack' && e.target === tiled.target);
      if (i >= 0) list.splice(i, 1);
    };
    rm(top);
    rm(low);
    top.unshift(tiled);
  }
  const walk: MenuEntry[] = [];
  const tile = ctx.tile;
  if (tile) {
    walk.push({
      option: 'Walk here',
      target: '',
      targetColor: 'none',
      select: (t) => deps.input.push({ kind: 'walk', x: tile.x, y: tile.y, ctrl: deps.ctrl(), t, frameId: deps.frameId() }),
    });
  }
  return [...markerEntries(ctx, deps), ...top, ...walk, ...low, ...examines, CANCEL];
}

/**
 * World menu with a spell selected: "Cast <spell> -> <npc>" for each attackable npc under the cursor, then
 * Cancel; choosing any entry drops the selection (the client's spell target mode).
 */
export function buildCastMenu(ctx: MenuContext, deps: MenuDeps, target: { selected: number | null }): MenuEntry[] {
  const spell = target.selected;
  const name = spell !== null ? spellRow(spell)?.name ?? 'Spell' : 'Spell';
  const byKey = new Map(ctx.snapshot.actors.map((a) => [a.key, a]));
  const out: MenuEntry[] = [];
  for (const key of ctx.actors) {
    const a = byKey.get(key);
    const index = a && !a.dead && a.kind === 'npc' ? npcIndex(key) : null;
    if (!a || index === null || spell === null) continue;
    const ops = (a.npcId !== undefined ? deps.npcDef(a.npcId)?.ops : undefined) ?? DEFAULT_NPC_OPS;
    if (!ops.includes('Attack')) continue;
    out.push({
      option: 'Cast', target: `${name}${colTag('#ffffff')} -> ${colTag('#ffff00')}${a.name}`, targetColor: 'spell',
      level: a.combatLevel > 0 ? a.combatLevel : undefined,
      select: (t) => {
        target.selected = null;
        deps.input.push({ kind: 'cast', spell, index, t, frameId: deps.frameId() });
      },
    });
  }
  return [...out, { ...CANCEL, select: () => (target.selected = null) }];
}

/** Chat lines for a pouch's runes ("Open" shows its storage; the wiki lists up to 16,000 of each rune). */
export function pouchLines(pouch: readonly ItemStack[], deps: Pick<MenuDeps, 'objDef'>): string[] {
  if (pouch.length === 0) return ['Your rune pouch is empty.'];
  return pouch.map((s) => `${s.qty.toLocaleString('en-US')} x ${deps.objDef(s.id)?.name ?? runeLabel(s.id)}`);
}

/** Inventory slot menu; `pouch` = the rune pouch's runes, shown by a pouch's "Open" instead of a packet. */
export function buildInventoryMenu(
  slot: number, stack: ItemStack, deps: MenuDeps, onUse: (slot: number) => void = noop, pouch: readonly ItemStack[] = [],
): MenuEntry[] {
  const def = deps.objDef(stack.id);
  const name = def?.name ?? `Item ${stack.id}`;
  const iops = def?.iops ?? [null, null, null, null, 'Drop'];
  const base = { target: name, targetColor: 'item' as const };
  const op = (i: number): MenuEntry[] => {
    const label = iops[i];
    if (!label) return [];
    if (label === 'Open' && RUNE_POUCH_IDS.has(stack.id)) {
      return [{ ...base, option: label, select: () => pouchLines(pouch, deps).forEach((l) => deps.message(l)) }];
    }
    return [{ ...base, option: label, select: (t) => deps.input.push({ kind: 'inv', slot, obj: stack.id, op: i, t, frameId: deps.frameId() }) }];
  };
  const use: MenuEntry = { ...base, option: 'Use', select: () => onUse(slot) };
  const examine: MenuEntry = { ...base, option: 'Examine', select: () => deps.message(`${name}.`) };
  return [...op(0), ...op(1), ...op(2), use, ...op(3), ...op(4), examine, CANCEL];
}

/** Worn item menu (equipment tab). */
export function buildEquipmentMenu(slot: EquipSlot, stack: ItemStack, deps: MenuDeps): MenuEntry[] {
  const name = deps.objDef(stack.id)?.name ?? `Item ${stack.id}`;
  const base = { target: name, targetColor: 'item' as const };
  return [
    { ...base, option: 'Remove', select: (t) => deps.input.push({ kind: 'unequip', slot, t, frameId: deps.frameId() }) },
    { ...base, option: 'Examine', select: () => deps.message(`${name}.`) },
    CANCEL,
  ];
}

/** "protect_from_magic" -> "Protect from Magic". */
export function prayerName(p: Prayer): string {
  const small = new Set(['from', 'of']);
  return p
    .split('_')
    .map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

/** Prayer book button menu. */
export function buildPrayerMenu(prayer: Prayer, active: boolean, deps: MenuDeps): MenuEntry[] {
  return [
    {
      option: active ? 'Deactivate' : 'Activate',
      target: prayerName(prayer),
      targetColor: 'item',
      select: (t) => deps.input.push({ kind: 'prayer', prayer, t, frameId: deps.frameId() }),
    },
    CANCEL,
  ];
}

/** A one-option entry for client buttons and orbs. */
export function simpleEntry(option: string, select: (t: number) => void, target = ''): MenuEntry {
  return { option, target, targetColor: target ? 'item' : 'none', select };
}

/** OSRS combat level colour of an npc relative to the player (green lower, yellow equal, red higher). */
export function levelColor(playerLevel: number, npcLevel: number): string {
  const d = npcLevel - playerLevel;
  if (d > 9) return '#ff0000';
  if (d > 6) return '#ff3000';
  if (d > 3) return '#ff7000';
  if (d > 0) return '#ffb000';
  if (d === 0) return '#ffff00';
  if (d >= -3) return '#c0ff00';
  if (d >= -6) return '#80ff00';
  if (d >= -9) return '#40ff00';
  return '#00ff00';
}

/** Colour of a menu target. */
export const TARGET_COLORS: Readonly<Record<MenuEntry['targetColor'], string>> = {
  npc: '#ffff00',
  item: '#ff9040',
  player: '#ffffff',
  spell: '#00ff00',
  none: '#ffffff',
};

/** "Attack TzTok-Jad  (level-702)" without colours (the client puts two spaces before the level). */
export function entryText(e: MenuEntry): string {
  return [e.option, e.target].filter(Boolean).join(' ') + (e.level ? `  (level-${e.level})` : '');
}

/**
 * The client's menu option text with colour tags: option (drawn in the row colour), then the target in its
 * colour and the level in the combat-difference colour (name + levelTag + " " + " (level-N)").
 */
export function menuText(e: MenuEntry, playerLevel: number): string {
  if (!e.target) return e.option;
  const level = e.level ? `${colTag(levelColor(playerLevel, e.level))}  (level-${e.level})` : '';
  return `${e.option} ${colTag(TARGET_COLORS[e.targetColor])}${e.target}${level}`;
}
