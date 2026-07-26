"use client";

import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  BackSide,
  Color,
  ShaderMaterial,
  SphereGeometry,
} from "three";
import { GLOW_FRAGMENT, GLOW_VERTEX } from "@/shaders/glow";

/**
 * Atmospheric halo around a hero object. A BackSide fresnel shell whose
 * rim is emitted in HDR, so PostFX's bloom blooms it into a real corona.
 * Never raycasts (raycast noop) — it must not block diagram-node picking.
 * Geometry + material are built manually and disposed on unmount
 * (Invariant 4).
 */
export default function GlowShell({
  radius,
  color,
  intensity = 1.3,
  power = 2.8,
  scale = 1.25,
  position,
}: {
  radius: number;
  color: string;
  intensity?: number;
  power?: number;
  scale?: number;
  position?: [number, number, number];
}) {
  const { geometry, material } = useMemo(() => {
    const geometry = new SphereGeometry(radius, 48, 32);
    const material = new ShaderMaterial({
      vertexShader: GLOW_VERTEX,
      fragmentShader: GLOW_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: BackSide,
      blending: AdditiveBlending,
      uniforms: {
        uColor: { value: new Color(color) },
        uIntensity: { value: intensity },
        uPower: { value: power },
      },
    });
    return { geometry, material };
  }, [radius, color, intensity, power]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return (
    <mesh
      geometry={geometry}
      material={material}
      scale={scale}
      position={position}
      raycast={() => null}
    />
  );
}
