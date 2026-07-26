/**
 * Volumetric cloud slices — the classic sliced-volume technique: many
 * large translucent planes stacked through camera space, each sampling
 * domain-warped turbulence at a different seed. Parallax between slices
 * reads as a true 3D fog bank, and the camera physically passes through
 * layers on the zoom descent. Additive, very low alpha per slice.
 */
import { NOISE2D_GLSL } from "./chunks";

export const CLOUDS_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const CLOUDS_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uSeed;
uniform float uAlpha;
uniform vec3  uColA;
uniform vec3  uColB;
varying vec2 vUv;

${NOISE2D_GLSL}

void main() {
  vec2 p = (vUv - 0.5) * vec2(3.2, 1.8) + uSeed;
  // cheap turbulence: fullscreen × many slices — every noise tap counts
  float n = fbm2q(p + vec2(uTime * 0.02, -uTime * 0.012));
  float n2 = fbm2q(p * 1.9 - uSeed + vec2(-uTime * 0.015, uTime * 0.01));
  float mask = smoothstep(0.46, 0.9, n * 0.72 + n2 * 0.4);

  // elliptical edge fade so slice borders never show
  vec2 d = (vUv - 0.5) * vec2(2.0, 2.4);
  float edge = smoothstep(1.0, 0.45, length(d));

  vec3 col = mix(uColA, uColB, smoothstep(0.35, 0.8, n2)) * mask;
  float a = mask * edge * uAlpha;

  if (a < 0.003) discard;
  gl_FragColor = vec4(col * a, a);
}
`;
