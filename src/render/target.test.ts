import { describe, expect, it } from 'vitest';
import { createCanvasTarget, createSceneTarget } from './target';

/** Fake WebGL2 that tracks framebuffer samples and checks each blit the way the GL spec does. */
function fakeGl() {
  let nextId = 1;
  const rbSamples = new Map<number, number>();
  const fbColor = new Map<number, number>();
  let rb = 0, read = 0, draw = 0;
  const blits: { readSamples: number; toCanvas: boolean }[] = [];
  const C = {
    FRAMEBUFFER: 1, READ_FRAMEBUFFER: 2, DRAW_FRAMEBUFFER: 3, RENDERBUFFER: 4, RGBA8: 5, DEPTH_COMPONENT32F: 6,
    COLOR_ATTACHMENT0: 7, DEPTH_ATTACHMENT: 8, COLOR_BUFFER_BIT: 9, NEAREST: 10,
  };
  const samplesOf = (fb: number): number => rbSamples.get(fbColor.get(fb) ?? -1) ?? 0;
  const gl = {
    ...C,
    createFramebuffer: () => nextId++,
    createRenderbuffer: () => nextId++,
    bindRenderbuffer: (_t: number, r: number) => { rb = r; },
    renderbufferStorageMultisample: (_t: number, s: number) => { rbSamples.set(rb, s); },
    renderbufferStorage: () => { rbSamples.set(rb, 0); },
    bindFramebuffer: (t: number, f: number | null) => {
      const id = f ?? 0;
      if (t === C.FRAMEBUFFER || t === C.READ_FRAMEBUFFER) read = id;
      if (t === C.FRAMEBUFFER || t === C.DRAW_FRAMEBUFFER) draw = id;
    },
    framebufferRenderbuffer: (_t: number, att: number, _rt: number, r: number) => {
      if (att === C.COLOR_ATTACHMENT0) fbColor.set(draw, r);
    },
    blitFramebuffer: () => { blits.push({ readSamples: samplesOf(read), toCanvas: draw === 0 }); },
    deleteFramebuffer: () => {},
    deleteRenderbuffer: () => {},
  };
  return { gl: gl as unknown as WebGL2RenderingContext, blits };
}

describe('createSceneTarget', () => {
  it('never blits a multisampled buffer to the canvas (formats differ: RGBA8 vs the RGB8 canvas)', () => {
    const { gl, blits } = fakeGl();
    const t = createSceneTarget(gl);
    t.bind(800, 600, 4);
    t.present(800, 600);
    expect(blits.filter((b) => b.toCanvas)).toEqual([{ readSamples: 0, toCanvas: true }]);
    expect(blits.some((b) => !b.toCanvas && b.readSamples === 4)).toBe(true);
  });

  it('WebGL1 canvas target draws into the canvas and never blits', () => {
    const { gl, blits } = fakeGl();
    const t = createCanvasTarget(gl);
    t.bind(800, 600, 4);
    t.present(800, 600);
    expect(blits).toEqual([]);
  });

  it('without MSAA blits the scene straight to the canvas', () => {
    const { gl, blits } = fakeGl();
    const t = createSceneTarget(gl);
    t.bind(800, 600, 0);
    t.present(800, 600);
    expect(blits).toEqual([{ readSamples: 0, toCanvas: true }]);
  });
});
