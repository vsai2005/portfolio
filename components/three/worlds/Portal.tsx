"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import { PORTAL_FRAGMENT, PORTAL_VERTEX } from "@/shaders/portal";

/**
 * The vortex disc inside a stargate ring. Built manually + disposed on
 * unmount (Invariant 4); one uTime uniform per frame at runtime.
 */
export default function Portal({
  radius,
  accent,
}: {
  radius: number;
  accent: string;
}) {
  const { geometry, material } = useMemo(() => {
    const geometry = new PlaneGeometry(radius * 2, radius * 2, 1, 1);
    const mid = new Color(accent);
    const material = new ShaderMaterial({
      vertexShader: PORTAL_VERTEX,
      fragmentShader: PORTAL_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: Math.random() * 50 },
        uHot: { value: new Color("#f2fff7") },
        uMid: { value: mid },
        uEdge: { value: mid.clone().multiplyScalar(0.35) },
      },
    });
    return { geometry, material };
  }, [radius, accent]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, dt) => {
    material.uniforms.uTime.value += Math.min(dt, 1 / 30);
  });

  return (
    <mesh geometry={geometry} material={material} raycast={() => null} />
  );
}
