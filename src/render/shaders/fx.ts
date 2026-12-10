// Boss select stage shader pair (own). uMode 0: vertex colour with alpha (pool, sigil, motes), the sigil turned
// on the ground by uSpin (centre x / z, cos, sin; identity for the rest), its alpha scaled by uGain (a stand
// fading into the dark). uMode 1: the backdrop, aPos.xy taken as
// clip space and coloured per pixel - near black with a vignette, a soft haze round the boss and a fainter column
// of it rising behind (uBack: the boss's axis x, ground y and top y in clip space, and width / height), in the
// group's tint; uVeil is its alpha (1 as the backdrop, less as the veil that fades the stage between bosses).

export const FX_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aColor;
uniform mat4 uViewProj;
uniform int uMode;
uniform vec4 uSpin;
out vec4 vColor;
out vec2 vClip;
void main() {
  vColor = aColor;
  vClip = aPos.xy;
  if (uMode == 1) {
    gl_Position = vec4(aPos.xy, 0.0, 1.0);
  } else {
    vec2 d = aPos.xz - uSpin.xy;
    vec3 p = vec3(uSpin.x + d.x * uSpin.z - d.y * uSpin.w, aPos.y, uSpin.y + d.x * uSpin.w + d.y * uSpin.z);
    gl_Position = uViewProj * vec4(p, 1.0);
  }
}
`;

export const FX_FRAG = `#version 300 es
precision highp float;
precision highp int;
uniform int uMode;
uniform vec4 uBack;
uniform vec3 uTint;
uniform float uVeil;
uniform float uGain;
in vec4 vColor;
in vec2 vClip;
out vec4 outColor;
void main() {
  if (uMode != 1) {
    outColor = vec4(vColor.rgb, vColor.a * uGain);
  } else {
    float h = max(uBack.z - uBack.y, 0.1);
    vec2 q = vec2((vClip.x - uBack.x) * uBack.w, vClip.y - uBack.y) / h;
    float haze = exp(-q.x * q.x / 0.6) * exp(-(q.y - 0.4) * (q.y - 0.4) / 1.1);
    float column = exp(-q.x * q.x / 0.12) * smoothstep(-0.1, 0.5, q.y) * (1.0 - smoothstep(0.9, 2.4, q.y));
    float vig = 1.0 - 0.8 * smoothstep(0.3, 1.5, length(vClip * vec2(1.0, 0.85)));
    vec3 c = (uTint * 0.05 + vec3(0.012, 0.011, 0.014)) * vig + uTint * (0.11 * haze + 0.05 * column);
    float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    outColor = vec4(c + (n - 0.5) / 255.0, uVeil);
  }
}
`;
