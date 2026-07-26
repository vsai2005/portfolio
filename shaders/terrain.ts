/**
 * Living terrain — a wireframe plane displaced by animated fbm in the
 * vertex stage (waves roll across the field), fragment brightness rides
 * the height so crests glow into HDR while valleys fall dark. Additive.
 */

export const TERRAIN_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uAmp;
varying float vH;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(11.3, -7.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  float h = fbm(position.xy * 0.45 + vec2(uTime * 0.22, uTime * 0.16));
  vH = h;
  vec3 pos = position;
  pos.z += h * uAmp;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const TERRAIN_FRAGMENT = /* glsl */ `
uniform vec3 uDeep;
uniform vec3 uGlow;
varying float vH;

void main() {
  float t = smoothstep(0.15, 0.9, vH);
  vec3 col = mix(uDeep, uGlow, t) * (0.3 + vH * 2.0);
  float a = 0.2 + t * 0.8;
  gl_FragColor = vec4(col * a, a);
}
`;
