/**
 * Living-star surface, film pass — DOMAIN-WARPED 3D fbm (turbulence fed
 * through turbulence) for organic convection, plus a ridged-noise layer
 * for magnetic filaments that arc across the surface in HDR. Limb
 * darkening sells the gaseous body. The GlowShell corona + PostFX bloom
 * + LensFlare finish the star.
 */
import { NOISE3D_GLSL } from "./chunks";

export const SUN_VERTEX = /* glsl */ `
varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vView;

void main() {
  vPos = position;
  vNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

export const SUN_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uAudio; // 0–1 soundtrack low-band — the star breathes
uniform vec3  uHot;   // hottest cell color (near white)
uniform vec3  uMid;   // body color (project accent)
uniform vec3  uDark;  // cool inter-granule gaps

varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vView;

${NOISE3D_GLSL}

void main() {
  vec3 p = normalize(vPos);
  float t = uTime * 0.045;

  // domain warp: two low-frequency flows displace the sampling domain
  float q1 = fbm3(p * 2.1 + vec3(t, -t * 0.6, t * 0.4));
  float q2 = fbm3(p * 2.1 + vec3(-t * 0.5, t * 0.8, -t * 0.3) + 4.7);
  vec3 wp = p * 3.4 + vec3(q1, q2, q1 * q2) * 1.8;

  float flow  = fbm3(wp + vec3(t * 0.6));
  float cells = fbm3(p * 8.5 + vec3(q2, q1, q2) * 1.2 - vec3(t * 1.3, t, -t));

  // ridged noise → magnetic filaments arcing across the surface
  float ridge = pow(1.0 - abs(2.0 * cells - 1.0), 3.0);

  float granule = smoothstep(0.30, 0.75, flow * 0.6 + cells * 0.45);
  vec3 col = mix(uDark, uMid, granule);

  // hot cells + filaments punch into HDR — but hold saturation: movie
  // suns keep surface detail, they don't clip to a white disc
  float hot = smoothstep(0.62, 0.97, flow * 0.45 + ridge * 0.6);
  col = mix(col, uHot, hot * 0.85) * (1.05 + hot * 1.5 + ridge * 0.5);

  // limb darkening — the sphere reads as a gaseous body, not a ball
  float ndv = abs(dot(normalize(vNormal), normalize(vView)));
  col *= 0.5 + 0.5 * pow(ndv, 0.65);

  // the soundtrack breathes through the star
  col *= 1.0 + uAudio * 0.45;

  gl_FragColor = vec4(col, 1.0);
}
`;
