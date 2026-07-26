"use client";

import { useFrame, useLoader } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import type { Group, InstancedMesh } from "three";
import { Object3D, RepeatWrapping, SRGBColorSpace, TextureLoader } from "three";

/**
 * An instanced ring of tumbling rock shards orbiting a hero — one draw
 * call regardless of count. Matrices are baked once (deterministic PRNG
 * so re-renders don't reshuffle); the whole belt slow-orbits in useFrame.
 * JSX geometry/material rely on R3F auto-disposal.
 */

const dummy = new Object3D();

/** mulberry32 — tiny seeded PRNG so the belt is stable across renders */
function prng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export default function AsteroidBelt({
  radius = 5.6,
  count = 110,
  tilt = 0.42,
  spread = 0.2,
  accent = "#7ab8ff",
  speed = 0.05,
  seed = 7,
}: {
  radius?: number;
  count?: number;
  tilt?: number;
  spread?: number;
  accent?: string;
  speed?: number;
  seed?: number;
}) {
  const groupRef = useRef<Group>(null);
  const meshRef = useRef<InstancedMesh>(null);

  /* real rock surface (Poly Haven CC0) — diffuse + normal, shared by
     every instance; suspense-cached across belts */
  const [rockMap, rockNormal] = useLoader(TextureLoader, [
    "/textures/rock_diff.jpg",
    "/textures/rock_nor.jpg",
  ]);
  rockMap.colorSpace = SRGBColorSpace;
  rockMap.wrapS = rockMap.wrapT = RepeatWrapping;
  rockNormal.wrapS = rockNormal.wrapT = RepeatWrapping;

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const rand = prng(seed);
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = radius * (1 + (rand() - 0.5) * spread * 2);
      dummy.position.set(
        Math.cos(a) * r,
        (rand() - 0.5) * radius * 0.14,
        Math.sin(a) * r,
      );
      dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      dummy.scale.setScalar(0.06 + rand() * rand() * 0.24);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [count, radius, spread, seed]);

  useFrame((_, dt) => {
    if (groupRef.current)
      groupRef.current.rotation.y += Math.min(dt, 1 / 30) * speed;
  });

  return (
    <group ref={groupRef} rotation={[tilt, 0, 0.08]}>
      <instancedMesh
        ref={meshRef}
        args={[undefined, undefined, count]}
        raycast={() => null}
      >
        <dodecahedronGeometry args={[1, 1]} />
        <meshPhysicalMaterial
          map={rockMap}
          normalMap={rockNormal}
          color="#8a8f9c"
          emissive={accent}
          emissiveIntensity={0.04}
          roughness={0.85}
          metalness={0.15}
        />
      </instancedMesh>
    </group>
  );
}
