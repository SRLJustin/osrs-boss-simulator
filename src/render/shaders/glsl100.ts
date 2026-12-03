// GLSL ES 3.00 -> 1.00 for the WebGL1 fallback (render.md 12.6): one source per shader, mechanical rewrites
// here, and `#ifdef GL1` blocks in the source for what has no mechanical equivalent (integer attributes,
// bitwise ops, unsigned and array samplers). The 3.00 compile never defines GL1, so it skips those blocks.

export type ShaderStage = 'vertex' | 'fragment';

const PRECISION_RE = /^\s*precision\s+highp\s+(float|int)\s*;\s*$/;

/** The 1.00 variant of a `#version 300 es` shader. */
export function toGlsl100(src: string, stage: ShaderStage): string {
  const lines = src.split('\n');
  if (lines[0]?.trim() !== '#version 300 es') throw new Error('toGlsl100: source must start with #version 300 es');
  const head = ['#define GL1'];
  if (/\btextureLod\s*\(/.test(src)) head.push('#extension GL_EXT_shader_texture_lod : enable');
  // Fragment highp is optional in 1.00; vertex highp always exists.
  if (stage === 'vertex') head.push('precision highp float;', 'precision highp int;');
  else {
    head.push(
      '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', 'precision highp int;',
      '#else', 'precision mediump float;', 'precision mediump int;', '#endif',
    );
  }
  let fragOut: string | null = null;
  const body: string[] = [];
  for (const raw of lines.slice(1)) {
    if (PRECISION_RE.test(raw)) continue;
    let l = raw.replace(/layout\s*\(\s*location\s*=\s*\d+\s*\)\s*/g, '').replace(/\b(flat|centroid)\s+/g, '');
    if (stage === 'fragment') {
      const out = /^\s*out\s+vec4\s+(\w+)\s*;\s*$/.exec(l);
      if (out) {
        fragOut = out[1]!;
        continue;
      }
      l = l.replace(/^(\s*)in\s+/, '$1varying ');
    } else {
      l = l.replace(/^(\s*)in\s+/, '$1attribute ').replace(/^(\s*)out\s+/, '$1varying ');
    }
    body.push(l);
  }
  let text = body.join('\n').replace(/\btexture\s*\(/g, 'texture2D(').replace(/\btextureLod\s*\(/g, 'texture2DLodEXT(');
  if (fragOut) text = text.replace(new RegExp(`\\b${fragOut}\\b`, 'g'), 'gl_FragColor');
  return `${head.join('\n')}\n${text}`;
}
