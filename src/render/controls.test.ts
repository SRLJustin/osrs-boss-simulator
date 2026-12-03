import { describe, expect, it } from 'vitest';
import { OrbitCamera } from './camera';
import { CameraControls, DEFAULT_CONTROLS, KEY_YAW_PER_S } from './controls';

describe('CameraControls', () => {
  it('A/D rotate and W/S tilt by default, like the arrows', () => {
    const cam = new OrbitCamera();
    const c = new CameraControls(cam);
    expect(c.keyDown('KeyD')).toBe(true);
    c.update(1000);
    expect(cam.yaw).toBeCloseTo(KEY_YAW_PER_S, 3);
    c.keyUp('KeyD');
    const p0 = cam.pitch;
    expect(c.keyDown('KeyS')).toBe(true);
    c.update(100);
    expect(cam.pitch).toBeLessThan(p0);
    expect(c.keyDown('KeyQ')).toBe(false);
  });

  it('takes a rebinding map', () => {
    const cam = new OrbitCamera();
    const c = new CameraControls(cam, DEFAULT_CONTROLS, { KeyJ: 'left' });
    expect(c.keyDown('KeyA')).toBe(false);
    expect(c.keyDown('KeyJ')).toBe(true);
    c.update(100);
    expect(cam.yaw).toBeGreaterThan(8000);
  });

  it('right drag rotates only with rightClickMoves', () => {
    const cam = new OrbitCamera();
    const off = new CameraControls(cam);
    expect(off.pointerDown(2, 0, 0)).toBe(false);
    const on = new CameraControls(cam, { ...DEFAULT_CONTROLS, rightClickMoves: true });
    expect(on.pointerDown(2, 0, 0)).toBe(true);
    on.pointerMove(-10, 0);
    expect(cam.yaw).toBe(160);
    on.pointerUp(1);
    on.pointerMove(-20, 0);
    expect(cam.yaw).toBe(320);
    on.pointerUp(2);
    on.pointerMove(-30, 0);
    expect(cam.yaw).toBe(320);
  });

  it('middle drag turns as the live client: left drag like the Right arrow, down drag like the Up arrow', () => {
    const cam = new OrbitCamera();
    const c = new CameraControls(cam);
    const p0 = cam.pitch;
    expect(c.pointerDown(1, 100, 100)).toBe(true);
    c.pointerMove(90, 100);
    expect(cam.yaw).toBe(160);
    c.pointerMove(90, 110);
    expect(cam.pitch).toBe(p0 + 160);
  });
});
