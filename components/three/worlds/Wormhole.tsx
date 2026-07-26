"use client";

import { useFrame, useLoader } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  Color,
  Euler,
  GLSL3,
  Group,
  Matrix3,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from "three";
import { detectEnv } from "@/lib/hooks/env";
import { usePortfolio } from "@/lib/state/store";
import { WORM_FRAGMENT, WORM_VERTEX } from "@/shaders/wormhole";
import GlowShell from "../effects/GlowShell";

const camQuat = new Quaternion();
const parentQuat = new Quaternion();
const worldPos = new Vector3();
const worldScale = new Vector3();

const THROAT_LOCAL = 0.5;

/**
 * A traversable wormhole — geodesic raymarch with a throat: look through
 * it and you see a DIFFERENT part of the galaxy (rotated 137°, warm
 * tinted), rimmed by an Einstein ring of piled-up starlight. Falls back
 * to a simple glow sphere on mobile/lite. Manual build + dispose.
 */
export default function Wormhole() {
  const gpuLite = usePortfolio((s) => s.gpuLite);
  const isMobile = useMemo(() => detectEnv().isMobile, []);
  const anchorRef = useRef<Group>(null);
  const meshRef = useRef<Mesh>(null);

  const galaxy = useLoader(TextureLoader, "/textures/milkyway.jpg");
  galaxy.colorSpace = SRGBColorSpace;

  const { geometry, material } = useMemo(() => {
    const geometry = new PlaneGeometry(6, 6, 1, 1);
    const bgRot = new Matrix3().setFromMatrix4(
      new Matrix4().makeRotationFromEuler(new Euler(0.1, 0, 0.22)).invert(),
    );
    const farRot = new Matrix3().setFromMatrix4(
      new Matrix4().makeRotationFromEuler(new Euler(0.6, 2.39, 0.3)),
    );
    const material = new ShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: WORM_VERTEX,
      fragmentShader: WORM_FRAGMENT,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uCamPos: { value: new Vector3() },
        uHolePos: { value: new Vector3() },
        uRs: { value: 1 },
        uGalaxy: { value: galaxy },
        uBgRot: { value: bgRot },
        uFarRot: { value: farRot },
        uTint: { value: new Color("#ffc9a0") },
      },
    });
    return { geometry, material };
  }, [galaxy]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ camera }) => {
    const anchor = anchorRef.current;
    const mesh = meshRef.current;
    if (!anchor || !mesh) return;
    anchor.getWorldPosition(worldPos);
    anchor.getWorldScale(worldScale);
    material.uniforms.uHolePos.value.copy(worldPos);
    material.uniforms.uRs.value = THROAT_LOCAL * worldScale.x;
    camera.getWorldPosition(material.uniforms.uCamPos.value);
    camera.getWorldQuaternion(camQuat);
    mesh.parent?.getWorldQuaternion(parentQuat);
    mesh.quaternion.copy(parentQuat.invert()).multiply(camQuat);
  });

  /* mobile / lite: a shimmering portal glow instead of the raymarch */
  if (isMobile || gpuLite) {
    return (
      <group>
        <mesh>
          <sphereGeometry args={[THROAT_LOCAL, 24, 18]} />
          <meshPhysicalMaterial
            color="#0a0d16"
            emissive="#7ab8ff"
            emissiveIntensity={1.6}
            roughness={0.2}
            clearcoat={1}
          />
        </mesh>
        <GlowShell radius={THROAT_LOCAL} scale={1.6} color="#9dd4ff" intensity={1.4} />
      </group>
    );
  }

  return (
    <group ref={anchorRef}>
      <mesh
        ref={meshRef}
        geometry={geometry}
        material={material}
        renderOrder={3}
        raycast={() => null}
      />
    </group>
  );
}
