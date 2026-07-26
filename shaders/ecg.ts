/**
 * Holographic vitals — a scrolling ECG trace (P wave, QRS complex,
 * T wave synthesized from gaussians) glowing on a scan-lined holo
 * panel with a faint grid. HDR trace → bloom. Additive.
 */

export const ECG_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const ECG_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec3  uColor;
varying vec2 vUv;

float ecg(float x) {
  float t = fract(x);
  float p  =  0.12 * exp(-pow((t - 0.25) * 18.0, 2.0));
  float q  = -0.14 * exp(-pow((t - 0.42) * 60.0, 2.0));
  float r  =  1.00 * exp(-pow((t - 0.47) * 48.0, 2.0));
  float s  = -0.20 * exp(-pow((t - 0.52) * 55.0, 2.0));
  float tw =  0.26 * exp(-pow((t - 0.72) * 14.0, 2.0));
  return p + q + r + s + tw;
}

void main() {
  vec2 uv = vUv;
  float x = uv.x * 2.2 + uTime * 0.55;
  float y = ecg(x) * 0.3 + 0.45;

  float line = exp(-abs(uv.y - y) * 70.0);
  float glow = exp(-abs(uv.y - y) * 14.0) * 0.35;

  float grid = (step(0.955, fract(uv.x * 12.0)) + step(0.94, fract(uv.y * 7.0))) * 0.07;
  float scan = 0.88 + 0.12 * sin(uv.y * 150.0 + uTime * 9.0);
  float edge = smoothstep(0.0, 0.07, uv.x) * smoothstep(1.0, 0.93, uv.x)
             * smoothstep(0.0, 0.12, uv.y) * smoothstep(1.0, 0.88, uv.y);

  float i = (line * 1.9 + glow + grid) * scan * edge;
  if (i < 0.004) discard;
  gl_FragColor = vec4(uColor * i * 1.6, clamp(i, 0.0, 1.0) * 0.92);
}
`;
