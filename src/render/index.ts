// Render module entry (docs/architecture.md): createRenderer and createFrameLimiter, plus the camera controls.

export { createRenderer, NO_WEBGL, type SimRenderer, type SimSceneSpec } from './renderer';
export type { LobbyStage, LobbyStand } from './fx';
export { createFrameLimiter } from './limiter';
export { yawToward } from './camera';
export { locExtent, standingExtent, type PosedExtent } from './bounds';
export { CameraControls, DEFAULT_CAMERA_KEYS, DEFAULT_CONTROLS, type CameraAction, type ControlOptions } from './controls';
