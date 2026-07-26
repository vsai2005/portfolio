/**
 * Volumetric light shafts — crepuscular rays fanning out from a bright
 * source. Angular simplex noise (sampled on the unit circle so there is
 * no atan seam) gates slow-sweeping spokes that fall off with radius;
 * the center is hollow so the source object sits inside. Additive
 * billboard drawn BEHIND the hero with depth-test on, so geometry
 * (the sun, belt rocks) occludes the rays naturally.
 */
import { NOISE2D_GLSL } from "./chunks";

export const RAYS_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const RAYS_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec3  uColor;
uniform float uGain;
varying vec2 vUv;

${NOISE2D_GLSL}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0 || r < 0.02) discard;

  // seamless angular noise: sample on the unit circle, slow sweep
  vec2 dir = p / r;
  float n = fbm2(dir * 2.6 + vec2(uTime * 0.03, -uTime * 0.02));
  float n2 = fbm2(dir * 6.0 - vec2(uTime * 0.05, uTime * 0.04));
  float rays = pow(smoothstep(0.34, 0.9, n * 0.7 + n2 * 0.45), 2.0);

  // radial falloff — hollow center, long soft reach
  float fall = pow(max(0.0, 1.0 - r), 1.7) * smoothstep(0.02, 0.22, r);

  float i = rays * fall * uGain;
  if (i < 0.004) discard;
  gl_FragColor = vec4(uColor * i, clamp(i, 0.0, 1.0));
}
`;
