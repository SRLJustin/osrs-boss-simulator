// Orbit camera and projection (docs/render.md 7). The projection is RuneLite's: rotate by yaw then pitch
// (Perspective.localToCanvasCpu), screen = centre + v * scale / depth, visible at depth >= 50; on the GPU an
// infinite reverse-Z perspective (GpuPlugin / Mat4.projection), adapted to WebGL's [-1, 1] clip range.

import { JAU14, type Camera, type CameraLimits, type LocalPoint, type ScreenPoint } from '../shared';
import { cos14, sin14 } from './trig';

/** Near plane, local units (Perspective: z >= 50). */
export const NEAR = 50;

/**
 * Pitch limits, JAU14: vanilla 1024..3064, 1..4160 with RuneLite's pitch relaxer (Camera plugin "Expand pitch
 * limit"; the client clamps to 1 / 1024 and 4160 / 3064).
 */
export const PITCH_MIN = 1024;
export const PITCH_MAX = 3064;
export const PITCH_MIN_EXPANDED = 1;
export const PITCH_MAX_EXPANDED = 4160;
/**
 * Zoom is the clientscript value (CAMERA_DO_ZOOM 42, varcs CAMERA_ZOOM_*): vanilla 128..896 (script 626 calls
 * CAMERA_SET_ZOOM_LIMITS 605 with 128, 896, 128, 896), default 512, wheel step 25. viewport_setfov turns it into
 * the fov as 2^(v / 256 + 7) (as the client does). Camera plugin: inner limit 1400 when expanded, outer
 * limit 128 - adjust, adjust -400..400 (CameraPlugin.applyConfigs).
 */
export const ZOOM_MIN = 128;
export const ZOOM_MAX = 896;
export const ZOOM_DEFAULT = 512;
export const ZOOM_INNER_MAX = 1400;
export const ZOOM_OUTER_ADJUST = 400;
/** UNVERIFIED: orbit distance from the focus, local units. */
export const ORBIT_DISTANCE = 2048;
/** Screen scale = fov * viewportHeight / this (the client's viewport zoom). */
export const SCALE_REFERENCE_HEIGHT = 334;

/** Yaw (JAU14) that looks from one tile toward another: 0 north, 4096 west (the view's forward is -sin, cos). */
export function yawToward(fromX: number, fromY: number, toX: number, toY: number): number {
  if (fromX === toX && fromY === toY) return 0;
  const a = Math.round((Math.atan2(-(toX - fromX), toY - fromY) * JAU14) / (2 * Math.PI));
  return ((a % JAU14) + JAU14) % JAU14;
}

/** Fov of a zoom value (viewport_setfov). */
export function zoomFov(zoom: number): number {
  return Math.trunc(2 ** (zoom / 256 + 7));
}

/** Everything a frame's projection needs, in CSS pixels. */
export interface ViewState {
  readonly eyeX: number;
  readonly eyeY: number;
  readonly eyeZ: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly scale: number;
  readonly width: number;
  readonly height: number;
  /** Screen point the view axis goes through (CSS px): the viewport centre plus the lens shift. */
  readonly cx: number;
  readonly cy: number;
}

export class OrbitCamera implements Camera {
  yaw = 0;
  pitch = 1536;
  zoom = ZOOM_DEFAULT;
  /** Eye distance from the focus, units (the boss select ring moves it; elsewhere ORBIT_DISTANCE). */
  distance = ORBIT_DISTANCE;
  private focus: LocalPoint = { x: 0, y: 0, z: 0 };
  /** Lens shift, CSS px: moves the picture on screen without turning the view (the boss select stage). */
  private shift = { x: 0, y: 0 };
  private pitchMin = PITCH_MIN;
  private pitchMax = PITCH_MAX;
  private zoomMin = ZOOM_MIN;
  private zoomMax = ZOOM_MAX;

  rotate(dYaw: number, dPitch: number): void {
    this.yaw = (((this.yaw + dYaw) % JAU14) + JAU14) % JAU14;
    this.pitch = clamp(this.pitch + dPitch, this.pitchMin, this.pitchMax);
  }

  zoomBy(delta: number): void {
    this.zoom = clamp(this.zoom + delta, this.zoomMin, this.zoomMax);
  }

  faceNorth(): void {
    this.yaw = 0;
  }

  setFocus(p: LocalPoint): void {
    this.focus = p;
  }

  setShift(x: number, y: number): void {
    this.shift = { x, y };
  }

