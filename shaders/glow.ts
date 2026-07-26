/**
 * Fresnel rim-glow shell — an inverted (BackSide) sphere scaled slightly
 * past its host so only the silhouette edge lights up. Output is HDR
 * (intensity can exceed 1.0) so the bloom pass in PostFX picks it up and
 * turns every hero core into a light source. Additive, depth-read only.
 */

export const GLOW_VERTEX = /* glsl */ `
uniform float uPower;
varying float vFresnel;

void main() {
  vec3 n = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 v = normalize(-mv.xyz);
  // abs() so the BackSide (flipped) normals still read as a rim
  vFresnel = pow(1.0 - abs(dot(n, v)), uPower);
  gl_Position = projectionMatrix * mv;
}
`;

export const GLOW_FRAGMENT = /* glsl */ `
uniform vec3  uColor;
uniform float uIntensity; // HDR — >1 feeds the bloom threshold
varying float vFresnel;

void main() {
  float f = vFresnel * uIntensity;
  if (f < 0.004) discard;
  gl_FragColor = vec4(uColor * f, clamp(f, 0.0, 1.0));
}
`;
