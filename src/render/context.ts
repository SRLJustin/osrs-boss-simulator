// GL context selection (render.md 12.6): WebGL2 with the scene's attributes, WebGL2 with defaults (one attribute
// combination can be what a driver refuses), then WebGL1. A getContext that returns null leaves the canvas
// without a context, so the next attempt can ask for another type.

/** Which API the renderer runs on. */
export type GlVersion = 'WebGL2' | 'WebGL1';

/** The canvas's own buffers stay small: the scene draws into an offscreen target blitted to it. */
export const SCENE_ATTRIBUTES: WebGLContextAttributes = {
  antialias: false, alpha: false, depth: false, premultipliedAlpha: false, preserveDrawingBuffer: true,
};

/** One getContext call of the chain. */
export interface ContextAttempt {
  readonly type: 'webgl2' | 'webgl' | 'experimental-webgl';
  readonly attributes?: WebGLContextAttributes;
}

export const CONTEXT_ATTEMPTS: readonly ContextAttempt[] = [
  { type: 'webgl2', attributes: SCENE_ATTRIBUTES },
  // Defaults, except antialias: a blit into a multisampled canvas is an error, so the scene would be black.
  { type: 'webgl2', attributes: { antialias: false } },
  // WebGL1 draws straight into the canvas: it needs the canvas depth buffer.
  { type: 'webgl', attributes: { ...SCENE_ATTRIBUTES, depth: true } },
  { type: 'webgl' },
  { type: 'experimental-webgl' },
];

export interface AcquiredContext {
  readonly gl: WebGLRenderingContext;
  /** Same object as `gl` on WebGL2, null on WebGL1. */
  readonly gl2: WebGL2RenderingContext | null;
  readonly version: GlVersion;
  readonly attempt: ContextAttempt;
}

/** Anything with a canvas getContext (tests pass a stub). */
export interface ContextSource {
  getContext(type: string, attributes?: WebGLContextAttributes): unknown;
}

/** First context the chain yields; null when the browser exposes no WebGL at all. */
export function acquireContext(canvas: ContextSource): AcquiredContext | null {
  for (const attempt of CONTEXT_ATTEMPTS) {
    let ctx: unknown = null;
    try {
      ctx = attempt.attributes ? canvas.getContext(attempt.type, attempt.attributes) : canvas.getContext(attempt.type);
    } catch {
      ctx = null;
    }
    if (!ctx) continue;
    const webgl2 = attempt.type === 'webgl2';
    return {
      gl: ctx as WebGLRenderingContext,
      gl2: webgl2 ? (ctx as WebGL2RenderingContext) : null,
      version: webgl2 ? 'WebGL2' : 'WebGL1',
      attempt,
    };
  }
  return null;
}
