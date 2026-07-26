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
import { ECG_FRAGMENT, ECG_VERTEX } from "@/shaders/ecg";

/**
 * The sentinel's patient monitor — a floating holographic ECG panel,
 * heartbeat forever scrolling. Manual build + dispose (Invariant 4).
 */
export default function HoloVitals({
  accent,
  position = [0, 0, 0] as [number, number, number],
  rotation = [0, 0, 0] as [number, number, number],
}: {
  accent: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
}) {
  const { geometry, material } = useMemo(() => {
    const geometry = new PlaneGeometry(2.3, 1.15, 1, 1);
    const material = new ShaderMaterial({
      vertexShader: ECG_VERTEX,
      fragmentShader: ECG_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: Math.random() * 30 },
        uColor: { value: new Color(accent) },
      },
    });
    return { geometry, material };
  }, [accent]);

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
      position={position}
      rotation={rotation}
      raycast={() => null}
    />
  );
}
