// The Settings drawer's keybind capture: same semantics as the All Settings window, on the one store.

import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../shared';
import { chordLabel } from '../input/keys';
import { makeSettingsStore } from '../settings/store';
import { createDrawerCapture } from './rows';

function setup() {
  const store = makeSettingsStore('test', null);
  let captured: ((chord: string | null) => void) | null = null;
  let changes = 0;
  const cap = createDrawerCapture(store, { captureKey: (d) => void (captured = d) }, () => changes++);
  const key = (chord: string | null): void => {
    const done = captured;
    captured = null;
    done?.(chord);
  };
  return { store, cap, key, changes: () => changes };
}

describe('drawer keybinds', () => {
  it('show the chord, "Press a key" while waiting, then the new chord', () => {
    const { store, cap, key, changes } = setup();
    expect(cap.text('tab.inventory')).toBe(chordLabel(DEFAULT_SETTINGS.keybinds['tab.inventory']));
    cap.start('tab.inventory');
    expect(cap.text('tab.inventory')).toBe('Press a key');
    expect(changes()).toBe(1);
    key('KeyQ');
    expect(store.get().keybinds['tab.inventory']).toBe('KeyQ');
    expect(cap.text('tab.inventory')).toBe('Q');
    expect(changes()).toBe(2);
  });

  it('clear on Backspace, keep the binding on cancel, and unbind the chord elsewhere', () => {
    const { store, cap, key } = setup();
    const before = store.get().keybinds['tab.prayer'];
    cap.start('tab.prayer');
    key(null);
    expect(store.get().keybinds['tab.prayer']).toBe(before);
    expect(cap.text('tab.prayer')).toBe(chordLabel(before));
    cap.start('tab.prayer');
    key('Backspace');
    expect(store.get().keybinds['tab.prayer']).toBe('');
    const inv = store.get().keybinds['tab.inventory'];
    cap.start('tab.prayer');
    key(inv);
    expect(store.get().keybinds['tab.prayer']).toBe(inv);
    expect(store.get().keybinds['tab.inventory']).toBe('');
  });

  it('do nothing without a capture hook', () => {
    const store = makeSettingsStore('test', null);
    const cap = createDrawerCapture(store, {}, () => undefined);
    cap.start('tab.inventory');
    expect(cap.text('tab.inventory')).toBe(chordLabel(DEFAULT_SETTINGS.keybinds['tab.inventory']));
  });
});
