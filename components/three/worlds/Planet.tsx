"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, Group, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import { PLANET_FRAGMENT, PLANET_VERTEX } from "@/shaders/planet";
import GlowShell from "../effects/GlowShell";

const lightWorld = new Vector3(-0.55, 0.35, 0.75).normalize();
const lightView = new Vector3();

/**
 * A living world: procedural continents, drifting clouds, a day/night
 * terminator, city lights on the dark side, and a sunlit atmosphere
 * rim. The light direction is fixed in world space and converted to
 * view space per frame, so the terminator holds still while the planet
 * rotates through it. Manual build + dispose (Invariant 4).
 */
export default function Planet({ radius = 0.9 }: { radius?: number }) {
  const spinRef = useRef<Group>(null);

  const { geometry, material } = useMemo(() => {
    const geometry = new SphereGeometry(radius, 48, 36);
    const material = new ShaderMaterial({
      vertexShader: PLANET_VERTEX,
      fragmentShader: PLANET_FRAGMENT,
      uniforms: {
        uTime: { value: Math.random() * 60 },
        uLightDir: { value: new Vector3(0, 0, 1) },
        uOcean: { value: new Color("#123a6b") },
        uLand: { value: new Color("#3a7a4a") },
        uCity: { value: new Color("#ffd9a0") },
      },
    });
    return { geometry, material };
  }, [radius]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ camera }, dt) => {
    const step = Math.min(dt, 1 / 30);
    material.uniforms.uTime.value += step;
    if (spinRef.current) spinRef.current.rotation.y += step * 0.06;
    // world-space sun → view space, so the terminator stays put
    lightView
      .copy(lightWorld)
      .transformDirection(camera.matrixWorldInverse);
    (material.uniforms.uLightDir.value as Vector3).copy(lightView);
  });

  return (
    <group>
      <group ref={spinRef}>
        <mesh geometry={geometry} material={material} />
      </group>
      <GlowShell radius={radius} scale={1.22} color="#5c9fff" intensity={0.75} power={3.4} />
    </group>
  );
}
