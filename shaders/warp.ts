/**
 * Hyperspace tunnel — the warp is no longer streaks over the scene, it's
 * a vortex you're INSIDE. Screen radius maps to tunnel depth (0.35/r),
 * so star-lines rush from the vanishing point and wrap around the
 * viewer; a slight angular twist corkscrews the whole bore, and the
 * three color channels sample at offset angles for spectral tearing.
 * Drawn only while `warp.boost > 0`; fully skipped at rest.
 */
import { NOISE2D_GLSL } from "./chunks";

export const WARP_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}
`;

export const WARP_FRAGMENT = /* glsl */ `
uniform float uBoost;   // 0–1
uniform float uTime;
uniform float uAspect;
uniform float uChroma;  // spectral tear angle offset
uniform vec3  uTint;    // destination world's accent
varying vec2 vUv;

${NOISE2D_GLSL}

float bore(vec2 uv, float t, float angOff) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + angOff;
  float depth = 0.35 / (r + 0.06) + t * 4.5; // rushing toward the eye
  float swirl = ang + depth * 0.16;          // corkscrew twist
  float lines = pow(fbm2q(vec2(swirl * 4.0, depth * 1.35)), 3.0) * 2.4;
  float rings = pow(0.5 + 0.5 * sin(depth * 9.0 - t * 2.2), 6.0) * 0.7;
  return lines + rings * lines;
}

void main() {
  vec2 uv = vUv * 2.0 - 1.0;
  uv.x *= uAspect;
  float r = length(uv);

  float t = uTime;
  float rr = bore(uv, t, uChroma * 14.0);
  float gg = bore(uv, t, 0.0);
  float bb = bore(uv, t, -uChroma * 14.0);

  // hollow the vanishing point, fade the rim
  float mask = smoothstep(1.35, 0.3, r) * smoothstep(0.015, 0.15, r);
  // white-hot event glare at the center of the bore
  vec3 glare = vec3(0.85, 0.92, 1.0) * smoothstep(0.5, 0.02, r) * 0.6;

  vec3 streaks = vec3(rr * 0.55, gg * 0.75, bb);
  // tunnel wears the destination's color
  float lum = (streaks.r + streaks.g + streaks.b) * 0.33;
  streaks = mix(streaks, lum * uTint * 2.2, 0.55);
  vec3 col = (streaks * 0.9 + glare) * mask;

  // portal ring: collapses inward on approach, blasts outward on exit
  float ringR = (1.0 - uBoost) * 1.25 + 0.03;
  float portal = smoothstep(0.07, 0.0, abs(r - ringR)) * uBoost;
  col += (uTint * 1.5 + vec3(0.35)) * portal;

  float b = uBoost * uBoost;
  col *= b * 2.4;

  float a = clamp(max(max(col.r, col.g), col.b), 0.0, 1.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(col, a);
}
`;
