/**
 * Relativistic accretion disk — an annulus of spiraling plasma around a
 * pure-black event horizon. Log-spiral fbm streaks orbit inward, the
 * inner edge burns in HDR (up to ~3× white → the bloom pass ignites it),
 * and doppler beaming brightens the approaching side like a real
 * rotating disk. Rendered twice: a tilted horizontal disk + a dimmer
 * camera-facing ring that fakes the gravitationally-lensed image.
 */
import { NOISE2D_GLSL } from "./chunks";

export const DISK_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const DISK_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uInner;  // inner radius, normalized (outer edge = 1.0)
uniform float uGain;   // overall HDR gain (lensed ring is dimmer)
uniform vec3  uHot;    // white-hot inner plasma
uniform vec3  uMid;    // body color
uniform vec3  uEdge;   // cool outer rim (site accent)
varying vec2 vUv;

${NOISE2D_GLSL}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r < uInner || r > 1.0) discard;

  float theta = atan(p.y, p.x);

  // domain-warped log-spiral turbulence orbiting inward
  float spiral = warpFbm(
    vec2(log(r) * 5.0 - uTime * 0.5, theta * 2.2 + log(r) * 8.0),
    uTime * 0.3
  );
  float streaks = smoothstep(0.32, 0.85, spiral);

  // radial energy profile — blazing at the inner edge
  float t01 = (r - uInner) / (1.0 - uInner);
  float heat = pow(1.0 - t01, 2.1);

  // doppler beaming — the approaching side outshines the receding side
  float dop = 1.0 + 0.85 * sin(theta + uTime * 0.12);

  vec3 col = mix(uEdge, uMid, heat);
  col = mix(col, uHot, pow(heat, 1.8));

  float edgeIn  = smoothstep(uInner, uInner + 0.06, r);
  float edgeOut = smoothstep(1.0, 0.82, r);
  float i = (0.30 + 1.05 * streaks) * (0.30 + heat * 1.6) * dop * uGain
          * edgeIn * edgeOut;

  // white-hot photon rim hugging the innermost stable orbit
  float rim = smoothstep(0.035, 0.0, abs(r - (uInner + 0.045))) * 2.4 * uGain;
  col = mix(col, uHot, clamp(rim, 0.0, 1.0));
  i += rim * dop * 0.6;

  if (i < 0.004) discard;
  gl_FragColor = vec4(col * i, clamp(i, 0.0, 1.0));
}
`;
