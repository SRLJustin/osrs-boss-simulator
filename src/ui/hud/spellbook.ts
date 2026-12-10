// Spellbook tab: the hud's book (cache rows, src/shared/spells.ts) in its game order, each spell's on sprite
// when the level and runes allow it, else its off sprite. A combat spell the sim casts is selected on click
// (the world menu then offers "Cast <spell> -> <npc>"); a Greater thrall or Death Charge casts at once (no
// target); the book's home teleport returns to the boss select screen at once, with no cast; every other spell says it is
// not in the sim.

import { castProblem, COMBAT_SPELLS, runeSupply, SELF_CAST_SPELLS, SPELLBOOK_ROWS, type MenuEntry, type PlayerHud, type Spellbook, type SpellRow } from '../../shared';
import type { Rect } from '../menu/contextMenu';
import { CANCEL } from '../menu/entries';
import { COLORS, type HudEnv } from './env';
import { inside } from './layout';

/** Spell sprites (RuneLite SpriteID SPELL_LUMBRIDGE_HOME_TELEPORT and its _DISABLED). */
export const HOME_TELE_SPRITE = 356;
export const HOME_TELE_SPRITE_OFF = 406;
export const HOME_TELE_NAME = 'Lumbridge Home Teleport';
const ICON = 24;

/** Columns per book: the game's unfiltered grids (standard 7 x 10, ancient 4 x 7); lunar and arceuus UNVERIFIED. */
const COLUMNS: { readonly [K in Spellbook]: number } = { standard: 7, ancient: 4, lunar: 5, arceuus: 6 };

/** Spell i's 24 x 24 icon box in the content rect: an even grid over the tab. */
export function spellRect(c: Rect, book: Spellbook, i: number): Rect {
  const cols = COLUMNS[book];
  const rows = Math.ceil(SPELLBOOK_ROWS[book].length / cols);
  const cw = Math.floor(c.w / cols), ch = Math.min(Math.floor((c.h - 4) / rows), 40);
  return { x: c.x + Math.floor(i % cols) * cw + Math.floor((cw - ICON) / 2), y: c.y + 4 + Math.floor(i / cols) * ch + Math.floor((ch - ICON) / 2), w: ICON, h: ICON };
}

/** The home teleport's box (the first spell of the standard book). */
export const homeTeleRect = (c: Rect): Rect => spellRect(c, 'standard', 0);

const bookOf = (hud: PlayerHud | null | undefined): Spellbook => hud?.spellbook ?? 'standard';
const isHome = (r: SpellRow): boolean => r.name.endsWith('Home Teleport');

/** Level and runes allow it (the game's on sprite); a spell with no runes needs only the level. */
export function spellUsable(hud: PlayerHud, r: SpellRow): boolean {
  if (isHome(r)) return true;
  return castProblem(r, hud.skills.magic.current, runeSupply(hud.equipment, hud.inventory, hud.runePouch ?? []), hud.equipment) === null;
}

let requested: Spellbook | null = null;

export function drawSpellbook(ctx: CanvasRenderingContext2D, env: HudEnv, c: Rect, hud?: PlayerHud): void {
  const book = bookOf(hud);
  const rows = SPELLBOOK_ROWS[book];
  if (requested !== book) {
    requested = book;
    env.assets.require({ sprites: rows.flatMap((r) => [r.sprite, r.spriteOff]), textures: false }).catch(() => (requested = null));
  }
  const selected = env.spellTarget?.selected ?? null;
  rows.forEach((r, i) => {
    const b = spellRect(c, book, i);
    const on = hud ? spellUsable(hud, r) : isHome(r);
    if (!env.sprites.draw(ctx, on ? r.sprite : r.spriteOff, b.x, b.y)) {
      env.text.draw(ctx, r.name.slice(0, 3), b.x + b.w / 2, b.y + 16, on ? COLORS.green : COLORS.orange, { font: 'p11', align: 'center' });
    }
    if (r.id === selected) {
      ctx.strokeStyle = COLORS.white;
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x - 1.5, b.y - 1.5, b.w + 3, b.h + 3);
    }
  });
}

/** Left click: home teleport goes to the boss select screen; a castable combat spell is selected for a target. */
export function spellbookEntries(env: HudEnv, c: Rect, x: number, y: number, hud?: PlayerHud): readonly MenuEntry[] {
  const book = bookOf(hud);
  const i = SPELLBOOK_ROWS[book].findIndex((_, k) => inside(spellRect(c, book, k), x, y));
  const r = SPELLBOOK_ROWS[book][i];
  if (!r) return [];
  const base = { option: 'Cast', target: r.name, targetColor: 'spell' as const };
  if (isHome(r)) return [{ ...base, select: () => env.homeTeleport() }, CANCEL];
  if (SELF_CAST_SPELLS.has(r.id)) return [{ ...base, select: (t) => env.input.push({ kind: 'spell', spell: r.id, t, frameId: env.menuDeps.frameId() }) }, CANCEL];
  if (!COMBAT_SPELLS.has(r.id)) return [{ ...base, select: () => env.clientMessage('That spell is not in the sim.') }, CANCEL];
  return [
    {
      ...base,
      select: () => {
        if (hud && hud.skills.magic.current < r.level) return env.clientMessage('Your Magic level is not high enough for this spell.');
        if (env.spellTarget) env.spellTarget.selected = env.spellTarget.selected === r.id ? null : r.id;
        if (env.useTarget) env.useTarget.selected = null;
      },
    },
    CANCEL,
  ];
}
