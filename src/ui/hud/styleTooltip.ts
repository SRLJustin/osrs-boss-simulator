// Hover text of a combat style button: one bracketed line each for the stance, the attack type (melee only) and
// the skill the style trains, e.g. "(Aggressive)", "(Crush)", "(Strength XP)" on a Pummel.
// Skills per stance: WIKI Combat_Options (Controlled shares the XP, Longrange splits it with Defence). The line
// wording and leaving the attack type off ranged and magic styles are UNVERIFIED for those; the melee form is
// the game's.

import type { Rect } from '../menu/contextMenu';
import type { WeaponStyle } from '../../shared';

const MELEE_XP: { readonly [stance: string]: string } = {
  accurate: 'Attack XP',
  aggressive: 'Strength XP',
  defensive: 'Defence XP',
  controlled: 'Shared XP',
};

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The tooltip lines of a style button, [] for a style that has none. */
export function styleTooltipLines(style: WeaponStyle): string[] {
  const stance = cap(style.stance);
  if (style.style === 'melee') {
    const xp = MELEE_XP[style.stance];
    return style.meleeType && xp ? [stance, cap(style.meleeType), xp].map((t) => `(${t})`) : [];
  }
  if (style.style === 'ranged' || style.style === 'magic') {
    if (!['accurate', 'rapid', 'longrange'].includes(style.stance)) return [];
    const skill = style.style === 'ranged' ? 'Ranged XP' : 'Magic XP';
    return [stance, skill, ...(style.stance === 'longrange' ? ['Defence XP'] : [])].map((t) => `(${t})`);
  }
  return [];
}

/** The game's interface tooltip: black on pale yellow. */
export const STYLE_TOOLTIP_COLORS = { fill: '#ffffa0', border: '#000000', text: '#000000' } as const;

const PAD_X = 3;
const PAD_Y = 2;
const LINE_H = 13;

/**
 * Box for the lines, fixed to the hovered button (left edges aligned, just above it), kept inside `bounds`.
 * Above the button the box never meets the mouse-tooltip label, which hangs below the cursor inside the button.
 * Flips below the button only when there is no room above.
 */
export function styleTooltipRect(lineWidths: readonly number[], button: Rect, bounds: Rect): Rect {
  const w = Math.max(0, ...lineWidths) + 2 * PAD_X;
  const h = lineWidths.length * LINE_H + 2 * PAD_Y;
  const x = Math.max(bounds.x, Math.min(button.x, bounds.x + bounds.w - w));
  const above = button.y - h - 1;
  const y = above >= bounds.y ? above : Math.min(button.y + button.h + 1, bounds.y + bounds.h - h);
  return { x, y, w, h };
}

export const STYLE_TOOLTIP_METRICS = { padX: PAD_X, padY: PAD_Y, lineH: LINE_H } as const;
