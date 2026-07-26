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
import { LENS_FRAGMENT, LENS_VERTEX } from "@/shaders/lensing";

/**
 * The physically-lensed singularity: one billboard quad running the
 * geodesic raymarcher (shaders/lensing.ts). All spacetime parameters
 * are fed in WORLD units each frame (the dressing group's scale/spin
 * are measured live), and the disk plane stays fixed in world space —
 * real accretion disks don't ride their world's idle rotation.
 * Manual geometry/material + dispose on unmount (Invariant 4).
 */

const HOLE_LOCAL_RS = 0.38; // shadow ≈ 2.6·rs ≈ the old fake's horizon
const DISK_IN_RS = 3.4; // just outside the ISCO (3 rs) — physical
const DISK_OUT_RS = 11.0;

const camQuat = new Quaternion();
const parentQuat = new Quaternion();
const worldPos = new Vector3();
const worldScale = new Vector3();

export default function LensedBlackHole({ accent }: { accent: string }) {
  const anchorRef = useRef<Group>(null);
  const meshRef = useRef<Mesh>(null);

  const galaxy = useLoader(TextureLoader, "/textures/milkyway.jpg");
  galaxy.colorSpace = SRGBColorSpace;

  const { geometry, material } = useMemo(() => {
    const geometry = new PlaneGeometry(13, 13, 1, 1);

    // fixed world-space disk basis, tilted toward the lens
    const n = new Vector3(0, 1, 0).applyEuler(new Euler(0.34, 0, 0.14));
    const t1 = new Vector3(0, 0, 1).cross(n).normalize();
    const t2 = new Vector3().crossVectors(n, t1);

    // the backdrop sphere is rotated [0.1, 0, 0.22]; sample with its inverse
    const bgRot = new Matrix3().setFromMatrix4(
      new Matrix4().makeRotationFromEuler(new Euler(0.1, 0, 0.22)).invert(),
    );

    const mid = new Color(accent);
    const material = new ShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: LENS_VERTEX,
      fragmentShader: LENS_FRAGMENT,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uCamPos: { value: new Vector3() },
        uHolePos: { value: new Vector3() },
        uRs: { value: 1 },
        uDiskN: { value: n },
        uDiskT1: { value: t1 },
        uDiskT2: { value: t2 },
        uDiskIn: { value: DISK_IN_RS },
        uDiskOut: { value: DISK_OUT_RS },
        uTime: { value: Math.random() * 50 },
        uHot: { value: new Color("#fff7e6") },
        uMid: { value: new Color("#ffb27a") },
        uEdge: { value: mid },
        uGalaxy: { value: galaxy },
        uBgRot: { value: bgRot },
      },
    });
    return { geometry, material };
  }, [accent, galaxy]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ camera }, dt) => {
    const anchor = anchorRef.current;
    const mesh = meshRef.current;
    if (!anchor || !mesh) return;
    material.uniforms.uTime.value += Math.min(dt, 1 / 30);

    // world-space spacetime parameters, measured live
    anchor.getWorldPosition(worldPos);
    anchor.getWorldScale(worldScale);
    material.uniforms.uHolePos.value.copy(worldPos);
    material.uniforms.uRs.value = HOLE_LOCAL_RS * worldScale.x;
    camera.getWorldPosition(material.uniforms.uCamPos.value);

    // billboard: cancel every parent rotation, face the lens
    camera.getWorldQuaternion(camQuat);
    mesh.parent?.getWorldQuaternion(parentQuat);
    mesh.quaternion.copy(parentQuat.invert()).multiply(camQuat);
  });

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
