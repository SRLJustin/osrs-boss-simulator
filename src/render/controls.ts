// Camera controls for dev harnesses (the shipped page drives the camera from the ui input layer): bound keys
// rotate (held, per frame), middle-mouse drag rotates, wheel zooms. Speeds are our own tuning (UNVERIFIED).

import { dragRotation, type Camera } from '../shared';

/** JAU14 per second at keySpeed 1 (a full turn in about 3 s). */
export const KEY_YAW_PER_S = 5461;
export const KEY_PITCH_PER_S = 2730;
/** JAU14 per CSS px of middle drag. */
export const DRAG_PER_PX = 16;

export interface ControlOptions {
  readonly keySpeed: number;
  readonly zoomSpeed: number;
  readonly invertYaw: boolean;
  readonly invertPitch: boolean;
  /** Settings plugins.camera.rightClickMoves: right drag rotates too. */
  readonly rightClickMoves: boolean;
}

export const DEFAULT_CONTROLS: ControlOptions = {
  keySpeed: 1, zoomSpeed: 25, invertYaw: false, invertPitch: false, rightClickMoves: false,
};

export type CameraAction = 'left' | 'right' | 'up' | 'down';

/** KeyboardEvent.code -> action; defaults are ux.md's A/D rotate, W/S tilt plus the arrow keys. */
export const DEFAULT_CAMERA_KEYS: Readonly<Record<string, CameraAction>> = {
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
};

export class CameraControls {
  private readonly held = new Map<string, CameraAction>();
  private drag: { x: number; y: number; button: number } | null = null;

  constructor(
    private readonly camera: Camera,
    public opts: ControlOptions = DEFAULT_CONTROLS,
    public keys: Readonly<Record<string, CameraAction>> = DEFAULT_CAMERA_KEYS,
  ) {}

  /** Advance held-key rotation by dtMs (call once per rendered frame). */
  update(dtMs: number): void {
    const s = dtMs / 1000;
    const on = new Set(this.held.values());
    let dy = 0, dp = 0;
    if (on.has('left')) dy -= KEY_YAW_PER_S * s;
    if (on.has('right')) dy += KEY_YAW_PER_S * s;
    if (on.has('up')) dp += KEY_PITCH_PER_S * s;
    if (on.has('down')) dp -= KEY_PITCH_PER_S * s;
    if (dy || dp) this.rotate(dy * this.opts.keySpeed, dp * this.opts.keySpeed);
  }

  /** True when `code` is bound to a camera action (the caller then swallows the key). */
  keyDown(code: string): boolean {
    const a = this.keys[code];
    if (!a) return false;
    this.held.set(code, a);
    return true;
  }

  keyUp(code: string): void {
    this.held.delete(code);
  }

  /** Middle button (1), or right (2) with rightClickMoves, starts a drag; returns true when consumed. */
  pointerDown(button: number, x: number, y: number): boolean {
    if (button !== 1 && !(button === 2 && this.opts.rightClickMoves)) return false;
    this.drag = { x, y, button };
    return true;
  }

  pointerMove(x: number, y: number): void {
    if (!this.drag) return;
    const k = DRAG_PER_PX;
    this.rotate(...dragRotation(x - this.drag.x, y - this.drag.y, k));
    this.drag = { ...this.drag, x, y };
  }

  pointerUp(button: number): void {
    if (this.drag && this.drag.button === button) this.drag = null;
  }

  /** Wheel deltaY > 0 zooms out. */
  wheel(deltaY: number): void {
    this.camera.zoomBy(-Math.sign(deltaY) * this.opts.zoomSpeed);
  }

  private rotate(dYaw: number, dPitch: number): void {
    this.camera.rotate(this.opts.invertYaw ? -dYaw : dYaw, this.opts.invertPitch ? -dPitch : dPitch);
  }

  /** Wire DOM listeners on `el` (keys on window); returns a disposer. */
  attach(el: HTMLElement): () => void {
    const kd = (e: KeyboardEvent): void => {
      if (this.keyDown(e.code)) e.preventDefault();
    };
    const ku = (e: KeyboardEvent): void => this.keyUp(e.code);
    const pd = (e: PointerEvent): void => {
      if (this.pointerDown(e.button, e.clientX, e.clientY)) e.preventDefault();
    };
    const pm = (e: PointerEvent): void => this.pointerMove(e.clientX, e.clientY);
    const pu = (e: PointerEvent): void => this.pointerUp(e.button);
    const wh = (e: WheelEvent): void => {
      e.preventDefault();
      this.wheel(e.deltaY);
    };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    el.addEventListener('pointerdown', pd);
    window.addEventListener('pointermove', pm);
    window.addEventListener('pointerup', pu);
    el.addEventListener('wheel', wh, { passive: false });
    return () => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      el.removeEventListener('pointerdown', pd);
      window.removeEventListener('pointermove', pm);
      window.removeEventListener('pointerup', pu);
      el.removeEventListener('wheel', wh);
    };
  }
}
