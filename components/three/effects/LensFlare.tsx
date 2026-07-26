"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Color,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
} from "three";
import { FLARE_FRAGMENT, FLARE_VERTEX } from "@/shaders/flare";

const camQuat = new Quaternion();
const parentQuat = new Quaternion();

/**
 * Anamorphic lens flare pinned to a bright source. True billboard —
 * every frame the quad cancels its parents' rotation and faces the lens,
 * with a slow luminance breathe so it feels photographed, not painted.
 * No depth test: flares bleed over geometry exactly like a real lens.
 * Built manually + disposed on unmount (Invariant 4).
 */
export default function LensFlare({
  color,
  scale = 6,
  intensity = 1,
  position = [0, 0, 0] as [number, number, number],
}: {
  color: string;
  scale?: number;
  intensity?: number;
  position?: [number, number, number];
}) {
  const meshRef = useRef<Mesh>(null);

  const { geometry, material } = useMemo(() => {
    const geometry = new PlaneGeometry(1, 1, 1, 1);
    const material = new ShaderMaterial({
      vertexShader: FLARE_VERTEX,
      fragmentShader: FLARE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: AdditiveBlending,
      uniforms: {
        uColor: { value: new Color(color) },
        uIntensity: { value: intensity },
      },
    });
    return { geometry, material };
  }, [color, intensity]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ camera, clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    // billboard: local quaternion = parentWorld⁻¹ × camera
    camera.getWorldQuaternion(camQuat);
    mesh.parent?.getWorldQuaternion(parentQuat);
    mesh.quaternion.copy(parentQuat.invert()).multiply(camQuat);
    // photographed shimmer
    material.uniforms.uIntensity.value =
      intensity * (0.88 + 0.12 * Math.sin(clock.elapsedTime * 2.3));
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      material={material}
      scale={[scale, scale * 0.62, 1]}
      position={position}
      renderOrder={50}
      raycast={() => null}
    />
  );
}
