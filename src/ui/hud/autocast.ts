// Combat tab autocast: on a staff, the two "Spell" buttons (defensive with the shield on top, normal below)
// fill the right column beside the stacked styles (interface 593:22-31 as script 7593 sizes them); a press
// opens the spell choice (interface 201's role) over the tab, listing what the staff can autocast from the book.

import { autocastSpells, spellRow, type MenuEntry, type PlayerHud } from '../../shared';
import { AUTOCAST_SHIELD, TAB_ICON } from '../draw/ids';
import type { Rect } from '../menu/contextMenu';
import { CANCEL, simpleEntry } from '../menu/entries';
import { COLORS, stoneBox, type HudEnv } from './env';
import { inside } from './layout';

/** Open spell choice: which button opened it. */
export const autocastPick: { defensive: boolean | null } = { defensive: null };

/** 593:22 at x 99 y 45 (71x104): 593:23 defensive 71x50 at its top, 593:28 normal 71x50 at its bottom. */
export function autocastRects(c: Rect): { defensive: Rect; offensive: Rect } {
  const x = c.x + 99, y = c.y + 45;
  return { defensive: { x, y, w: 71, h: 50 }, offensive: { x, y: y + 54, w: 71, h: 50 } };
}

/** Spells this hud's weapon can autocast from its book; [] = no autocast buttons. */
export function autocastList(hud: PlayerHud, category: string | null): number[] {
  return autocastSpells(hud.equipment.weapon?.id, category, hud.spellbook ?? 'standard');
}

/** The autocast in use on this weapon, or null (a style button is in use). */
export function activeAutocast(hud: PlayerHud, category: string | null): NonNullable<PlayerHud['autocast']> | null {
  return hud.autocast && autocastList(hud, category).includes(hud.autocast.spell) ? hud.autocast : null;
}

const pickRect = (c: Rect, i: number): Rect => ({ x: c.x + 12 + (i % 5) * 34, y: c.y + 30 + Math.floor(i / 5) * 30, w: 24, h: 24 });
const pickCancel = (c: Rect): Rect => ({ x: c.x + c.w / 2 - 30, y: c.y + c.h - 30, w: 60, h: 22 });

export function drawAutocastButtons(ctx: CanvasRenderingContext2D, env: HudEnv, hud: PlayerHud, c: Rect, category: string | null, box: (r: Rect, on: boolean) => void): void {
  if (autocastList(hud, category).length === 0) return;
  const a = activeAutocast(hud, category);
  const r = autocastRects(c);
  for (const [rect, def] of [[r.defensive, true], [r.offensive, false]] as const) {
    const on = a !== null && a.defensive === def;
    box(rect, on);
    // 32x36 icon box centred (+14,-7 defensive, +1,-3 normal), the shield's 36x36 at -16,0; the book icon
    // until a spell is picked.
    const icon = on ? (spellRow(a.spell)?.sprite ?? TAB_ICON.spellbook) : TAB_ICON.spellbook;
    if (def) drawCentred(ctx, env, AUTOCAST_SHIELD, rect.x + rect.w / 2 - 16, rect.y + rect.h / 2);
    drawCentred(ctx, env, icon, rect.x + rect.w / 2 + (def ? 14 : 1), rect.y + rect.h / 2 - (def ? 7 : 3));
    env.text.draw(ctx, 'Spell', rect.x + rect.w / 2, rect.y + rect.h - 5, COLORS.orange, { font: 'p11', align: 'center' });
  }
}

function drawCentred(ctx: CanvasRenderingContext2D, env: HudEnv, id: number, cx: number, cy: number): void {
  const s = env.sprites.sprite(id);
  if (s) env.sprites.draw(ctx, id, Math.round(cx - s.maxWidth / 2), Math.round(cy - s.maxHeight / 2));
}

/** The spell choice over the combat tab. */
export function drawAutocastPick(ctx: CanvasRenderingContext2D, env: HudEnv, hud: PlayerHud, c: Rect, category: string | null): void {
  env.text.draw(ctx, autocastPick.defensive ? 'Choose a defensive spell' : 'Choose a spell', c.x + c.w / 2, c.y + 16, COLORS.orange, { font: 'b12', align: 'center' });
  const list = autocastList(hud, category);
  env.assets.require({ sprites: list.flatMap((id) => [spellRow(id)?.sprite ?? -1, spellRow(id)?.spriteOff ?? -1]).filter((s) => s >= 0), textures: false }).catch(() => {});
  list.forEach((id, i) => {
    const row = spellRow(id)!;
    const b = pickRect(c, i);
    const on = hud.skills.magic.current >= row.level;
    if (!env.sprites.draw(ctx, on ? row.sprite : row.spriteOff, b.x, b.y)) env.text.draw(ctx, row.name.slice(0, 3), b.x + 12, b.y + 16, COLORS.orange, { font: 'p11', align: 'center' });
  });
  const cr = pickCancel(c);
  stoneBox(ctx, cr);
  env.text.draw(ctx, 'Cancel', cr.x + cr.w / 2, cr.y + 15, COLORS.orange, { font: 'p11', align: 'center' });
}

/** Menu entries on the combat tab for the autocast buttons and the open choice; null = not ours. */
export function autocastEntries(env: HudEnv, hud: PlayerHud, c: Rect, x: number, y: number, category: string | null): readonly MenuEntry[] | null {
  const list = autocastList(hud, category);
  if (autocastPick.defensive !== null) {
    const defensive = autocastPick.defensive;
    if (inside(pickCancel(c), x, y)) return [simpleEntry('Cancel', () => (autocastPick.defensive = null)), CANCEL];
    const i = list.findIndex((_, k) => inside(pickRect(c, k), x, y));
    if (i < 0) return [];
    const row = spellRow(list[i]!)!;
    return [
      {
        option: 'Choose', target: row.name, targetColor: 'spell',
        select: (t) => {
          autocastPick.defensive = null;
          env.input.push({ kind: 'autocast', spell: row.id, defensive, t, frameId: env.menuDeps.frameId() });
        },
      },
      CANCEL,
    ];
  }
  if (list.length === 0) return null;
  const r = autocastRects(c);
  for (const [rect, def] of [[r.defensive, true], [r.offensive, false]] as const) {
    if (inside(rect, x, y)) return [simpleEntry(def ? 'Defensive Autocast' : 'Autocast', () => (autocastPick.defensive = def)), CANCEL];
  }
  return null;
}
