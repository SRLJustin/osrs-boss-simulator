// Camera motion as the client does it, once per 20 ms client cycle: held keys
// ease the yaw / pitch speed half way to a target each cycle and halve it on release; a middle drag sets the
// speed from the mouse's distance to a remembered point that only moves half way to the mouse per cycle;
// the angle moves by speed / 2 per cycle. Integer maths as the client (Java division truncates). Rendered
// frames interpolate between the last two cycles, so it is the same at 30 or 144 fps.
// Mouse px are the client's AWT px: physical px / Windows scale (java.exe is per-monitor DPI aware and Java 2D
// takes the monitor scale; RuneLite.exe is DPI unaware, which Windows maps to the same px), so CSS px at page
// zoom 1. Stretched mode divides them by its scale (RuneLite TranslateMouseListener): the drag scale setting.

/** Client cycle length, ms. */
export const CAMERA_CYCLE_MS = 20;
/** Target speeds of held keys, JAU14 per cycle before the / 2 (24 << 3 and 12 << 3). */
export const KEY_YAW_SPEED = 192;
export const KEY_PITCH_SPEED = 96;
/** Drag speed per px of mouse lag, before the / 2 ((d * 2) << 3). */
export const DRAG_SPEED_PER_PX = 16;

export interface CameraHeld {
  /** -1 left, 1 right, 0 none (Left wins over Right as the client's else-if). */
  readonly yaw: -1 | 0 | 1;
  /** 1 up, -1 down, 0 none. */
  readonly pitch: -1 | 0 | 1;
}

export interface CameraMotionState {
  yawSpeed: number;
  pitchSpeed: number;
  /** Remembered mouse point (px) the drag lags behind. */
  lastX: number;
  lastY: number;
}

/** Java int division. */
const div = (a: number, b: number): number => Math.trunc(a / b);

/**
 * One client cycle. `drag` is the mouse position while the middle button is held (null when not); `keyMul`
 * scales the held-key targets (Keyboard speed; no camera speed reaches the vanilla drag). Returns the yaw and
 * pitch steps of this cycle.
 */
export function cameraCycle(
  s: CameraMotionState,
  held: CameraHeld,
  drag: { readonly x: number; readonly y: number } | null,
  keyMul = 1,
): [dYaw: number, dPitch: number] {
  if (drag) {
    const dy = Math.round(drag.y) - s.lastY;
    s.pitchSpeed = dy * DRAG_SPEED_PER_PX;
    s.lastY = dy !== -1 && dy !== 1 ? div(s.lastY + Math.round(drag.y), 2) : Math.round(drag.y);
    const dx = s.lastX - Math.round(drag.x);
    s.yawSpeed = dx * DRAG_SPEED_PER_PX;
    s.lastX = dx !== -1 && dx !== 1 ? div(s.lastX + Math.round(drag.x), 2) : Math.round(drag.x);
  } else {
    const yawTarget = Math.trunc(KEY_YAW_SPEED * keyMul);
    const pitchTarget = Math.trunc(KEY_PITCH_SPEED * keyMul);
    s.yawSpeed = held.yaw === 0 ? div(s.yawSpeed, 2) : s.yawSpeed + div(held.yaw * yawTarget - s.yawSpeed, 2);
    s.pitchSpeed = held.pitch === 0 ? div(s.pitchSpeed, 2) : s.pitchSpeed + div(held.pitch * pitchTarget - s.pitchSpeed, 2);
  }
  return [div(s.yawSpeed, 2), div(s.pitchSpeed, 2)];
}

/**
 * Frame driver: runs whole cycles as time passes and returns the delta to apply this frame, interpolated
 * inside the current cycle. Deltas sum to exactly the cycle steps, so external camera moves (compass,
 * framing) compose with it.
 */
export interface CameraMotion {
  /**
   * Mouse position (CSS px) when the middle drag starts, so the first cycle has no jump. `scale` maps CSS px
   * to client px for the whole drag (Middle-mouse drag speed; 1 / stretched mode scale).
   */
  startDrag(x: number, y: number, scale?: number): void;
  frame(now: number, held: CameraHeld, drag: { readonly x: number; readonly y: number } | null, keyMul: number): [dYaw: number, dPitch: number];
  readonly state: Readonly<CameraMotionState>;
}

export function createCameraMotion(): CameraMotion {
  const s: CameraMotionState = { yawSpeed: 0, pitchSpeed: 0, lastX: 0, lastY: 0 };
  let cycle: number | null = null; // last cycle run
  let step: [number, number] = [0, 0]; // the step of the cycle being shown
  let shown: [number, number] = [0, 0]; // part of `step` already applied
  let scale = 1; // CSS px -> client px for the current drag
  return {
    state: s,
    startDrag(x, y, k = 1) {
      scale = k;
      s.lastX = Math.round(x * k);
      s.lastY = Math.round(y * k);
    },
    frame(now, held, cssDrag, keyMul) {
      const drag = cssDrag && { x: cssDrag.x * scale, y: cssDrag.y * scale };
      const c = Math.floor(now / CAMERA_CYCLE_MS);
      let dYaw = 0, dPitch = 0;
      if (cycle === null) cycle = c;
      // Finish the shown step, then run every cycle that has begun (capped after a stall).
      const n = Math.min(c - cycle, 10);
      for (let i = 0; i < n; i++) {
        dYaw += step[0] - shown[0];
        dPitch += step[1] - shown[1];
        step = cameraCycle(s, held, drag, keyMul);
        shown = [0, 0];
      }
      cycle = c;
      const f = (now - c * CAMERA_CYCLE_MS) / CAMERA_CYCLE_MS;
      const want: [number, number] = [step[0] * f, step[1] * f];
      dYaw += want[0] - shown[0];
      dPitch += want[1] - shown[1];
      shown = want;
      return [dYaw, dPitch];
    },
  };
}
