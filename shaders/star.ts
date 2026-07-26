/**
 * Star layer shader — one program, three layers (near / far / deep reveal),
 * behavior parameterized by uniforms so the depth-coupling logic is
 * authored once. GLSL (WebGL2). The same logic ports 1:1 to TSL node
 * materials for the WebGPU path — see README "Render path".
 *
 * Requirements encoded here (PRD 4.2 / ARCH 5.3):
 *  - additive blending + circular soft falloff (never square GL points)
 *  - per-vertex temperature tint + per-vertex twinkle phase (uTime only,
 *    zero CPU per-star work)
 *  - near layer shrinks/dims, far layer grows/brightens with zoomProgress
 *  - deep-reveal layer fades in via smoothstep past the ~0.7 threshold
 *  - gravitational-lensing displacement around the cursor, strength
 *    coupled to zoom depth (PRD 4.5)
 *  - infinite Z-wrap around the camera so warp dashes fly through stars
 */

export const STAR_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uCamZ;
uniform float uZoom;      // normalized zoomProgress 0–1
uniform float uBoost;     // warp post intensity 0–1
uniform float uPixelRatio;
uniform float uSizeFrom;
uniform float uSizeTo;
uniform float uAlphaFrom;
uniform float uAlphaTo;
uniform float uReveal;    // 1 = deep-reveal smoothstep mode
uniform float uThreshold;
uniform float uFadeWidth;
uniform float uWrapDepth;
uniform float uWrapAhead;
uniform vec2  uCursor;    // pointer in NDC (-1..1)
uniform float uLens;      // lens displacement strength (NDC units)
uniform float uLensRadius;
uniform float uAspect;

attribute float aSize;
attribute float aPhase;
attribute vec3  aColor;

varying vec3  vColor;
varying float vAlpha;
varying float vBig; // 0–1: earns diffraction spikes in the fragment

void main() {
  vColor = aColor;

  // Infinite field: wrap each star's Z into a window around the camera
  vec3 p = position;
  float zRel = p.z - uCamZ;
  zRel = mod(zRel + uWrapDepth - uWrapAhead, uWrapDepth) - uWrapDepth + uWrapAhead;
  p.z = uCamZ + zRel;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);

  // Per-vertex twinkle from a single uTime uniform
  float twinkle = 0.72 + 0.28 * sin(uTime * (0.6 + fract(aPhase * 7.31) * 1.9) + aPhase * 6.2831);

  // Zoom-depth coupling
  float zoomSize = mix(uSizeFrom, uSizeTo, uZoom);
  float alpha = uReveal > 0.5
    ? smoothstep(uThreshold - uFadeWidth, uThreshold + uFadeWidth, uZoom)
    : mix(uAlphaFrom, uAlphaTo, uZoom);
  vAlpha = alpha * twinkle * (1.0 + uBoost * 0.7);

  vec4 clip = projectionMatrix * mv;

  // Gravitational lensing around the cursor (screen space)
  if (uLens > 0.00005 && clip.w > 0.0) {
    vec2 ndc = clip.xy / clip.w;
    vec2 d = ndc - uCursor;
    d.x *= uAspect;
    float r = length(d) + 1e-5;
    float g = exp(-(r * r) / (uLensRadius * uLensRadius));
    vec2 dir = d / r;
    vec2 disp = (dir * -0.8 + vec2(-dir.y, dir.x) * 0.5) * uLens * g;
    disp.x /= uAspect;
    clip.xy = (ndc + disp) * clip.w;
  }

  gl_Position = clip;

  float viewDist = max(0.001, -mv.z);
  float size = aSize * zoomSize * (0.85 + 0.15 * twinkle) * uPixelRatio * (260.0 / viewDist);
  float finalSize = clamp(size * (1.0 + uBoost * 0.5), 0.0, 60.0);
  // only the biggest screen-space stars earn cinema diffraction spikes
  vBig = smoothstep(16.0, 38.0, finalSize);
  gl_PointSize = finalSize;
}
`;

export const STAR_FRAGMENT = /* glsl */ `
varying vec3  vColor;
varying float vAlpha;
varying float vBig;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv) * 2.0;
  float core = pow(smoothstep(1.0, 0.0, d), 2.4);
  float halo = smoothstep(1.0, 0.35, d) * 0.3;
  // 4-point diffraction cross — anamorphic lens glint on hero stars
  float sx = pow(max(0.0, 1.0 - abs(uv.y) * 6.0), 3.0) * max(0.0, 1.0 - abs(uv.x) * 2.0);
  float sy = pow(max(0.0, 1.0 - abs(uv.x) * 6.0), 3.0) * max(0.0, 1.0 - abs(uv.y) * 2.0);
  float glint = (sx + sy) * vBig * 0.7;
  float i = (core + halo + glint) * vAlpha;
  if (i < 0.004) discard;
  gl_FragColor = vec4(vColor * i, i);
}
`;
