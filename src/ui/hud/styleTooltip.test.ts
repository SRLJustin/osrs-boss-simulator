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

  it('keeps the box inside its bounds', () => {
    const bounds = { x: 0, y: 0, w: 200, h: 200 };
    expect(styleTooltipRect([50, 40], { x: 20, y: 20 }, bounds)).toEqual({ x: 30, y: 38, w: 56, h: 30 });
    const r = styleTooltipRect([50], { x: 190, y: 195 }, bounds);
    expect(r.x + r.w).toBe(200);
    expect(r.y + r.h).toBe(200);
  });
});
