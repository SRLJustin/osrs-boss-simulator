import { describe, expect, it } from 'vitest';
import type { WeaponStyle } from '../../shared';
import { styleTooltipLines, styleTooltipRect } from './styleTooltip';

const style = (over: Partial<WeaponStyle>): WeaponStyle => ({ name: 'x', style: 'melee', stance: 'accurate', speedDelta: 0, rangeDelta: 0, ...over });

describe('style tooltip', () => {
  it('names stance, attack type and trained skill for melee', () => {
    expect(styleTooltipLines(style({ stance: 'aggressive', meleeType: 'crush' }))).toEqual(['(Aggressive)', '(Crush)', '(Strength XP)']);
    expect(styleTooltipLines(style({ stance: 'controlled', meleeType: 'stab' }))).toEqual(['(Controlled)', '(Stab)', '(Shared XP)']);
    expect(styleTooltipLines(style({ stance: 'defensive', meleeType: 'slash' }))).toEqual(['(Defensive)', '(Slash)', '(Defence XP)']);
  });

  it('leaves the attack type off ranged and magic, longrange adds Defence', () => {
    expect(styleTooltipLines(style({ style: 'ranged', stance: 'rapid' }))).toEqual(['(Rapid)', '(Ranged XP)']);
    expect(styleTooltipLines(style({ style: 'ranged', stance: 'longrange' }))).toEqual(['(Longrange)', '(Ranged XP)', '(Defence XP)']);
    expect(styleTooltipLines(style({ style: 'magic', stance: 'accurate' }))).toEqual(['(Accurate)', '(Magic XP)']);
  });

  it('has none for a style it cannot name', () => {
    expect(styleTooltipLines(style({ style: 'magic', stance: 'defensive' }))).toEqual([]);
    expect(styleTooltipLines(style({ stance: 'autocast' }))).toEqual([]);
  });

  it('sits just above its button, clear of the cursor label below the pointer', () => {
    const bounds = { x: 0, y: 0, w: 200, h: 261 };
    const button = { x: 20, y: 100, w: 71, h: 47 };
    const r = styleTooltipRect([50, 40], button, bounds);
    expect(r).toEqual({ x: 20, y: 69, w: 56, h: 30 });
    // The cursor label starts 24 px under the pointer, which is inside the button: always below the box.
    expect(r.y + r.h).toBeLessThan(button.y + 24);
  });

  it('stays inside the bounds, flipping below when there is no room above', () => {
    const r = styleTooltipRect([80], { x: 90, y: 5, w: 10, h: 47 }, { x: 0, y: 0, w: 100, h: 261 });
    expect(r.x + r.w).toBe(100);
    expect(r.y).toBe(53);
  });
});
