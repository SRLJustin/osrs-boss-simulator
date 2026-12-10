import { describe, expect, it } from 'vitest';
import { escapeTarget, gameMenuRows } from './gameMenu';

const keys = { close: 'Esc', restart: 'Ctrl+R', quickSearch: 'Ctrl+K' };

describe('game menu', () => {
  it('leads a fight with Resume, Restart, Change setup and Return to boss select, with their shortcuts', () => {
    const rows = gameMenuRows({ inFight: true, encounter: 'TzTok-Jad', keys });
    expect(rows.filter((r) => r.primary).map((r) => r.id)).toEqual(['resume', 'restart', 'setup', 'lobby']);
    expect(rows.find((r) => r.id === 'restart')?.key).toBe('Ctrl+R');
    expect(rows.find((r) => r.id === 'resume')?.key).toBe('Esc');
    expect(rows.map((r) => r.id)).toContain('replay');
  });

  it('names the replay row for where it leads: this fight, or the saved list on boss select', () => {
    expect(gameMenuRows({ inFight: true, encounter: 'TzTok-Jad', keys }).find((r) => r.id === 'replay')?.label).toBe('Watch replay');
    expect(gameMenuRows({ inFight: false, encounter: null, keys }).find((r) => r.id === 'replay')?.label).toBe('Replays');
  });

  it('has no fight actions on boss select', () => {
    const ids = gameMenuRows({ inFight: false, encounter: null, keys }).map((r) => r.id);
    expect(ids).not.toContain('lobby');
    expect(ids).not.toContain('restart');
    expect(ids).toContain('encounters');
  });

  it('Esc closes the right-click menu first, then the top layer, else opens the menu', () => {
    expect(escapeTarget(true, 'settings')).toBe('context');
    expect(escapeTarget(false, 'settings')).toBe('layer');
    expect(escapeTarget(false, undefined)).toBe('menu');
  });
});
