/**
 * Traversable wormhole — same geodesic bending as the black hole but
 * with a THROAT instead of a horizon: rays that fall below r=1 pass
 * through and sample the galaxy along a rotated direction (the "other
 * side" of the universe, warm-tinted so it reads as somewhere else).
 * Grazing rays smear into an Einstein ring at the rim. GLSL3.
 */

export const WORM_VERTEX = /* glsl */ `
out vec3 vWorld;
void main() {
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

export const WORM_FRAGMENT = /* glsl */ `
precision highp float;

uniform vec3  uCamPos;
uniform vec3  uHolePos;
uniform float uRs;      // throat radius, world units
uniform sampler2D uGalaxy;
uniform mat3  uBgRot;
uniform mat3  uFarRot;  // rotation applied to through-rays: the far side
uniform vec3  uTint;    // far-side tint

in vec3 vWorld;
out vec4 fragColor;

vec3 sampleGalaxy(vec3 d, mat3 rot) {
  d = normalize(rot * d);
  float u = atan(d.z, d.x) * 0.15915494309 + 0.5;
  float v = acos(clamp(d.y, -1.0, 1.0)) * 0.31830988618;
  return texture(uGalaxy, vec2(u, 1.0 - v)).rgb * 1.2;
}

void main() {
  vec3 rd = normalize(vWorld - uCamPos);
  vec3 p = (uCamPos - uHolePos) / uRs; // camera, hole-centred, rs units

  // analytic impact parameter: distance from the hole to the sight line
  float along = dot(p, rd);
  vec3 q = p - along * rd; // center → closest point on the ray
  float d = max(length(q), 1e-4);
  vec3 perp = q / d; // unit vector pointing AWAY from the hole

  vec3 col;
  float a;

  if (d < 1.0) {
    // THROUGH the throat: the far side of the universe, fisheye-warped
    vec3 dir = normalize(rd - perp * (1.5 * (1.0 - d)));
    col = sampleGalaxy(dir, uFarRot) * uTint * 1.5;
    a = 1.0;
  } else {
    // lens halo: light bent toward the throat, fading smoothly to
    // nothing — the quad never owns untouched sky (no visible edges)
    vec3 dir = normalize(rd - perp * (0.9 / (d * d)));
    a = smoothstep(2.4, 1.12, d);
    col = sampleGalaxy(dir, uBgRot) * a;
  }

  // Einstein ring — one thin blaze of piled-up starlight at the rim
  float ring = smoothstep(0.1, 0.0, abs(d - 1.04)) * 1.6;
  col += vec3(0.75, 0.95, 1.0) * ring;
  a = max(a, min(ring, 1.0));

  if (a < 0.01) discard;
  fragColor = vec4(col, clamp(a, 0.0, 1.0));
}
`;