  /** The Camera plugin options (settings.plugins.camera); false, false, 0 is vanilla. */
  setLimits(l: CameraLimits): void {
    this.pitchMin = l.expandPitch ? PITCH_MIN_EXPANDED : PITCH_MIN;
    this.pitchMax = l.expandPitch ? PITCH_MAX_EXPANDED : PITCH_MAX;
    this.zoomMax = l.innerLimit ? ZOOM_INNER_MAX : ZOOM_MAX;
    this.zoomMin = ZOOM_MIN - clamp(Math.round(l.outerLimit), -ZOOM_OUTER_ADJUST, ZOOM_OUTER_ADJUST);
    this.rotate(0, 0);
    this.zoomBy(0);
  }

  /** Eye position and scale for a viewport (CSS px). */
  view(width: number, height: number): ViewState {
    const sy = sin14(this.yaw), cy = cos14(this.yaw), sp = sin14(this.pitch), cp = cos14(this.pitch);
    // Forward (view +z) in world axes; the eye sits `distance` behind the focus.
    const fx = -cp * sy, fy = sp, fz = cp * cy;
    return {
      eyeX: this.focus.x - fx * this.distance,
      eyeY: this.focus.y - fy * this.distance,
      eyeZ: this.focus.z - fz * this.distance,
      yaw: this.yaw,
      pitch: this.pitch,
      scale: (zoomFov(this.zoom) * height) / SCALE_REFERENCE_HEIGHT,
      width,
      height,
      cx: width / 2 + this.shift.x,
      cy: height / 2 + this.shift.y,
    };
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** World (x east, y down, z north) to view space: [x right, y down, depth]. */
export function toView(v: ViewState, x: number, y: number, z: number, out: Float64Array | Float32Array): void {
  const sy = sin14(v.yaw), cy = cos14(v.yaw), sp = sin14(v.pitch), cp = cos14(v.pitch);
  const dx = x - v.eyeX, dy = y - v.eyeY, dz = z - v.eyeZ;
  const y1 = dz * cy - dx * sy;
  out[0] = dx * cy + dz * sy;
  out[1] = dy * cp - y1 * sp;
  out[2] = y1 * cp + dy * sp;
}

const tmp = new Float64Array(3);

/** CPU projection to CSS px, null behind the near plane. */
export function projectPoint(v: ViewState, x: number, y: number, z: number): ScreenPoint | null {
  toView(v, x, y, z, tmp);
  const d = tmp[2]!;
  if (d < NEAR) return null;
  return { x: v.cx + (tmp[0]! * v.scale) / d, y: v.cy + (tmp[1]! * v.scale) / d };
}

/**
 * Column-major clip matrix: clip.x = 2*scale/w * vx, clip.y = -2*scale/h * vy, clip.z = 2*NEAR - depth, clip.w = depth.
 * NDC z = 2*NEAR/depth - 1 in (-1, 1]: window depth runs 1 at the near plane to 0 at infinity (reverse Z, clear 0,
 * GREATER); WebGL has no glClipControl, so this spends the whole [0, 1] range instead of RuneLite's half.
 */
export function viewProjection(v: ViewState): Float32Array {
  const sy = sin14(v.yaw), cy = cos14(v.yaw), sp = sin14(v.pitch), cp = cos14(v.pitch);
  // Rows of the rotation (world -> view).
  const r0 = [cy, 0, sy];
  const r1 = [sp * sy, cp, -sp * cy];
  const r2 = [-cp * sy, sp, cp * cy];
  const t = (r: number[]): number => -(r[0]! * v.eyeX + r[1]! * v.eyeY + r[2]! * v.eyeZ);
  const kx = (2 * v.scale) / v.width;
  const ky = (-2 * v.scale) / v.height;
  // Lens shift: clip x / y gain the centre's NDC offset times the depth (clip.w).
  const lx = (2 * v.cx) / v.width - 1;
  const ly = 1 - (2 * v.cy) / v.height;
  const m = new Float32Array(16);
  for (let c = 0; c < 3; c++) {
    m[c * 4] = kx * r0[c]! + lx * r2[c]!;
    m[c * 4 + 1] = ky * r1[c]! + ly * r2[c]!;
    m[c * 4 + 2] = -r2[c]!;
    m[c * 4 + 3] = r2[c]!;
  }
  m[12] = kx * t(r0) + lx * t(r2);
  m[13] = ky * t(r1) + ly * t(r2);
  m[14] = 2 * NEAR - t(r2);
  m[15] = t(r2);
  return m;
}

/** Ray from the eye through a CSS pixel, as a world direction (not normalised). */
export function pixelRay(v: ViewState, px: number, py: number): [number, number, number] {
  const sy = sin14(v.yaw), cy = cos14(v.yaw), sp = sin14(v.pitch), cp = cos14(v.pitch);
  const vx = (px - v.cx) / v.scale, vy = (py - v.cy) / v.scale, vz = 1;
  // Inverse rotation = transpose.
  return [
    cy * vx + sp * sy * vy - cp * sy * vz,
    cp * vy + sp * vz,
    sy * vx - sp * cy * vy + cp * cy * vz,
  ];
}
