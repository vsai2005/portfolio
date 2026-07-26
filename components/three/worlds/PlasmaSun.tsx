"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Color, ShaderMaterial, SphereGeometry } from "three";
import { getAudio } from "@/lib/audio/AudioEngine";
import { SUN_FRAGMENT, SUN_VERTEX } from "@/shaders/sun";

/**
 * A living star: animated fbm plasma surface derived from the project
 * accent (accent = body, near-white = hot cells, deep accent = gaps).
 * Geometry + material built manually and disposed on unmount
 * (Invariant 4); one uTime uniform per frame is the entire runtime cost.
 */
export default function PlasmaSun({
  radius,
  accent,
}: {
  radius: number;
  accent: string;
}) {
  const { geometry, material } = useMemo(() => {
    const geometry = new SphereGeometry(radius, 64, 48);
    const mid = new Color(accent);
    const material = new ShaderMaterial({
      vertexShader: SUN_VERTEX,
      fragmentShader: SUN_FRAGMENT,
      uniforms: {
        uTime: { value: Math.random() * 100 },
        uAudio: { value: 0 },
        uHot: { value: new Color("#fff6e0") },
        uMid: { value: mid },
        uDark: { value: mid.clone().multiplyScalar(0.22) },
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
    material.uniforms.uAudio.value = getAudio()?.level ?? 0;
  });

  return <mesh geometry={geometry} material={material} />;
}
