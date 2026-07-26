"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import { starfield } from "@/lib/content";
import { warp } from "@/lib/state/signals";
import { WARP_FRAGMENT, WARP_VERTEX } from "@/shaders/warp";

/**
 * The warp post pass (PRD 4.4 step 3): radial speed streaks + chromatic
 * fringe drawn as a fullscreen additive quad while `warp.boost > 0`.
 * Fully invisible (and skipped by the GPU) at rest.
 */
export default function WarpStreaks() {
  const meshRef = useRef<Mesh>(null);

  const { geometry, material } = useMemo(() => {
    const geometry = new PlaneGeometry(2, 2, 1, 1);
    const material = new ShaderMaterial({
      vertexShader: WARP_VERTEX,
      fragmentShader: WARP_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: AdditiveBlending,
      uniforms: {
        uBoost: { value: 0 },
        uTime: { value: 0 },
        uAspect: { value: 1 },
        uChroma: { value: starfield.warp.chromaStrength },
        uTint: { value: [0.45, 0.7, 1.0] },
      },
    });
    return { geometry, material };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((state, dt) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const active = warp.boost > 0.003;
    mesh.visible = active;
    if (!active) return;
    material.uniforms.uBoost.value = warp.boost;
    material.uniforms.uTime.value += Math.min(dt, 1 / 30);
    const tint = material.uniforms.uTint.value as number[];
    tint[0] = warp.tint.r;
    tint[1] = warp.tint.g;
    tint[2] = warp.tint.b;
    material.uniforms.uAspect.value =
      state.size.width / Math.max(1, state.size.height);
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      material={material}
      renderOrder={999}
      frustumCulled={false}
      visible={false}
    />
  );
}
