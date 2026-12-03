import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../shared';
import { actionFor, chordLabel, chordOf, isTyping, keyPlan, rebind, shouldPreventDefault } from './keys';

const key = (code: string, mods: Partial<{ ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }> = {}) => ({
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods,
});

describe('chords', () => {
  it('build in Ctrl, Alt, Shift order from the physical code', () => {
    expect(chordOf(key('F1'))).toBe('F1');
    expect(chordOf(key('KeyR', { ctrlKey: true }))).toBe('Ctrl+KeyR');
    expect(chordOf(key('KeyR', { metaKey: true }))).toBe('Ctrl+KeyR');
    expect(chordOf(key('KeyZ', { shiftKey: true, altKey: true, ctrlKey: true }))).toBe('Ctrl+Alt+Shift+KeyZ');
    expect(chordOf(key('ShiftLeft', { shiftKey: true }))).toBeNull();
  });

  it('label for the keybind list', () => {
    expect(chordLabel('Ctrl+KeyR')).toBe('Ctrl+R');
    expect(chordLabel('ArrowLeft')).toBe('Left');
    expect(chordLabel('Escape')).toBe('Esc');
    expect(chordLabel('')).toBe('None');
  });
});

describe('default keybinds (ux.md 7)', () => {
  const kb = DEFAULT_SETTINGS.keybinds;
  it('map F-keys to tabs', () => {
    expect(actionFor(kb, 'F1')).toBe('tab.combat');
    expect(actionFor(kb, 'F2')).toBe('tab.skills');
    expect(actionFor(kb, 'F3')).toBe('tab.inventory');
    expect(actionFor(kb, 'F4')).toBe('tab.equipment');
    expect(actionFor(kb, 'F5')).toBe('tab.prayer');
    expect(actionFor(kb, 'F6')).toBe('tab.spellbook');
    expect(actionFor(kb, 'F11')).toBe('tab.settings');
    expect(actionFor(kb, 'F7')).toBeNull();
  });
  it('map the sim keys', () => {
    expect(actionFor(kb, 'Ctrl+KeyR')).toBe('sim.restart');
    expect(actionFor(kb, 'Ctrl+KeyK')).toBe('sim.quickSearch');
    expect(actionFor(kb, 'Escape')).toBe('sim.close');
    expect(actionFor(kb, 'KeyA')).toBe('camera.left');
    expect(actionFor(kb, 'Space')).toBe('replay.playPause');
  });
});

describe('rebinding', () => {
  it('moves a chord and unbinds its old owner', () => {
    const kb = rebind(DEFAULT_SETTINGS.keybinds, 'tab.prayer', 'F1');
    expect(kb['tab.prayer']).toBe('F1');
    expect(kb['tab.combat']).toBe('');
    expect(actionFor(kb, 'F1')).toBe('tab.prayer');
    expect(actionFor(kb, 'F5')).toBeNull();
  });
  it('blocks the browser on F-keys and bound chords only', () => {
    expect(shouldPreventDefault('F5', false)).toBe(true);
    expect(shouldPreventDefault('KeyQ', false)).toBe(false);
    expect(shouldPreventDefault('KeyQ', true)).toBe(true);
    expect(shouldPreventDefault('Ctrl+Shift+KeyR', false)).toBe(false);
  });
});

describe('keys with a focused control', () => {
  it('only text fields count as typing', () => {
    expect(isTyping({ tagName: 'INPUT', type: 'checkbox' })).toBe(false);
    expect(isTyping({ tagName: 'INPUT', type: 'range' })).toBe(false);
    expect(isTyping({ tagName: 'BUTTON' })).toBe(false);
    expect(isTyping({ tagName: 'INPUT', type: 'search' })).toBe(true);
    expect(isTyping({ tagName: 'INPUT', type: 'number' })).toBe(true);
    expect(isTyping({ tagName: 'TEXTAREA' })).toBe(true);
    expect(isTyping(null)).toBe(false);
  });
  it('F-keys and Ctrl+R never reach the browser, even while typing', () => {
    expect(keyPlan('F5', true, true)).toEqual({ prevent: true, act: false });
    expect(keyPlan('F11', true, false)).toEqual({ prevent: true, act: true });
    expect(keyPlan('Ctrl+KeyR', true, true)).toEqual({ prevent: true, act: false });
    expect(keyPlan('F7', false, true)).toEqual({ prevent: true, act: false });
  });
  it('a text field keeps plain keys; Escape still closes', () => {
    expect(keyPlan('KeyA', true, true)).toEqual({ prevent: false, act: false });
    expect(keyPlan('KeyA', true, false)).toEqual({ prevent: true, act: true });
    expect(keyPlan('Escape', true, true).act).toBe(true);
  });
});
