import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../shared';
import { releases, resolveAction } from './keys';

const kb = DEFAULT_SETTINGS.keybinds;

describe('camera keys', () => {
  it('arrow keys turn the camera as in the live client, WASD still works', () => {
    expect(resolveAction(kb, 'ArrowLeft', false)).toBe('camera.left');
    expect(resolveAction(kb, 'ArrowRight', false)).toBe('camera.right');
    expect(resolveAction(kb, 'ArrowUp', false)).toBe('camera.up');
    expect(resolveAction(kb, 'ArrowDown', false)).toBe('camera.down');
    expect(resolveAction(kb, 'KeyA', false)).toBe('camera.left');
  });

  it('in a replay the arrows keep their replay bindings', () => {
    expect(resolveAction(kb, 'ArrowLeft', true)).toBe('replay.back');
    expect(resolveAction(kb, 'ArrowRight', true)).toBe('replay.forward');
  });

  it('an arrow bound to a non-replay action keeps that action', () => {
    expect(resolveAction({ ...kb, 'tab.prayer': 'ArrowUp' }, 'ArrowUp', false)).toBe('tab.prayer');
  });

  it('releasing the arrow or the bound key stops the held turn', () => {
    expect(releases(kb, 'camera.left', 'ArrowLeft')).toBe(true);
    expect(releases(kb, 'camera.left', 'KeyA')).toBe(true);
    expect(releases(kb, 'camera.left', 'ArrowRight')).toBe(false);
  });
});
