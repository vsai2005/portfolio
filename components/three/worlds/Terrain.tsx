"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  Color,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import { TERRAIN_FRAGMENT, TERRAIN_VERTEX } from "@/shaders/terrain";

/**
 * Animated wireframe terrain — fbm waves roll through the vertex stage,
 * crests glow into HDR. Built manually + disposed on unmount
 * (Invariant 4).
 */
export default function Terrain({
  accent,
  width = 9,
  depth = 6.5,
  position = [0, -1.2, 0] as [number, number, number],
}: {
  accent: string;
  width?: number;
  depth?: number;
  position?: [number, number, number];
}) {
  const { geometry, material } = useMemo(() => {
    const geometry = new PlaneGeometry(width, depth, 72, 52);
    const glow = new Color(accent);
    const material = new ShaderMaterial({
      vertexShader: TERRAIN_VERTEX,
      fragmentShader: TERRAIN_FRAGMENT,
      wireframe: true,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: Math.random() * 40 },
        uAmp: { value: 1.15 },
        uDeep: { value: glow.clone().multiplyScalar(0.12) },
        uGlow: { value: glow },
      },
    });
    return { geometry, material };
  }, [accent, width, depth]);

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
    <mesh
      geometry={geometry}
      material={material}
      rotation={[-Math.PI / 2, 0, 0]}
      position={position}
      raycast={() => null}
    />
  );
}
