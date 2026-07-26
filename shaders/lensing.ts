/**
 * TRUE gravitational lensing — per-pixel photon geodesics around a
 * Schwarzschild black hole (the same d²x/dλ² = −3/2 h² x/r⁵ compact
 * form used by Interstellar's DNGR renderer, integrated with a
 * leapfrog marcher in units of the Schwarzschild radius).
 *
 * Each fragment fires a light ray BACKWARD from the camera; the march
 * bends it through curved spacetime. Rays that spiral below r=1 fall
 * into the event horizon (pure black). Rays that cross the accretion
 * disk plane accumulate hot plasma (multiple images arise naturally —
 * the far side of the disk appears ABOVE and BELOW the hole, and the
 * photon ring emerges by itself from near-critical orbits). Escaping
 * rays sample the real NASA galaxy panorama along their deflected
 * direction, so the Milky Way visibly warps and smears around the
 * shadow as you move. Fragments with negligible deflection output
 * alpha 0 — the quad dissolves seamlessly into the live scene.
 *
 * GLSL3 (textureLod needs ES3); the material sets glslVersion.
 */
import { NOISE2D_GLSL } from "./chunks";

export const LENS_VERTEX = /* glsl */ `
out vec3 vWorld;
void main() {
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

export const LENS_FRAGMENT = /* glsl */ `
precision highp float;

uniform vec3  uCamPos;
uniform vec3  uHolePos;
uniform float uRs;      // Schwarzschild radius, world units
uniform vec3  uDiskN;   // disk plane normal (world, unit)
uniform vec3  uDiskT1;  // disk tangent basis
uniform vec3  uDiskT2;
uniform float uDiskIn;  // disk radii in units of rs
uniform float uDiskOut;
uniform float uTime;
uniform vec3  uHot;
uniform vec3  uMid;
uniform vec3  uEdge;
uniform sampler2D uGalaxy;
uniform mat3  uBgRot;

in vec3 vWorld;
out vec4 fragColor;

${NOISE2D_GLSL}

vec3 sampleGalaxy(vec3 d) {
  d = normalize(uBgRot * d);
  float u = atan(d.z, d.x) * 0.15915494309 + 0.5;
  float v = acos(clamp(d.y, -1.0, 1.0)) * 0.31830988618;
  return textureLod(uGalaxy, vec2(u, 1.0 - v), 0.0).rgb * 1.2;
}

void main() {
  vec3 rd = normalize(vWorld - uCamPos);
  // hole-centred coordinates in units of rs
  vec3 p = (uCamPos - uHolePos) / uRs;

  // fast-forward to the 20-rs bubble of influence (analytic)
  float R = 20.0;
  float b = dot(p, rd);
  float c = dot(p, p) - R * R;
  if (c > 0.0) {
    float disc = b * b - c;
    if (disc < 0.0) discard;            // never enters — untouched sky
    float t0 = -b - sqrt(disc);
    if (t0 < 0.0) discard;              // bubble is behind the camera
    p += rd * t0;
  }

  vec3 v = rd;
  vec3 hv = cross(p, v);
  float h2 = dot(hv, hv);

  vec3  diskC = vec3(0.0);
  float diskA = 0.0;
  bool  captured = false;
  float prevSide = dot(p, uDiskN);
  vec3  prevP = p;

  for (int i = 0; i < 96; i++) {
    float r2 = dot(p, p);
    float r  = sqrt(r2);
    if (r < 0.98) { captured = true; break; }
    if (r > 20.5 && dot(p, v) > 0.0) break; // escaped, outbound

    float dt = clamp(r * 0.2, 0.045, 0.85);
    // photon geodesic: pure inverse-cube "pull" on the velocity
    v += (-1.5 * h2 * p / (r2 * r2 * r)) * dt;
    v = normalize(v);
    prevP = p;
    p += v * dt;

    // accretion-disk crossing — interpolate the EXACT plane hit so the
    // march steps never band into visible stair-steps
    float side = dot(p, uDiskN);
    if (side * prevSide < 0.0 && diskA < 0.98) {
      float f = prevSide / (prevSide - side);
      vec3 hit = mix(prevP, p, clamp(f, 0.0, 1.0));
      vec3 inPlane = hit - uDiskN * dot(hit, uDiskN);
      float rr = length(inPlane);
      if (rr > uDiskIn && rr < uDiskOut) {
        float ang = atan(dot(inPlane, uDiskT2), dot(inPlane, uDiskT1));
        float t01 = (rr - uDiskIn) / (uDiskOut - uDiskIn);
        float heat = pow(1.0 - t01, 2.0);
        float sp = fbm2q(vec2(log(rr) * 4.0 - uTime * 0.5,
                              ang * 2.0 + log(rr) * 7.0));
        // Kerr-style beaming: the approaching side blazes, the receding
        // side dims to embers — the real Gargantua asymmetry
        float dop = 0.3 + 1.15 * (0.5 + 0.5 * sin(ang + uTime * 0.1));
        vec3 dc = mix(uEdge, uMid, heat);
        dc = mix(dc, uHot, pow(heat, 1.7));
        float em = (0.35 + smoothstep(0.3, 0.85, sp))
                 * (0.35 + heat * 2.1) * dop;
        // soft inner/outer rims
        em *= smoothstep(uDiskIn, uDiskIn * 1.18, rr)
            * smoothstep(uDiskOut, uDiskOut * 0.8, rr);
        float ca = (0.5 + 0.45 * heat) * (1.0 - diskA)
                 * smoothstep(uDiskIn, uDiskIn * 1.18, rr)
                 * smoothstep(uDiskOut, uDiskOut * 0.8, rr);
        diskC += dc * em * (1.0 - diskA);
        diskA += ca;
      }
    }
    prevSide = side;
  }

  vec3  behind = vec3(0.0);
  float behindA = 1.0;
  if (!captured) {
    // only own the pixel where spacetime meaningfully bent the ray;
    // straight rays go transparent and the live scene shows through
    float defl = 1.0 - dot(v, rd);
    behindA = smoothstep(0.0006, 0.02, defl);
    behind = sampleGalaxy(v) * behindA;
  }

  vec3  rgb = diskC + behind * (1.0 - diskA);
  float a = clamp(diskA + behindA * (1.0 - diskA), 0.0, 1.0);
  if (a < 0.01) discard;
  fragColor = vec4(rgb, a);
}
`;
