// Lobby fx shader pair (own): vertex colour with alpha. uScreen = 1 takes aPos.xy as clip space (backdrop);
// uSoft = 1 (light cones) fades faces seen edge-on, using the vertex normal against the view direction, and
// fragments near the eye (coneEyeFade in ../fx.ts), so the camera orbiting through a cone does not relight the view.

import { CONE_FADE_FAR, CONE_FADE_NEAR } from '../fx';

export const FX_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aColor;
uniform mat4 uViewProj;
uniform vec3 uEye;
uniform int uScreen;
uniform int uSoft;
out vec4 vColor;
out vec3 vPos;
void main() {
  vec4 c = aColor;
  vPos = aPos;
  if (uScreen == 1) {
    gl_Position = vec4(aPos.xy, 0.0, 1.0);
  } else {
    gl_Position = uViewProj * vec4(aPos, 1.0);
    if (uSoft == 1) {
      vec3 v = normalize(uEye - aPos);
      float facing = abs(dot(normalize(aNormal), v));
      c.a *= facing * facing;
    }
  }
  vColor = c;
}
`;

export const FX_FRAG = `#version 300 es
precision highp float;
precision highp int;
uniform vec3 uEye;
uniform int uSoft;
in vec4 vColor;
in vec3 vPos;
out vec4 outColor;
void main() {
  vec4 c = vColor;
  if (uSoft == 1) c.a *= smoothstep(${CONE_FADE_NEAR.toFixed(1)}, ${CONE_FADE_FAR.toFixed(1)}, length(vPos - uEye));
  outColor = c;
}
`;
