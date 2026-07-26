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
import { RAYS_FRAGMENT, RAYS_VERTEX } from "@/shaders/rays";

const camQuat = new Quaternion();
const parentQuat = new Quaternion();

/**
 * Crepuscular light shafts behind a bright hero. Billboard (parents'
 * rotation cancelled every frame), depth-tested so the hero and its
 * debris occlude the rays exactly like light behind an object. Built
 * manually + disposed on unmount (Invariant 4).
 */
export default function RadialRays({
  color,
  scale = 20,
  gain = 1,
  position = [0, 0, -0.6] as [number, number, number],
}: {
  color: string;
  scale?: number;
  gain?: number;
  position?: [number, number, number];
}) {
  const meshRef = useRef<Mesh>(null);

  const { geometry, material } = useMemo(() => {
    const geometry = new PlaneGeometry(1, 1, 1, 1);
    const material = new ShaderMaterial({
      vertexShader: RAYS_VERTEX,
      fragmentShader: RAYS_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: Math.random() * 60 },
        uColor: { value: new Color(color) },
        uGain: { value: gain },
      },
    });
    return { geometry, material };
  }, [color, gain]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ camera }, dt) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    material.uniforms.uTime.value += Math.min(dt, 1 / 30);
    camera.getWorldQuaternion(camQuat);
    mesh.parent?.getWorldQuaternion(parentQuat);
    mesh.quaternion.copy(parentQuat.invert()).multiply(camQuat);
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      material={material}
      scale={scale}
      position={position}
      renderOrder={1}
      raycast={() => null}
    />
  );
}
