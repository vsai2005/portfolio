/**
 * Living planet — procedural continents (3D fbm), drifting cloud deck,
 * a day/night terminator driven by a light direction, CITY LIGHTS
 * glittering on the night side of the landmasses (HDR → bloom), and a
 * fresnel atmosphere rim that only glows where the sun grazes it.
 */
import { NOISE3D_GLSL } from "./chunks";

export const PLANET_VERTEX = /* glsl */ `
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

export const PLANET_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec3  uLightDir; // view-space unit vector toward the sun
uniform vec3  uOcean;
uniform vec3  uLand;
uniform vec3  uCity;

varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vView;

${NOISE3D_GLSL}

void main() {
  vec3 p = normalize(vPos);
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vView);

  // continents
  float land = smoothstep(0.5, 0.56, fbm3(p * 2.3 + 7.1));
  float detail = fbm3(p * 9.0) * 0.5;
  vec3 surface = mix(uOcean, uLand * (0.75 + detail), land);

  // day/night terminator
  float day = smoothstep(-0.12, 0.28, dot(n, uLightDir));

  // cloud deck, drifting on its own rotation — and casting SHADOWS on
  // the ground (the deck sampled slightly toward the sun)
  vec3 cdrift = vec3(uTime * 0.01, 0.0, uTime * 0.006);
  float clouds = smoothstep(0.55, 0.85, fbm3(p * 4.0 + cdrift));
  float cshadow = smoothstep(0.55, 0.85, fbm3((p - uLightDir * 0.05) * 4.0 + cdrift));
  surface *= 1.0 - cshadow * 0.32 * day;
  surface = mix(surface, vec3(0.9, 0.93, 0.97), clouds * 0.85);

  vec3 col = surface * (0.06 + day * 1.05);

  // sun glint off the open ocean — a hot HDR sparkle that blooms
  vec3 h = normalize(uLightDir + v);
  float glint = pow(max(dot(n, h), 0.0), 90.0)
              * (1.0 - land) * (1.0 - clouds) * day;
  col += vec3(1.0, 0.95, 0.85) * glint * 2.4;

  // aurora ovals shimmering at the poles, night side
  float lat = abs(p.y);
  float oval = smoothstep(0.68, 0.78, lat) * smoothstep(0.96, 0.86, lat);
  float ribbon = fbm3(vec3(p.x * 6.0, p.y * 11.0, p.z * 6.0) + uTime * 0.05);
  float aurora = oval * smoothstep(0.5, 0.8, ribbon) * (1.0 - day);
  col += vec3(0.3, 1.0, 0.6) * aurora * 1.5;

  // city lights sparkle on the dark land
  float cities = pow(fbm3(p * 16.0 + 3.3), 6.0) * 42.0;
  cities *= land * (1.0 - clouds) * (1.0 - day);
  col += uCity * min(cities, 1.4) * 1.8; // HDR — feeds the bloom

  // atmosphere rim, lit side only
  float rim = pow(1.0 - abs(dot(n, v)), 3.0);
  col += vec3(0.35, 0.6, 1.0) * rim * (0.25 + day * 1.15);

  gl_FragColor = vec4(col, 1.0);
}
`;
