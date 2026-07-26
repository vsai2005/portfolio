/**
 * Stargate portal — a swirling energy vortex disc. Streaks spiral into a
 * white-hot HDR core (the bloom pass ignites it); the rim dissolves into
 * the accent color. Additive, camera-facing, drawn inside the gate ring.
 */
import { NOISE2D_GLSL } from "./chunks";

export const PORTAL_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const PORTAL_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec3  uHot;
uniform vec3  uMid;
uniform vec3  uEdge;
varying vec2 vUv;

${NOISE2D_GLSL}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;

  float ang = atan(p.y, p.x);
  // spiral coordinates — tighter twist toward the core, domain-warped
  float swirl = ang + (1.0 - r) * 4.5 - uTime * 0.9;
  float n = warpFbm(vec2(r * 3.6 - uTime * 0.3, swirl * 1.5), uTime * 0.25);
  float streaks = smoothstep(0.35, 0.9, n);

  float core = smoothstep(0.55, 0.0, r);
  vec3 col = mix(uEdge, uMid, core);
  col = mix(col, uHot, pow(core, 2.0));

  float i = (0.25 + streaks) * (0.3 + core * 2.2);
  i *= smoothstep(1.0, 0.82, r); // dissolve at the rim

  if (i < 0.004) discard;
  gl_FragColor = vec4(col * i, clamp(i, 0.0, 1.0));
}
`;
