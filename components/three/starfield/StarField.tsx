"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  ShaderMaterial,
} from "three";
import { starfield } from "@/lib/content";
import { detectEnv } from "@/lib/hooks/env";
import { pointer, warp } from "@/lib/state/signals";
import { usePortfolio } from "@/lib/state/store";
import { STAR_FRAGMENT, STAR_VERTEX } from "@/shaders/star";

/**
 * The layered star field (PRD 4.2 / ARCH 5). Three Points layers share
 * one shader program; the depth behavior is pure uniforms:
 *
 *   near  (~15k) — shrinks and dims on zoom: "left behind"
 *   far   (~5k)  — grows and brightens: "comes forward"
 *   deep  (~1.8k)— invisible until zoomProgress crosses ~0.7, then
 *                  smoothsteps in: the payoff moment
 *
 * Per-vertex temperature tint + twinkle phase are baked ONCE at
 * creation; runtime cost is one uTime uniform. Positions wrap around the
 * camera Z in the vertex stage so warp dashes fly through the field.
 * Every geometry + material is disposed on unmount (Invariant 4).
 */

type LayerKind = "near" | "far" | "deep";

interface LayerSpec {
  count: number;
  radius: [number, number];
  size: [number, number];
  uniforms: {
    uSizeFrom: number;
    uSizeTo: number;
    uAlphaFrom: number;
    uAlphaTo: number;
    uReveal: number;
    uThreshold: number;
    uFadeWidth: number;
  };
}

function specFor(kind: LayerKind, mobile: boolean): LayerSpec {
  const L = starfield.layers;
  if (kind === "near")
    return {
      count: mobile ? L.near.countMobile : L.near.count,
      radius: L.near.radius,
      size: L.near.size,
      uniforms: {
        uSizeFrom: 1,
        uSizeTo: L.near.zoomSize,
        uAlphaFrom: 1,
        uAlphaTo: L.near.zoomOpacity,
        uReveal: 0,
        uThreshold: 0,
        uFadeWidth: 1,
      },
    };
  if (kind === "far")
    return {
      count: mobile ? L.far.countMobile : L.far.count,
      radius: L.far.radius,
      size: L.far.size,
      uniforms: {
        uSizeFrom: 1,
        uSizeTo: L.far.zoomSize,
        uAlphaFrom: L.far.zoomOpacityStart,
        uAlphaTo: 1,
        uReveal: 0,
        uThreshold: 0,
        uFadeWidth: 1,
      },
    };
  return {
    count: mobile ? L.deepReveal.countMobile : L.deepReveal.count,
    radius: L.deepReveal.radius,
    size: L.deepReveal.size,
    uniforms: {
      uSizeFrom: 1,
      uSizeTo: L.deepReveal.zoomSize,
      uAlphaFrom: 0,
      uAlphaTo: 1,
      uReveal: 1,
      uThreshold: L.deepReveal.threshold,
      uFadeWidth: L.deepReveal.fadeWidth,
    },
  };
}

/** Temperature ramp baked per-vertex: cool → white → warm. */
function pickColor(cool: Color, white: Color, warm: Color, out: Color) {
  const u = Math.random();
  if (u < 0.34) out.copy(white).lerp(cool, Math.random());
  else if (u < 0.82) out.copy(white);
  else out.copy(white).lerp(warm, 0.35 + Math.random() * 0.65);
  return out;
}

function buildGeometry(spec: LayerSpec): BufferGeometry {
  const { count, radius, size } = spec;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const sz = new Float32Array(count);
  const ph = new Float32Array(count);
  const cool = new Color(starfield.temperature.cool);
  const white = new Color(starfield.temperature.white);
  const warm = new Color(starfield.temperature.warm);
  const c = new Color();

  for (let i = 0; i < count; i++) {
    // random direction × shell radius
    const theta = Math.random() * Math.PI * 2;
    const cosPhi = Math.random() * 2 - 1;
    const sinPhi = Math.sqrt(1 - cosPhi * cosPhi);
    const r = radius[0] + Math.pow(Math.random(), 0.7) * (radius[1] - radius[0]);
    pos[i * 3] = r * sinPhi * Math.cos(theta);
    pos[i * 3 + 1] = r * sinPhi * Math.sin(theta) * 0.72; // slight galactic squash
    pos[i * 3 + 2] = r * cosPhi;

    pickColor(cool, white, warm, c);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;

    sz[i] = size[0] + Math.pow(Math.random(), 2.2) * (size[1] - size[0]);
    ph[i] = Math.random();
  }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("aColor", new BufferAttribute(col, 3));
  geo.setAttribute("aSize", new BufferAttribute(sz, 1));
  geo.setAttribute("aPhase", new BufferAttribute(ph, 1));
  return geo;
}

function StarLayer({ kind }: { kind: LayerKind }) {
  const ref = useRef<Points>(null);

  const { geometry, material } = useMemo(() => {
    const env = detectEnv();
    const spec = specFor(kind, env.isMobile);
    const geometry = buildGeometry(spec);
    const wrapMax = spec.radius[1];
    const material = new ShaderMaterial({
      vertexShader: STAR_VERTEX,
      fragmentShader: STAR_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uCamZ: { value: starfield.camera.baseZ },
        uZoom: { value: 0 },
        uBoost: { value: 0 },
        uPixelRatio: {
          value: Math.min(2, typeof window === "undefined" ? 1 : window.devicePixelRatio),
        },
        uWrapDepth: { value: wrapMax * 2 },
        uWrapAhead: { value: wrapMax * 0.15 },
        uCursor: { value: [0, 0] },
        uLens: { value: 0 },
        uLensRadius: { value: starfield.cursor.lensRadius },
        uAspect: { value: 1 },
        ...Object.fromEntries(
          Object.entries(spec.uniforms).map(([k, v]) => [k, { value: v }]),
        ),
      },
    });
    return { geometry, material };
  }, [kind]);

  /* Invariant 4 — dispose everything you create. */
  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((state, dt) => {
    const s = usePortfolio.getState();
    const u = material.uniforms;
    u.uTime.value += Math.min(dt, 1 / 30);
    u.uCamZ.value = state.camera.position.z;
    u.uZoom.value = s.zoomProgress;
    u.uBoost.value = warp.boost;
    u.uAspect.value = state.size.width / Math.max(1, state.size.height);
    u.uCursor.value[0] = pointer.nx;
    u.uCursor.value[1] = pointer.ny;
    // lensing strength intensifies as zoom deepens (PRD 4.5); off on mobile
    u.uLens.value =
      s.isMobile || s.reducedMotion || !pointer.active
        ? 0
        : starfield.cursor.lensBase +
          s.zoomProgress * starfield.cursor.lensZoomGain;
  });

  return (
    <points
      ref={ref}
      geometry={geometry}
      material={material}
      frustumCulled={false}
    />
  );
}

export default function StarField() {
  return (
    <>
      <StarLayer kind="near" />
      <StarLayer kind="far" />
      <StarLayer kind="deep" />
    </>
  );
}
