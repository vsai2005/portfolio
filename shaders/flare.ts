/**
 * Anamorphic lens flare — hot core glint + the wide horizontal streak a
 * cinema anamorphic lens smears across bright sources, plus a short
 * vertical spike. HDR core feeds the bloom. Additive billboard quad.
 */

export const FLARE_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const FLARE_FRAGMENT = /* glsl */ `
uniform vec3  uColor;
uniform float uIntensity;
varying vec2 vUv;

void main() {
  vec2 uv = vUv * 2.0 - 1.0;
  float r = length(uv);

  float core = pow(smoothstep(1.0, 0.0, r), 5.0);
  float streakH = pow(max(0.0, 1.0 - abs(uv.y) * 7.0), 2.5)
                * pow(max(0.0, 1.0 - abs(uv.x)), 1.3);
  float streakV = pow(max(0.0, 1.0 - abs(uv.x) * 10.0), 3.0)
                * pow(max(0.0, 1.0 - abs(uv.y)), 1.6) * 0.5;

  float i = (core * 1.7 + streakH * 1.1 + streakV) * uIntensity;
  vec3 col = mix(uColor, vec3(1.0), core * 0.6);

  if (i < 0.004) discard;
  gl_FragColor = vec4(col * i, clamp(i, 0.0, 1.0));
}
`;
