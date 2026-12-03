import { describe, expect, it } from 'vitest';
import { acquireContext, SCENE_ATTRIBUTES, type ContextSource } from './context';

/** A canvas whose getContext answers only the listed (type, call index) pairs and logs every call. */
function canvas(answers: (type: string, attrs: WebGLContextAttributes | undefined, call: number) => boolean) {
  const calls: { type: string; attrs?: WebGLContextAttributes }[] = [];
  const src: ContextSource = {
    getContext(type, attrs) {
      calls.push({ type, attrs });
      return answers(type, attrs, calls.length - 1) ? { type } : null;
    },
  };
  return { src, calls };
}

describe('acquireContext', () => {
  it('takes WebGL2 with the scene attributes first', () => {
    const { src, calls } = canvas(() => true);
    const c = acquireContext(src)!;
    expect(c.version).toBe('WebGL2');
    expect(c.gl2).toBe(c.gl);
    expect(calls).toEqual([{ type: 'webgl2', attrs: SCENE_ATTRIBUTES }]);
  });

  it('retries WebGL2 with default attributes (antialias off) when the scene attributes are refused', () => {
    const { src, calls } = canvas((t, a) => t === 'webgl2' && a !== SCENE_ATTRIBUTES);
    const c = acquireContext(src)!;
    expect(c.version).toBe('WebGL2');
    expect(calls.map((x) => x.type)).toEqual(['webgl2', 'webgl2']);
    expect(calls[1]!.attrs).toEqual({ antialias: false });
  });

  it('falls back to WebGL1 with a canvas depth buffer, then plain webgl, then experimental-webgl', () => {
    const one = canvas((t) => t === 'webgl');
    const c = acquireContext(one.src)!;
    expect(c.version).toBe('WebGL1');
    expect(c.gl2).toBeNull();
    expect(one.calls.map((x) => x.type)).toEqual(['webgl2', 'webgl2', 'webgl']);
    expect(one.calls[2]!.attrs).toEqual({ ...SCENE_ATTRIBUTES, depth: true });

    const plain = canvas((t, a) => t === 'webgl' && a === undefined);
    expect(acquireContext(plain.src)!.attempt).toEqual({ type: 'webgl' });

    const exp = canvas((t) => t === 'experimental-webgl');
    expect(acquireContext(exp.src)!.version).toBe('WebGL1');
    expect(exp.calls.map((x) => x.type)).toEqual(['webgl2', 'webgl2', 'webgl', 'webgl', 'experimental-webgl']);
  });

  it('returns null when nothing answers, and survives a getContext that throws', () => {
    expect(acquireContext(canvas(() => false).src)).toBeNull();
    const throwing: ContextSource = { getContext: () => { throw new Error('blocked'); } };
    expect(acquireContext(throwing)).toBeNull();
  });
});
