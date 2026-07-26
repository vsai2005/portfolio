"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  Color,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import { detectEnv } from "@/lib/hooks/env";
import { usePortfolio } from "@/lib/state/store";
import { CLOUDS_FRAGMENT, CLOUDS_VERTEX } from "@/shaders/clouds";

/**
 * A 3D fog bank built from stacked translucent slices spanning the zoom
 * corridor (camera flies z 50 → 16; slices sit z +34 → −36), so the
 * descent physically pushes THROUGH cloud layers — parallax between
 * slices sells real volume. Desktop only: 14 large transparent quads is
 * an overdraw budget mobile doesn't have. One geometry shared by every
 * slice; all built manually and disposed on unmount (Invariant 4).
 */

const SLICES = 8;
const Z_NEAR = 34;
const Z_STEP = -10;

export default function VolumetricClouds() {
  const isMobile = useMemo(() => detectEnv().isMobile, []);
  const gpuLite = usePortfolio((s) => s.gpuLite);

  const { geometry, materials, offsets } = useMemo(() => {
    const geometry = new PlaneGeometry(150, 80, 1, 1);
    const colA = new Color("#7ab8ff").multiplyScalar(0.11);
    const colB = new Color("#8a6cff").multiplyScalar(0.09);
    const materials: ShaderMaterial[] = [];
    const offsets: [number, number, number][] = [];
    for (let i = 0; i < SLICES; i++) {
      materials.push(
        new ShaderMaterial({
          vertexShader: CLOUDS_VERTEX,
          fragmentShader: CLOUDS_FRAGMENT,
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
          uniforms: {
            uTime: { value: 0 },
            uSeed: { value: i * 7.31 },
            uAlpha: { value: 0.1 },
            uColA: { value: colA },
            uColB: { value: colB },
          },
        }),
      );
      // deterministic drift per slice so the bank isn't a perfect column
      offsets.push([
        Math.sin(i * 2.4) * 22,
        Math.cos(i * 1.7) * 9,
        Z_NEAR + i * Z_STEP,
      ]);
    }
    return { geometry, materials, offsets };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      for (const m of materials) m.dispose();
    };
  }, [geometry, materials]);

  useFrame((_, dt) => {
    const step = Math.min(dt, 1 / 30);
    for (const m of materials) m.uniforms.uTime.value += step;
  });

  if (isMobile || gpuLite) return null;

  return (
    <group>
      {materials.map((m, i) => (
        <mesh
          key={i}
          geometry={geometry}
          material={m}
          position={offsets[i]}
          renderOrder={-2}
          frustumCulled={false}
          raycast={() => null}
        />
      ))}
    </group>
  );
}
