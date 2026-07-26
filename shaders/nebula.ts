/**
 * Procedural nebula haze — film pass. Domain-warped simplex turbulence
 * (fbm through fbm) with THREE hues (cool blue, warm amber, deep violet)
 * so the sky reads like a graded movie plate, not programmer fog.
 * A single far plane, additive, recedes on zoom.
 */
import { NOISE2D_GLSL } from "./chunks";

export const NEBULA_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const NEBULA_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uZoom;
uniform float uOpacity;
uniform float uRecede;
uniform vec3  uCool;
uniform vec3  uWarm;
uniform vec3  uViolet;
varying vec2 vUv;

${NOISE2D_GLSL}

void main() {
  // tilted galactic band through the frame
  vec2 uv = vUv - 0.5;
  vec2 band = vec2(uv.x * 0.86 - uv.y * 0.5, uv.x * 0.5 + uv.y * 0.86);
  float bandMask = exp(-band.y * band.y * 12.0);

  float t = uTime * 0.01;
  float n1 = warpFbm(band * 4.2 + vec2(t, -t * 0.6), t * 2.0);
  float n2 = fbm2q(band * 6.8 - vec2(t * 0.8, t)); // cheap detail octave
  float clouds = smoothstep(0.38, 0.95, n1 * 0.7 + n2 * 0.45);

  // three-hue grade: violet shadows → cool mids → warm highlights
  vec3 col = mix(uViolet, uCool, smoothstep(0.15, 0.6, n1));
  col = mix(col, uWarm, smoothstep(0.55, 0.95, n2)) * clouds;

  float edge = smoothstep(0.5, 0.18, length(uv)); // vignette the plane edges
  float a = clouds * bandMask * edge * uOpacity * (1.0 - uZoom * uRecede);

  if (a < 0.004) discard;
  gl_FragColor = vec4(col * a, a);
}
`;
