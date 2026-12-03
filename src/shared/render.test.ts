import { describe, expect, it } from 'vitest';
import { dragRotation } from './render';

// Live client: yaw speed = (lastX - mouseX) * 2 with the Left arrow at -24; pitch = (mouseY - lastY) * 2 with Up at +12.
describe('dragRotation', () => {
  it('dragging left by N px raises yaw (Right arrow direction)', () => {
    expect(dragRotation(-10, 0, 8)).toEqual([80, 0]);
  });

  it('dragging down raises pitch (Up arrow direction)', () => {
    expect(dragRotation(0, 10, 8)).toEqual([-0, 80]);
  });
});
