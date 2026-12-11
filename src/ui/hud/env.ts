// What every HUD panel draws with and reads from.

import type { Assets, InputSink, Renderer, SettingsStore, SideTab, WeaponStyle, WorldSnapshot } from '../../shared';
import type { SpriteCache } from '../draw/sprites';
import type { TextRenderer } from '../draw/text';
import type { MenuDeps, UseTarget } from '../menu/entries';
import type { Rect } from '../menu/contextMenu';
import type { HudLayout } from './layout';
import type { HudPredictor } from './predict';

export interface HudEnv {
  readonly assets: Assets;
  readonly renderer: Renderer;
  readonly sprites: SpriteCache;
  readonly text: TextRenderer;
  readonly settings: SettingsStore;
  readonly input: InputSink;
  readonly menuDeps: MenuDeps;
  layout(): HudLayout;
  /** Latest snapshot (null before the first frame). */
  snapshot(): WorldSnapshot | null;
  /** Side panel tab state. */
  readonly tabs: { active: SideTab; open: boolean };
  /** Chat line added by the client (examine, notices). */
  clientMessage(text: string): void;
  /** Button states changed on the press, before the server's tick (predict.ts). */
  readonly predict: HudPredictor;
  /** Lumbridge Home Teleport: straight back to the boss select screen. */
  homeTeleport(): void;
  /** Weapon category of an item (combat tab icons and button slots); absent = unknown. */
  weaponCategory?(objId: number): string | null;
  /** Combat style buttons of an item's weapon (hover text); absent or null = unknown. */
  weaponStyles?(objId: number): readonly WeaponStyle[] | null;
  /** Pointer in ui units (hover looks); absent or null = not over the game. */
  mouse?(): { readonly x: number; readonly y: number } | null;
  /** Spell picked in the spellbook, waiting for a target click (client state); absent = never. */
  readonly spellTarget?: { selected: number | null };
  /** Inventory item picked with Use, waiting for a target click (client state); absent = never. */
  readonly useTarget?: UseTarget;
}

/** Vector stand-in for the stone interface look (used until sprites load, and for plain boxes). */
export function stoneBox(ctx: CanvasRenderingContext2D, r: Rect, alpha = 1, pressed = false): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = pressed ? '#6e2a1c' : '#3e3529';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#1b1712';
  ctx.lineWidth = 1;
  ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  ctx.strokeStyle = pressed ? '#9b3c26' : '#5a4e3c';
  ctx.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
  ctx.restore();
}

/** OSRS colours used across the HUD. */
export const COLORS = {
  orange: '#ff981f',
  yellow: '#ffff00',
  white: '#ffffff',
  green: '#00ff00',
  red: '#ff0000',
  chatText: '#000000',
  chatGame: '#000000',
  chatNpc: '#0000ff',
} as const;

/** Orb number colour: green full -> yellow -> orange -> red as it falls (client orb text). */
export function orbTextColor(fraction: number): string {
  if (fraction >= 0.75) return '#00ff00';
  if (fraction >= 0.5) return '#ffff00';
  if (fraction >= 0.25) return '#ff981f';
  return '#ff0000';
}

/** Inventory stack number colour and text (yellow < 100k, white "K" < 10M, green "M"). */
export function stackLabel(qty: number): { text: string; color: string } {
  if (qty < 100_000) return { text: String(qty), color: '#ffff00' };
  if (qty < 10_000_000) return { text: `${Math.floor(qty / 1000)}K`, color: '#ffffff' };
  return { text: `${Math.floor(qty / 1_000_000)}M`, color: '#00ff80' };
}
