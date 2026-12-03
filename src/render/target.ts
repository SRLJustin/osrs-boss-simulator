// The offscreen scene target: RGBA8 colour + float depth (reverse Z), MSAA by sample count.
// A blit out of a multisampled buffer needs the draw buffer's format to match exactly, and the canvas is RGB8
// (alpha: false), so MSAA resolves into a single-sample RGBA8 buffer first; that blit to the canvas may convert.
// Blitting MSAA straight to the canvas fails every frame on hardware GPUs (black 3D view); SwiftShader never
// hits it because 'auto' MSAA is off there.

export interface SceneTarget {
  /** (Re)allocates for this size and sample count and leaves the draw framebuffer bound. */
  bind(width: number, height: number, samples: number): void;
  /** Copies the finished scene to the canvas (default framebuffer). */
  present(width: number, height: number): void;
  dispose(): void;
}

/**
 * WebGL1 (render.md 12.6): no blit or multisampled renderbuffers, so the scene draws straight into the canvas,
 * whose own depth buffer (requested `depth: true`, usually 24-bit, 16 on some) does the reverse-Z test.
 */
export function createCanvasTarget(gl: WebGLRenderingContext): SceneTarget {
  return {
    bind() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    present() {},
    dispose() {},
  };
}

export function createSceneTarget(gl: WebGL2RenderingContext): SceneTarget {
  const fbo = gl.createFramebuffer()!;
  const colorRb = gl.createRenderbuffer()!;
  const depthRb = gl.createRenderbuffer()!;
  const resolveFbo = gl.createFramebuffer()!;
  const resolveRb = gl.createRenderbuffer()!;
  let key = '';
  let msaa = false;

  return {
    bind(w, h, s) {
      const k = `${w}x${h}x${s}`;
      if (k !== key) {
        key = k;
        msaa = s > 0;
        gl.bindRenderbuffer(gl.RENDERBUFFER, colorRb);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.RGBA8, w, h);
        gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT32F, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, colorRb);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb);
        if (msaa) {
          gl.bindRenderbuffer(gl.RENDERBUFFER, resolveRb);
          gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, w, h);
          gl.bindFramebuffer(gl.FRAMEBUFFER, resolveFbo);
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, resolveRb);
        }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    },
    present(w, h) {
      let src = fbo;
      if (msaa) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolveFbo);
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        src = resolveFbo;
      }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    dispose() {
      gl.deleteFramebuffer(fbo);
      gl.deleteFramebuffer(resolveFbo);
      gl.deleteRenderbuffer(colorRb);
      gl.deleteRenderbuffer(depthRb);
      gl.deleteRenderbuffer(resolveRb);
    },
  };
}
